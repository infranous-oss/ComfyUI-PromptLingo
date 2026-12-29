# Security Policy

## Reporting a vulnerability

Please do not open a public issue containing API keys, credentials, private prompts, private endpoints or exploit details. Use GitHub's private vulnerability reporting for this repository when available, or contact the maintainer through their GitHub profile.

Include the affected version, a minimal reproduction and the impact. Allow time for a fix before public disclosure.

## Handling secrets

- PromptLingo stores API keys locally in `<ComfyUI user directory>/promptlingo/settings.json` because the Python backend must restore them for outbound requests. The file uses plain text with best-effort `0600` permissions.
- Public settings and browser state expose only whether a key exists and a masked hint.
- Backend requests do not automatically follow HTTP redirects, preventing credentials from being forwarded to another host by a 3xx response.
- Never paste real keys into bug reports, screenshots, workflows or shared data folders.

PromptLingo inherits ComfyUI's access boundary. If ComfyUI is reachable from an untrusted network, place it behind authenticated HTTPS.
