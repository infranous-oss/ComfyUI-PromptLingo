# Changelog

All notable changes to PromptLingo are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and releases use semantic versioning.

## [1.0.1] - 2026-12-29

### Changed

- Chinese is now the primary documentation language, with the English guide kept as a secondary translation.
- Rebuilt README and Registry banners around two core benefits with a zoomed-in product crop.
- Registry listing now uses a Chinese display name, Chinese description and Chinese search keywords so users can discover it with terms such as `提示词翻译`, `中文提示词`, `AI改写` and `提示词词库`.
- Trimmed development-only Git metadata from the Registry archive.

## [1.0.0] - 2026-12-28

### Added

- One-click prompt translation directly on classic canvas and Vue prompt inputs, with nine configurable default targets.
- `AI 修改`: instruction-driven complete prompt rewriting with `Ctrl + Enter`, inline validation, loading state, Undo and conflict protection.
- Native-feeling extension menu with Templates, prompt terms and API Settings.
- 210 starter prompt terms across 14 categories, stored as editable/deletable user data with one-time seeding and safe legacy-user merge.
- 11 API provider presets across OpenAI-compatible, Anthropic Messages and Gemini `generateContent` protocols.
- Backend-only API key storage, masked public settings, redirect refusal, sanitized provider errors and atomic JSON persistence.
- Template CRUD with replace/insert, prompt-term insert-only behavior with chained comma insertion, custom category labels and search/filtering.
- Bilingual README, real interface screenshots, CI workflow and community templates.

### Fixed

- Long prompt-term lists no longer jump back to the top while the floating panel is open.
- Consecutive inserts keep the extension menu open and advance the caret after each expression.
- Edits made while translation or AI rewriting is in flight are preserved through a conflict confirmation dialog.
