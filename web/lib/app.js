import { PromptLingoApi } from "./api.js";
import { AiEditPanel } from "./aiEdit.js";
import { button, clear, el, spinner } from "./dom.js";
import { icon } from "./icons.js";
import { AssistantPanel } from "./panel.js";
import { SettingsDialog } from "./settings.js";
import { STYLES } from "./styles.js";
import { findTarget, targetDisplayName } from "./targets.js";
import { clampSelection } from "./text.js";

const DEFAULT_LIMITS = Object.freeze({
  translate_chars: 8000,
  templates: 500,
  phrases: 2000,
  template_name: 80,
  template_category: 30,
  template_content: 20000,
  phrase_zh: 100,
  phrase_en: 500,
  phrase_category: 30,
});

const SETTINGS_HINT_CODES = new Set(["auth_error", "invalid_endpoint", "invalid_request", "invalid_response", "insufficient_balance"]);

function injectStyles() {
  let style = document.getElementById("promptlingo-styles");
  if (!style) {
    style = document.createElement("style");
    style.id = "promptlingo-styles";
    style.dataset.promptlingo = "styles";
    document.head.append(style);
  }
  style.textContent = STYLES;
}

/** Coordinates ComfyUI integration, persistent data, prompt overlays and dialogs. */
export class PromptLingoApp {
  constructor(app, comfyApi) {
    this.app = app;
    this.fetchApi = (route, options) => comfyApi.fetchApi(route, options);
    this.api = new PromptLingoApi(this.fetchApi);
    this.listeners = new Map();
    this.settings = null;
    this.providers = [];
    this.templates = [];
    this.phrases = [];
    this.limits = { ...DEFAULT_LIMITS };
    this.version = "1.0.1";
    this.loaded = false;
    this.storeError = null;
    this.targets = new Map();
    this.targetsByUid = new Map();
    this.nextUid = 1;
    this.preferredUid = null;
    this.lastFocusedUid = null;
    this.popover = null;
    this.aiEditor = null;
    this.settingsDialog = null;
    this.conflictDialog = null;
    this.sidebarPanel = null;
    this.destroyed = false;
    this.frame = 0;
    this.dirty = true;
    this._raf = 0;
    this._onPointerDown = (event) => this.handleOutsidePointer(event);
    this._onKeyDown = (event) => this.handleKeyDown(event);
  }

  // ------------------------------------------------------------- lifecycle
  async start() {
    injectStyles();
    this.buildRoot();
    document.addEventListener("pointerdown", this._onPointerDown, true);
    document.addEventListener("keydown", this._onKeyDown, true);
    this.observer = new MutationObserver(() => { this.dirty = true; });
    this.observer.observe(document.body, { childList: true, subtree: true });
    this.tick = this.tick.bind(this);
    this._raf = requestAnimationFrame(this.tick);
    try {
      await this.refreshBootstrap();
    } catch (error) {
      this.storeError = error?.message || "无法加载 PromptLingo 后端。";
    }
    this.registerSidebar();
    return this;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    cancelAnimationFrame(this._raf);
    this.observer?.disconnect();
    document.removeEventListener("pointerdown", this._onPointerDown, true);
    document.removeEventListener("keydown", this._onKeyDown, true);
    this.closeSettings();
    this.closeConflict();
    this.closePopover();
    this.closeAiEditor(true);
    for (const state of [...this.targets.values()]) this.removeTarget(state, false);
    try { this.sidebarPanel?.dispose(); } catch { /* noop */ }
    if (this.sidebarRegistered) {
      try { this.app.extensionManager?.unregisterSidebarTab?.("promptlingo"); } catch { /* noop */ }
    }
    this.root?.remove();
    document.getElementById("promptlingo-styles")?.remove();
    this.listeners.clear();
  }

  buildRoot() {
    this.root = el("div");
    this.root.id = "promptlingo-root";
    this.root.dataset.promptlingo = "root";
    this.buttonLayer = el("div", "pl-layer");
    this.buttonLayer.dataset.promptlingo = "buttons";
    this.toastHost = el("div", "pl-toast-host");
    this.toastHost.setAttribute("aria-live", "polite");
    this.toastHost.setAttribute("aria-atomic", "false");
    this.root.append(this.buttonLayer, this.toastHost);
    document.body.append(this.root);
  }

  on(event, listener) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(listener);
    return () => this.listeners.get(event)?.delete(listener);
  }

  emit(event, payload) {
    for (const listener of [...(this.listeners.get(event) || [])]) {
      try { listener(payload); } catch (error) { console.error("[PromptLingo] UI listener failed", error); }
    }
  }

  // --------------------------------------------------------------- backend
  async refreshBootstrap() {
    const data = await this.api.bootstrap();
    this.version = data.version || this.version;
    this.settings = data.settings;
    this.providers = Array.isArray(data.providers) ? data.providers : [];
    this.templates = Array.isArray(data.templates) ? data.templates : [];
    this.phrases = Array.isArray(data.phrases) ? data.phrases : [];
    this.limits = { ...DEFAULT_LIMITS, ...(data.limits || {}) };
    this.loaded = true;
    this.storeError = null;
    this.emit("change", "settings");
    this.emit("change", "templates");
    this.emit("change", "phrases");
    return data;
  }

  getActiveProvider() {
    if (!this.settings) return null;
    return this.providers.find((provider) => provider.id === this.settings.active) || null;
  }

  applySettings(settings) {
    this.settings = settings;
    const spec = findTarget(this.getDefaultTargetCode());
    for (const state of this.targets.values()) {
      if (!state.busy) state.button.title = `翻译为${targetDisplayName(spec)}`;
      if (!state.aiBusy) state.aiButton.title = "用 AI 按要求修改当前提示词";
    }
    this.emit("change", "settings");
  }

  async createTemplate(payload) {
    const result = await this.api.createTemplate(payload);
    this.templates = [result.item, ...this.templates.filter((item) => item.id !== result.item.id)];
    this.emit("change", "templates");
    return result.item;
  }

  async updateTemplate(id, payload) {
    const result = await this.api.updateTemplate(id, payload);
    this.templates = [result.item, ...this.templates.filter((item) => item.id !== result.item.id)];
    this.emit("change", "templates");
    return result.item;
  }

  async deleteTemplate(id) {
    await this.api.deleteTemplate(id);
    this.templates = this.templates.filter((item) => item.id !== id);
    this.emit("change", "templates");
  }

  async createPhrase(payload) {
    const result = await this.api.createPhrase(payload);
    this.phrases = [result.item, ...this.phrases.filter((item) => item.id !== result.item.id)];
    this.emit("change", "phrases");
    return result.item;
  }

  async updatePhrase(id, payload) {
    const result = await this.api.updatePhrase(id, payload);
    this.phrases = [result.item, ...this.phrases.filter((item) => item.id !== result.item.id)];
    this.emit("change", "phrases");
    return result.item;
  }

  async deletePhrase(id) {
    await this.api.deletePhrase(id);
    this.phrases = this.phrases.filter((item) => item.id !== id);
    this.emit("change", "phrases");
  }

  // -------------------------------------------------------------- sidebar
  registerSidebar() {
    const manager = this.app.extensionManager;
    if (manager && typeof manager.registerSidebarTab === "function") {
      try {
        const registration = manager.registerSidebarTab({
          id: "promptlingo",
          icon: "icon-[lucide--menu]",
          title: "扩展",
          tooltip: "提示词扩展 · 模板、提示词、API 设置",
          type: "custom",
          render: (element) => this.mountSidebar(element),
        });
        if (registration && typeof registration.catch === "function") {
          registration.catch((error) => { console.warn("[PromptLingo] Sidebar registration failed", error); this.buildFallbackLauncher(); });
        }
        this.sidebarRegistered = true;
        return;
      } catch (error) {
        console.warn("[PromptLingo] Sidebar API unavailable, using a floating launcher instead", error);
      }
    }
    this.buildFallbackLauncher();
  }

  mountSidebar(element) {
    if (this.destroyed || !element) return;
    try { this.sidebarPanel?.dispose(); } catch { /* noop */ }
    clear(element);
    const host = el("div", "pl-sidebar-host");
    this.sidebarPanel = new AssistantPanel(this, { mode: "sidebar" });
    host.append(this.sidebarPanel.root);
    element.append(host);
    this.sidebarPanel.render();
  }

  buildFallbackLauncher() {
    if (this.fallbackLauncher?.isConnected) return;
    const launcher = button("pl-inline-btn pl-fallback-launcher", "", { title: "展开提示词扩展", "aria-label": "展开提示词扩展" });
    launcher.append(icon("menu", 15), el("span", "", "扩展"));
    launcher.style.transform = "translate3d(12px, calc(100vh - 48px), 0)";
    launcher.style.minWidth = "auto";
    launcher.style.padding = "0 10px";
    launcher.addEventListener("click", () => {
      const target = this.getPreferredTarget();
      if (target) this.openPopover(target);
      else this.openSettings();
    });
    this.buttonLayer.append(launcher);
    this.fallbackLauncher = launcher;
  }

  // ----------------------------------------------------------- prompt overlay
  tick() {
    if (this.destroyed) return;
    if (this.dirty || this.frame % 6 === 0) {
      this.dirty = false;
      this.discoverTargets();
    }
    this.positionButtons();
    this.positionPopover();
    this.positionAiEditor();
    this.frame += 1;
    this._raf = requestAnimationFrame(this.tick);
  }

  discoverTargets() {
    const seen = new Set();
    const textareas = document.querySelectorAll("textarea");
    for (const textarea of textareas) {
      if (this.root.contains(textarea)) continue;
      const existing = this.targets.get(textarea);
      if (existing) { seen.add(textarea); continue; }
      const description = this.describePrompt(textarea);
      if (!description) continue;
      seen.add(textarea);
      this.createTarget(textarea, description);
    }
    let removed = false;
    for (const state of [...this.targets.values()]) {
      if (!seen.has(state.el) || !state.el.isConnected) {
        this.removeTarget(state, true);
        removed = true;
      }
    }
    if (removed) this.emit("change", "targets");
  }

  describePrompt(textarea) {
    if (!(textarea instanceof HTMLTextAreaElement)) return null;
    if (textarea.disabled || textarea.readOnly) return null;
    const vueNode = textarea.closest("[data-node-id]");
    if (vueNode && !this.root.contains(vueNode)) {
      const id = vueNode.dataset.nodeId || "";
      let graphNode = null;
      try {
        graphNode = this.app.graph?.getNodeById?.(id) || (id !== "" && /^\d+$/.test(id) ? this.app.graph?.getNodeById?.(Number(id)) : null);
      } catch { /* labels fall back to the node id */ }
      const title = graphNode?.title || graphNode?.type || "提示词";
      return { label: id ? `${title} #${id}` : title, kind: "vue", graphNode };
    }
    // Classic canvas layout: multiline DOM widgets are exposed on the LiteGraph widget.
    let nodes = [];
    try { nodes = this.app.graph?._nodes || this.app.graph?.nodes || []; } catch { nodes = []; }
    for (const node of nodes) {
      const widgets = Array.isArray(node?.widgets) ? node.widgets : [];
      for (const widget of widgets) {
        if (widget?.element === textarea && textarea.isConnected) {
          const title = node.title || node.type || "提示词";
          return { label: `${title} #${node.id} · ${widget.name || "文本"}`, kind: "classic", graphNode: node, widget };
        }
      }
    }
    return null;
  }

  createTarget(textarea, description) {
    const uid = this.nextUid++;
    const originalPadding = textarea.style.getPropertyValue("padding-right");
    const originalPriority = textarea.style.getPropertyPriority("padding-right");
    const btn = button("pl-inline-btn pl-quick-translate", "", {
      title: "翻译当前提示词",
      "aria-label": `翻译：${description.label}`,
      dataset: { plRole: "translate-trigger" },
    });
    btn.append(el("span", "pl-inline-label", "翻译"));
    const aiBtn = button("pl-inline-btn pl-ai-trigger", "", {
      title: "用 AI 按要求修改当前提示词",
      "aria-label": `AI 修改：${description.label}`,
      "aria-haspopup": "dialog",
      "aria-expanded": "false",
      dataset: { plRole: "ai-edit-trigger" },
    });
    aiBtn.append(el("span", "pl-inline-label", "AI 修改"));
    const extBtn = button("pl-inline-btn pl-ext-trigger", "", {
      title: "展开扩展：模板、提示词、API 设置",
      "aria-label": `展开扩展：${description.label}`,
      "aria-haspopup": "dialog",
      "aria-expanded": "false",
      dataset: { plRole: "extension-trigger" },
    });
    extBtn.append(icon("menu", 16));
    const value = textarea.value;
    const state = {
      uid,
      el: textarea,
      button: btn,
      aiButton: aiBtn,
      extButton: extBtn,
      label: description.label,
      kind: description.kind,
      graphNode: description.graphNode || null,
      hadFocus: false,
      busy: false,
      aiBusy: false,
      selection: { start: value.length, end: value.length },
      originalPadding,
      originalPriority,
      listeners: [],
    };
    const keepSelection = (event) => {
      event.stopPropagation();
      if (event.pointerType === "mouse") event.preventDefault();
      this.rememberSelection(state);
    };
    for (const control of [btn, aiBtn, extBtn]) {
      control.addEventListener("pointerdown", keepSelection);
      control.addEventListener("mousedown", (event) => event.stopPropagation());
    }
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.oneClickTranslate(state);
    });
    aiBtn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.toggleAiEditor(state);
    });
    extBtn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.togglePopover(state);
    });
    textarea.style.setProperty("padding-right", "147px", "important");
    const onFocus = () => {
      state.hadFocus = true;
      this.lastFocusedUid = state.uid;
      this.preferredUid = state.uid;
      this.rememberSelection(state);
      this.emit("change", "targets");
    };
    const onSelection = () => { if (document.activeElement === textarea) this.rememberSelection(state); };
    const onInput = () => { if (document.activeElement === textarea) this.rememberSelection(state); };
    const bindings = [["focus", onFocus], ["keyup", onSelection], ["mouseup", onSelection], ["select", onSelection], ["click", onSelection], ["input", onInput]];
    for (const [name, handler] of bindings) {
      textarea.addEventListener(name, handler);
      state.listeners.push([name, handler]);
    }
    this.buttonLayer.append(btn, aiBtn, extBtn);
    this.targets.set(textarea, state);
    this.targetsByUid.set(uid, state);
    this.dirty = true;
    this.emit("change", "targets");
    return state;
  }

  removeTarget(state, notify = true) {
    for (const [name, handler] of state.listeners) state.el.removeEventListener(name, handler);
    state.listeners = [];
    try {
      if (state.originalPadding) state.el.style.setProperty("padding-right", state.originalPadding, state.originalPriority || "");
      else state.el.style.removeProperty("padding-right");
    } catch { /* element may be in teardown */ }
    state.button.remove();
    state.aiButton?.remove();
    state.extButton?.remove();
    this.targets.delete(state.el);
    this.targetsByUid.delete(state.uid);
    if (this.preferredUid === state.uid) this.preferredUid = null;
    if (this.lastFocusedUid === state.uid) this.lastFocusedUid = null;
    if (this.popover?.targetUid === state.uid) this.closePopover();
    if (this.aiEditor?.targetUid === state.uid) this.closeAiEditor(true);
    if (notify) this.emit("change", "targets");
  }

  positionButtons() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    for (const state of this.targets.values()) {
      const rect = state.el.getBoundingClientRect();
      const visible = state.el.isConnected && rect.width >= 70 && rect.height >= 24 && rect.right > 0 && rect.bottom > 0 && rect.left < width && rect.top < height;
      if (state.button.hidden === visible) {
        state.button.hidden = !visible;
        state.aiButton.hidden = !visible;
        state.extButton.hidden = !visible;
      }
      if (!visible) continue;
      const quickWidth = state.button.offsetWidth || 50;
      const aiWidth = state.aiButton.offsetWidth || 50;
      const extWidth = state.extButton.offsetWidth || 28;
      const extX = Math.round(rect.right - 8 - extWidth);
      const aiX = Math.round(extX - 3 - aiWidth);
      const quickX = Math.round(aiX - 3 - quickWidth);
      const y = Math.round(rect.top + 7);
      state.extButton.style.transform = `translate3d(${extX}px, ${y}px, 0)`;
      state.aiButton.style.transform = `translate3d(${aiX}px, ${y}px, 0)`;
      state.button.style.transform = `translate3d(${quickX}px, ${y}px, 0)`;
    }
    if (this.fallbackLauncher?.isConnected) {
      this.fallbackLauncher.style.transform = `translate3d(12px, ${Math.round(height - 48)}px, 0)`;
    }
  }

  rememberSelection(state) {
    const textarea = state.el;
    if (typeof textarea.selectionStart !== "number") return;
    // An unfocused textarea that was never edited reports caret 0. Keep the
    // initial end-of-text position in that case; once it has focus, trust DOM.
    if (document.activeElement !== textarea && !state.hadFocus) return;
    state.selection = clampSelection(textarea.value, textarea.selectionStart, textarea.selectionEnd);
  }

  getSelection(state) {
    if (!state) return { start: 0, end: 0 };
    if (document.activeElement === state.el) this.rememberSelection(state);
    return clampSelection(state.el.value, state.selection.start, state.selection.end);
  }

  getPromptTargets() {
    return [...this.targetsByUid.values()].filter((state) => this.isTargetAlive(state)).sort((a, b) => a.uid - b.uid);
  }

  getTargetByUid(uid) {
    const state = this.targetsByUid.get(uid);
    return this.isTargetAlive(state) ? state : null;
  }

  isTargetAlive(state) {
    return Boolean(state && state.el && state.el.isConnected && this.targets.get(state.el) === state);
  }

  getPreferredTarget() {
    const preferred = this.getTargetByUid(this.preferredUid);
    if (preferred) return preferred;
    const focused = this.getTargetByUid(this.lastFocusedUid);
    if (focused) return focused;
    return this.getPromptTargets()[0] || null;
  }

  setPreferredTarget(uid) {
    if (this.getTargetByUid(uid)) {
      this.preferredUid = uid;
      this.emit("change", "targets");
    }
  }

  // ------------------------------------------------------- prompt popover
  togglePopover(state) {
    if (this.aiEditor?.panel?.busy) return;
    if (this.popover?.targetUid === state.uid) this.closePopover();
    else this.openPopover(state);
  }

  openPopover(state) {
    if (!this.isTargetAlive(state) || this.settingsDialog || this.conflictDialog || state.busy || state.aiBusy || this.aiEditor?.panel?.busy) return;
    this.closeAiEditor(true);
    this.closePopover();
    this.preferredUid = state.uid;
    state.extButton?.setAttribute("aria-expanded", "true");
    const panel = new AssistantPanel(this, { mode: "popup", targetUid: state.uid });
    this.popover = { targetUid: state.uid, panel };
    // Append first so layout can be measured, then render and position it.
    this.root.append(panel.root);
    panel.render();
    this.positionPopover(true);
  }

  closePopover() {
    if (!this.popover) return;
    const current = this.popover;
    this.popover = null;
    this.targetsByUid.get(current.targetUid)?.extButton?.setAttribute("aria-expanded", "false");
    try { current.panel.dispose(); } catch { /* noop */ }
  }

  positionPopover(initial = false) {
    if (!this.popover) return;
    const state = this.getTargetByUid(this.popover.targetUid);
    if (!state) { this.closePopover(); return; }
    const rect = state.el.getBoundingClientRect();
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (rect.width < 1 || rect.height < 1 || rect.bottom <= 0 || rect.top >= height || rect.right <= 0 || rect.left >= width) {
      this.closePopover();
      return;
    }
    const panel = this.popover.panel.root;
    const margin = 12;
    const gap = 8;
    const buttonRect = state.extButton.getBoundingClientRect();
    const anchorRight = buttonRect.width ? buttonRect.right : rect.right - 8;
    const anchorBottom = buttonRect.height ? buttonRect.bottom : rect.top + 33;
    // Fit the menu to the side of the clicked input that has more room. Measure
    // from the existing constrained layout without temporarily removing the
    // cap: removing it on every animation frame resets the list's scrollTop.
    const body = panel.querySelector(".pl-body");
    const naturalWidth = panel.offsetWidth;
    const naturalHeight = body ? panel.offsetHeight - body.clientHeight + body.scrollHeight : panel.offsetHeight;
    if (!naturalWidth || !naturalHeight) return;
    const left = Math.round(Math.min(Math.max(margin, anchorRight - naturalWidth), Math.max(margin, width - naturalWidth - margin)));
    const safeTop = Math.min(104, Math.max(margin, Math.round(height * 0.3)));
    const belowTop = anchorBottom + gap;
    const belowSpace = Math.max(120, height - margin - belowTop);
    const aboveBottom = rect.top - gap;
    const aboveSpace = Math.max(120, aboveBottom - safeTop);
    const placeBelow = belowSpace >= aboveSpace;
    const availableHeight = placeBelow ? belowSpace : aboveSpace;
    const usedHeight = Math.max(120, Math.min(Math.ceil(naturalHeight), availableHeight));
    const top = placeBelow ? Math.round(Math.min(belowTop, height - margin - usedHeight)) : Math.round(Math.max(safeTop, aboveBottom - usedHeight));
    const maxHeight = `${availableHeight}px`;
    if (panel.style.maxHeight !== maxHeight) panel.style.maxHeight = maxHeight;
    if (initial) panel.style.transform = "none";
    const leftPx = `${left}px`;
    const topPx = `${top}px`;
    if (panel.style.left !== leftPx) panel.style.left = leftPx;
    if (panel.style.top !== topPx) panel.style.top = topPx;
  }

  // ------------------------------------------------------------ AI editor
  toggleAiEditor(state) {
    if (this.aiEditor?.targetUid === state.uid) this.closeAiEditor();
    else this.openAiEditor(state);
  }

  openAiEditor(state) {
    if (!this.isTargetAlive(state) || this.settingsDialog || this.conflictDialog || state.busy || state.aiBusy || this.aiEditor?.panel?.busy) return;
    this.closePopover();
    this.closeAiEditor(true);
    this.preferredUid = state.uid;
    state.aiButton?.setAttribute("aria-expanded", "true");
    const panel = new AiEditPanel(this, state);
    this.aiEditor = { targetUid: state.uid, panel };
    this.root.append(panel.root);
    panel.render("ai-instruction");
    this.positionAiEditor(true);
  }

  closeAiEditor(force = false) {
    if (!this.aiEditor) return;
    if (!force && this.aiEditor.panel.busy) return;
    const current = this.aiEditor;
    this.aiEditor = null;
    this.targetsByUid.get(current.targetUid)?.aiButton?.setAttribute("aria-expanded", "false");
    try { current.panel.dispose(); } catch { /* noop */ }
  }

  positionAiEditor(initial = false) {
    if (!this.aiEditor) return;
    const state = this.getTargetByUid(this.aiEditor.targetUid);
    if (!state) { this.closeAiEditor(true); return; }
    const rect = state.el.getBoundingClientRect();
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (rect.width < 1 || rect.height < 1 || rect.bottom <= 0 || rect.top >= height || rect.right <= 0 || rect.left >= width) {
      this.closeAiEditor(true);
      return;
    }
    const panel = this.aiEditor.panel.root;
    const margin = 12;
    const gap = 8;
    const buttonRect = state.aiButton.getBoundingClientRect();
    const anchorRight = buttonRect.width ? buttonRect.right : rect.right - 8;
    const anchorBottom = buttonRect.height ? buttonRect.bottom : rect.top + 33;
    const body = panel.querySelector(".pl-ai-body");
    const naturalWidth = panel.offsetWidth;
    const naturalHeight = body ? panel.offsetHeight - body.clientHeight + body.scrollHeight : panel.offsetHeight;
    if (!naturalWidth || !naturalHeight) return;
    const left = Math.round(Math.min(Math.max(margin, anchorRight - naturalWidth), Math.max(margin, width - naturalWidth - margin)));
    const safeTop = Math.min(104, Math.max(margin, Math.round(height * 0.3)));
    const belowTop = anchorBottom + gap;
    const belowSpace = Math.max(120, height - margin - belowTop);
    const aboveBottom = rect.top - gap;
    const aboveSpace = Math.max(120, aboveBottom - safeTop);
    const placeBelow = belowSpace >= aboveSpace;
    const availableHeight = placeBelow ? belowSpace : aboveSpace;
    const usedHeight = Math.max(120, Math.min(Math.ceil(naturalHeight), availableHeight));
    const top = placeBelow ? Math.round(Math.min(belowTop, height - margin - usedHeight)) : Math.round(Math.max(safeTop, aboveBottom - usedHeight));
    const maxHeight = `${availableHeight}px`;
    if (panel.style.maxHeight !== maxHeight) panel.style.maxHeight = maxHeight;
    if (initial) panel.style.transform = "none";
    const leftPx = `${left}px`;
    const topPx = `${top}px`;
    if (panel.style.left !== leftPx) panel.style.left = leftPx;
    if (panel.style.top !== topPx) panel.style.top = topPx;
  }

  handleOutsidePointer(event) {
    if ((!this.popover && !this.aiEditor) || this.settingsDialog) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (this.popover?.panel.root.contains(target) || this.aiEditor?.panel.root.contains(target)) return;
    if (target.closest(".pl-inline-btn")) return;
    this.closePopover();
    if (this.aiEditor && !this.aiEditor.panel.busy) this.closeAiEditor();
  }

  handleKeyDown(event) {
    if (event.key !== "Escape") return;
    if (this.settingsDialog) {
      // The settings dialog handles Escape itself when it has focus; this is a
      // fallback for focus that somehow left the modal.
      if (!this.settingsDialog.root.contains(document.activeElement)) {
        event.preventDefault();
        this.settingsDialog.requestClose();
      }
      return;
    }
    if (this.conflictDialog) {
      event.preventDefault();
      this.closeConflict();
      return;
    }
    if (this.aiEditor) {
      if (this.aiEditor.panel.busy) return;
      event.preventDefault();
      this.closeAiEditor();
      return;
    }
    if (this.popover) {
      event.preventDefault();
      this.closePopover();
    }
  }

  // ---------------------------------------------------- translation & edits
  getDefaultTargetCode() {
    const code = this.settings?.default_target;
    return findTarget(code) ? code : "en_tags";
  }

  setButtonBusy(state, busy) {
    const btn = state.button;
    btn.disabled = busy;
    btn.classList.toggle("is-loading", busy);
    btn.setAttribute("aria-busy", busy ? "true" : "false");
    btn.replaceChildren(...(busy ? [spinner()] : []), el("span", "pl-inline-label", busy ? "译中" : "翻译"));
    const spec = findTarget(this.getDefaultTargetCode());
    btn.title = busy ? "正在翻译，请稍候…" : `翻译为${targetDisplayName(spec)}`;
  }

  async oneClickTranslate(state) {
    if (!this.isTargetAlive(state) || state.busy || state.aiBusy) return;
    this.closePopover();
    this.closeAiEditor();
    const original = state.el.value;
    if (!original.trim()) {
      this.showToast("请先在提示词输入框中输入需要翻译的内容。", { type: "info", duration: 3600 });
      return;
    }
    const targetCode = this.getDefaultTargetCode();
    const spec = findTarget(targetCode);
    let result;
    try {
      result = await this.translateFor(state, targetCode);
    } catch (error) {
      const code = error?.code || "unknown_error";
      const message = error?.message || "翻译失败，请稍后重试。";
      if (code === "not_configured") {
        this.showToast(message, { type: "error", duration: 6500 });
        this.openSettings();
        return;
      }
      if (SETTINGS_HINT_CODES.has(code)) {
        this.showToast(message, { type: "error", duration: 7500, actionLabel: "去设置", actionIcon: "settings", onAction: () => this.openSettings() });
      } else {
        this.showToast(message, { type: "error", duration: 7500, actionLabel: "重试", actionIcon: "refresh", onAction: () => this.oneClickTranslate(state) });
      }
      return;
    }
    if (!this.isTargetAlive(state)) return;
    if (state.el.value === original) {
      const changed = this.commitPrompt(state, result.translation, { message: `已翻译为${targetDisplayName(spec)}并替换输入框内容` });
      if (!changed) this.showToast("翻译完成，输入内容没有变化。", { type: "success", duration: 3200 });
    } else {
      this.showConflictDialog(state, result, spec);
    }
  }

  async translateFor(state, targetCode) {
    if (!this.isTargetAlive(state)) {
      const error = new Error("提示词输入框已不可用，请重新选择。");
      error.code = "no_target";
      throw error;
    }
    if (state.busy || state.aiBusy) {
      const error = new Error("这个输入框正在翻译，请稍候。");
      error.code = "busy";
      throw error;
    }
    state.busy = true;
    if (state.aiButton) state.aiButton.disabled = true;
    this.setButtonBusy(state, true);
    try {
      return await this.api.translate(state.el.value, targetCode);
    } finally {
      state.busy = false;
      if (state.button.isConnected) this.setButtonBusy(state, false);
      if (state.aiButton?.isConnected) state.aiButton.disabled = Boolean(state.aiBusy);
    }
  }

  setAiButtonBusy(state, busy) {
    const btn = state.aiButton;
    if (!btn) return;
    btn.disabled = busy;
    btn.classList.toggle("is-loading", busy);
    btn.setAttribute("aria-busy", busy ? "true" : "false");
    btn.replaceChildren(...(busy ? [spinner()] : []), el("span", "pl-inline-label", busy ? "AI中" : "AI 修改"));
    btn.title = busy ? "AI 正在按要求修改，请稍候…" : "用 AI 按要求修改当前提示词";
  }

  async rewriteFor(state, original, instruction) {
    if (!this.isTargetAlive(state)) {
      const error = new Error("提示词输入框已不可用，请重新选择。");
      error.code = "no_target";
      throw error;
    }
    if (state.busy || state.aiBusy) {
      const error = new Error("这个输入框正在处理另一个请求，请稍候。");
      error.code = "busy";
      throw error;
    }
    state.aiBusy = true;
    if (state.button) state.button.disabled = true;
    this.setAiButtonBusy(state, true);
    try {
      return await this.api.rewrite(original, instruction);
    } finally {
      state.aiBusy = false;
      if (state.button?.isConnected) state.button.disabled = Boolean(state.busy);
      if (state.aiButton?.isConnected) this.setAiButtonBusy(state, false);
    }
  }

  setPromptValue(textarea, value) {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
    if (descriptor?.set) descriptor.set.call(textarea, value);
    else textarea.value = value;
    // Vue Nodes listens for native input events; classic DOM widgets do too.
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  }

  commitPrompt(state, newValue, { message = "已更新提示词。", selection = null, focus = false, duration = 8000 } = {}) {
    if (!this.isTargetAlive(state)) return false;
    const textarea = state.el;
    const before = textarea.value;
    const caret = selection === null || selection === undefined ? newValue.length : clampSelection(newValue, selection, selection).start;
    if (before === newValue) {
      state.selection = { start: caret, end: caret };
      if (focus) this.focusTarget(state, caret);
      return false;
    }
    this.setPromptValue(textarea, newValue);
    const after = textarea.value;
    state.selection = { start: caret, end: caret };
    try { textarea.setSelectionRange(caret, caret); } catch { /* noop */ }
    if (focus) this.focusTarget(state, caret);
    const snapshot = { el: textarea, before, after };
    this.showToast(message, {
      type: "success",
      actionLabel: "撤销",
      onAction: () => this.undoSnapshot(snapshot),
      duration,
    });
    return true;
  }

  focusTarget(state, caret) {
    if (!this.isTargetAlive(state)) return;
    state.hadFocus = true;
    this.preferredUid = state.uid;
    this.lastFocusedUid = state.uid;
    try {
      state.el.focus({ preventScroll: true });
      state.el.setSelectionRange(caret, caret);
    } catch { /* noop */ }
  }

  undoSnapshot(snapshot) {
    const state = this.targets.get(snapshot.el);
    if (!state || !state.el.isConnected) {
      this.showToast("原输入框已关闭，无法撤销这次修改。", { type: "error" });
      return;
    }
    if (state.el.value !== snapshot.after) {
      this.showToast("输入框内容在这之后又发生了变化，无法撤销这次修改。", { type: "error", duration: 5000 });
      return;
    }
    this.setPromptValue(state.el, snapshot.before);
    const caret = snapshot.before.length;
    state.selection = { start: caret, end: caret };
    try { state.el.setSelectionRange(caret, caret); } catch { /* noop */ }
    this.showToast("已撤销，恢复之前的内容。", { type: "success", duration: 3000 });
  }

  // ------------------------------------------------------ conflict dialog
  showConflictDialog(state, result, spec, options = {}) {
    if (this.destroyed) return;
    this.closeConflict();
    this.closePopover();
    const label = options.label || targetDisplayName(spec);
    const previewHeading = options.previewHeading || "译文预览 · 是否替换当前内容由你决定";
    const copyLabel = options.copyLabel || "复制译文";
    const discardLabel = options.discardLabel || "放弃译文";
    const backdrop = el("div", "pl-modal-backdrop");
    backdrop.dataset.promptlingo = "conflict";
    const modal = el("div", "pl-modal pl-conflict-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "pl-conflict-title");
    const head = el("div", "pl-modal-head");
    const mark = el("div", "pl-brandmark");
    mark.append(icon("alertCircle", 19));
    const heading = el("div", "pl-modal-heading");
    const title = el("h2", "pl-modal-title", options.title || "翻译完成，但输入框已变化");
    title.id = "pl-conflict-title";
    heading.append(title, el("p", "pl-modal-subtitle", `${label} · 为保护你刚输入的内容，结果没有自动覆盖。`));
    const close = button("pl-icon-btn", "", { "aria-label": `关闭并${discardLabel}`, title: "关闭" });
    close.append(icon("x", 18));
    close.addEventListener("click", () => this.closeConflict());
    head.append(mark, heading, close);

    const body = el("div", "pl-conflict-body");
    const card = el("div", "pl-result-card");
    const resultHead = el("div", "pl-result-head");
    resultHead.append(icon("alertCircle", 16), el("span", "", previewHeading));
    const preview = el("div", "pl-result-preview", result.translation);
    preview.setAttribute("aria-label", options.previewAria || "翻译结果");
    const actions = el("div", "pl-result-actions");
    const replace = button("pl-btn pl-btn--primary pl-btn--sm", "替换当前内容", { dataset: { plAction: "conflict-replace" } });
    replace.prepend(icon("check", 14));
    replace.addEventListener("click", () => {
      const current = this.getTargetByUid(state.uid);
      if (!current) {
        this.closeConflict();
        this.showToast(options.missingToast || "原提示词输入框已关闭，译文未写入。", { type: "error" });
        return;
      }
      this.closeConflict();
      const changed = this.commitPrompt(current, result.translation, { message: options.commitMessage || `已使用${targetDisplayName(spec)}译文替换当前内容` });
      if (!changed) this.showToast(options.sameToast || "当前内容已经与译文相同。", { type: "info", duration: 3200 });
    });
    const copy = button("pl-btn pl-btn--sm", copyLabel, { dataset: { plAction: "conflict-copy" } });
    copy.prepend(icon("copy", 13));
    copy.addEventListener("click", async () => {
      if (await this.copyText(result.translation)) this.showToast(options.copyToast || "已复制译文。", { type: "success", duration: 3000 });
      else this.showToast("复制失败，请手动选择结果文本复制。", { type: "error" });
    });
    const discard = button("pl-btn pl-btn--ghost pl-btn--sm", discardLabel, { dataset: { plAction: "conflict-discard" } });
    discard.addEventListener("click", () => this.closeConflict());
    actions.append(replace, copy, discard);
    card.append(resultHead, preview, actions);
    body.append(card);
    modal.append(head, body);
    backdrop.append(modal);
    backdrop.addEventListener("mousedown", (event) => { if (event.target === backdrop) this.closeConflict(); });
    this.conflictDialog = { root: backdrop, targetUid: state.uid };
    this.root.append(backdrop);
    this.root.classList.add("pl-modal-open");
    try { replace.focus({ preventScroll: true }); } catch { /* noop */ }
  }

  closeConflict() {
    if (!this.conflictDialog) return;
    const dialog = this.conflictDialog;
    this.conflictDialog = null;
    try { dialog.root.remove(); } catch { /* noop */ }
    if (!this.settingsDialog) this.root?.classList.remove("pl-modal-open");
  }

  // ------------------------------------------------------------- settings
  openSettings() {
    if (!this.loaded) {
      if (this._retryingBootstrap) return;
      this._retryingBootstrap = this.refreshBootstrap()
        .catch((error) => { this.showToast(error?.message || "无法加载 PromptLingo 后端，请重启 ComfyUI 并刷新页面。", { type: "error" }); })
        .finally(() => { this._retryingBootstrap = null; if (this.loaded && !this.settingsDialog) this.openSettings(); });
      return;
    }
    if (this.settingsDialog) return;
    this.closeConflict();
    this.closePopover();
    this.settingsDialog = new SettingsDialog(this);
    this.root.append(this.settingsDialog.root);
    this.root.classList.add("pl-modal-open");
    this.settingsDialog.focusInitial();
  }

  closeSettings() {
    if (!this.settingsDialog) return;
    const dialog = this.settingsDialog;
    this.settingsDialog = null;
    try { dialog.dispose(); } catch { /* noop */ }
    if (!this.conflictDialog) this.root?.classList.remove("pl-modal-open");
  }

  // ---------------------------------------------------------------- toasts
  showToast(message, { type = "info", actionLabel = "", actionIcon = "", onAction = null, duration = 4800 } = {}) {
    if (this.destroyed) return null;
    const toast = el("div", `pl-toast pl-toast--${type}`);
    toast.setAttribute("role", type === "error" ? "alert" : "status");
    toast.append(icon(type === "success" ? "check" : type === "error" ? "alertCircle" : "info", 17));
    toast.append(el("span", "pl-toast-message", message));
    let timer = null;
    let remaining = duration;
    let started = 0;
    let removed = false;
    const removeNow = () => {
      if (removed) return;
      removed = true;
      clearTimeout(timer);
      toast.remove();
    };
    const dismiss = () => {
      if (removed) return;
      clearTimeout(timer);
      toast.classList.add("pl-toast--leaving");
      setTimeout(removeNow, 170);
    };
    const arm = () => {
      if (!remaining || remaining <= 0) return;
      started = Date.now();
      timer = setTimeout(dismiss, remaining);
    };
    if (actionLabel && typeof onAction === "function") {
      const action = button("pl-toast-action", actionLabel);
      if (actionIcon) action.prepend(icon(actionIcon, 13));
      else if (actionLabel === "撤销") action.prepend(icon("undo", 13));
      action.addEventListener("click", () => {
        clearTimeout(timer);
        removeNow();
        try { onAction(); } catch (error) { console.error("[PromptLingo] Toast action failed", error); }
      });
      toast.append(action);
    }
    const close = button("pl-icon-btn pl-toast-close", "", { "aria-label": "关闭提示", title: "关闭" });
    close.append(icon("x", 14));
    close.addEventListener("click", dismiss);
    toast.append(close);
    toast.addEventListener("mouseenter", () => {
      if (removed || !timer) return;
      clearTimeout(timer);
      timer = null;
      remaining = Math.max(1200, remaining - (Date.now() - started));
    });
    toast.addEventListener("mouseleave", () => { if (!removed && !timer) arm(); });
    // Keep one focused feedback bar: an older “撤销” must not sit next to a
    // newer change that has already made its snapshot stale.
    clear(this.toastHost);
    this.toastHost.append(toast);
    arm();
    return { dismiss, element: toast };
  }

  async copyText(text) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch { /* fall back below */ }
    try {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.setAttribute("readonly", "");
      helper.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;";
      document.body.append(helper);
      helper.select();
      const ok = document.execCommand("copy");
      helper.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
