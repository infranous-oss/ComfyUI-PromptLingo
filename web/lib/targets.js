/** Translation destinations shown in the prompt popover. Keep codes in sync with promptlingo/prompts.py. */
export const TARGETS = Object.freeze([
  { code: "en_tags", label: "英文提示词", sub: "标签式 · SD / SDXL / Illustrious", glyph: "EN", tone: "violet" },
  { code: "en_natural", label: "英文提示词", sub: "自然语言 · Flux / Qwen-Image", glyph: "Aa", tone: "teal" },
  { code: "ja", label: "日本語", sub: "自然语言 · 画像 / 视频提示词", glyph: "日", tone: "rose" },
  { code: "ko", label: "한국어", sub: "자연어 · 이미지 / 영상", glyph: "한", tone: "sky" },
  { code: "zh", label: "简体中文", sub: "润色 / 回译 · 中文提示词", glyph: "中", tone: "amber" },
  { code: "fr", label: "Français", sub: "Langage naturel · image / vidéo", glyph: "FR", tone: "indigo" },
  { code: "de", label: "Deutsch", sub: "Natürlich · Bild / Video", glyph: "DE", tone: "emerald" },
  { code: "es", label: "Español", sub: "Lenguaje natural · imagen / vídeo", glyph: "ES", tone: "orange" },
  { code: "ru", label: "Русский", sub: "Естественный язык · изображение / видео", glyph: "RU", tone: "crimson" },
]);

export function findTarget(code) {
  return TARGETS.find((target) => target.code === code) || null;
}

export function targetDisplayName(spec) {
  if (!spec) return "所选语言";
  if (spec.code === "en_tags") return "英文提示词（标签式）";
  if (spec.code === "en_natural") return "英文提示词（自然语言）";
  return spec.label;
}
