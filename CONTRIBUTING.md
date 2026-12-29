# Contributing to PromptLingo

Thanks for helping make prompt work in ComfyUI faster and more pleasant. Bug reports, provider compatibility notes, documentation fixes, translations and focused pull requests are welcome.

## Reporting a bug

Open a GitHub issue with:

- Your ComfyUI version and `comfyui-frontend-package` version.
- Whether classic canvas or Vue nodes are enabled.
- Which provider preset you use (never include an API key or full private endpoint).
- Steps to reproduce, expected behavior and what happened instead.
- Relevant browser/ComfyUI log excerpts with secrets, prompts you want to keep private, and personal paths removed.

For visual issues, a screenshot is very helpful. For provider errors, include the HTTP status and safe error message, not request headers.

## Development setup

There is no build step. `web/index.js` is loaded directly by ComfyUI and `promptlingo/` is the Python backend.

```bash
python -m unittest discover -s tests -t . -v
npm test
npm run check
```

Python tests need `aiohttp` (already installed with ComfyUI) and Python 3.10+. JavaScript tests use Node 20+ and no npm dependencies.

For UI changes, load the repository through a ComfyUI `custom_nodes` directory, restart ComfyUI and check both classic canvas and Vue nodes when practical. Avoid committing real API keys, user data, `.dev` artifacts or generated `__pycache__` files.

## Pull requests

- Keep each pull request focused on one behavior or fix.
- Add or update a test when logic changes. Pure text/DOM behavior belongs in `tests/js` or the Python suites as appropriate.
- Keep API keys backend-only. Never log request headers, raw keys or unsanitized provider errors.
- Render user-controlled strings with `textContent`, never interpolated HTML.
- Include a screenshot or short recording for visible UI changes.
- Update the Chinese-first `README.md`; keep the secondary English translation `README.en.md` in sync when usage or terminology changes.
- Run the test commands above before pushing.

## Adding a provider preset

Add a `ProviderPreset` in `promptlingo/providers.py`. Existing protocols are `openai`, `anthropic` and `gemini`. If a provider needs a new wire format, add an adapter in `promptlingo/translator.py`, cover its request/response and error mapping in `tests/test_translator.py`, and avoid hard-coding model names as permanent—users can always edit them.

## Adding starter prompt terms

Edit `promptlingo/seed_prompts.py`. Each entry must be one term/phrase → one short expression, with a unique Chinese source and a category. Increase `DEFAULT_PROMPT_SEED_VERSION` only for a deliberate migration, and update the count/category tests and docs when changing the vocabulary.

By contributing, you agree that your contribution is licensed under the repository's [MIT License](LICENSE).
