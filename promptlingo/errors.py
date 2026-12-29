"""Domain errors with stable codes and safe, user-facing messages."""

from __future__ import annotations


class PromptLingoError(Exception):
    """Base error that can be serialized by the HTTP layer."""

    def __init__(self, code: str, message: str, *, status: int = 400, details: dict | None = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.details = details or {}

    def to_payload(self) -> dict:
        payload: dict = {"code": self.code, "message": self.message}
        if self.details:
            payload["details"] = self.details
        return payload


class ValidationError(PromptLingoError):
    def __init__(self, code: str, message: str, *, field: str | None = None, status: int = 422):
        details = {"field": field} if field else None
        super().__init__(code, message, status=status, details=details)
        self.field = field
        if field:
            payload = self.to_payload()
            payload["field"] = field
            self._payload = payload

    def to_payload(self) -> dict:
        return getattr(self, "_payload", super().to_payload())


class NotFoundError(PromptLingoError):
    def __init__(self, message: str):
        super().__init__("not_found", message, status=404)


class ConflictError(PromptLingoError):
    def __init__(self, code: str, message: str):
        super().__init__(code, message, status=409)


class ConfigurationError(PromptLingoError):
    def __init__(self, code: str, message: str):
        super().__init__(code, message, status=400)


class TranslationError(PromptLingoError):
    def __init__(self, code: str, message: str, *, status: int = 502, details: dict | None = None):
        super().__init__(code, message, status=status, details=details)
