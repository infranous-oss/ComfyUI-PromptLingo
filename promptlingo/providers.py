"""Built-in API service presets.

The model ids and base URLs below are sensible starting points. Every preset is
editable in the UI because providers regularly add, rename and retire models.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any


@dataclass(frozen=True)
class ProviderPreset:
    id: str
    name: str
    protocol: str
    description: str
    default_base_url: str
    default_model: str
    requires_key: bool = True
    key_placeholder: str = ""
    key_url: str = ""

    def public_dict(self) -> dict[str, Any]:
        return asdict(self)


# Order is intentional: DeepSeek is a common choice for this plugin's audience
# and has a native low-latency translation-friendly preset.
PROVIDER_PRESETS: tuple[ProviderPreset, ...] = (
    ProviderPreset(
        id="deepseek",
        name="DeepSeek",
        protocol="openai",
        description="DeepSeek 官方 API · 中文理解好，速度快，适合提示词翻译",
        default_base_url="https://api.deepseek.com",
        default_model="deepseek-flash",
        key_placeholder="sk-...",
        key_url="https://platform.deepseek.com/api_keys",
    ),
    ProviderPreset(
        id="openai",
        name="OpenAI",
        protocol="openai",
        description="OpenAI 官方 API · GPT 系列",
        default_base_url="https://api.openai.com/v1",
        default_model="gpt-5.4-mini",
        key_placeholder="sk-...",
        key_url="https://platform.openai.com/api-keys",
    ),
    ProviderPreset(
        id="gemini",
        name="Google Gemini",
        protocol="gemini",
        description="Google AI Studio · 原生 Gemini generateContent 接口",
        default_base_url="https://generativelanguage.googleapis.com/v1beta",
        default_model="gemini-3.8-flash",
        key_placeholder="AIza...",
        key_url="https://aistudio.google.com/app/apikey",
    ),
    ProviderPreset(
        id="anthropic",
        name="Anthropic Claude",
        protocol="anthropic",
        description="Anthropic 官方 API · 原生 Messages 接口",
        default_base_url="https://api.anthropic.com/v1",
        default_model="claude-haiku-5-5",
        key_placeholder="sk-ant-...",
        key_url="https://platform.claude.com/settings/keys",
    ),
    ProviderPreset(
        id="dashscope",
        name="阿里云百炼 · 通义千问",
        protocol="openai",
        description="阿里云 DashScope OpenAI 兼容接口 · Qwen 系列",
        default_base_url="https://dashscope.aliyuncs.com/compatible-mode/v1",
        default_model="qwen-plus",
        key_placeholder="sk-...",
        key_url="https://bailian.console.aliyun.com/",
    ),
    ProviderPreset(
        id="siliconflow",
        name="硅基流动 SiliconFlow",
        protocol="openai",
        description="SiliconFlow 开放平台 · OpenAI 兼容接口",
        default_base_url="https://api.siliconflow.cn/v1",
        default_model="deepseek-ai/DeepSeek-V3.2",
        key_placeholder="sk-...",
        key_url="https://cloud.siliconflow.cn/account/ak",
    ),
    ProviderPreset(
        id="moonshot",
        name="月之暗面 Kimi",
        protocol="openai",
        description="Kimi 开放平台 · OpenAI 兼容接口",
        default_base_url="https://api.moonshot.cn/v1",
        default_model="kimi-k3.1-pro",
        key_placeholder="sk-...",
        key_url="https://platform.kimi.com/",
    ),
    ProviderPreset(
        id="zhipu",
        name="智谱 GLM",
        protocol="openai",
        description="智谱开放平台 · OpenAI 兼容接口",
        default_base_url="https://open.bigmodel.cn/api/paas/v4",
        default_model="glm-4.7-flash",
        key_placeholder="智谱 API Key",
        key_url="https://bigmodel.cn/usercenter/proj-mgmt/apikeys",
    ),
    ProviderPreset(
        id="openrouter",
        name="OpenRouter",
        protocol="openai",
        description="OpenRouter · 一个密钥调用多家模型，默认自动路由",
        default_base_url="https://openrouter.ai/api/v1",
        default_model="openrouter/auto",
        key_placeholder="sk-or-v1-...",
        key_url="https://openrouter.ai/settings/keys",
    ),
    ProviderPreset(
        id="ollama",
        name="Ollama 本地模型",
        protocol="openai",
        description="本机 Ollama 的 OpenAI 兼容接口 · 无需密钥，需先拉取模型",
        default_base_url="http://127.0.0.1:11434/v1",
        default_model="qwen3:8b",
        requires_key=False,
        key_placeholder="可选，本地服务通常无需填写",
    ),
    ProviderPreset(
        id="custom",
        name="自定义 OpenAI 兼容服务",
        protocol="openai",
        description="任何兼容 /chat/completions 的服务或中转站 · 地址、模型和密钥均可自定义",
        default_base_url="",
        default_model="",
        requires_key=False,
        key_placeholder="可选，填写后以 Bearer 方式发送",
    ),
)

PROVIDERS_BY_ID: dict[str, ProviderPreset] = {p.id: p for p in PROVIDER_PRESETS}
DEFAULT_PROVIDER_ID = "deepseek"
DEFAULT_TIMEOUT_SECONDS = 90
MIN_TIMEOUT_SECONDS = 10
MAX_TIMEOUT_SECONDS = 300


def public_presets() -> list[dict[str, Any]]:
    return [p.public_dict() for p in PROVIDER_PRESETS]
