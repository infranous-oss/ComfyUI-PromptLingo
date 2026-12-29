import { button, clear, el, spinner } from "./dom.js";
import { icon } from "./icons.js";
import { filterPhrases, filterTemplates, insertPhrase, replaceSelection } from "./text.js";
import { TARGETS, findTarget } from "./targets.js";

const SETTINGS_ERROR_CODES = new Set([
  "not_configured", "auth_error", "invalid_model", "invalid_endpoint", "invalid_request",
  "invalid_response", "upstream_error", "network_error", "insufficient_balance", "rate_limited",
]);

const PROVIDER_SHORT_NAMES = Object.freeze({
  deepseek: "DeepSeek",
  openai: "OpenAI",
  gemini: "Gemini",
  anthropic: "Claude",
  dashscope: "通义千问",
  siliconflow: "硅基流动",
  moonshot: "Kimi",
  zhipu: "智谱 GLM",
  openrouter: "OpenRouter",
  ollama: "Ollama",
  custom: "自定义 API",
});

function targetDisplayName(spec) {
  if (!spec) return "所选语言";
  if (spec.code === "en_tags") return "英文提示词（标签式）";
  if (spec.code === "en_natural") return "英文提示词（自然语言）";
  return spec.label;
}

function formatNumber(value) {
  const n = Number(value) || 0;
  return n.toLocaleString("zh-CN");
}

/** The popover and the sidebar use the same stateful assistant panel. */
export class AssistantPanel {
  constructor(app, { mode = "popup", targetUid = null } = {}) {
    this.app = app;
    this.mode = mode;
    this.targetUid = targetUid;
    this.disposed = false;
    this.state = {
      tab: "templates",
    };
    this.templateQuery = "";
    this.templateForm = null;
    this.templateError = null;
    this.phraseQuery = "";
    this.phraseCategory = "all";
    this.phraseForm = null;
    this.phraseError = null;
    this.confirmDelete = null;
    this._busyKind = null;
    this.root = el("section", `pl-panel ${mode === "popup" ? "pl-popover" : "pl-panel--sidebar"}`);
    this.root.dataset.promptlingo = "panel";
    this.root.dataset.plMode = mode;
    this.root.tabIndex = -1;
    this.root.setAttribute("role", mode === "popup" ? "dialog" : "region");
    this.root.setAttribute("aria-label", "PromptLingo 提示词扩展");
    this.unsubscribers = [app.on("change", (kind) => this.onAppChange(kind))];
  }

  dispose() {
    this.disposed = true;
    for (const off of this.unsubscribers) {
      try { off(); } catch { /* noop */ }
    }
    this.unsubscribers = [];
    this.root.remove();
  }

  onAppChange(kind) {
    if (this.disposed) return;
    if (kind === "settings") {
      if (this.providerSlot?.isConnected) {
        this.providerSlot.replaceChildren(this.buildProviderChip());
      }
    } else if (kind === "targets") {
      if (this.mode === "sidebar") this.refreshTargetBar();
    } else if (kind === "templates" && this.state.tab === "templates" && this._busyKind !== "templates") {
      this.render();
    } else if (kind === "phrases" && this.state.tab === "phrases" && this._busyKind !== "phrases") {
      this.render();
    }
  }

  getTarget() {
    if (this.mode === "popup") return this.app.getTargetByUid(this.targetUid);
    return this.app.getPreferredTarget();
  }

  render(focusAfter = "") {
    if (this.disposed) return;
    const active = document.activeElement;
    let restoreKey = focusAfter;
    let selection = null;
    if (!restoreKey && active && this.root.contains(active)) {
      restoreKey = active.dataset?.plFocus || "";
      if (typeof active.selectionStart === "number") selection = [active.selectionStart, active.selectionEnd];
    }
    const oldBody = this.root.querySelector(".pl-body");
    const oldScroll = oldBody ? oldBody.scrollTop : 0;

    this.providerSlot = el("div", "pl-provider-slot pl-icon-inline");
    this.providerSlot.append(this.buildProviderChip());
    const header = el("header", "pl-header");
    const mark = el("div", "pl-brandmark");
    mark.append(icon("languages", 19, 2));
    const brand = el("div", "pl-brand-copy");
    brand.append(el("div", "pl-brand-name", "PromptLingo"), el("div", "pl-brand-sub", "提示词扩展"));
    const gear = button("pl-icon-btn pl-settings-btn", "", { "aria-label": "API 服务设置", title: "API 服务设置" });
    gear.append(icon("settings", 17));
    gear.addEventListener("click", () => this.app.openSettings());
    header.append(mark, brand, el("div", "pl-header-spacer"), this.providerSlot, gear);

    const tabs = el("div", "pl-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "提示词扩展栏目");
    const tabDefs = [
      { id: "templates", label: "模板", icon: "layoutTemplate", count: this.app.templates.length },
      { id: "phrases", label: "提示词", icon: "bookOpen", count: this.app.phrases.length },
      { id: "api-settings", label: "API 设置", icon: "settings", action: "settings" },
    ];
    for (const def of tabDefs) {
      const selected = this.state.tab === def.id;
      const tab = button("pl-tab", "", { role: "tab", "aria-selected": selected ? "true" : "false", dataset: { plTab: def.action === "settings" ? "api" : def.id } });
      tab.append(icon(def.icon, 15), el("span", "", def.label));
      if (def.count) tab.append(el("span", "pl-tab-badge", def.count > 999 ? "999+" : String(def.count)));
      tab.addEventListener("click", () => {
        if (def.action === "settings") {
          this.app.openSettings();
          return;
        }
        if (this.state.tab === def.id) return;
        this.state.tab = def.id;
        this.confirmDelete = null;
        this.render();
      });
      tabs.append(tab);
    }

    const body = el("div", "pl-body");
    body.setAttribute("role", "tabpanel");
    if (this.state.tab === "templates") this.buildTemplates(body);
    else this.buildPhrases(body);

    clear(this.root).append(header, tabs);
    if (this.mode === "sidebar") {
      this.targetbarSlot = this.buildTargetBar();
      this.root.append(this.targetbarSlot);
    } else {
      this.targetbarSlot = null;
    }
    this.root.append(body);
    this.bodyEl = body;
    body.scrollTop = oldScroll;

    if (restoreKey) {
      const focusEl = [...this.root.querySelectorAll("[data-pl-focus]")].find((node) => node.dataset.plFocus === restoreKey);
      if (focusEl) {
        try {
          focusEl.focus({ preventScroll: true });
          if (selection && typeof focusEl.setSelectionRange === "function") focusEl.setSelectionRange(selection[0], selection[1]);
        } catch { /* focus is best-effort */ }
      }
    }
  }

  buildProviderChip() {
    const provider = this.app.getActiveProvider();
    const settings = this.app.settings;
    const profile = provider && settings ? settings.profiles?.[provider.id] : null;
    const ready = Boolean(provider && profile && (!provider.requires_key || profile.has_key) && profile.base_url && profile.model);
    const chip = button("pl-provider-chip", "", { title: ready ? `当前翻译服务：${provider.name} · 点击更换服务或密钥` : "尚未完成 API 配置 · 点击设置" });
    const dot = el("span", `pl-status-dot${ready ? "" : " is-warn"}`);
    const text = el("span", "", ready ? PROVIDER_SHORT_NAMES[provider.id] || provider.name : "配置 API");
    chip.append(dot, text);
    chip.addEventListener("click", () => this.app.openSettings());
    return chip;
  }

  // ----------------------------------------------------------- sidebar target
  buildTargetBar() {
    const slot = el("div", "pl-targetbar-slot");
    this.fillTargetBar(slot);
    return slot;
  }

  refreshTargetBar() {
    if (this.mode !== "sidebar" || !this.targetbarSlot?.isConnected) return;
    clear(this.targetbarSlot);
    this.fillTargetBar(this.targetbarSlot);
  }

  fillTargetBar(slot) {
    const bar = el("div", "pl-targetbar");
    bar.append(icon("messageSquare", 14));
    const targets = this.app.getPromptTargets();
    if (!targets.length) {
      bar.append(el("span", "pl-targetbar-empty", "未检测到可操作的提示词输入框"));
      slot.append(bar);
      return;
    }
    bar.append(el("span", "pl-targetbar-label", "操作对象"));
    const select = el("select", "pl-target-select");
    select.setAttribute("aria-label", "选择要写入的提示词输入框");
    const current = this.getTarget();
    for (const target of targets) {
      const option = el("option", "", target.label);
      option.value = String(target.uid);
      select.append(option);
    }
    if (current) select.value = String(current.uid);
    select.addEventListener("change", () => {
      this.app.setPreferredTarget(Number(select.value));
      select.blur();
    });
    bar.append(select);
    slot.append(bar);
  }

  // --------------------------------------------------------------- translate
  buildTranslate(body) {
    const target = this.getTarget();
    if (this.state.conflict) {
      this.buildConflict(body, this.state.conflict);
      return;
    }
    if (this.state.pending) {
      const spec = findTarget(this.state.pending.code);
      const provider = this.app.getActiveProvider();
      const profile = provider ? this.app.settings?.profiles?.[provider.id] : null;
      const box = el("div", "pl-progress");
      box.setAttribute("role", "status");
      box.setAttribute("aria-live", "polite");
      const copy = el("div");
      copy.append(el("strong", "", `正在翻译为${targetDisplayName(spec)}`));
      copy.append(el("span", "", `${provider?.name || "翻译服务"}${profile?.model ? ` · ${profile.model}` : ""} 正在处理，请稍候…`));
      box.append(spinner("pl-spinner--lg"), copy);
      body.append(box);
      const note = el("div", "pl-footnote");
      note.append(icon("info", 13), el("span", "", "翻译完成后会自动替换输入框，也可以随时撤销。"));
      body.append(note);
      return;
    }

    const head = el("div", "pl-section-head");
    head.append(el("h3", "pl-section-title", "选择翻译目标"), el("span", "pl-char-count", `${formatNumber(target?.el.value.length)} 字符`));
    body.append(head, el("p", "pl-lede", "点击一种目标语言，由已配置的 API 翻译并直接替换当前提示词。"));

    if (!target && this.mode === "sidebar") {
      const hint = el("div", "pl-banner pl-banner--info");
      hint.append(icon("info", 16));
      const text = el("div", "pl-banner-content", "请先在工作流中打开一个带文本输入框的提示词节点。你仍然可以在「模板」和「提示词」中管理内容。");
      hint.append(text);
      body.append(hint);
    }
    if (this.state.error) body.append(this.buildTranslateError(this.state.error));

    const grid = el("div", "pl-targets");
    for (const spec of TARGETS) {
      const card = button(`pl-target pl-tone-${spec.tone}`, "", { title: `翻译为${targetDisplayName(spec)}`, dataset: { plTarget: spec.code } });
      card.disabled = !target;
      const glyph = el("span", "pl-target-glyph", spec.glyph);
      const copy = el("span", "pl-target-copy");
      copy.append(el("span", "pl-target-label", spec.label), el("span", "pl-target-sub", spec.sub));
      card.append(glyph, copy);
      card.addEventListener("click", () => this.handleTranslate(spec));
      grid.append(card);
    }
    body.append(grid);

    const note = el("div", "pl-footnote");
    note.append(icon("sparkles", 13));
    const count = this.app.phrases.length;
    const glossaryTip = count ? `已保存的 ${count} 条提示词会在翻译成英文时作为固定表达；` : "";
    note.append(el("span", "", `${glossaryTip}译文会替换输入框，可在提示条中撤销。`));
    body.append(note);
  }

  buildTranslateError(error) {
    const banner = el("div", "pl-banner pl-banner--error");
    banner.setAttribute("role", "alert");
    banner.append(icon("alertCircle", 17));
    const content = el("div", "pl-banner-content");
    content.append(el("div", "", error.message || "翻译失败，请稍后重试。"));
    const actions = el("div", "pl-banner-actions");
    if (SETTINGS_ERROR_CODES.has(error.code)) {
      const settingsBtn = button("pl-btn pl-btn--soft pl-btn--sm", "API 设置");
      settingsBtn.prepend(icon("settings", 13));
      settingsBtn.addEventListener("click", () => this.app.openSettings());
      actions.append(settingsBtn);
    }
    if (this.state.lastTarget && error.code !== "not_configured" && error.code !== "no_target") {
      const retry = button("pl-btn pl-btn--primary pl-btn--sm", "重试");
      retry.prepend(icon("refresh", 13));
      retry.addEventListener("click", () => {
        const spec = findTarget(this.state.lastTarget);
        if (spec) this.handleTranslate(spec);
      });
      actions.append(retry);
    }
    if (actions.childElementCount) content.append(actions);
    banner.append(content);
    return banner;
  }

  buildConflict(body, conflict) {
    const card = el("div", "pl-result-card");
    const head = el("div", "pl-result-head");
    head.append(icon("alertCircle", 16), el("span", "", "输入框在翻译期间发生了变化"));
    card.append(head, el("p", "pl-lede", "为避免覆盖你刚输入的内容，译文没有自动写入。请确认下面的结果："));
    const preview = el("div", "pl-result-preview", conflict.translation);
    preview.setAttribute("aria-label", "翻译结果");
    const actions = el("div", "pl-result-actions");
    const apply = button("pl-btn pl-btn--primary pl-btn--sm", "替换当前内容");
    apply.prepend(icon("check", 14));
    apply.addEventListener("click", () => this.applyConflict());
    const copy = button("pl-btn pl-btn--sm", "复制译文");
    copy.prepend(icon("copy", 13));
    copy.addEventListener("click", async () => {
      if (await this.app.copyText(conflict.translation)) this.app.showToast("已复制译文。", { type: "success", duration: 3000 });
      else this.app.showToast("复制失败，请手动选择结果文本复制。", { type: "error" });
    });
    const discard = button("pl-btn pl-btn--ghost pl-btn--sm", "放弃译文");
    discard.addEventListener("click", () => { this.state.conflict = null; this.render(); });
    actions.append(apply, copy, discard);
    card.append(preview, actions);
    body.append(card);
  }

  applyConflict() {
    const conflict = this.state.conflict;
    const target = this.getTarget();
    if (!conflict || !target) {
      this.state.conflict = null;
      this.app.showToast("目标输入框已不可用，译文未写入。", { type: "error" });
      if (this.disposed) return;
      this.render();
      return;
    }
    this.app.commitPrompt(target, conflict.translation, { message: `已使用${targetDisplayName(findTarget(conflict.targetCode))}译文替换当前内容` });
    this.state.conflict = null;
    if (this.mode === "popup") this.app.closePopover();
    else this.render();
  }

  async handleTranslate(spec) {
    const target = this.getTarget();
    if (!target) {
      this.state.error = { code: "no_target", message: "没有找到可操作的提示词输入框，请先打开并选中一个提示词节点。" };
      this.render();
      return;
    }
    const original = target.el.value;
    if (!original.trim()) {
      this.state.error = { code: "empty_text", message: "请先在提示词输入框中输入需要翻译的内容。" };
      this.state.lastTarget = spec.code;
      this.render();
      return;
    }
    this.state.error = null;
    this.state.conflict = null;
    this.state.pending = { code: spec.code };
    this.state.lastTarget = spec.code;
    if (!this.disposed) this.render();
    let result;
    try {
      result = await this.app.translateFor(target, spec.code);
    } catch (error) {
      if (this.disposed) {
        this.app.showToast(error?.message || "翻译失败，请稍后重试。", { type: "error" });
        return;
      }
      this.state.pending = null;
      this.state.error = { code: error?.code || "unknown_error", message: error?.message || "翻译失败，请稍后重试。" };
      this.render();
      return;
    }
    if (this.disposed) {
      // The popover may be closed while the request is in flight. The explicit
      // target selection is still honoured if the prompt itself was not edited.
      if (this.app.isTargetAlive(target) && target.el.value === original) {
        this.app.commitPrompt(target, result.translation, { message: `已翻译为${targetDisplayName(spec)}并替换输入框内容` });
      } else {
        this.app.showToast("翻译已完成，但输入框内容已变化，未自动覆盖。", { type: "info" });
      }
      return;
    }
    this.state.pending = null;
    if (!this.app.isTargetAlive(target)) {
      this.state.error = { code: "no_target", message: "提示词输入框在翻译期间已被关闭，译文未写入。" };
      this.render();
      return;
    }
    if (target.el.value === original) {
      const changed = this.app.commitPrompt(target, result.translation, { message: `已翻译为${targetDisplayName(spec)}并替换输入框内容` });
      if (!changed) this.app.showToast("翻译完成，输入内容没有变化。", { type: "success", duration: 3200 });
      if (this.mode === "popup") this.app.closePopover();
      else this.render();
    } else {
      this.state.conflict = { targetUid: target.uid, targetCode: spec.code, translation: result.translation, original };
      this.render();
    }
  }

  // --------------------------------------------------------------- templates
  buildTemplates(body) {
    const toolbar = el("div", "pl-toolbar");
    const search = el("label", "pl-search");
    search.append(icon("search", 15));
    const searchInput = el("input", "pl-input");
    searchInput.type = "search";
    searchInput.placeholder = "搜索模板名称、内容或分类";
    searchInput.value = this.templateQuery;
    searchInput.autocomplete = "off";
    searchInput.spellcheck = false;
    searchInput.dataset.plFocus = "template-search";
    searchInput.setAttribute("aria-label", "搜索提示词模板");
    searchInput.addEventListener("input", () => {
      this.templateQuery = searchInput.value;
      this.refreshTemplateList();
    });
    search.append(searchInput);
    const saveCurrent = button("pl-btn pl-btn--primary", "保存当前");
    saveCurrent.prepend(icon("plus", 15));
    saveCurrent.title = "把当前提示词保存为模板";
    saveCurrent.addEventListener("click", () => this.beginSaveTemplate());
    toolbar.append(search, saveCurrent);
    body.append(toolbar);

    if (this.templateForm) body.append(this.buildTemplateForm());
    else if (this.templateError) {
      const error = el("div", "pl-form-error", this.templateError);
      error.style.marginTop = "10px";
      body.append(error);
    }
    this.templateListEl = el("div", "pl-list");
    this.fillTemplateList(this.templateListEl);
    body.append(this.templateListEl);
  }

  beginSaveTemplate() {
    const target = this.getTarget();
    const content = target?.el.value || "";
    if (!content.trim()) {
      this.app.showToast("当前没有可保存的提示词内容，请先输入提示词。", { type: "error" });
      return;
    }
    this.templateForm = { mode: "create", id: null, name: "", category: "", content };
    this.templateError = null;
    this.confirmDelete = null;
    this.render("template-name");
  }

  beginEditTemplate(item) {
    this.templateForm = { mode: "edit", id: item.id, name: item.name, category: item.category || "", content: item.content };
    this.templateError = null;
    this.confirmDelete = null;
    this.render("template-name");
  }

  buildTemplateForm() {
    const formState = this.templateForm;
    const editing = formState.mode === "edit";
    const form = el("form", `pl-form-card${editing ? " is-editing" : ""}`);
    form.noValidate = true;
    const title = el("div", "pl-form-title");
    title.append(icon(editing ? "edit" : "layoutTemplate", 14), el("span", "", editing ? "编辑提示词模板" : "保存当前提示词为模板"));
    form.append(title);

    const grid = el("div", "pl-form-grid");
    const nameField = el("label", "pl-field-inline");
    nameField.append(el("span", "", "模板名称"));
    const nameInput = el("input", "pl-input");
    nameInput.type = "text";
    nameInput.value = formState.name;
    nameInput.placeholder = "例如：电影感人像";
    nameInput.maxLength = this.app.limits.template_name || 80;
    nameInput.autocomplete = "off";
    nameInput.dataset.plFocus = "template-name";
    nameField.append(nameInput);
    const categoryField = el("label", "pl-field-inline");
    categoryField.append(el("span", "", "分类（可选）"));
    const categoryInput = el("input", "pl-input");
    categoryInput.type = "text";
    categoryInput.value = formState.category;
    categoryInput.placeholder = "例如：人像、风景";
    categoryInput.maxLength = this.app.limits.template_category || 30;
    categoryInput.autocomplete = "off";
    categoryInput.dataset.plFocus = "template-category";
    categoryField.append(categoryInput);
    grid.append(nameField, categoryField);

    const contentField = el("label", "pl-field-inline");
    contentField.append(el("span", "", "提示词内容（可继续编辑）"));
    const contentInput = el("textarea", "pl-textarea");
    contentInput.value = formState.content;
    contentInput.rows = 5;
    contentInput.maxLength = this.app.limits.template_content || 20000;
    contentInput.spellcheck = false;
    contentInput.dataset.plFocus = "template-content";
    contentField.append(contentInput);
    form.append(grid, contentField);
    if (this.templateError) {
      const error = el("div", "pl-form-error", this.templateError);
      error.setAttribute("role", "alert");
      form.append(error);
    }
    const actions = el("div", "pl-form-actions");
    const cancel = button("pl-btn pl-btn--ghost pl-btn--sm", "取消");
    cancel.disabled = this._busyKind === "templates";
    cancel.addEventListener("click", () => { this.templateForm = null; this.templateError = null; this.render(); });
    const submit = button("pl-btn pl-btn--primary pl-btn--sm", this._busyKind === "templates" ? "正在保存…" : editing ? "保存修改" : "保存模板");
    submit.type = "submit";
    submit.disabled = this._busyKind === "templates";
    if (!editing) submit.prepend(icon("check", 14));
    actions.append(cancel, submit);
    form.append(actions);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (this._busyKind === "templates") return;
      const draft = { mode: editing ? "edit" : "create", id: formState.id, name: nameInput.value, category: categoryInput.value, content: contentInput.value };
      const name = draft.name.trim();
      const category = draft.category.trim();
      if (!name) { this.templateForm = draft; this.templateError = "请填写模板名称。"; this.render("template-name"); return; }
      if (!draft.content.trim()) { this.templateForm = draft; this.templateError = "提示词内容不能为空。"; this.render("template-content"); return; }
      this.templateForm = draft;
      this.templateError = null;
      this._busyKind = "templates";
      this.render();
      try {
        if (editing) await this.app.updateTemplate(draft.id, { name, category, content: draft.content });
        else await this.app.createTemplate({ name, category, content: draft.content });
        this.templateForm = null;
        this.templateError = null;
        this._busyKind = null;
        this.render();
        this.app.showToast(editing ? `已更新模板「${name}」。` : `已保存模板「${name}」。`, { type: "success", duration: 3800 });
      } catch (error) {
        this._busyKind = null;
        this.templateError = error?.message || "保存模板失败，请稍后重试。";
        this.render();
      }
    });
    return form;
  }

  refreshTemplateList() {
    if (!this.templateListEl?.isConnected) return;
    clear(this.templateListEl);
    this.fillTemplateList(this.templateListEl);
  }

  fillTemplateList(container) {
    const all = this.app.templates;
    const items = filterTemplates(all, this.templateQuery);
    if (!items.length) {
      const empty = el("div", "pl-empty");
      const iconWrap = el("div", "pl-empty-icon");
      iconWrap.append(icon(all.length ? "search" : "layoutTemplate", 20));
      empty.append(iconWrap);
      if (!all.length) {
        empty.append(el("h4", "pl-empty-title", "还没有提示词模板"), el("p", "pl-empty-text", "在提示词输入框里写好中文或英文提示词，然后点击「保存当前」，以后就能一键复用。"));
      } else {
        empty.append(el("h4", "pl-empty-title", "没有匹配的模板"), el("p", "pl-empty-text", `没有找到与「${this.templateQuery.trim()}」相关的模板，试试更短的关键词。`));
      }
      container.append(empty);
      return;
    }
    for (const item of items) {
      const card = el("article", "pl-card pl-template-card");
      card.dataset.templateId = item.id;
      const head = el("div", "pl-card-head");
      head.append(el("h4", "pl-card-title", item.name));
      if (item.category) head.append(el("span", "pl-category", item.category));
      const preview = el("div", "pl-card-preview", item.content);
      const foot = el("div", "pl-card-foot");
      foot.append(el("span", "pl-card-meta", `${formatNumber(item.content.length)} 字符`));
      const apply = button("pl-btn pl-btn--primary pl-btn--sm", "应用");
      apply.dataset.plAction = "apply-template";
      apply.title = "用此模板替换当前输入框内容";
      apply.addEventListener("click", () => this.applyTemplate(item, "replace"));
      const insert = button("pl-btn pl-btn--sm", "插入");
      insert.prepend(icon("plus", 13));
      insert.title = "在光标位置插入模板内容";
      insert.addEventListener("click", () => this.applyTemplate(item, "insert"));
      foot.append(apply, insert);
      const edit = button("pl-icon-btn", "", { title: "编辑模板", "aria-label": `编辑模板 ${item.name}` });
      edit.append(icon("edit", 14));
      edit.addEventListener("click", () => this.beginEditTemplate(item));
      foot.append(edit);
      const confirming = this.confirmDelete?.kind === "template" && this.confirmDelete.id === item.id;
      if (confirming) {
        const confirm = button("pl-btn pl-btn--danger pl-btn--sm", "确认删除");
        confirm.addEventListener("click", () => this.deleteTemplate(item));
        const cancel = button("pl-btn pl-btn--ghost pl-btn--sm", "取消");
        cancel.addEventListener("click", () => { this.confirmDelete = null; this.render(); });
        foot.append(confirm, cancel);
      } else {
        const del = button("pl-icon-btn is-danger", "", { title: "删除模板", "aria-label": `删除模板 ${item.name}` });
        del.append(icon("trash", 14));
        del.addEventListener("click", () => { this.confirmDelete = { kind: "template", id: item.id }; this.render(); });
        foot.append(del);
      }
      card.append(head, preview, foot);
      container.append(card);
    }
  }

  applyTemplate(item, mode) {
    const target = this.getTarget();
    if (!target) {
      this.app.showToast("没有可写入的提示词输入框，请先打开一个提示词节点。", { type: "error" });
      return;
    }
    let changed;
    if (mode === "replace") {
      changed = this.app.commitPrompt(target, item.content, { message: `已应用模板「${item.name}」并替换输入框内容` });
    } else {
      const range = this.app.getSelection(target);
      const result = replaceSelection(target.el.value, range.start, range.end, item.content);
      changed = this.app.commitPrompt(target, result.value, { message: `已插入模板「${item.name}」`, selection: result.caret, focus: true });
    }
    if (!changed) this.app.showToast("输入内容没有变化。", { type: "info", duration: 2800 });
    // Applying a template replaces the whole prompt, so that action finishes
    // the editing session. Inserting keeps the menu open for another insert.
    if (this.mode === "popup" && mode === "replace") {
      this.app.closePopover();
      return;
    }
    this.confirmDelete = null;
    this.templateError = null;
    this.render();
  }

  async deleteTemplate(item) {
    if (this._busyKind) return;
    this._busyKind = "templates";
    try {
      await this.app.deleteTemplate(item.id);
      this._busyKind = null;
      this.confirmDelete = null;
      if (this.templateForm?.id === item.id) { this.templateForm = null; this.templateError = null; }
      this.render();
      this.app.showToast(`已删除模板「${item.name}」。`, { type: "success", duration: 3200 });
    } catch (error) {
      this._busyKind = null;
      this.render();
      this.app.showToast(error?.message || "删除模板失败，请稍后重试。", { type: "error" });
    }
  }

  // ------------------------------------------------------- user prompts
  getPhraseCategories() {
    const categories = new Map();
    for (const item of this.app.phrases) {
      const label = String(item.category || "").trim();
      if (!label) continue;
      const key = label.toLocaleLowerCase();
      const found = categories.get(key);
      if (found) found.count += 1;
      else categories.set(key, { label, count: 1 });
    }
    return [...categories.values()].sort((a, b) => a.label.localeCompare(b.label, "zh-CN"));
  }

  buildPhrases(body) {
    body.append(el("p", "pl-phrase-intro", "每条保存一个词或短语和它对应的表达。分类标签由你自己填写；点击词条只会把对应表达插入输入框。"));
    body.append(this.buildPhraseForm());

    const all = this.app.phrases;
    const categories = this.getPhraseCategories();
    const uncategorized = all.filter((item) => !String(item.category || "").trim()).length;
    const categoryExists = this.phraseCategory === "all"
      || (this.phraseCategory === "__uncategorized__" && uncategorized > 0)
      || categories.some((category) => category.label === this.phraseCategory);
    if (!categoryExists) this.phraseCategory = "all";

    const toolbar = el("div", "pl-toolbar pl-toolbar--spaced");
    const search = el("label", "pl-search");
    search.append(icon("search", 15));
    const input = el("input", "pl-input");
    input.type = "search";
    input.placeholder = "搜索词、表达或分类标签";
    input.value = this.phraseQuery;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.dataset.plFocus = "phrase-search";
    input.setAttribute("aria-label", "搜索提示词");
    input.addEventListener("input", () => {
      this.phraseQuery = input.value;
      this.refreshPhraseList();
    });
    search.append(input);
    this.phraseCountEl = el("span", "pl-toolbar-note");
    toolbar.append(search, this.phraseCountEl);
    body.append(toolbar);

    if (all.length) {
      const chips = el("div", "pl-category-chips");
      chips.setAttribute("role", "group");
      chips.setAttribute("aria-label", "我的提示词分类标签");
      const options = [{ id: "all", label: "全部", count: all.length }];
      for (const category of categories) options.push({ id: category.label, label: category.label, count: category.count });
      if (uncategorized) options.push({ id: "__uncategorized__", label: "未分类", count: uncategorized });
      for (const option of options) {
        const active = this.phraseCategory === option.id;
        const chip = button(`pl-category-chip${active ? " is-active" : ""}`, "", { "aria-pressed": active ? "true" : "false", dataset: { plCategory: option.id } });
        chip.append(el("span", "", option.label), el("span", "pl-category-count", String(option.count)));
        chip.addEventListener("click", () => {
          if (this.phraseCategory === option.id) return;
          this.phraseCategory = option.id;
          this.render();
          if (this.bodyEl) this.bodyEl.scrollTop = 0;
        });
        chips.append(chip);
      }
      body.append(chips);
    }

    this.phraseListEl = el("div", "pl-list");
    this.fillPhraseList(this.phraseListEl);
    body.append(this.phraseListEl);
  }

  buildPhraseForm() {
    const editing = Boolean(this.phraseForm && this.phraseForm.mode === "edit");
    const draft = this.phraseForm || { mode: "create", id: null, zh: "", en: "", category: "" };
    const form = el("form", `pl-phrase-form${editing ? " is-editing" : ""}`);
    form.noValidate = true;
    if (editing) {
      const title = el("div", "pl-form-title");
      title.append(icon("edit", 13), el("span", "", "编辑提示词"));
      form.append(title);
    }
    const grid = el("div", "pl-form-grid");
    const zhField = el("label", "pl-field-inline");
    zhField.append(el("span", "", "词 / 短语"));
    const zhInput = el("input", "pl-input");
    zhInput.type = "text";
    zhInput.value = draft.zh;
    zhInput.placeholder = "例如：橘猫";
    zhInput.maxLength = this.app.limits.phrase_zh || 100;
    zhInput.autocomplete = "off";
    zhInput.dataset.plFocus = "phrase-zh";
    zhField.append(zhInput);
    const enField = el("label", "pl-field-inline");
    enField.append(el("span", "", "对应表达"));
    const enInput = el("input", "pl-input");
    enInput.type = "text";
    enInput.value = draft.en;
    enInput.placeholder = "例如：orange cat";
    enInput.maxLength = this.app.limits.phrase_en || 500;
    enInput.autocomplete = "off";
    enInput.spellcheck = false;
    enInput.dataset.plFocus = "phrase-en";
    enField.append(enInput);
    grid.append(zhField, enField);
    form.append(grid);

    if (this.phraseError) {
      const error = el("div", "pl-form-error", this.phraseError);
      error.setAttribute("role", "alert");
      form.append(error);
    }
    const bottom = el("div", "pl-phrase-bottom");
    const categoryInput = el("input", "pl-input");
    categoryInput.type = "text";
    categoryInput.value = draft.category || "";
    categoryInput.placeholder = "分类标签（自己填写，可留空）";
    categoryInput.maxLength = this.app.limits.phrase_category || 30;
    categoryInput.autocomplete = "off";
    categoryInput.dataset.plFocus = "phrase-category";
    categoryInput.setAttribute("aria-label", "自定义分类标签（可选）");
    bottom.append(categoryInput);
    if (editing) {
      const cancel = button("pl-btn pl-btn--ghost pl-btn--sm", "取消");
      cancel.disabled = this._busyKind === "phrases";
      cancel.addEventListener("click", () => { this.phraseForm = null; this.phraseError = null; this.render(); });
      bottom.append(cancel);
    }
    const submit = button("pl-btn pl-btn--primary pl-btn--sm", this._busyKind === "phrases" ? "正在保存…" : editing ? "保存修改" : "添加提示词");
    submit.type = "submit";
    submit.disabled = this._busyKind === "phrases";
    if (!editing) submit.prepend(icon("plus", 14));
    bottom.append(submit);
    form.append(bottom);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (this._busyKind === "phrases") return;
      const next = { mode: editing ? "edit" : "create", id: draft.id, zh: zhInput.value, en: enInput.value, category: categoryInput.value };
      if (!next.zh.trim()) { this.phraseForm = next; this.phraseError = "请填写一个词或短语。"; this.render("phrase-zh"); return; }
      if (!next.en.trim()) { this.phraseForm = next; this.phraseError = "请填写对应的表达。"; this.render("phrase-en"); return; }
      this.phraseForm = next;
      this.phraseError = null;
      this._busyKind = "phrases";
      this.render();
      try {
        const payload = { zh: next.zh, en: next.en, category: next.category };
        if (editing) await this.app.updatePhrase(next.id, payload);
        else await this.app.createPhrase(payload);
        this.phraseForm = null;
        this.phraseError = null;
        this.phraseCategory = "all";
        this.confirmDelete = null;
        this._busyKind = null;
        this.render();
        this.app.showToast(editing ? `已更新提示词「${next.zh.trim()}」。` : `已添加提示词「${next.zh.trim()}」。`, { type: "success", duration: 3400 });
      } catch (error) {
        this._busyKind = null;
        this.phraseError = error?.message || "保存提示词失败，请稍后重试。";
        this.render();
      }
    });
    return form;
  }

  refreshPhraseList() {
    if (!this.phraseListEl?.isConnected) return;
    clear(this.phraseListEl);
    this.fillPhraseList(this.phraseListEl);
  }

  fillPhraseList(container) {
    const all = this.app.phrases;
    let items = filterPhrases(all, this.phraseQuery);
    if (this.phraseCategory === "__uncategorized__") items = items.filter((item) => !String(item.category || "").trim());
    else if (this.phraseCategory !== "all") items = items.filter((item) => String(item.category || "") === this.phraseCategory);
    const filtered = Boolean(this.phraseQuery.trim()) || this.phraseCategory !== "all";
    if (this.phraseCountEl) this.phraseCountEl.textContent = filtered ? `${items.length} / ${all.length} 条` : `${all.length} 条`;
    if (!items.length) {
      const empty = el("div", "pl-empty");
      const iconWrap = el("div", "pl-empty-icon");
      iconWrap.append(icon(all.length ? "search" : "bookOpen", 20));
      empty.append(iconWrap);
      if (!all.length) {
        empty.append(el("h4", "pl-empty-title", "还没有提示词"), el("p", "pl-empty-text", "每条只保存一个词或短语和它对应的表达，分类标签也由你自己填写。点击词条只会把对应表达插入输入框。"));
      } else {
        empty.append(el("h4", "pl-empty-title", "没有匹配的提示词"), el("p", "pl-empty-text", "当前搜索或分类标签下没有词条，换个关键词或选择其他分类看看。"));
      }
      container.append(empty);
      return;
    }
    for (const item of items) {
      const card = el("div", "pl-phrase-card");
      card.dataset.phraseId = item.id;
      const main = button("pl-phrase-main", "", { title: `点击插入：${item.en}`, "aria-label": `插入表达 ${item.en}` });
      const pair = el("span", "pl-phrase-pair");
      pair.append(el("span", "pl-phrase-zh", item.zh), el("span", "pl-phrase-arrow"));
      pair.lastChild.append(icon("arrowRight", 12));
      pair.append(el("span", "pl-phrase-en", item.en));
      main.append(pair);
      if (item.category) main.append(el("span", "pl-category", item.category));
      main.addEventListener("click", () => this.insertPhraseItem(item));
      card.append(main);
      const actions = el("div", "pl-phrase-actions");
      const confirming = this.confirmDelete?.kind === "phrase" && this.confirmDelete.id === item.id;
      if (confirming) {
        actions.append(el("span", "pl-confirm-label", "删除？"));
        const confirm = button("pl-btn pl-btn--danger pl-btn--sm", "确认");
        confirm.addEventListener("click", () => this.deletePhrase(item));
        const cancel = button("pl-icon-btn", "", { title: "取消删除", "aria-label": "取消删除" });
        cancel.append(icon("x", 14));
        cancel.addEventListener("click", () => { this.confirmDelete = null; this.render(); });
        actions.append(confirm, cancel);
      } else {
        const add = button("pl-icon-btn", "", { title: `插入「${item.en}」到提示词输入框`, "aria-label": `插入 ${item.en}` });
        add.append(icon("plus", 15));
        add.addEventListener("click", () => this.insertPhraseItem(item));
        const edit = button("pl-icon-btn", "", { title: "编辑提示词", "aria-label": `编辑提示词 ${item.zh}` });
        edit.append(icon("edit", 14));
        edit.addEventListener("click", () => this.beginEditPhrase(item));
        const del = button("pl-icon-btn is-danger", "", { title: "删除提示词", "aria-label": `删除提示词 ${item.zh}` });
        del.append(icon("trash", 14));
        del.addEventListener("click", () => { this.confirmDelete = { kind: "phrase", id: item.id }; this.render(); });
        actions.append(add, edit, del);
      }
      card.append(actions);
      container.append(card);
    }
  }

  beginEditPhrase(item) {
    this.phraseForm = { mode: "edit", id: item.id, zh: item.zh, en: item.en, category: item.category || "" };
    this.phraseError = null;
    this.confirmDelete = null;
    this.render("phrase-zh");
  }

  insertPhraseItem(item) {
    const target = this.getTarget();
    if (!target) {
      this.app.showToast("没有可写入的提示词输入框，请先打开一个提示词节点。", { type: "error" });
      return;
    }
    const range = this.app.getSelection(target);
    const result = insertPhrase(target.el.value, range.start, range.end, item.en);
    const changed = this.app.commitPrompt(target, result.value, { message: `已插入表达「${item.en}」`, selection: result.caret, focus: true });
    if (!changed) this.app.showToast("输入内容没有变化。", { type: "info", duration: 2600 });
    // Keep the extension menu open and the caret after the inserted term so
    // the user can click several entries in a row.
    this.confirmDelete = null;
    this.render();
  }

  async deletePhrase(item) {
    if (this._busyKind) return;
    this._busyKind = "phrases";
    try {
      await this.app.deletePhrase(item.id);
      this._busyKind = null;
      this.confirmDelete = null;
      if (this.phraseForm?.id === item.id) { this.phraseForm = null; this.phraseError = null; }
      this.render();
      this.app.showToast(`已删除提示词「${item.zh}」。`, { type: "success", duration: 3000 });
    } catch (error) {
      this._busyKind = null;
      this.render();
      this.app.showToast(error?.message || "删除提示词失败，请稍后重试。", { type: "error" });
    }
  }
}

export { targetDisplayName };
