"""HTTP API exposed to the ComfyUI frontend under /promptlingo."""

from __future__ import annotations

import asyncio
import functools
import json
import logging
from typing import Any, Awaitable, Callable

from aiohttp import web

from . import __version__
from .errors import PromptLingoError, ValidationError
from .prompts import TARGETS, public_targets
from .providers import public_presets
from .store import LIMITS, PromptLingoStore
from .translator import Translator

logger = logging.getLogger("promptlingo")


def _json(data: dict[str, Any], *, status: int = 200) -> web.Response:
    return web.json_response(
        data,
        status=status,
        dumps=lambda value: json.dumps(value, ensure_ascii=False),
        headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
    )


async def _read_object(request: web.Request) -> dict[str, Any]:
    try:
        raw = await request.text()
        value = json.loads(raw) if raw.strip() else None
    except (ValueError, UnicodeDecodeError):
        raise ValidationError("invalid_json", "请求内容不是有效的 JSON。", status=400) from None
    if not isinstance(value, dict):
        raise ValidationError("invalid_payload", "请求内容应为 JSON 对象。", status=400)
    return value


def _guarded(handler: Callable[[web.Request], Awaitable[web.Response]], *, operation: str):
    @functools.wraps(handler)
    async def wrapper(request: web.Request) -> web.Response:
        try:
            return await handler(request)
        except PromptLingoError as exc:
            return _json({"ok": False, "error": exc.to_payload()}, status=exc.status)
        except asyncio.CancelledError:
            raise
        except Exception:
            # Do not log request bodies, settings or headers: they may contain a key.
            logger.exception("PromptLingo internal error during %s", operation)
            return _json(
                {"ok": False, "error": {"code": "internal_error", "message": "插件内部发生错误，请查看 ComfyUI 控制台日志后重试。"}},
                status=500,
            )

    return wrapper


def register_routes(
    routes: Any,
    store: PromptLingoStore,
    translator: Translator | None = None,
    *,
    seed_defaults: bool = True,
) -> None:
    """Register PromptLingo endpoints on an aiohttp RouteTableDef-like object."""

    translator = translator or Translator(store)
    if seed_defaults:
        store.ensure_default_phrases()

    async def bootstrap(request: web.Request) -> web.Response:
        return _json(
            {
                "ok": True,
                "version": __version__,
                "settings": store.get_public_settings(),
                "providers": public_presets(),
                "targets": public_targets(),
                "templates": store.list_templates(),
                "phrases": store.list_phrases(),
                "limits": LIMITS,
            }
        )

    async def get_settings(request: web.Request) -> web.Response:
        return _json({"ok": True, "settings": store.get_public_settings()})

    async def put_settings(request: web.Request) -> web.Response:
        payload = await _read_object(request)
        settings = store.save_settings(payload)
        return _json({"ok": True, "settings": settings})

    async def translate(request: web.Request) -> web.Response:
        payload = await _read_object(request)
        text = payload.get("text")
        target = payload.get("target")
        # The glossary is always loaded server-side so a client cannot inject
        # arbitrary system-prompt content through it.
        glossary = store.match_glossary(text) if isinstance(text, str) and isinstance(target, str) and target in TARGETS else []
        result = await asyncio.to_thread(translator.translate, text, target, glossary)
        return _json({"ok": True, **result.to_dict()})

    async def rewrite(request: web.Request) -> web.Response:
        payload = await _read_object(request)
        text = payload.get("text")
        instruction = payload.get("instruction")
        result = await asyncio.to_thread(translator.rewrite, text, instruction)
        return _json({"ok": True, **result.to_dict()})

    async def list_templates(request: web.Request) -> web.Response:
        return _json({"ok": True, "items": store.list_templates()})

    async def create_template(request: web.Request) -> web.Response:
        payload = await _read_object(request)
        return _json({"ok": True, "item": store.create_template(payload)}, status=201)

    async def update_template(request: web.Request) -> web.Response:
        payload = await _read_object(request)
        return _json({"ok": True, "item": store.update_template(request.match_info["item_id"], payload)})

    async def delete_template(request: web.Request) -> web.Response:
        item_id = request.match_info["item_id"]
        store.delete_template(item_id)
        return _json({"ok": True, "deleted": item_id})

    async def list_phrases(request: web.Request) -> web.Response:
        return _json({"ok": True, "items": store.list_phrases()})

    async def create_phrase(request: web.Request) -> web.Response:
        payload = await _read_object(request)
        return _json({"ok": True, "item": store.create_phrase(payload)}, status=201)

    async def update_phrase(request: web.Request) -> web.Response:
        payload = await _read_object(request)
        return _json({"ok": True, "item": store.update_phrase(request.match_info["item_id"], payload)})

    async def delete_phrase(request: web.Request) -> web.Response:
        item_id = request.match_info["item_id"]
        store.delete_phrase(item_id)
        return _json({"ok": True, "deleted": item_id})

    bindings = (
        ("GET", "/promptlingo/bootstrap", bootstrap, "bootstrap"),
        ("GET", "/promptlingo/settings", get_settings, "get settings"),
        ("PUT", "/promptlingo/settings", put_settings, "save settings"),
        ("POST", "/promptlingo/translate", translate, "translate"),
        ("POST", "/promptlingo/rewrite", rewrite, "rewrite prompt"),
        ("GET", "/promptlingo/templates", list_templates, "list templates"),
        ("POST", "/promptlingo/templates", create_template, "create template"),
        ("PUT", "/promptlingo/templates/{item_id}", update_template, "update template"),
        ("DELETE", "/promptlingo/templates/{item_id}", delete_template, "delete template"),
        ("GET", "/promptlingo/phrases", list_phrases, "list phrases"),
        ("POST", "/promptlingo/phrases", create_phrase, "create phrase"),
        ("PUT", "/promptlingo/phrases/{item_id}", update_phrase, "update phrase"),
        ("DELETE", "/promptlingo/phrases/{item_id}", delete_phrase, "delete phrase"),
    )
    for method, path, handler, operation in bindings:
        # RouteTableDef exposes one decorator per HTTP verb (get, post, ...).
        decorator = getattr(routes, method.lower())
        decorator(path)(_guarded(handler, operation=operation))
