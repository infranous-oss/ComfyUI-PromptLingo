import { button, clear, el, spinner } from "./dom.js";
import { icon } from "./icons.js";
import { TARGETS, findTarget, targetDisplayName } from "./targets.js";
import { isHttpUrl } from "./text.js";

const TEST_PROMPT = "一只橘猫坐在洒满夕阳的窗台上，画面温暖，细节丰富。";

/** Modal for choosing an API service and managing its endpoint, model and write-only key. */
export class SettingsDialog {
  constructor(app) {
    this.app = app;
    this.providers = Array.isArray(app.providers) ? app.providers : [];
    this.root = el("div", "pl-modal-backdrop");
    this.root.dataset.promptlingo = "settings";
    this.root.dataset.plFocusScope = "settings";
    this.profiles = {};
    const saved = app.settings || {};
    for (const provider of this.providers) {
      const profile = saved.profiles?.[provider.id] || {};
      this.profiles[provider.id] = {
        base_url: profile.base_url ?? provider.default_base_url ?? "",
        model: profile.model ?? provider.default_model ?? "",
        api_key: "",
        has_key: Boolean(profile.has_key),
        api_key_hint: profile.api_key_hint || "",
        clear_key: false,
      };
    }
    this.active = this.providers.some((p) => p.id === saved.active) ? saved.active : this.providers[0]?.id || "";
    this.timeout = String(saved.timeout_seconds ?? 90);
    this.defaultTarget = findTarget(saved.default_target) ? saved.default_target : "en_tags";
    this.showKey = false;
    this.busy = "";
    this.status = null;
    this.root.addEventListener("mousedown", (event) => {
      if (event.target === this.root) this.requestClose();
    });
    this.root.addEventListener("keydown", (event) => this.onKeyDown(event));
    this.render();
  }

  get provider() {
    return this.providers.find((item) => item.id === this.active) || null;
  }

  get profile() {
    return this.profiles[this.active] || null;
  }

  dispose() {
    this.root.remove();
  }

  focusInitial() {
    const first = this.root.querySelector('[data-pl-focus="provider"]') || this.root.querySelector("button:not(:disabled)");
    try { first?.focus({ preventScroll: true }); } catch { /* noop */ }
  }

  onKeyDown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.requestClose();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...this.root.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]')].filter((node) => node.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  requestClose() {
    if (this.busy) return;
    this.app.closeSettings();
  }

  paintKeyState() {
    if (!this.keyStateEl || !this.profile) return;
    const profile = this.profile;
    const provider = this.provider;
    clear(this.keyStateEl);
    this.keyStateEl.className = "pl-key-state";
    if (profile.clear_key) {
      this.keyStateEl.classList.add("is-warn");
      this.keyStateEl.append(icon("alertCircle", 13), el("span", "", "保存后将清除此服务已保存的密钥。"));
    } else if (profile.api_key) {
      this.keyStateEl.classList.add("is-ok");
      this.keyStateEl.append(icon("shieldCheck", 13), el("span", "", `将保存新密钥（${profile.api_key.length} 个字符），保存后只显示掩码。`));
    } else if (profile.has_key) {
      this.keyStateEl.classList.add("is-ok");
      this.keyStateEl.append(icon("shieldCheck", 13), el("span", "", `已保存 ${profile.api_key_hint || "••••••••"} · 留空将保持不变`));
    } else {
      this.keyStateEl.append(icon("info", 13), el("span", "", provider?.requires_key ? "尚未填写 API 密钥。" : "此服务可不填密钥；如服务端要求认证，请填写。"));
    }
    if (this.clearKeyBtn) {
      const showClear = profile.has_key && !profile.clear_key && !profile.api_key;
      this.clearKeyBtn.hidden = !showClear;
      if (showClear) this.keyStateEl.append(this.clearKeyBtn);
    }
  }

  paintStatus() {
    if (!this.statusSlot) return;
    clear(this.statusSlot);
    if (!this.status) return;
    const box = el("div", `pl-status pl-status--${this.status.type || "info"}`);
    box.setAttribute("role", this.status.type === "error" ? "alert" : "status");
    if (this.status.type === "loading") box.append(spinner());
    else box.append(icon(this.status.type === "success" ? "check" : "alertCircle", 16));
    const body = el("div", "pl-status-body");
    body.append(el("div", "", this.status.message || ""));
    if (this.status.sample) body.append(el("div", "pl-status-sample", `测试译文：${this.status.sample}`));
    box.append(body);
    this.statusSlot.append(box);
  }

  clearStatus() {
    if (this.busy || !this.status || this.status.type === "loading") return;
    this.status = null;
    this.paintStatus();
  }

  render(focusAfter = "") {
    const active = document.activeElement;
    let restoreKey = focusAfter;
    let selection = null;
    if (!restoreKey && active && this.root.contains(active)) {
      restoreKey = active.dataset?.plFocus || "";
      if (typeof active.selectionStart === "number") selection = [active.selectionStart, active.selectionEnd];
    }
    const previousBody = this.root.querySelector(".pl-modal-body");
    const oldScroll = previousBody ? previousBody.scrollTop : 0;
    clear(this.root);

    const modal = el("div", "pl-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "pl-settings-title");

    const head = el("div", "pl-modal-head");
    const mark = el("div", "pl-brandmark");
    mark.append(icon("settings", 19));
    const heading = el("div", "pl-modal-heading");
    const title = el("h2", "pl-modal-title", "API 服务设置");
    title.id = "pl-settings-title";
    heading.append(title, el("p", "pl-modal-subtitle", "选择翻译服务、接口地址和模型，并填写对应的 API 密钥。"));
    const close = button("pl-icon-btn", "", { "aria-label": "关闭设置", title: "关闭", dataset: { plFocus: "settings-close" } });
    close.append(icon("x", 18));
    close.disabled = Boolean(this.busy);
    close.addEventListener("click", () => this.requestClose());
    head.append(mark, heading, close);
    modal.append(head);

    const provider = this.provider;
    const profile = this.profile;
    if (!provider || !profile) {
      const body = el("div", "pl-modal-body");
      const error = el("div", "pl-banner pl-banner--error");
      error.append(icon("alertCircle", 17), el("div", "pl-banner-content", "无法加载 API 服务列表。请确认 PromptLingo 后端已正确加载，然后关闭窗口并刷新页面。"));
      body.append(error);
      const foot = el("div", "pl-modal-foot");
      foot.append(el("div", "pl-foot-spacer"));
      const okay = button("pl-btn pl-btn--primary", "关闭");
      okay.addEventListener("click", () => this.requestClose());
      foot.append(okay);
      modal.append(body, foot);
      this.root.append(modal);
      return;
    }

    const form = el("form", "pl-settings-form");
    form.noValidate = true;
    const body = el("div", "pl-modal-body");
    const note = el("div", "pl-security-note");
    note.append(icon("shieldCheck", 16));
    note.append(el("span", "", "密钥只保存在本机 ComfyUI 用户目录，由后端直接发往你选择的服务；保存后不会再回传到页面，也不会写入工作流或日志。"));
    body.append(note);

    // Provider selector
    const providerField = el("div", "pl-field");
    const providerLabel = el("label", "pl-field-label", "API 服务");
    providerLabel.htmlFor = "pl-settings-provider";
    providerField.append(providerLabel);
    const selectWrap = el("div", "pl-select-wrap");
    const select = el("select", "pl-select");
    select.id = "pl-settings-provider";
    select.dataset.plFocus = "provider";
    select.disabled = Boolean(this.busy);
    for (const item of this.providers) {
      const option = el("option", "", item.name);
      option.value = item.id;
      select.append(option);
    }
    select.value = this.active;
    const arrow = el("span", "pl-select-arrow");
    arrow.append(icon("chevronDown", 15));
    selectWrap.append(select, arrow);
    providerField.append(selectWrap);
    const desc = el("p", "pl-field-hint pl-provider-desc");
    desc.append(el("span", "", provider.description));
    if (provider.key_url) {
      const link = el("a", "pl-link-btn", "获取密钥");
      link.href = provider.key_url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.append(icon("externalLink", 11));
      desc.append(link);
    }
    providerField.append(desc);
    body.append(providerField);

    select.addEventListener("change", () => {
      if (this.busy) return;
      this.active = select.value;
      this.showKey = false;
      this.status = null;
      this.render("provider");
    });

    // Base URL
    const baseField = el("div", "pl-field");
    const baseLabelRow = el("div", "pl-field-label-row");
    const baseLabel = el("label", "pl-field-label", "API 地址");
    baseLabel.htmlFor = "pl-settings-base-url";
    baseLabelRow.append(baseLabel);
    if (provider.default_base_url || provider.default_model) {
      const reset = button("pl-link-btn pl-reset-btn", "恢复默认地址和模型", { dataset: { plFocus: "reset" } });
      reset.disabled = Boolean(this.busy);
      reset.addEventListener("click", () => {
        if (this.busy) return;
        this.profile.base_url = provider.default_base_url;
        this.profile.model = provider.default_model;
        this.clearStatus();
        this.render("base-url");
      });
      baseLabelRow.append(reset);
    }
    const baseInput = el("input", "pl-input");
    baseInput.id = "pl-settings-base-url";
    baseInput.type = "url";
    baseInput.inputMode = "url";
    baseInput.spellcheck = false;
    baseInput.autocomplete = "off";
    baseInput.placeholder = provider.id === "custom" ? "https://example.com/v1" : provider.default_base_url;
    baseInput.value = profile.base_url;
    baseInput.disabled = Boolean(this.busy);
    baseInput.dataset.plFocus = "base-url";
    baseInput.addEventListener("input", () => { profile.base_url = baseInput.value; this.clearStatus(); });
    baseField.append(baseLabelRow, baseInput, el("p", "pl-field-hint", provider.id === "custom" ? "填写兼容 OpenAI 接口的基础地址，插件会自动拼接 /chat/completions；也可直接填写完整接口地址。" : "填写服务的基础地址即可，插件会自动拼接对应的对话接口路径。"));
    body.append(baseField);

    // Model
    const modelField = el("div", "pl-field");
    const modelLabel = el("label", "pl-field-label", "模型名称");
    modelLabel.htmlFor = "pl-settings-model";
    const modelInput = el("input", "pl-input");
    modelInput.id = "pl-settings-model";
    modelInput.type = "text";
    modelInput.spellcheck = false;
    modelInput.autocomplete = "off";
    modelInput.placeholder = provider.default_model || "例如：deepseek-flash";
    modelInput.value = profile.model;
    modelInput.disabled = Boolean(this.busy);
    modelInput.dataset.plFocus = "model";
    modelInput.addEventListener("input", () => { profile.model = modelInput.value; this.clearStatus(); });
    modelField.append(modelLabel, modelInput, el("p", "pl-field-hint", "模型名称可随时修改。服务商更新或下线模型时，以官方控制台中的可用名称为准。"));
    body.append(modelField);

    // API key (write-only)
    const keyField = el("div", "pl-field");
    const keyLabelRow = el("div", "pl-field-label-row");
    const keyLabel = el("label", "pl-field-label", provider.requires_key ? "API 密钥" : "API 密钥（可选）");
    keyLabel.htmlFor = "pl-settings-api-key";
    keyLabelRow.append(keyLabel);
    const keyWrap = el("div", "pl-key-wrap");
    const keyInput = el("input", "pl-input pl-input--key");
    keyInput.id = "pl-settings-api-key";
    keyInput.type = this.showKey ? "text" : "password";
    keyInput.value = profile.api_key;
    keyInput.autocomplete = "new-password";
    keyInput.spellcheck = false;
    keyInput.disabled = Boolean(this.busy);
    keyInput.dataset.plFocus = "api-key";
    let keyPlaceholder = provider.key_placeholder || "请输入 API 密钥";
    if (profile.has_key && !profile.clear_key) keyPlaceholder = `已保存 ${profile.api_key_hint || "••••••••"}，留空则保持不变`;
    else if (profile.clear_key) keyPlaceholder = "保存后将清除已保存的密钥";
    keyInput.placeholder = keyPlaceholder;
    const reveal = button("pl-icon-btn pl-key-reveal", "", { "aria-label": this.showKey ? "隐藏密钥" : "显示密钥", title: this.showKey ? "隐藏密钥" : "显示密钥" });
    reveal.append(icon(this.showKey ? "eyeOff" : "eye", 16));
    reveal.disabled = Boolean(this.busy);
    reveal.addEventListener("click", () => {
      this.showKey = !this.showKey;
      keyInput.type = this.showKey ? "text" : "password";
      reveal.replaceChildren(icon(this.showKey ? "eyeOff" : "eye", 16));
      reveal.title = this.showKey ? "隐藏密钥" : "显示密钥";
      reveal.setAttribute("aria-label", reveal.title);
    });
    keyWrap.append(keyInput, reveal);
    keyField.append(keyLabelRow, keyWrap);
    this.keyStateEl = el("div", "pl-key-state");
    this.keyStateEl.setAttribute("aria-live", "polite");
    this.clearKeyBtn = button("pl-link-btn", "清除已保存的密钥");
    this.clearKeyBtn.disabled = Boolean(this.busy);
    this.clearKeyBtn.addEventListener("click", () => {
      if (this.busy) return;
      profile.api_key = "";
      profile.clear_key = true;
      this.showKey = false;
      this.clearStatus();
      this.render("api-key");
    });
    keyInput.addEventListener("input", () => {
      profile.api_key = keyInput.value;
      if (profile.api_key) profile.clear_key = false;
      this.clearStatus();
      this.paintKeyState();
    });
    keyField.append(this.keyStateEl, el("p", "pl-field-hint", provider.requires_key ? "密钥以密码方式输入，保存后接口只返回掩码和是否已配置。" : provider.id === "ollama" ? "Ollama 本地服务通常不需要密钥。若通过远端地址访问并启用了认证，可在此填写。" : "如果自定义服务无需认证可留空；需要认证时会以 Bearer 方式发送。"));
    body.append(keyField);
    this.paintKeyState();

    // One-click translation preference
    const targetField = el("div", "pl-field");
    const targetLabel = el("label", "pl-field-label", "翻译默认目标");
    targetLabel.htmlFor = "pl-settings-default-target";
    const targetWrap = el("div", "pl-select-wrap");
    const targetSelect = el("select", "pl-select");
    targetSelect.id = "pl-settings-default-target";
    targetSelect.dataset.plFocus = "default-target";
    targetSelect.disabled = Boolean(this.busy);
    for (const spec of TARGETS) {
      const option = el("option", "", targetDisplayName(spec));
      option.value = spec.code;
      targetSelect.append(option);
    }
    targetSelect.value = this.defaultTarget;
    targetSelect.addEventListener("change", () => {
      this.defaultTarget = targetSelect.value;
      this.clearStatus();
    });
    const targetArrow = el("span", "pl-select-arrow");
    targetArrow.append(icon("chevronDown", 15));
    targetWrap.append(targetSelect, targetArrow);
    targetField.append(targetLabel, targetWrap, el("p", "pl-field-hint", "点击提示词右上角的「翻译」时直接使用这个目标；你保存的提示词词条只会在英文目标下作为固定表达参考。"));
    body.append(targetField);

    // Advanced
    const advanced = el("details", "pl-advanced");
    const summary = el("summary");
    summary.append(icon("chevronDown", 13), el("span", "", "高级选项"));
    const advancedRow = el("div", "pl-advanced-row");
    const timeoutLabel = el("label", "", "请求超时（秒）");
    timeoutLabel.htmlFor = "pl-settings-timeout";
    const timeoutInput = el("input", "pl-input");
    timeoutInput.id = "pl-settings-timeout";
    timeoutInput.type = "number";
    timeoutInput.min = "10";
    timeoutInput.max = "300";
    timeoutInput.step = "1";
    timeoutInput.value = this.timeout;
    timeoutInput.disabled = Boolean(this.busy);
    timeoutInput.dataset.plFocus = "timeout";
    timeoutInput.addEventListener("input", () => { this.timeout = timeoutInput.value; this.clearStatus(); });
    advancedRow.append(timeoutLabel, timeoutInput, el("small", "", "10–300 秒"));
    advanced.append(summary, advancedRow);
    if (this.status) advanced.open = true;
    body.append(advanced);
    this.statusSlot = el("div", "pl-status-slot");
    this.statusSlot.setAttribute("aria-live", "polite");
    body.append(this.statusSlot);
    this.paintStatus();

    const foot = el("div", "pl-modal-foot");
    const test = button("pl-btn", this.busy === "test" ? "正在测试…" : "测试连接", { dataset: { plFocus: "settings-test" } });
    if (this.busy === "test") test.append(spinner());
    else test.prepend(icon("wrench", 14));
    test.disabled = Boolean(this.busy);
    test.title = "保存当前配置并发送一条示例提示词，会产生一次少量 API 调用";
    test.addEventListener("click", () => this.save(true));
    const spacer = el("div", "pl-foot-spacer");
    const cancel = button("pl-btn pl-btn--ghost", "取消", { dataset: { plFocus: "settings-cancel" } });
    cancel.disabled = Boolean(this.busy);
    cancel.addEventListener("click", () => this.requestClose());
    const save = button("pl-btn pl-btn--primary", this.busy === "save" ? "正在保存…" : "保存设置", { dataset: { plFocus: "settings-save" } });
    save.type = "submit";
    save.disabled = Boolean(this.busy);
    if (this.busy === "save") save.prepend(spinner());
    foot.append(test, spacer, cancel, save);
    form.append(body, foot);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.save(false);
    });
    modal.append(form);
    this.root.append(modal);

    const newBody = this.root.querySelector(".pl-modal-body");
    if (newBody) newBody.scrollTop = oldScroll;
    if (restoreKey) {
      const target = [...this.root.querySelectorAll("[data-pl-focus]")].find((node) => node.dataset.plFocus === restoreKey);
      if (target && !target.disabled) {
        try {
          target.focus({ preventScroll: true });
          if (selection && typeof target.setSelectionRange === "function") target.setSelectionRange(selection[0], selection[1]);
        } catch { /* best-effort focus */ }
      }
    }
  }

  syncAfterSave(settings, id) {
    const saved = settings.profiles?.[id];
    const profile = this.profiles[id];
    if (!saved || !profile) return;
    profile.base_url = saved.base_url;
    profile.model = saved.model;
    profile.api_key = "";
    profile.has_key = Boolean(saved.has_key);
    profile.api_key_hint = saved.api_key_hint || "";
    profile.clear_key = false;
    this.timeout = String(settings.timeout_seconds);
    this.defaultTarget = findTarget(settings.default_target) ? settings.default_target : "en_tags";
    this.showKey = false;
  }

  async save(testAfterSave) {
    if (this.busy) return;
    const provider = this.provider;
    const profile = this.profile;
    if (!provider || !profile) return;
    const id = this.active;
    const base = profile.base_url.trim();
    const model = profile.model.trim();
    const timeoutNumber = Number(this.timeout);
    let error = "";
    if (!base) error = "请填写 API 地址。";
    else if (!isHttpUrl(base)) error = "API 地址格式不正确，请填写以 http:// 或 https:// 开头的完整地址。";
    else if (!model) error = "请填写模型名称。";
    else if (!Number.isInteger(timeoutNumber) || timeoutNumber < 10 || timeoutNumber > 300) error = "请求超时应为 10–300 秒之间的整数。";
    if (error) {
      this.status = { type: "error", message: error };
      this.render(!base ? "base-url" : !model ? "model" : "timeout");
      return;
    }
    const payload = {
      active: id,
      timeout_seconds: timeoutNumber,
      default_target: this.defaultTarget,
      profile: {
        base_url: base,
        model,
        clear_key: Boolean(profile.clear_key && !profile.api_key),
      },
    };
    const typedKey = profile.api_key.trim();
    if (typedKey) {
      payload.profile.api_key = typedKey;
      payload.profile.clear_key = false;
    }
    this.busy = testAfterSave ? "test" : "save";
    this.status = { type: "loading", message: testAfterSave ? "正在保存设置并测试连接…" : "正在保存设置…" };
    this.render();
    let saved;
    try {
      saved = await this.app.api.saveSettings(payload);
      this.app.applySettings(saved.settings);
      this.syncAfterSave(saved.settings, id);
    } catch (requestError) {
      this.busy = "";
      this.status = { type: "error", message: requestError?.message || "保存设置失败，请稍后重试。" };
      this.render(testAfterSave ? "settings-test" : "settings-save");
      return;
    }
    if (!testAfterSave) {
      this.busy = "";
      this.app.closeSettings();
      this.app.showToast("API 设置已保存。", { type: "success", duration: 3600 });
      return;
    }
    this.status = { type: "loading", message: "设置已保存，正在发送示例提示词测试翻译…" };
    this.paintStatus();
    try {
      const result = await this.app.api.translate(TEST_PROMPT, "en_tags");
      this.busy = "";
      this.status = {
        type: "success",
        message: `连接成功 · ${result.provider_name} / ${result.model} · ${result.elapsed_ms} ms`,
        sample: result.translation,
      };
      this.render("settings-test");
    } catch (requestError) {
      this.busy = "";
      this.status = { type: "error", message: `设置已保存，但连接测试失败：${requestError?.message || "未知错误"}` };
      this.render("settings-test");
    }
  }
}
