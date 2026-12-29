/** Tiny DOM builders. User-controlled strings are always assigned with textContent. */

export function el(tag, className = "", text = undefined) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

export function button(className = "", text = "", attrs = {}) {
  const node = el("button", className, text);
  node.type = "button";
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "dataset") {
      for (const [dataKey, dataValue] of Object.entries(value)) {
        if (dataValue !== undefined && dataValue !== null) node.dataset[dataKey] = String(dataValue);
      }
    } else if (value === true) {
      node.setAttribute(key, "");
    } else {
      node.setAttribute(key, String(value));
    }
  }
  return node;
}

export function clear(node) {
  while (node && node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export function spinner(className = "") {
  return el("span", `pl-spinner ${className}`.trim());
}

export function focusKey(node) {
  return node?.dataset?.plFocus || "";
}
