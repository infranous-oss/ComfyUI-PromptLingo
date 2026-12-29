"""Persistent, local storage for PromptLingo.

Three small JSON documents live in the ComfyUI user directory:

* ``settings.json``  - the active provider, per-provider settings and API keys
* ``templates.json`` - saved prompt templates
* ``phrases.json``   - user-editable prompt terms (one term -> one expression)

API keys never leave this backend except in the Authorization (or equivalent)
header of a request sent to the provider the user selected.
"""

from __future__ import annotations

import copy
import json
import os
import tempfile
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from .errors import ConflictError, PromptLingoError, NotFoundError, ValidationError
from .prompts import TARGETS
from .providers import (
    DEFAULT_PROVIDER_ID,
    DEFAULT_TIMEOUT_SECONDS,
    MAX_TIMEOUT_SECONDS,
    MIN_TIMEOUT_SECONDS,
    PROVIDER_PRESETS,
    PROVIDERS_BY_ID,
)
from .seed_prompts import DEFAULT_PROMPT_ENTRIES, DEFAULT_PROMPT_SEED_VERSION

MAX_TRANSLATE_CHARS = 8000
MAX_TEMPLATES = 500
MAX_PHRASES = 2000
MAX_GLOSSARY_MATCHES = 120
DEFAULT_TRANSLATION_TARGET = "en_tags"

LIMITS = {
    "translate_chars": MAX_TRANSLATE_CHARS,
    "templates": MAX_TEMPLATES,
    "phrases": MAX_PHRASES,
    "template_name": 80,
    "template_category": 30,
    "template_content": 20000,
    "phrase_zh": 100,
    "phrase_en": 500,
    "phrase_category": 30,
}


def resolve_data_dir() -> Path:
    """Return the persistent data directory for this ComfyUI user."""

    override = os.environ.get("PROMPTLINGO_DATA_DIR", "").strip()
    if override:
        return Path(override).expanduser().resolve()
    try:
        # Imported lazily so the core can be unit-tested without ComfyUI.
        import folder_paths  # type: ignore

        return Path(folder_paths.get_user_directory()).expanduser().resolve() / "promptlingo"
    except Exception:
        return Path.home() / ".promptlingo"


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _mask_key(key: str) -> str:
    if len(key) < 8:
        return "••••" if key else ""
    return "••••••••" + key[-4:]


def _normalise_base_url(value: Any) -> str:
    if not isinstance(value, str):
        raise ValidationError("invalid_base_url", "请填写有效的 API 地址。", field="base_url")
    url = value.strip().rstrip("/")
    if not url:
        raise ValidationError("invalid_base_url", "请填写 API 地址。", field="base_url")
    if len(url) > 2048:
        raise ValidationError("invalid_base_url", "API 地址过长，请检查是否填写正确。", field="base_url")
    if any(ord(ch) < 32 or ch.isspace() for ch in url):
        raise ValidationError("invalid_base_url", "API 地址不能包含空格或控制字符。", field="base_url")
    try:
        parsed = urlsplit(url)
        # Accessing .port validates it and raises ValueError for malformed ports.
        _ = parsed.port
    except ValueError as exc:
        raise ValidationError("invalid_base_url", "API 地址格式不正确，请填写完整的 http:// 或 https:// 地址。", field="base_url") from exc
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ValidationError("invalid_base_url", "API 地址必须以 http:// 或 https:// 开头，并包含主机名。", field="base_url")
    if parsed.username is not None or parsed.password is not None:
        raise ValidationError("invalid_base_url", "请不要把账号或密钥写在 API 地址里，密钥应填在单独的密钥输入框。", field="base_url")
    if parsed.query or parsed.fragment:
        raise ValidationError("invalid_base_url", "API 地址不应包含 ? 查询参数或 # 片段，请填写接口的基础地址。", field="base_url")
    return url


def _normalise_model(value: Any) -> str:
    if not isinstance(value, str):
        raise ValidationError("invalid_model", "请填写模型名称。", field="model")
    model = value.strip()
    if not model:
        raise ValidationError("invalid_model", "请填写模型名称，例如 deepseek-flash。", field="model")
    if len(model) > 300 or any(ord(ch) < 32 for ch in model):
        raise ValidationError("invalid_model", "模型名称格式不正确或过长。", field="model")
    return model


class PromptLingoStore:
    """Thread-safe JSON store with atomic writes and per-document locking."""

    def __init__(self, data_dir: str | os.PathLike[str] | None = None):
        self.data_dir = Path(data_dir).expanduser().resolve() if data_dir is not None else resolve_data_dir()
        self._lock = threading.RLock()

    # ------------------------------------------------------------------ files
    @property
    def settings_path(self) -> Path:
        return self.data_dir / "settings.json"

    @property
    def templates_path(self) -> Path:
        return self.data_dir / "templates.json"

    @property
    def phrases_path(self) -> Path:
        return self.data_dir / "phrases.json"

    def _ensure_dir(self) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        try:
            os.chmod(self.data_dir, 0o700)
        except OSError:
            pass

    def _read_json(self, path: Path, default: Any) -> Any:
        if not path.exists():
            return copy.deepcopy(default)
        try:
            with path.open("r", encoding="utf-8") as handle:
                return json.load(handle)
        except (OSError, ValueError) as exc:
            raise PromptLingoError(
                "storage_error",
                f"无法读取本地数据文件 {path.name}，文件可能已损坏或没有访问权限。",
                status=500,
            ) from exc

    def _write_json(self, path: Path, value: Any, *, private: bool = False) -> None:
        self._ensure_dir()
        temp_name: str | None = None
        try:
            with tempfile.NamedTemporaryFile(
                mode="w",
                encoding="utf-8",
                newline="\n",
                dir=str(self.data_dir),
                prefix=f".{path.name}.",
                suffix=".tmp",
                delete=False,
            ) as handle:
                temp_name = handle.name
                json.dump(value, handle, ensure_ascii=False, indent=2)
                handle.write("\n")
                handle.flush()
                os.fsync(handle.fileno())
            if private:
                try:
                    os.chmod(temp_name, 0o600)
                except OSError:
                    pass
            os.replace(temp_name, path)
            temp_name = None
        except OSError as exc:
            raise PromptLingoError(
                "storage_error", "无法保存本地数据，请检查 ComfyUI 用户目录的写入权限。", status=500
            ) from exc
        finally:
            if temp_name:
                try:
                    os.unlink(temp_name)
                except OSError:
                    pass

    # --------------------------------------------------------------- settings
    def _load_settings_raw(self) -> dict[str, Any]:
        raw = self._read_json(self.settings_path, {})
        if not isinstance(raw, dict):
            raw = {}
        profiles = raw.get("profiles")
        if not isinstance(profiles, dict):
            profiles = {}
        active = raw.get("active")
        if active not in PROVIDERS_BY_ID:
            active = DEFAULT_PROVIDER_ID
        timeout = raw.get("timeout_seconds", DEFAULT_TIMEOUT_SECONDS)
        if isinstance(timeout, bool) or not isinstance(timeout, int) or not (MIN_TIMEOUT_SECONDS <= timeout <= MAX_TIMEOUT_SECONDS):
            timeout = DEFAULT_TIMEOUT_SECONDS
        default_target = raw.get("default_target")
        if not isinstance(default_target, str) or default_target not in TARGETS:
            default_target = DEFAULT_TRANSLATION_TARGET
        return {"version": 1, "active": active, "timeout_seconds": timeout, "default_target": default_target, "profiles": profiles}

    def get_public_settings(self) -> dict[str, Any]:
        """Return settings safe to send to the browser. Never includes API keys."""

        with self._lock:
            raw = self._load_settings_raw()
            profiles: dict[str, dict[str, Any]] = {}
            for preset in PROVIDER_PRESETS:
                saved = raw["profiles"].get(preset.id)
                if not isinstance(saved, dict):
                    saved = {}
                base_url = saved.get("base_url") if isinstance(saved.get("base_url"), str) else preset.default_base_url
                model = saved.get("model") if isinstance(saved.get("model"), str) else preset.default_model
                api_key = saved.get("api_key") if isinstance(saved.get("api_key"), str) else ""
                profiles[preset.id] = {
                    "base_url": base_url or preset.default_base_url,
                    "model": model or preset.default_model,
                    "has_key": bool(api_key),
                    "api_key_hint": _mask_key(api_key),
                }
            return {
                "active": raw["active"],
                "timeout_seconds": raw["timeout_seconds"],
                "default_target": raw["default_target"],
                "profiles": profiles,
            }

    def save_settings(self, payload: Any) -> dict[str, Any]:
        if not isinstance(payload, dict):
            raise ValidationError("invalid_payload", "设置数据格式不正确。")
        with self._lock:
            raw = self._load_settings_raw()
            active = payload.get("active", raw["active"])
            if not isinstance(active, str) or active not in PROVIDERS_BY_ID:
                raise ValidationError("invalid_provider", "请选择有效的 API 服务。", field="active")
            preset = PROVIDERS_BY_ID[active]

            timeout = payload.get("timeout_seconds", raw["timeout_seconds"])
            if isinstance(timeout, bool) or not isinstance(timeout, int) or not (MIN_TIMEOUT_SECONDS <= timeout <= MAX_TIMEOUT_SECONDS):
                raise ValidationError(
                    "invalid_timeout",
                    f"超时时间应为 {MIN_TIMEOUT_SECONDS}–{MAX_TIMEOUT_SECONDS} 秒之间的整数。",
                    field="timeout_seconds",
                )
            default_target = payload.get("default_target", raw["default_target"])
            if not isinstance(default_target, str) or default_target not in TARGETS:
                raise ValidationError("invalid_target", "请选择有效的一键翻译默认目标。", field="default_target")

            profile_in = payload.get("profile")
            if not isinstance(profile_in, dict):
                raise ValidationError("invalid_payload", "缺少 API 服务配置。", field="profile")
            existing = raw["profiles"].get(active)
            if not isinstance(existing, dict):
                existing = {}
            base_value = profile_in.get("base_url", existing.get("base_url", preset.default_base_url))
            model_value = profile_in.get("model", existing.get("model", preset.default_model))
            base_url = _normalise_base_url(base_value)
            model = _normalise_model(model_value)

            api_key = existing.get("api_key") if isinstance(existing.get("api_key"), str) else ""
            supplied_key = profile_in.get("api_key")
            if supplied_key is not None:
                if not isinstance(supplied_key, str):
                    raise ValidationError("invalid_api_key", "API 密钥格式不正确。", field="api_key")
                supplied_key = supplied_key.strip()
                if len(supplied_key) > 4096:
                    raise ValidationError("invalid_api_key", "API 密钥过长，请检查是否粘贴了多余内容。", field="api_key")
                if supplied_key:
                    api_key = supplied_key
            if profile_in.get("clear_key") is True and not supplied_key:
                api_key = ""

            stored_profile: dict[str, Any] = {"base_url": base_url, "model": model}
            if api_key:
                stored_profile["api_key"] = api_key
            # Keep old key when the user submitted blank key or omitted it.
            if api_key and not (profile_in.get("clear_key") is True and not supplied_key):
                stored_profile["api_key"] = api_key
            raw["active"] = active
            raw["timeout_seconds"] = timeout
            raw["default_target"] = default_target
            raw["profiles"][active] = stored_profile
            raw["version"] = 1
            self._write_json(self.settings_path, raw, private=True)
            return self.get_public_settings()

    def get_active_profile(self) -> dict[str, Any]:
        """Return runtime settings for the selected provider, including its key.

        Only server-side translation code should call this method.
        """

        with self._lock:
            raw = self._load_settings_raw()
            active = raw["active"]
            preset = PROVIDERS_BY_ID[active]
            saved = raw["profiles"].get(active)
            if not isinstance(saved, dict):
                saved = {}
            base_url = saved.get("base_url") if isinstance(saved.get("base_url"), str) else preset.default_base_url
            model = saved.get("model") if isinstance(saved.get("model"), str) else preset.default_model
            api_key = saved.get("api_key") if isinstance(saved.get("api_key"), str) else ""
            return {
                "id": active,
                "name": preset.name,
                "protocol": preset.protocol,
                "requires_key": preset.requires_key,
                "base_url": base_url or preset.default_base_url,
                "model": model or preset.default_model,
                "api_key": api_key,
                "timeout_seconds": raw["timeout_seconds"],
            }

    # -------------------------------------------------------------- templates
    def _load_collection(self, path: Path) -> list[dict[str, Any]]:
        raw = self._read_json(path, {"version": 1, "items": []})
        items = raw.get("items") if isinstance(raw, dict) else None
        if not isinstance(items, list):
            return []
        return [item for item in items if isinstance(item, dict) and isinstance(item.get("id"), str)]

    def _save_collection(self, path: Path, items: list[dict[str, Any]]) -> None:
        self._write_json(path, {"version": 1, "items": items})

    @staticmethod
    def _text_field(payload: dict[str, Any], key: str, label: str, *, max_len: int, required: bool, preserve: bool = False) -> str:
        value = payload.get(key, "")
        if value is None:
            value = ""
        if not isinstance(value, str):
            raise ValidationError(f"invalid_{key}", f"{label}格式不正确。", field=key)
        if "\x00" in value:
            raise ValidationError(f"invalid_{key}", f"{label}包含无效字符。", field=key)
        cleaned = value if preserve else value.strip()
        if required and not cleaned.strip():
            raise ValidationError(f"invalid_{key}", f"请填写{label}。", field=key)
        if len(cleaned) > max_len:
            raise ValidationError(f"invalid_{key}", f"{label}不能超过 {max_len} 个字符。", field=key)
        return cleaned

    def list_templates(self) -> list[dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._load_collection(self.templates_path))

    def create_template(self, payload: Any) -> dict[str, Any]:
        if not isinstance(payload, dict):
            raise ValidationError("invalid_payload", "模板数据格式不正确。")
        name = self._text_field(payload, "name", "模板名称", max_len=LIMITS["template_name"], required=True)
        category = self._text_field(payload, "category", "分类", max_len=LIMITS["template_category"], required=False)
        content = self._text_field(payload, "content", "提示词内容", max_len=LIMITS["template_content"], required=True, preserve=True)
        with self._lock:
            items = self._load_collection(self.templates_path)
            if len(items) >= MAX_TEMPLATES:
                raise ConflictError("template_limit", f"最多保存 {MAX_TEMPLATES} 个模板，请先删除不再使用的模板。")
            if any(str(item.get("name", "")).strip().casefold() == name.casefold() for item in items):
                raise ConflictError("template_name_exists", f"已经存在名为「{name}」的模板，请换一个名称或编辑原模板。")
            now = _utc_now()
            item = {"id": uuid.uuid4().hex, "name": name, "category": category, "content": content, "created_at": now, "updated_at": now}
            items.insert(0, item)
            self._save_collection(self.templates_path, items)
            return copy.deepcopy(item)

    def update_template(self, item_id: str, payload: Any) -> dict[str, Any]:
        if not isinstance(payload, dict):
            raise ValidationError("invalid_payload", "模板数据格式不正确。")
        with self._lock:
            items = self._load_collection(self.templates_path)
            index = next((i for i, item in enumerate(items) if item.get("id") == item_id), None)
            if index is None:
                raise NotFoundError("没有找到这个模板，它可能已被删除。")
            old = items[index]
            merged = {
                "name": payload.get("name", old.get("name", "")),
                "category": payload.get("category", old.get("category", "")),
                "content": payload.get("content", old.get("content", "")),
            }
            name = self._text_field(merged, "name", "模板名称", max_len=LIMITS["template_name"], required=True)
            category = self._text_field(merged, "category", "分类", max_len=LIMITS["template_category"], required=False)
            content = self._text_field(merged, "content", "提示词内容", max_len=LIMITS["template_content"], required=True, preserve=True)
            if any(i != index and str(item.get("name", "")).strip().casefold() == name.casefold() for i, item in enumerate(items)):
                raise ConflictError("template_name_exists", f"已经存在名为「{name}」的模板，请换一个名称。")
            updated = {**old, "name": name, "category": category, "content": content, "updated_at": _utc_now()}
            items.pop(index)
            items.insert(0, updated)
            self._save_collection(self.templates_path, items)
            return copy.deepcopy(updated)

    def delete_template(self, item_id: str) -> None:
        with self._lock:
            items = self._load_collection(self.templates_path)
            remaining = [item for item in items if item.get("id") != item_id]
            if len(remaining) == len(items):
                raise NotFoundError("没有找到这个模板，它可能已被删除。")
            self._save_collection(self.templates_path, remaining)

    # ---------------------------------------------------------------- phrases
    def _save_phrases(self, items: list[dict[str, Any]], *, seed_version: int | None = None) -> None:
        """Persist prompt terms while retaining the one-time seed marker."""

        document: dict[str, Any] = {"version": 1}
        if self.phrases_path.exists():
            current = self._read_json(self.phrases_path, {})
            if isinstance(current, dict):
                version = current.get("seed_version")
                if isinstance(version, int) and not isinstance(version, bool):
                    document["seed_version"] = version
        if seed_version is not None:
            document["seed_version"] = seed_version
        document["items"] = items
        self._write_json(self.phrases_path, document)

    def ensure_default_phrases(self) -> int:
        """Merge the curated starter vocabulary once without touching user data.

        Fresh installs receive the full initial set. On upgrade, existing user
        entries win when the same Chinese term already exists; the defaults are
        appended around them. Once ``seed_version`` is stored, editing or
        deleting starter entries is permanent and they are never re-added.
        """

        with self._lock:
            current = self._read_json(self.phrases_path, {})
            version = current.get("seed_version") if isinstance(current, dict) else 0
            if isinstance(version, int) and not isinstance(version, bool) and version >= DEFAULT_PROMPT_SEED_VERSION:
                return 0
            items = self._load_collection(self.phrases_path)
            existing = {str(item.get("zh", "")).strip().casefold() for item in items if isinstance(item.get("zh"), str)}
            now = _utc_now()
            added: list[dict[str, Any]] = []
            for zh, en, category in DEFAULT_PROMPT_ENTRIES:
                key = zh.strip().casefold()
                if key in existing:
                    continue
                if len(items) + len(added) >= MAX_PHRASES:
                    break
                added.append(
                    {
                        "id": uuid.uuid4().hex,
                        "zh": zh,
                        "en": en,
                        "category": category,
                        "created_at": now,
                        "updated_at": now,
                    }
                )
                existing.add(key)
            self._save_phrases(items + added, seed_version=DEFAULT_PROMPT_SEED_VERSION)
            return len(added)

    def list_phrases(self) -> list[dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._load_collection(self.phrases_path))

    def create_phrase(self, payload: Any) -> dict[str, Any]:
        if not isinstance(payload, dict):
            raise ValidationError("invalid_payload", "提示词数据格式不正确。")
        zh = self._text_field(payload, "zh", "词或短语", max_len=LIMITS["phrase_zh"], required=True)
        en = self._text_field(payload, "en", "对应表达", max_len=LIMITS["phrase_en"], required=True)
        category = self._text_field(payload, "category", "分类", max_len=LIMITS["phrase_category"], required=False)
        with self._lock:
            items = self._load_collection(self.phrases_path)
            if len(items) >= MAX_PHRASES:
                raise ConflictError("phrase_limit", f"最多保存 {MAX_PHRASES} 条提示词，请先删除不再使用的词条。")
            if any(str(item.get("zh", "")).strip().casefold() == zh.casefold() for item in items):
                raise ConflictError("phrase_exists", f"「{zh}」已经保存过，可以直接编辑原来的词条。")
            now = _utc_now()
            item = {"id": uuid.uuid4().hex, "zh": zh, "en": en, "category": category, "created_at": now, "updated_at": now}
            items.insert(0, item)
            self._save_phrases(items)
            return copy.deepcopy(item)

    def update_phrase(self, item_id: str, payload: Any) -> dict[str, Any]:
        if not isinstance(payload, dict):
            raise ValidationError("invalid_payload", "提示词数据格式不正确。")
        with self._lock:
            items = self._load_collection(self.phrases_path)
            index = next((i for i, item in enumerate(items) if item.get("id") == item_id), None)
            if index is None:
                raise NotFoundError("没有找到这条提示词，它可能已被删除。")
            old = items[index]
            merged = {
                "zh": payload.get("zh", old.get("zh", "")),
                "en": payload.get("en", old.get("en", "")),
                "category": payload.get("category", old.get("category", "")),
            }
            zh = self._text_field(merged, "zh", "词或短语", max_len=LIMITS["phrase_zh"], required=True)
            en = self._text_field(merged, "en", "对应表达", max_len=LIMITS["phrase_en"], required=True)
            category = self._text_field(merged, "category", "分类", max_len=LIMITS["phrase_category"], required=False)
            if any(i != index and str(item.get("zh", "")).strip().casefold() == zh.casefold() for i, item in enumerate(items)):
                raise ConflictError("phrase_exists", f"「{zh}」已经保存过，请直接编辑原来的词条。")
            updated = {**old, "zh": zh, "en": en, "category": category, "updated_at": _utc_now()}
            items.pop(index)
            items.insert(0, updated)
            self._save_phrases(items)
            return copy.deepcopy(updated)

    def delete_phrase(self, item_id: str) -> None:
        with self._lock:
            items = self._load_collection(self.phrases_path)
            remaining = [item for item in items if item.get("id") != item_id]
            if len(remaining) == len(items):
                raise NotFoundError("没有找到这条提示词，它可能已被删除。")
            self._save_phrases(remaining)

    def match_glossary(self, text: str) -> list[dict[str, str]]:
        """Return saved word pairs that occur in *text*, longest source first.

        Only matching entries are sent to the model, which keeps the glossary
        prompt compact and avoids irrelevant terminology influencing a result.
        """

        with self._lock:
            items = self._load_collection(self.phrases_path)
        folded = text.casefold()
        matches: list[dict[str, str]] = []
        for item in items:
            zh = item.get("zh")
            en = item.get("en")
            if not isinstance(zh, str) or not isinstance(en, str) or not zh.strip() or not en.strip():
                continue
            needle = zh.casefold()
            if needle in folded:
                matches.append({"zh": zh, "en": en})
        matches.sort(key=lambda pair: (-len(pair["zh"]), pair["zh"]))
        return matches[:MAX_GLOSSARY_MATCHES]
