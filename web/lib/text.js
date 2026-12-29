/** Pure text helpers shared by the UI and Node unit tests. */

export function clampSelection(value, start, end) {
  const text = typeof value === "string" ? value : "";
  const max = text.length;
  let from = Number.isInteger(start) ? start : max;
  let to = Number.isInteger(end) ? end : from;
  from = Math.min(Math.max(from, 0), max);
  to = Math.min(Math.max(to, 0), max);
  if (to < from) [from, to] = [to, from];
  return { start: from, end: to };
}

/** Insert literal text (for example a saved template) over a selection. */
export function replaceSelection(value, start, end, insertion) {
  const text = typeof value === "string" ? value : "";
  const range = clampSelection(text, start, end);
  const insert = typeof insertion === "string" ? insertion : "";
  const next = text.slice(0, range.start) + insert + text.slice(range.end);
  return { value: next, caret: range.start + insert.length };
}

/**
 * Insert an English prompt term at the caret with light comma separation.
 * Empty input stays untouched apart from trimming; adjacent punctuation is respected.
 */
export function insertPhrase(value, start, end, insertion) {
  const text = typeof value === "string" ? value : "";
  const range = clampSelection(text, start, end);
  const term = (typeof insertion === "string" ? insertion : "").trim();
  if (!term) return { value: text, caret: range.start };
  const before = text.slice(0, range.start);
  const after = text.slice(range.end);
  const left = before && !/[\s,，、;；:：|/\\(（\[【{]$/.test(before) ? ", " : "";
  const right = after && !/^[\s,，、.。;；:：!?！？)）\]】}>|/\\]/.test(after) ? ", " : "";
  const next = before + left + term + right + after;
  return { value: next, caret: before.length + left.length + term.length + right.length };
}

export function normaliseQuery(query) {
  return String(query ?? "").trim().toLocaleLowerCase();
}

export function matchesFields(item, query, fields) {
  const needle = normaliseQuery(query);
  if (!needle) return true;
  return fields.some((field) => String(item?.[field] ?? "").toLocaleLowerCase().includes(needle));
}

export function filterTemplates(items, query) {
  return (Array.isArray(items) ? items : []).filter((item) => matchesFields(item, query, ["name", "category", "content"]));
}

export function filterPhrases(items, query) {
  return (Array.isArray(items) ? items : []).filter((item) => matchesFields(item, query, ["zh", "en", "category"]));
}

export function isHttpUrl(value) {
  try {
    const url = new URL(String(value).trim());
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}
