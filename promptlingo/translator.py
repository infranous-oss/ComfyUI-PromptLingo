"""Provider adapters and translation orchestration.

Only the Python standard library is used for outbound requests. No third-party
SDK is needed and API keys are sent only to the configured provider endpoint.
"""

from __future__ import annotations

import json
import re
import socket
import ssl
import time
from dataclasses import asdict, dataclass
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .errors import ConfigurationError, PromptLingoError, TranslationError, ValidationError
from .prompts import TARGETS, build_messages, build_rewrite_messages
from .store import MAX_TRANSLATE_CHARS, PromptLingoStore


MAX_RESPONSE_BYTES = 8 * 1024 * 1024
MAX_TRANSLATION_CHARS = 50_000
MAX_INSTRUCTION_CHARS = 2000


@dataclass(frozen=True)
class TranslationResult:
    translation: str
    target: str
    provider_id: str
    provider_name: str
    model: str
    elapsed_ms: int

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class RewriteResult:
    prompt: str
    provider_id: str
    provider_name: str
    model: str
    elapsed_ms: int

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class _NoRedirect(HTTPRedirectHandler):
    """Refuse redirects so a bearer token is never forwarded to another host."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):  # noqa: D401, N802
        return None


class Translator:
    def __init__(self, store: PromptLingoStore):
        self.store = store
        self._opener = build_opener(_NoRedirect())

    def translate(self, text: Any, target: Any, glossary: list[dict[str, str]] | None = None) -> TranslationResult:
        if not isinstance(target, str) or target not in TARGETS:
            raise ValidationError("invalid_target", "不支持这个翻译目标，请重新选择。", field="target")
        if not isinstance(text, str):
            raise ValidationError("empty_text", "请先输入需要翻译的提示词。", field="text")
        if len(text) > MAX_TRANSLATE_CHARS:
            raise ValidationError(
                "text_too_long",
                f"单次翻译最多支持 {MAX_TRANSLATE_CHARS} 个字符，当前为 {len(text)} 个字符。请分段翻译。",
                field="text",
            )
        source = text.strip()
        if not source:
            raise ValidationError("empty_text", "请先输入需要翻译的提示词。", field="text")

        profile = self._configured_profile()

        system, user = build_messages(source, target, glossary or [])
        timeout = float(profile["timeout_seconds"])
        started = time.perf_counter()
        raw_text = self._generate(profile, system, user, timeout)
        cleaned = _clean_translation(raw_text)
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        return TranslationResult(
            translation=cleaned,
            target=target,
            provider_id=profile["id"],
            provider_name=profile["name"],
            model=profile["model"],
            elapsed_ms=elapsed_ms,
        )

    def rewrite(self, text: Any, instruction: Any) -> RewriteResult:
        """Rewrite a prompt in place according to a natural-language edit instruction."""

        if not isinstance(text, str):
            raise ValidationError("empty_text", "请先输入需要修改的提示词。", field="text")
        if len(text) > MAX_TRANSLATE_CHARS:
            raise ValidationError(
                "text_too_long",
                f"单次 AI 修改最多支持 {MAX_TRANSLATE_CHARS} 个字符，当前为 {len(text)} 个字符。请先缩短提示词。",
                field="text",
            )
        source = text.strip()
        if not source:
            raise ValidationError("empty_text", "请先在提示词输入框中输入需要修改的内容。", field="text")
        if not isinstance(instruction, str):
            raise ValidationError("empty_instruction", "请输入希望 AI 如何修改提示词。", field="instruction")
        directive = instruction.strip()
        if not directive:
            raise ValidationError("empty_instruction", "请输入希望 AI 如何修改提示词。", field="instruction")
        if len(directive) > MAX_INSTRUCTION_CHARS:
            raise ValidationError(
                "instruction_too_long",
                f"修改要求最多 {MAX_INSTRUCTION_CHARS} 个字符，请精简指令后重试。",
                field="instruction",
            )

        profile = self._configured_profile()
        system, user = build_rewrite_messages(source, directive)
        timeout = float(profile["timeout_seconds"])
        started = time.perf_counter()
        raw_text = self._generate(profile, system, user, timeout)
        cleaned = _clean_translation(raw_text, action="AI 修改")
        elapsed_ms = max(0, round((time.perf_counter() - started) * 1000))
        return RewriteResult(
            prompt=cleaned,
            provider_id=profile["id"],
            provider_name=profile["name"],
            model=profile["model"],
            elapsed_ms=elapsed_ms,
        )

    def _configured_profile(self) -> dict[str, Any]:
        profile = self.store.get_active_profile()
        if profile["requires_key"] and not profile["api_key"]:
            raise ConfigurationError(
                "not_configured",
                f"尚未配置 {profile['name']} 的 API 密钥。请点击右上角的设置按钮，选择 API 服务并填写密钥。",
            )
        if not profile["base_url"] or not profile["model"]:
            raise ConfigurationError("not_configured", "API 地址或模型名称尚未填写，请先完成设置。")
        return profile

    def _generate(self, profile: dict[str, Any], system: str, user: str, timeout: float) -> str:
        protocol = profile["protocol"]
        if protocol == "openai":
            return self._call_openai(profile, system, user, timeout)
        if protocol == "anthropic":
            return self._call_anthropic(profile, system, user, timeout)
        if protocol == "gemini":
            return self._call_gemini(profile, system, user, timeout)
        raise ConfigurationError("unsupported_provider", "当前 API 服务协议不受支持，请重新选择服务。")  # pragma: no cover

    # ------------------------------------------------------------- protocols
    def _call_openai(self, profile: dict[str, Any], system: str, user: str, timeout: float) -> str:
        base = profile["base_url"].rstrip("/")
        url = base if base.endswith("/chat/completions") else base + "/chat/completions"
        headers: dict[str, str] = {}
        if profile["api_key"]:
            headers["Authorization"] = "Bearer " + profile["api_key"]
        if profile["id"] == "openrouter":
            headers["X-Title"] = "PromptLingo for ComfyUI"
        payload: dict[str, Any] = {
            "model": profile["model"],
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "stream": False,
        }
        # These providers otherwise default to extended thinking, which is slow
        # and needlessly expensive for a direct translation task.
        if profile["id"] in {"deepseek", "zhipu"}:
            payload["thinking"] = {"type": "disabled"}
        data = self._request_json(url, headers, payload, timeout, profile)
        return _extract_openai_text(data, profile)

    def _call_anthropic(self, profile: dict[str, Any], system: str, user: str, timeout: float) -> str:
        base = profile["base_url"].rstrip("/")
        url = base if base.endswith("/messages") else base + "/messages"
        headers = {"x-api-key": profile["api_key"], "anthropic-version": "2023-06-01"}
        payload = {
            "model": profile["model"],
            "max_tokens": 8192,
            "system": system,
            "messages": [{"role": "user", "content": user}],
        }
        data = self._request_json(url, headers, payload, timeout, profile)
        return _extract_anthropic_text(data, profile)

    def _call_gemini(self, profile: dict[str, Any], system: str, user: str, timeout: float) -> str:
        base = profile["base_url"].rstrip("/")
        model = profile["model"][len("models/") :] if profile["model"].startswith("models/") else profile["model"]
        url = f"{base}/models/{quote(model, safe='-._~')}:generateContent"
        headers = {"x-goog-api-key": profile["api_key"]}
        payload = {
            "system_instruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": user}]}],
        }
        data = self._request_json(url, headers, payload, timeout, profile)
        return _extract_gemini_text(data, profile)

    # ------------------------------------------------------------ HTTP layer
    def _request_json(
        self,
        url: str,
        headers: dict[str, str],
        payload: dict[str, Any],
        timeout: float,
        profile: dict[str, Any],
    ) -> dict[str, Any]:
        key = profile["api_key"]
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        request_headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "ComfyUI-PromptLingo/1.0",
            **headers,
        }
        request = Request(url, data=body, headers=request_headers, method="POST")
        try:
            with self._opener.open(request, timeout=timeout) as response:
                raw = response.read(MAX_RESPONSE_BYTES + 1)
                status = getattr(response, "status", 200)
        except HTTPError as exc:
            try:
                error_body = exc.read(65536)
            except Exception:
                error_body = b""
            finally:
                try:
                    exc.close()
                except Exception:
                    pass
            raise _map_http_error(exc.code, error_body, key, profile) from None
        except (TimeoutError, socket.timeout):
            raise TranslationError("timeout", "翻译服务响应超时，请稍后重试，或在设置中适当增大超时时间。") from None
        except URLError as exc:
            reason = exc.reason
            if isinstance(reason, (TimeoutError, socket.timeout)):
                raise TranslationError("timeout", "翻译服务响应超时，请稍后重试，或在设置中适当增大超时时间。") from None
            if isinstance(reason, ssl.SSLError):
                raise TranslationError("network_error", "与翻译服务建立安全连接失败，请检查网络代理或 API 地址。") from None
            raise TranslationError("network_error", "无法连接到翻译服务，请检查网络、代理设置或 API 地址是否正确。") from None
        except (OSError, ConnectionError):
            raise TranslationError("network_error", "网络连接中断，未能收到翻译服务的完整响应，请重试。") from None

        if len(raw) > MAX_RESPONSE_BYTES:
            raise TranslationError("invalid_response", "翻译服务返回的内容过大，已停止读取。")
        try:
            data = json.loads(raw.decode("utf-8-sig"))
        except (UnicodeDecodeError, ValueError):
            raise TranslationError(
                "invalid_response",
                f"{profile['name']} 返回了无法识别的内容（HTTP {status}）。请确认 API 地址与所选服务类型匹配。",
            ) from None
        if not isinstance(data, dict):
            raise TranslationError("invalid_response", f"{profile['name']} 返回的数据格式不符合预期。")
        if data.get("error") and not data.get("choices") and not data.get("candidates") and not data.get("content"):
            detail = _extract_error_detail(json.dumps(data, ensure_ascii=False).encode("utf-8"), key)
            message = f"{profile['name']} 返回错误：{detail}" if detail else f"{profile['name']} 返回了未知错误。"
            raise TranslationError("upstream_error", message)
        return data


# --------------------------------------------------------------- extraction
def _provider_label(profile: dict[str, Any]) -> str:
    return str(profile.get("name") or "翻译服务")


def _extract_openai_text(data: dict[str, Any], profile: dict[str, Any]) -> str:
    choices = data.get("choices")
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        raise TranslationError("invalid_response", f"{_provider_label(profile)} 的响应中没有翻译结果，请检查模型名称与 API 地址。")
    choice = choices[0]
    message = choice.get("message")
    content: Any = message.get("content") if isinstance(message, dict) else None
    if content is None:
        content = choice.get("text")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        fragments: list[str] = []
        for part in content:
            if isinstance(part, dict) and isinstance(part.get("text"), str):
                fragments.append(part["text"])
            elif isinstance(part, str):
                fragments.append(part)
        if fragments:
            return "".join(fragments)
    finish = choice.get("finish_reason")
    if finish == "content_filter":
        raise TranslationError("content_blocked", "翻译服务的内容安全策略拦截了这段内容，请调整提示词后重试。")
    if finish == "length":
        raise TranslationError("incomplete_response", "翻译结果因长度限制被截断，请缩短提示词或分段翻译。")
    raise TranslationError("invalid_response", f"{_provider_label(profile)} 返回了空译文，请检查模型名称或稍后重试。")


def _extract_anthropic_text(data: dict[str, Any], profile: dict[str, Any]) -> str:
    blocks = data.get("content")
    if isinstance(blocks, list):
        fragments = [block.get("text", "") for block in blocks if isinstance(block, dict) and block.get("type") == "text" and isinstance(block.get("text"), str)]
        if fragments:
            return "".join(fragments)
    stop = data.get("stop_reason")
    if stop == "refusal":
        raise TranslationError("content_blocked", "Claude 拒绝了这段翻译请求，请调整提示词后重试。")
    if stop == "max_tokens":
        raise TranslationError("incomplete_response", "翻译结果因长度限制被截断，请缩短提示词或分段翻译。")
    raise TranslationError("invalid_response", f"{_provider_label(profile)} 返回了空译文，请检查模型名称或稍后重试。")


def _extract_gemini_text(data: dict[str, Any], profile: dict[str, Any]) -> str:
    candidates = data.get("candidates")
    finish_reason = ""
    if isinstance(candidates, list):
        for candidate in candidates:
            if not isinstance(candidate, dict):
                continue
            finish_reason = str(candidate.get("finishReason") or finish_reason)
            content = candidate.get("content")
            parts = content.get("parts") if isinstance(content, dict) else None
            if not isinstance(parts, list):
                continue
            fragments: list[str] = []
            for part in parts:
                if isinstance(part, dict) and part.get("thought") is not True and isinstance(part.get("text"), str):
                    fragments.append(part["text"])
            if fragments:
                return "".join(fragments)
    if finish_reason in {"SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "IMAGE_SAFETY"}:
        raise TranslationError("content_blocked", "Gemini 的内容安全策略拦截了这段内容，请调整提示词后重试。")
    if finish_reason == "MAX_TOKENS":
        raise TranslationError("incomplete_response", "翻译结果因长度限制被截断，请缩短提示词或分段翻译。")
    feedback = data.get("promptFeedback")
    if isinstance(feedback, dict) and feedback.get("blockReason"):
        raise TranslationError("content_blocked", "Gemini 的内容安全策略拦截了这段输入，请调整提示词后重试。")
    raise TranslationError("invalid_response", f"{_provider_label(profile)} 返回了空译文，请检查模型名称与 API 地址。")


def _clean_translation(text: str, *, action: str = "翻译") -> str:
    value = text.replace("\r\n", "\n").replace("\r", "\n").replace("\x00", "").strip().strip("\ufeff").strip()
    fenced = re.fullmatch(r"```(?:[A-Za-z0-9_+.-]+)?[ \t]*\n(.*?)\n```", value, flags=re.DOTALL)
    if fenced:
        value = fenced.group(1).strip()
    if not value:
        raise TranslationError("invalid_response", f"{action}服务返回了空内容，请稍后重试。")
    if len(value) > MAX_TRANSLATION_CHARS:
        raise TranslationError("invalid_response", f"{action}服务返回的内容异常过长，已停止处理。")
    return value


def _extract_error_detail(body: bytes, api_key: str) -> str:
    if not body:
        return ""
    raw = body.decode("utf-8", errors="replace")
    detail = ""
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, dict):
            error = parsed.get("error")
            if isinstance(error, dict):
                detail = error.get("message") or error.get("msg") or error.get("detail") or ""
            elif isinstance(error, str):
                detail = error
            for field in ("message", "msg", "error_msg", "detail"):
                if not detail and isinstance(parsed.get(field), str):
                    detail = parsed[field]
    except (ValueError, TypeError):
        # Only show short, plain-text responses; never dump an HTML error page.
        if "<html" not in raw.lower() and "<!doctype" not in raw.lower():
            detail = raw
    if not isinstance(detail, str):
        detail = str(detail)
    detail = re.sub(r"[\x00-\x1f\x7f]+", " ", detail).strip()
    if api_key:
        detail = detail.replace(api_key, "[密钥已隐藏]")
    detail = re.sub(r"\b(?:sk|rk|pk)-(?:ant-|or-v1-)?[A-Za-z0-9_\-]{8,}", "[密钥已隐藏]", detail)
    detail = re.sub(r"\bAIza[0-9A-Za-z_\-]{10,}", "[密钥已隐藏]", detail)
    if len(detail) > 280:
        detail = detail[:277].rstrip() + "..."
    return detail


def _map_http_error(status: int, body: bytes, api_key: str, profile: dict[str, Any]) -> TranslationError:
    name = _provider_label(profile)
    detail = _extract_error_detail(body, api_key)
    if 300 <= status < 400:
        return TranslationError(
            "invalid_endpoint",
            f"API 地址发生了重定向（HTTP {status}）。为避免密钥被转发到其他地址，插件不会自动跟随，请直接填写重定向后的最终 API 地址。",
        )
    if status in (401, 403):
        return TranslationError(
            "auth_error",
            f"{name} 拒绝了认证（HTTP {status}）。请检查 API 密钥是否正确、是否已过期，以及账户是否有权使用该模型。",
        )
    if status == 402:
        suffix = f" 服务提示：{detail}" if detail else ""
        return TranslationError("insufficient_balance", f"{name} 账户余额或额度不足（HTTP 402）。请充值或更换服务。{suffix}")
    if status == 429:
        suffix = f" 服务提示：{detail}" if detail else ""
        return TranslationError("rate_limited", f"请求过于频繁，或账户额度 / 速率已达上限（HTTP 429）。请稍后重试或检查账户额度。{suffix}")
    if status == 404:
        suffix = f" 服务提示：{detail}" if detail else ""
        return TranslationError("invalid_endpoint", f"API 地址或模型名称可能不正确（HTTP 404）。请检查地址和模型名称。{suffix}")
    if 400 <= status < 500:
        suffix = f" 服务提示：{detail}" if detail else ""
        return TranslationError("invalid_request", f"{name} 拒绝了本次请求（HTTP {status}）。请检查模型名称和 API 地址。{suffix}")
    suffix = f" 服务提示：{detail}" if detail else ""
    return TranslationError("upstream_error", f"{name} 暂时不可用或返回了服务器错误（HTTP {status}），请稍后重试。{suffix}")
