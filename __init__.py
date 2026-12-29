"""PromptLingo - a translation, prompt template and glossary companion for ComfyUI."""

from __future__ import annotations

from .promptlingo import __version__

WEB_DIRECTORY = "./web"

NODE_CLASS_MAPPINGS: dict = {}
NODE_DISPLAY_NAME_MAPPINGS: dict = {}


def _register_backend_routes() -> None:
    """Attach routes once when loaded by ComfyUI, not during plain unit tests."""

    try:
        from server import PromptServer  # type: ignore
    except Exception:
        return
    instance = getattr(PromptServer, "instance", None)
    if instance is None:
        return
    routes = instance.routes
    if getattr(routes, "_promptlingo_registered", False):
        return
    from .promptlingo.routes import register_routes

    register_routes(routes, store=_get_store())
    try:
        routes._promptlingo_registered = True
    except Exception:
        pass


_STORE = None


def _get_store():
    global _STORE
    if _STORE is None:
        from .promptlingo.store import PromptLingoStore

        _STORE = PromptLingoStore()
    return _STORE


_register_backend_routes()

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY", "__version__"]
