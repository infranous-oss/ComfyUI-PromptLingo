<div align="center">
  <img src="docs/assets/banner.png" alt="PromptLingo — Translate. Rewrite. Reuse. The native-feeling prompt copilot for ComfyUI." width="100%" />
  <h1>PromptLingo</h1>
  <p><strong>One-click prompt translation, instruction-driven AI rewriting, and a reusable prompt vocabulary — built into ComfyUI.</strong></p>
  <p>
    <a href="https://github.com/infranous-oss/ComfyUI-PromptLingo/stargazers"><img src="https://img.shields.io/github/stars/infranous-oss/ComfyUI-PromptLingo?style=flat-square&amp;logo=github&amp;label=Stars&amp;color=4d9fff" alt="GitHub stars" /></a>
    <a href="https://github.com/infranous-oss/ComfyUI-PromptLingo/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/infranous-oss/ComfyUI-PromptLingo/ci.yml?branch=main&amp;style=flat-square&amp;label=CI" alt="CI status" /></a>
    <a href="https://github.com/infranous-oss/ComfyUI-PromptLingo/releases"><img src="https://img.shields.io/github/v/release/infranous-oss/ComfyUI-PromptLingo?style=flat-square&amp;label=release" alt="Latest release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2f8df0?style=flat-square" alt="MIT license" /></a>
    <img src="https://img.shields.io/badge/ComfyUI-0.42.1%20verified-4d9fff?style=flat-square" alt="Verified with ComfyUI 0.42.1" />
  </p>
  <p><a href="README.zh-CN.md">简体中文</a> · <b>English</b></p>
</div>

PromptLingo is a local-first ComfyUI custom node for people who think in Chinese and generate with English prompts. It stays out of your way: write naturally in the prompt box, click **翻译** once, and keep creating. Need something smarter? Tell **AI 修改** what to change. Want to build your own prompt language? The built-in 210-term starter vocabulary is fully editable and yours to extend.

No build step. No extra Python packages. No API key in the browser.

## Why PromptLingo feels different

- **Truly one click.** No translation menu, no copy-paste round trip. Click **翻译** → see **译中** while it works → your prompt is replaced in place and synced to the ComfyUI node. Undo is one click away.
- **AI editing where you type.** Click **AI 修改**, write an instruction such as “turn the scene into a rainy night, add neon reflections, keep the cat and composition”, and get the complete rewritten prompt directly in the same box.
- **A head start, not an empty box.** First launch seeds **210 curated term → expression pairs across 14 categories** — all editable, recategorizable and permanently deletable.
- **Your words, your tags.** Create categories such as `动物`, `画质`, or `my-style`. Filter chips are generated from the labels you actually use.
- **Insert-only prompt terms.** Clicking a saved term inserts only its expression at the caret. Keep the menu open and click several terms in a row; PromptLingo adds the commas.
- **Bring your own model.** Eleven provider presets cover OpenAI-compatible services, Anthropic Messages and Gemini `generateContent`. Swap endpoints and model names without touching code.
- **Built for real ComfyUI workflows.** Works with both classic canvas nodes and the Vue node renderer. Neutral charcoal styling, compact buttons and locally stored credentials keep it feeling native.

## See it in action

### Prompt controls that sit exactly where you need them

![PromptLingo buttons on ComfyUI prompt nodes](docs/screenshots/quick-translate.png)

Every editable multiline prompt box gets three quiet gray controls at the top-right: **翻译**, **AI 修改**, and a three-line menu button.

### Ask AI to rewrite the prompt

![AI prompt editing panel in ComfyUI](docs/screenshots/ai-edit.png)

The AI editor shows the target input, active provider and current prompt. Submit with the button or `Ctrl + Enter`. Only the final revised prompt replaces the input; explanations and markdown fences are stripped. If you edit the box while the request is in flight, PromptLingo shows a conflict dialog instead of overwriting your new text.

### Expand a personal prompt workspace

![Categorized starter prompt vocabulary](docs/screenshots/extension-prompts.png)

The three-line button opens **Templates**, **Prompt terms**, and **API Settings**. Long lists scroll inside the panel without jumping back to the top. The ComfyUI sidebar exposes the same workspace with a target-input selector.

### Configure providers without exposing keys to the page

![API settings dialog](docs/screenshots/settings.png)

Choose a provider, edit its endpoint and model, save a write-only API key, set request timeout and pick the default target for **翻译**. Keys stay in the local Python backend and are sent only to the service you selected.

## Quick start

**Requirements:** ComfyUI. Verified on Windows with ComfyUI `0.42.1` and `comfyui-frontend-package 1.55.18`. The project uses only Python's standard library on the server and `aiohttp`, which ships with ComfyUI.

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/infranous-oss/ComfyUI-PromptLingo.git
```

Fully restart ComfyUI and refresh the browser. Open a workflow containing a normal prompt node such as `CLIPTextEncode`:

1. Click **翻译** (or **AI 修改** / the three-line button) on a prompt box.
2. When prompted, open API Settings, choose a provider, paste your key and click **Save** or **Test connection**.
3. Write Chinese in the prompt box and click **翻译** once. Configure a different default target in API Settings whenever you need Japanese, Korean, Chinese, French, German, Spanish, Russian, or natural-language English.

> [!TIP]
> Testing the connection sends one short real request to your selected provider. Local Ollama users can choose the Ollama preset without an API key.

## What each control does

| Control | Action |
| --- | --- |
| **翻译** | Immediately translates the current prompt into the configured default target and replaces it in place. The label becomes **译中** while working. |
| **AI 修改** | Opens an instruction editor. Your active model rewrites the whole prompt according to your request. |
| **☰** | Opens the extension panel: saved templates, your categorized prompt terms, and API Settings. |

Translation, AI editing, template application and term insertion all provide an **Undo** toast. Inline labels are shown in Chinese because the primary workflow starts with Chinese input.

## A starter vocabulary you can actually own

On a fresh install, PromptLingo writes 210 real entries to your local user data — not a read-only hardcoded list. Each is **one Chinese term → one English expression**:

| Category | Terms | Examples |
| --- | ---: | --- |
| 人物 · People | 14 | 少女 → `young woman`, 银发 → `silver hair`, 雀斑 → `freckles` |
| 表情 · Expressions | 14 | 微笑 → `smiling`, 害羞 → `blushing`, 闭眼 → `eyes closed` |
| 服饰 · Clothing | 14 | 红色长裙 → `red long dress`, 汉服 → `hanfu`, 贝雷帽 → `beret` |
| 动物 · Animals | 14 | 橘猫 → `orange cat`, 狐狸 → `fox`, 猫头鹰 → `owl` |
| 光影 · Lighting | 16 | 逆光 → `backlighting`, 黄金时刻 → `golden hour`, 轮廓光 → `rim light` |
| 色彩 · Color | 14 | 暖色调 → `warm colors`, 莫兰迪色系 → `muted morandi palette` |
| 构图 · Composition | 15 | 侧脸 → `profile view`, 三分法 → `rule of thirds`, 留白 → `negative space` |
| 镜头 · Camera | 16 | 广角镜头 → `wide-angle shot`, 浅景深 → `shallow depth of field` |
| 风格 · Style | 19 | 水彩风格 → `watercolor style`, 厚涂 → `impasto`, 赛博朋克 → `cyberpunk` |
| 画质 · Quality | 16 | 高细节 → `highly detailed`, 杰作 → `masterpiece`, 电影感 → `cinematic` |
| 动作 · Action | 14 | 奔跑 → `running`, 弹吉他 → `playing guitar`, 拥抱 → `hugging` |
| 场景 · Scene | 16 | 窗边 → `at the window`, 雪山 → `snow mountain`, 图书馆 → `library` |
| 材质 · Material | 14 | 金属质感 → `metallic texture`, 磨砂玻璃 → `frosted glass` |
| 天气 · Weather | 14 | 晚霞 → `sunset glow`, 星空 → `starry sky`, 极光 → `aurora` |

- **Editable and deletable:** change any expression or tag, or delete an entry with inline confirmation. Deletions are permanent and are not re-added on restart.
- **Safe upgrades:** existing user entries win when a Chinese term already exists. Missing starter entries are merged in once using a `seed_version` marker.
- **Only insert:** clicking a term or `＋` inserts its expression at the caret. Existing text stays in place, commas are handled automatically, and the panel stays open for consecutive inserts.
- **Also a fixed-expression guide:** when translating into English, matching terms are sent to the model as preferred wording. Terms that do not occur in the source are not sent. Other target languages are left alone.

Need full prompt starters instead? Use **Templates** for whole prompts with names, categories, search, inline editing, replacement, and insertion. Prompt terms and templates stay intentionally separate.

## Bring your own API

All operations — **翻译**, **AI 修改**, and connection testing — use the provider selected in API Settings.

| Preset | Protocol | Default base URL | Default model | Key |
| --- | --- | --- | --- | --- |
| DeepSeek | OpenAI-compatible | `https://api.deepseek.com` | `deepseek-flash` | Required |
| OpenAI | OpenAI-compatible | `https://api.openai.com/v1` | `gpt-5.4-mini` | Required |
| Google Gemini | Native `generateContent` | `https://generativelanguage.googleapis.com/v1beta` | `gemini-3.8-flash` | Required |
| Anthropic Claude | Native Messages | `https://api.anthropic.com/v1` | `claude-haiku-5-5` | Required |
| Alibaba DashScope / Qwen | OpenAI-compatible | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` | Required |
| SiliconFlow | OpenAI-compatible | `https://api.siliconflow.cn/v1` | `deepseek-ai/DeepSeek-V3.2` | Required |
| Moonshot Kimi | OpenAI-compatible | `https://api.moonshot.cn/v1` | `kimi-k3.1-pro` | Required |
| Zhipu GLM | OpenAI-compatible | `https://open.bigmodel.cn/api/paas/v4` | `glm-4.7-flash` | Required |
| OpenRouter | OpenAI-compatible | `https://openrouter.ai/api/v1` | `openrouter/auto` | Required |
| Ollama | OpenAI-compatible | `http://127.0.0.1:11434/v1` | `qwen3:8b` | Optional |
| Custom service | OpenAI-compatible | Your endpoint | Your model | Optional |

Preset names are starting points checked in December 2026; every field is editable because providers regularly introduce and retire models. For Ollama, pull the model first (for example `ollama pull qwen3:8b`). Custom endpoints may be a base URL or a full `/chat/completions` URL.

## Privacy and local-first design

By default data is stored under the ComfyUI user directory:

```text
<ComfyUI user directory>/promptlingo/
├─ settings.json    # active provider, endpoints, models, timeout, default target, API keys
├─ templates.json   # user-saved prompt templates
└─ phrases.json     # starter + user prompt terms, custom labels, seed_version
```

- **Write-only API keys:** after saving, the page and `GET /promptlingo/settings` only receive `has_key` and a masked hint. Keys are never written into workflows, browser storage, or plugin logs.
- **Backend-only outbound requests:** prompts, instructions and matched terms go from the local Python backend directly to the provider you chose. Redirects are not followed automatically, so credentials cannot be forwarded to another host by a 3xx response.
- **Plain-text local secret storage:** the backend must restore the key for requests, so `settings.json` stores it as plain text with best-effort `0600` permissions. Protect your ComfyUI data directory and OS account.
- **Custom data location:** set `PROMPTLINGO_DATA_DIR` to relocate the folder. Configure credentials through the UI and keep `settings.json` out of version control and shared archives.
- **Use HTTPS in untrusted networks:** PromptLingo inherits ComfyUI's access boundary. Add authentication and TLS at your reverse proxy before exposing ComfyUI publicly.

## API surface

All routes live under `/promptlingo`:

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/bootstrap` | Load public settings, providers, templates, prompt terms and limits. |
| `GET`, `PUT` | `/settings` | Read sanitized settings or save the active provider/model/key/default target. |
| `POST` | `/translate` | Translate a prompt with the active provider. |
| `POST` | `/rewrite` | Rewrite a prompt from a natural-language edit instruction. |
| CRUD | `/templates`, `/templates/{id}` | Manage whole-prompt templates. |
| CRUD | `/phrases`, `/phrases/{id}` | Manage prompt terms and custom category labels. |

`/translate` accepts prompts up to 8,000 characters. `/rewrite` accepts prompts up to 8,000 characters and instructions up to 2,000 characters. Errors use `{ "ok": false, "error": { "code", "message" } }`. User-controlled text is rendered with `textContent`.

## Compatibility and quality

- Classic canvas nodes and Vue nodes (`Comfy.VueNodes.Enabled = true`)
- ComfyUI `0.42.1` / frontend `1.55.18` verified on Windows
- **44 Python tests** covering storage, seeding, migration, provider adapters, errors, routes and AI rewriting
- **10 JavaScript tests** covering prompt insertion, repeated comma chaining, search helpers and target contracts
- End-to-end browser checks for translation, Undo, AI rewriting, conflict handling, rate-limit errors, templates, insertion, custom categories, initial seeding, panel scrolling and settings flows

## Development

```bash
# Python tests (aiohttp is the only non-stdlib test dependency)
python -m unittest discover -s tests -t . -v

# JavaScript tests and syntax checks
npm test
npm run check
```

The tests use temporary directories and a local mock HTTP provider. They never call a paid API or touch real ComfyUI user data.

```text
promptlingo/
├─ providers.py    # provider presets
├─ prompts.py      # translation and AI rewrite instructions
├─ translator.py   # OpenAI-compatible / Anthropic / Gemini adapters
├─ seed_prompts.py # 210 starter terms in 14 categories
├─ store.py        # atomic local persistence and one-time seeding
├─ routes.py       # aiohttp routes
└─ errors.py
web/
├─ index.js        # ComfyUI extension entry
└─ lib/
   ├─ app.js        # button layout, translation, AI editor orchestration, popovers
   ├─ aiEdit.js     # AI instruction panel
   ├─ panel.js      # templates / prompt terms / API tab
   ├─ settings.js   # provider settings dialog
   └─ …
tests/              # Python and Node tests
docs/               # screenshots and banner assets
```

Contributions are welcome — open an issue with a concrete workflow or bug, or send a focused pull request. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## Support the project

If PromptLingo saves you a few minutes every time you write a prompt, **consider giving the repository a ⭐**. Stars help more ComfyUI users discover the project and make it easier to keep improving.

[⭐ Star ComfyUI-PromptLingo](https://github.com/infranous-oss/ComfyUI-PromptLingo/stargazers) · [🐛 Report an issue](https://github.com/infranous-oss/ComfyUI-PromptLingo/issues) · [💡 Request a feature](https://github.com/infranous-oss/ComfyUI-PromptLingo/issues/new/choose)

## License

[MIT](LICENSE) © 2026 PromptLingo contributors
