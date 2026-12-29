import { button, clear, el, spinner } from "./dom.js";
import { icon } from "./icons.js";

const SETTINGS_ERROR_CODES = new Set([
  "not_configured", "auth_error", "invalid_request", "invalid_endpoint", "invalid_response", "insufficient_balance",
]);

/** Floating instruction editor anchored to the "AI 修改" button beside a prompt. */
export class AiEditPanel {
  constructor(app, state) {
    this.app = app;
    this.targetUid = state.uid;
    this.instruction = "";
    this.busy = false;
    this.error = null;
    this.disposed = false;
    this.root = el("section", "pl-ai-popover");
    this.root.dataset.promptlingo = "ai-editor";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "AI 修改提示词");
  }

  getTarget() {
    return this.app.getTargetByUid(this.targetUid);
  }

  dispose() {
    this.disposed = true;
    this.root.remove();
  }

  requestClose() {
    if (this.busy) return;
    this.app.closeAiEditor();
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
    const target = this.getTarget();
    const provider = this.app.getActiveProvider();
    const profile = provider && this.app.settings ? this.app.settings.profiles?.[provider.id] : null;

    const head = el("div", "pl-ai-head");
    const mark = el("div", "pl-ai-mark");
    mark.append(icon("edit", 16));
    const titles = el("div", "pl-ai-titles");
    titles.append(el("div", "pl-ai-title", "AI 修改提示词"));
    const service = provider ? `${provider.name}${profile?.model ? ` · ${profile.model}` : ""}` : "当前 API 服务";
    titles.append(el("div", "pl-ai-subtitle", `${target?.label || "当前输入框"} · ${service}`));
    const close = button("pl-icon-btn", "", { title: "关闭", "aria-label": "关闭 AI 修改", dataset: { plFocus: "ai-close" } });
    close.append(icon("x", 17));
    close.disabled = this.busy;
    close.addEventListener("click", () => this.requestClose());
    head.append(mark, titles, close);

    const body = el("div", "pl-ai-body");
    const label = el("label", "pl-ai-label", "修改要求");
    label.htmlFor = "pl-ai-instruction";
    const textarea = el("textarea", "pl-textarea pl-ai-instruction");
    textarea.id = "pl-ai-instruction";
    textarea.rows = 4;
    textarea.maxLength = 2000;
    textarea.placeholder = "例如：把场景改成雨夜，在湿地面增加霓虹灯倒影，保留人物姿势和构图";
    textarea.value = this.instruction;
    textarea.disabled = this.busy;
    textarea.spellcheck = false;
    textarea.autocomplete = "off";
    textarea.dataset.plFocus = "ai-instruction";
    textarea.setAttribute("aria-describedby", "pl-ai-hint");
    textarea.addEventListener("input", () => {
      this.instruction = textarea.value;
      if (this.error) {
        this.error = null;
        if (this.errorEl) this.errorEl.hidden = true;
        this.submitBtn?.replaceChildren(icon("sparkles", 14), el("span", "", "开始修改"));
      }
    });
    textarea.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        this.submit();
      }
    });
    body.append(label, textarea);

    const current = target?.el.value || "";
    if (current.trim()) {
      const context = el("div", "pl-ai-current");
      context.append(el("span", "pl-ai-current-label", "当前提示词"));
      context.append(el("p", "pl-ai-current-text", current));
      body.append(context);
    }

    const error = el("div", "pl-ai-error");
    error.setAttribute("role", "alert");
    error.hidden = !this.error;
    if (this.error) {
      error.append(icon("alertCircle", 15));
      const copy = el("div", "pl-ai-error-copy");
      copy.append(el("span", "", this.error.message));
      if (SETTINGS_ERROR_CODES.has(this.error.code)) {
        const settings = button("pl-link-btn", "打开 API 设置");
        settings.addEventListener("click", () => this.app.openSettings());
        copy.append(settings);
      }
      error.append(copy);
    }
    this.errorEl = error;
    body.append(error);
    const hint = el("div", "pl-ai-hint", "AI 会直接改写当前提示词；未要求修改的内容尽量保持不变。");
    hint.id = "pl-ai-hint";
    body.append(hint);

    const foot = el("div", "pl-ai-foot");
    foot.append(el("span", "pl-ai-shortcut", "Ctrl + Enter 提交"));
    const spacer = el("div", "pl-foot-spacer");
    const cancel = button("pl-btn pl-btn--ghost", "取消", { dataset: { plFocus: "ai-cancel" } });
    cancel.disabled = this.busy;
    cancel.addEventListener("click", () => this.requestClose());
    const submit = button("pl-btn pl-btn--primary pl-ai-submit", "");
    if (this.busy) submit.append(spinner(), el("span", "", "AI 修改中…"));
    else submit.append(icon("sparkles", 14), el("span", "", this.error ? "重新修改" : "开始修改"));
    submit.disabled = this.busy;
    submit.title = "根据修改要求重写整段提示词";
    submit.addEventListener("click", () => this.submit());
    this.submitBtn = submit;
    foot.append(spacer, cancel, submit);

    clear(this.root).append(head, body, foot);
    if (restoreKey) {
      const focusEl = [...this.root.querySelectorAll("[data-pl-focus]")].find((node) => node.dataset.plFocus === restoreKey);
      if (focusEl && !focusEl.disabled) {
        try {
          focusEl.focus({ preventScroll: true });
          if (focusEl === textarea) {
            const caret = selection ? selection[0] : textarea.value.length;
            textarea.setSelectionRange(caret, selection ? selection[1] : caret);
          }
        } catch { /* best effort */ }
      }
    }
  }

  async submit() {
    if (this.busy || this.disposed) return;
    const target = this.getTarget();
    if (!target) {
      this.error = { code: "no_target", message: "目标提示词输入框已关闭，请重新打开 AI 修改。" };
      this.render();
      return;
    }
    const original = target.el.value;
    const instruction = this.instruction.trim();
    if (!original.trim()) {
      this.error = { code: "empty_text", message: "请先在提示词输入框中输入需要修改的内容。" };
      this.render("ai-instruction");
      return;
    }
    if (!instruction) {
      this.error = { code: "empty_instruction", message: "请先输入修改要求，例如：把场景改成雨夜并增加霓虹灯倒影。" };
      this.render("ai-instruction");
      return;
    }
    this.busy = true;
    this.error = null;
    this.render();
    let result;
    try {
      result = await this.app.rewriteFor(target, original, instruction);
    } catch (requestError) {
      if (this.disposed) return;
      this.busy = false;
      this.error = { code: requestError?.code || "unknown_error", message: requestError?.message || "AI 修改失败，请稍后重试。" };
      this.render("ai-instruction");
      return;
    }
    if (this.disposed) return;
    this.busy = false;
    if (!this.app.isTargetAlive(target)) {
      this.error = { code: "no_target", message: "目标提示词输入框已关闭，修改结果未写入。" };
      this.render();
      return;
    }
    if (target.el.value === original) {
      this.app.closeAiEditor();
      const changed = this.app.commitPrompt(target, result.prompt, { message: "AI 已按要求修改提示词并替换输入框内容" });
      if (!changed) this.app.showToast("AI 修改完成，提示词内容没有变化。", { type: "info", duration: 3200 });
    } else {
      this.app.closeAiEditor();
      this.app.showConflictDialog(
        target,
        { translation: result.prompt },
        null,
        {
          title: "AI 修改完成，但输入框已变化",
          label: "AI 修改结果",
          previewHeading: "AI 修改结果 · 是否替换当前内容由你决定",
          previewAria: "AI 修改结果",
          copyLabel: "复制结果",
          copyToast: "已复制 AI 修改结果。",
          discardLabel: "放弃修改",
          missingToast: "原提示词输入框已关闭，AI 修改结果未写入。",
          commitMessage: "已使用 AI 修改后的提示词替换当前内容",
          sameToast: "当前内容已经与 AI 修改结果相同。",
        },
      );
    }
  }
}
