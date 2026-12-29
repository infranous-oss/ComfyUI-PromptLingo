/** Scoped styles injected once by the extension. Kept in JS because ComfyUI only auto-serves JavaScript from WEB_DIRECTORY. */
export const STYLES = `
#promptlingo-root, .pl-sidebar-host {
  /* Neutral palette sampled to sit alongside ComfyUI's default dark theme. */
  --pl-bg: #202225;
  --pl-bg-elev: #25272a;
  --pl-bg-soft: #2a2c30;
  --pl-bg-hover: #323438;
  --pl-border: rgba(255, 255, 255, .085);
  --pl-border-strong: rgba(255, 255, 255, .15);
  --pl-text: #eceef0;
  --pl-text-2: #c2c6cb;
  --pl-muted: #8a9099;
  --pl-accent: #4d9fff;
  --pl-accent-strong: #3389ee;
  --pl-accent-soft: rgba(77, 159, 255, .12);
  --pl-teal: #62b6c2;
  --pl-green: #58c491;
  --pl-amber: #d8a752;
  --pl-red: #e36f7b;
  --pl-shadow: 0 14px 36px rgba(0, 0, 0, .36), 0 2px 8px rgba(0, 0, 0, .24);
  font-family: Inter, "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif;
  font-size: 14px;
  line-height: 1.45;
  color: var(--pl-text);
  color-scheme: dark;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
#promptlingo-root { position: fixed; inset: 0; pointer-events: none; }
#promptlingo-root *, .pl-sidebar-host *, .pl-inline-btn { box-sizing: border-box; }
.pl-layer { position: fixed; inset: 0; pointer-events: none; z-index: 40; overflow: hidden; }
.pl-spinner { display: inline-block; width: 15px; height: 15px; flex: none; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: pl-spin .72s linear infinite; opacity: .9; }
.pl-spinner--lg { width: 24px; height: 24px; border-width: 2.5px; color: var(--pl-accent); }

/* Button floating at the top-right inside each prompt textarea */
.pl-inline-btn {
  position: fixed; left: 0; top: 0; display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  height: 28px; min-width: 0; padding: 0 8px; margin: 0; border-radius: 9px;
  border: 1px solid rgba(160, 148, 255, .44);
  background: linear-gradient(145deg, rgba(43, 44, 72, .96), rgba(25, 29, 44, .96));
  color: #ece9ff; font: 600 12px/1 Inter, "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", sans-serif; letter-spacing: .02em;
  box-shadow: 0 2px 9px rgba(0, 0, 0, .32), inset 0 1px 0 rgba(255, 255, 255, .07);
  cursor: pointer; pointer-events: auto; user-select: none; white-space: nowrap; appearance: none; -webkit-appearance: none;
  transition: background .16s ease, border-color .16s ease, box-shadow .16s ease, opacity .16s ease;
}
.pl-inline-btn:hover:not(:disabled) { background: linear-gradient(135deg, #7969f6, #5d50d9); border-color: rgba(196, 189, 255, .85); color: #fff; box-shadow: 0 3px 12px rgba(73, 59, 190, .48); }
.pl-inline-btn:active:not(:disabled) { filter: brightness(.94); }
.pl-inline-btn:focus-visible { outline: 2px solid #b9b0ff; outline-offset: 2px; }
.pl-inline-btn:disabled, .pl-inline-btn.is-loading { cursor: wait; opacity: .92; }
.pl-inline-btn.is-loading { border-color: rgba(90, 222, 203, .46); color: #c9f8f0; }
.pl-inline-btn .pl-spinner { width: 12px; height: 12px; border-width: 1.6px; }
.pl-inline-btn[hidden] { display: none !important; }
.pl-quick-translate { min-width: 64px; padding: 0 8px; border-color: rgba(197, 190, 255, .56); color: #fff; background: linear-gradient(135deg, #7c6df8 0%, #6153df 100%); box-shadow: 0 3px 12px rgba(72, 57, 196, .44), inset 0 1px 0 rgba(255, 255, 255, .2); }
.pl-inline-btn.pl-quick-translate:hover:not(:disabled) { background: linear-gradient(135deg, #8a7cff 0%, #6b5df0 100%); border-color: rgba(224, 220, 255, .9); box-shadow: 0 4px 16px rgba(86, 69, 224, .58), inset 0 1px 0 rgba(255, 255, 255, .23); }
.pl-inline-btn.pl-quick-translate.is-loading { min-width: 64px; color: #e6fffb; border-color: rgba(88, 225, 205, .55); background: linear-gradient(135deg, #4c5dc4 0%, #377f9f 100%); }
.pl-ext-trigger { min-width: 50px; gap: 2px; padding: 0 6px; color: #d5d9e9; border-color: rgba(164, 177, 214, .26); background: linear-gradient(145deg, rgba(37, 42, 60, .97), rgba(23, 27, 40, .97)); box-shadow: 0 2px 9px rgba(0, 0, 0, .34), inset 0 1px 0 rgba(255, 255, 255, .06); }
.pl-inline-btn.pl-ext-trigger:hover:not(:disabled) { color: #fff; border-color: rgba(154, 143, 255, .62); background: linear-gradient(145deg, #303650, #252b40); box-shadow: 0 3px 12px rgba(0, 0, 0, .38), inset 0 1px 0 rgba(255, 255, 255, .08); }
.pl-modal-open .pl-inline-btn { visibility: hidden; }

/* Shared panel */
.pl-panel { display: flex; flex-direction: column; color: var(--pl-text); background: var(--pl-bg); overflow: hidden; outline: none; }
.pl-popover {
  position: fixed; left: 0; top: 0; z-index: 80; width: 456px; max-width: calc(100vw - 24px); max-height: calc(100vh - 24px); pointer-events: auto;
  border: 1px solid rgba(171, 182, 224, .18); border-radius: 16px;
  background: linear-gradient(180deg, rgba(29, 33, 47, .985), rgba(20, 23, 33, .992));
  box-shadow: var(--pl-shadow); backdrop-filter: blur(16px); animation: pl-pop-in .16s cubic-bezier(.2, .8, .2, 1);
}
.pl-sidebar-host { width: 100%; height: 100%; min-height: 0; display: flex; }
.pl-panel--sidebar {
  position: relative; width: 100%; height: 100%; min-height: 0; border: 0; border-radius: 0; box-shadow: none;
  background: linear-gradient(180deg, #191d29 0%, #141720 100%);
}
/* ComfyUI's docked sidebar is often around 310px wide; tighten the same components there. */
.pl-panel--sidebar .pl-header { gap: 7px; padding: 12px 11px 9px 12px; }
.pl-panel--sidebar .pl-brand-copy { flex: 0 1 auto; }
.pl-panel--sidebar .pl-brand-sub { white-space: nowrap; letter-spacing: .025em; }
.pl-panel--sidebar .pl-provider-chip { max-width: 88px; padding: 0 7px; }
.pl-panel--sidebar .pl-tabs { margin: 0 12px; }
.pl-panel--sidebar .pl-tab { gap: 4px; padding: 0 3px; font-size: 12px !important; white-space: nowrap; }
.pl-panel--sidebar .pl-tab > .pl-icon { display: none; }
.pl-panel--sidebar .pl-tab-badge { min-width: 16px; height: 16px; padding: 0 3px; font-size: 9.5px; }
.pl-panel--sidebar .pl-body { padding: 12px 12px 14px; }
.pl-panel--sidebar .pl-target { gap: 7px; padding: 8px 7px; min-height: 56px; }
.pl-panel--sidebar .pl-target-glyph { width: 30px; height: 30px; }
.pl-panel--sidebar .pl-target-sub { font-size: 10px; }
.pl-panel--sidebar .pl-targetbar { margin: 0 12px; }
.pl-header { flex: none; display: flex; align-items: center; gap: 9px; padding: 14px 13px 10px 15px; }
.pl-brandmark {
  width: 35px; height: 35px; flex: none; display: grid; place-items: center; border-radius: 11px; color: white;
  background: linear-gradient(135deg, #8b7cff 0%, #6a63f3 46%, #2fcab9 120%);
  box-shadow: 0 5px 16px rgba(92, 78, 228, .38), inset 0 1px 0 rgba(255, 255, 255, .25);
}
.pl-brand-copy { min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.pl-brand-name { font-size: 15px; font-weight: 750; letter-spacing: .015em; line-height: 1.25; color: #f7f7ff; }
.pl-brand-sub { font-size: 10.5px; color: var(--pl-muted); letter-spacing: .05em; line-height: 1.3; }
.pl-header-spacer { flex: 1; min-width: 4px; }
.pl-provider-chip {
  display: inline-flex; align-items: center; gap: 5px; max-width: 130px; height: 28px; padding: 0 9px; border-radius: 999px;
  border: 1px solid var(--pl-border) !important; background: rgba(255, 255, 255, .035) !important; color: var(--pl-text-2) !important;
  font: 550 11px/1 Inter, "Microsoft YaHei UI", sans-serif !important; white-space: nowrap; cursor: pointer; appearance: none;
  transition: background .15s ease, border-color .15s ease, color .15s ease;
}
.pl-provider-chip:hover { background: rgba(255, 255, 255, .075) !important; border-color: var(--pl-border-strong) !important; color: var(--pl-text) !important; }
.pl-provider-chip span:last-child { overflow: hidden; text-overflow: ellipsis; }
.pl-status-dot { width: 6px; height: 6px; flex: none; border-radius: 50%; background: var(--pl-green); box-shadow: 0 0 0 3px rgba(70, 214, 154, .12); }
.pl-status-dot.is-warn { background: var(--pl-amber); box-shadow: 0 0 0 3px rgba(255, 192, 96, .12); }
.pl-icon-btn {
  width: 30px; height: 30px; flex: none; display: inline-grid; place-items: center; padding: 0; margin: 0; border: 1px solid transparent !important; border-radius: 9px;
  background: transparent !important; color: var(--pl-muted) !important; cursor: pointer; appearance: none; transition: background .15s, color .15s, border-color .15s;
}
.pl-icon-btn:hover:not(:disabled) { color: var(--pl-text) !important; background: rgba(255, 255, 255, .07) !important; border-color: var(--pl-border) !important; }
.pl-icon-btn.is-danger:hover:not(:disabled) { color: #ff9baa !important; background: rgba(255, 113, 131, .11) !important; border-color: rgba(255, 113, 131, .24) !important; }
.pl-icon-btn:disabled { opacity: .4; cursor: not-allowed; }
.pl-icon { display: block; flex: none; pointer-events: none; }

.pl-tabs { flex: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3px; margin: 0 13px; padding: 3px; border-radius: 11px; background: rgba(255, 255, 255, .035); border: 1px solid rgba(255, 255, 255, .055); }
.pl-tab {
  display: flex; align-items: center; justify-content: center; gap: 6px; height: 33px; padding: 0 8px; margin: 0; border: 0 !important; border-radius: 8px;
  background: transparent !important; color: var(--pl-muted) !important; font: 550 12.5px/1 Inter, "Microsoft YaHei UI", sans-serif !important; cursor: pointer; appearance: none;
  transition: background .15s ease, color .15s ease, box-shadow .15s ease;
}
.pl-tab:hover { color: var(--pl-text-2) !important; }
.pl-tab[aria-selected="true"] { color: #f5f4ff !important; background: linear-gradient(180deg, #30354a, #282d3e) !important; box-shadow: 0 2px 7px rgba(0, 0, 0, .25), inset 0 1px 0 rgba(255, 255, 255, .07); }
.pl-tab[aria-selected="true"] .pl-icon { color: #ada3ff; }
.pl-tab-badge { display: inline-grid; place-items: center; min-width: 17px; height: 17px; padding: 0 4px; border-radius: 999px; background: rgba(255, 255, 255, .075); color: var(--pl-muted); font-size: 10px; font-weight: 650; }
.pl-tab[aria-selected="true"] .pl-tab-badge { background: rgba(141, 127, 255, .19); color: #c9c2ff; }
.pl-body { flex: 1; min-height: 0; overflow-y: auto; padding: 13px 14px 16px; scrollbar-width: thin; scrollbar-color: rgba(160, 170, 200, .25) transparent; }
.pl-body::-webkit-scrollbar, .pl-modal-body::-webkit-scrollbar { width: 6px; }
.pl-body::-webkit-scrollbar-thumb, .pl-modal-body::-webkit-scrollbar-thumb { background: rgba(160, 170, 200, .23); border-radius: 99px; }
.pl-icon-inline { display: inline-flex; align-items: center; gap: 5px; }

/* Generic controls inside panels and dialogs */
.pl-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 35px; padding: 0 14px; margin: 0; border-radius: 9px;
  border: 1px solid var(--pl-border) !important; background: rgba(255, 255, 255, .045) !important; color: var(--pl-text-2) !important;
  font: 600 12.5px/1 Inter, "Microsoft YaHei UI", sans-serif !important; white-space: nowrap; cursor: pointer; appearance: none;
  transition: background .15s ease, border-color .15s ease, color .15s ease, filter .15s ease, transform .1s ease;
}
.pl-btn:hover:not(:disabled) { background: rgba(255, 255, 255, .08) !important; border-color: var(--pl-border-strong) !important; color: var(--pl-text) !important; }
.pl-btn:active:not(:disabled) { transform: translateY(1px); }
.pl-btn:focus-visible, .pl-icon-btn:focus-visible, .pl-tab:focus-visible, .pl-provider-chip:focus-visible, .pl-target:focus-visible, .pl-link-btn:focus-visible, .pl-phrase-main:focus-visible, .pl-toast-action:focus-visible { outline: 2px solid #a79cff; outline-offset: 2px; }
.pl-btn:disabled { opacity: .5; cursor: not-allowed; }
.pl-btn--primary { border-color: transparent !important; color: #fff !important; background: linear-gradient(135deg, #8273fb, #6657e8) !important; box-shadow: 0 4px 13px rgba(91, 76, 225, .3), inset 0 1px 0 rgba(255, 255, 255, .16); }
.pl-btn--primary:hover:not(:disabled) { filter: brightness(1.09); color: #fff !important; background: linear-gradient(135deg, #8b7dff, #6e60f0) !important; }
.pl-btn--soft { color: #c9c2ff !important; background: rgba(141, 127, 255, .12) !important; border-color: rgba(141, 127, 255, .25) !important; }
.pl-btn--soft:hover:not(:disabled) { background: rgba(141, 127, 255, .2) !important; color: #ebe8ff !important; }
.pl-btn--danger { color: #ff9baa !important; background: rgba(255, 113, 131, .12) !important; border-color: rgba(255, 113, 131, .28) !important; }
.pl-btn--danger:hover:not(:disabled) { background: rgba(255, 113, 131, .2) !important; color: #ffc0c8 !important; }
.pl-btn--ghost { background: transparent !important; border-color: transparent !important; }
.pl-btn--sm { height: 28px; padding: 0 10px; border-radius: 7px; font-size: 11.5px !important; }
.pl-link-btn { display: inline-flex; align-items: center; gap: 3px; padding: 0; margin: 0; border: 0 !important; background: transparent !important; color: #a99fff !important; font: 550 11.5px/1.4 inherit !important; cursor: pointer; appearance: none; }
.pl-link-btn:hover { color: #d4ceff !important; text-decoration: underline; }
.pl-link-btn[hidden] { display: none !important; }
.pl-input, .pl-textarea {
  width: 100%; margin: 0; border: 1px solid var(--pl-border-strong); border-radius: 9px; background: rgba(8, 11, 18, .42); color: var(--pl-text);
  font: 400 13px/1.5 Inter, "Microsoft YaHei UI", "PingFang SC", sans-serif; outline: none; box-shadow: inset 0 1px 2px rgba(0, 0, 0, .18); appearance: none; -webkit-appearance: none;
  transition: border-color .15s ease, box-shadow .15s ease, background .15s ease;
}
.pl-input { height: 36px; padding: 0 11px; }
.pl-input::placeholder, .pl-textarea::placeholder { color: #69738b; opacity: 1; }
.pl-input:hover, .pl-textarea:hover { border-color: rgba(164, 177, 214, .36); }
.pl-input:focus, .pl-textarea:focus { border-color: rgba(141, 127, 255, .8); background: rgba(9, 12, 20, .62); box-shadow: 0 0 0 3px rgba(141, 127, 255, .14); }
.pl-textarea { display: block; padding: 9px 11px; resize: vertical; min-height: 82px; }
.pl-category { display: inline-flex; align-items: center; max-width: 128px; height: 20px; padding: 0 7px; border-radius: 999px; background: rgba(141, 127, 255, .12); color: #c1b8ff; font-size: 10.5px; font-weight: 550; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pl-banner { display: flex; align-items: flex-start; gap: 9px; padding: 10px 11px; border-radius: 10px; border: 1px solid transparent; font-size: 12px; line-height: 1.58; margin-bottom: 10px; }
.pl-banner > .pl-icon { margin-top: 2px; }
.pl-banner-content { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.pl-banner--error { color: #ffd2d8; background: rgba(255, 113, 131, .09); border-color: rgba(255, 113, 131, .22); }
.pl-banner--error > .pl-icon { color: var(--pl-red); }
.pl-banner--warning { color: #ffe1ae; background: rgba(255, 192, 96, .09); border-color: rgba(255, 192, 96, .23); }
.pl-banner--warning > .pl-icon { color: var(--pl-amber); }
.pl-banner--success { color: #c5f4df; background: rgba(70, 214, 154, .085); border-color: rgba(70, 214, 154, .22); }
.pl-banner--success > .pl-icon { color: var(--pl-green); }
.pl-banner--info { color: #d7d3ff; background: rgba(141, 127, 255, .09); border-color: rgba(141, 127, 255, .22); }
.pl-banner--info > .pl-icon { color: #ada3ff; }
.pl-banner-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }

/* Translate tab */
.pl-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 3px; }
.pl-section-title { margin: 0; font-size: 13.5px; font-weight: 650; color: var(--pl-text); letter-spacing: .01em; }
.pl-char-count { font-size: 11px; color: var(--pl-muted); font-variant-numeric: tabular-nums; }
.pl-lede { margin: 0 0 11px; font-size: 12px; line-height: 1.55; color: var(--pl-muted); }
.pl-targets { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.pl-target {
  --tone: 141, 127, 255; --tone-text: #bdb5ff;
  display: flex; align-items: center; gap: 9px; min-width: 0; min-height: 57px; padding: 8px 9px; margin: 0; text-align: left;
  border: 1px solid var(--pl-border) !important; border-radius: 11px; background: rgba(255, 255, 255, .032) !important; color: var(--pl-text) !important; cursor: pointer; appearance: none;
  transition: background .15s ease, border-color .15s ease, transform .15s ease, box-shadow .15s ease;
}
.pl-target:hover:not(:disabled) { background: rgba(var(--tone), .095) !important; border-color: rgba(var(--tone), .48) !important; transform: translateY(-1px); box-shadow: 0 5px 14px rgba(0, 0, 0, .18); }
.pl-target:active:not(:disabled) { transform: translateY(0); }
.pl-target:disabled { opacity: .48; cursor: not-allowed; }
.pl-target:last-child:nth-child(odd) { grid-column: 1 / -1; }
.pl-target-glyph { width: 33px; height: 33px; flex: none; display: grid; place-items: center; border-radius: 9px; background: rgba(var(--tone), .14); color: var(--tone-text); font: 750 11.5px/1 Inter, "Microsoft YaHei UI", sans-serif; letter-spacing: .01em; }
.pl-target-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.pl-target-label { font-size: 13px; font-weight: 650; line-height: 1.25; color: var(--pl-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pl-target-sub { font-size: 10.5px; line-height: 1.3; color: var(--pl-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pl-tone-violet { --tone: 141, 127, 255; --tone-text: #c1b8ff; }
.pl-tone-teal { --tone: 58, 216, 193; --tone-text: #7be9d8; }
.pl-tone-rose { --tone: 247, 127, 166; --tone-text: #ffadc7; }
.pl-tone-sky { --tone: 92, 182, 255; --tone-text: #9bd4ff; }
.pl-tone-amber { --tone: 255, 192, 96; --tone-text: #ffd48a; }
.pl-tone-indigo { --tone: 116, 137, 255; --tone-text: #a9b6ff; }
.pl-tone-emerald { --tone: 70, 214, 154; --tone-text: #86ecc0; }
.pl-tone-orange { --tone: 255, 149, 92; --tone-text: #ffbb8f; }
.pl-tone-crimson { --tone: 255, 113, 131; --tone-text: #ffa7b2; }
.pl-footnote { display: flex; align-items: flex-start; gap: 6px; margin-top: 11px; color: var(--pl-muted); font-size: 11px; line-height: 1.5; }
.pl-footnote .pl-icon { margin-top: 1px; color: #9d93ff; }
.pl-progress { display: flex; align-items: center; gap: 13px; padding: 20px 16px; border-radius: 12px; border: 1px solid rgba(141, 127, 255, .22); background: rgba(141, 127, 255, .075); }
.pl-progress strong { display: block; font-size: 13px; font-weight: 650; margin-bottom: 3px; }
.pl-progress span { display: block; color: var(--pl-muted); font-size: 11.5px; }
.pl-result-card { border: 1px solid rgba(255, 192, 96, .24); border-radius: 12px; background: rgba(255, 192, 96, .055); padding: 12px; }
.pl-result-head { display: flex; align-items: center; gap: 7px; color: #ffe0a8; font-size: 12.5px; font-weight: 600; margin-bottom: 8px; }
.pl-result-preview { max-height: 170px; overflow: auto; padding: 10px; border-radius: 8px; background: rgba(6, 8, 14, .42); border: 1px solid var(--pl-border); color: #e7e9f3; font: 12.5px/1.55 Inter, "Microsoft YaHei UI", sans-serif; white-space: pre-wrap; overflow-wrap: anywhere; }
.pl-result-actions { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }

/* Sidebar target selector */
.pl-targetbar { flex: none; display: flex; align-items: center; gap: 7px; margin: 0 13px; padding: 5px 7px 5px 10px; border-radius: 10px; background: rgba(141, 127, 255, .075); border: 1px solid rgba(141, 127, 255, .16); color: #b7afff; }
.pl-targetbar-label { flex: none; font-size: 11px; font-weight: 600; color: var(--pl-muted); }
.pl-target-select { flex: 1; min-width: 0; height: 28px; padding: 0 22px 0 6px; margin: 0; border: 0; outline: none; background-color: transparent; color: var(--pl-text); font: 550 12px/1 Inter, "Microsoft YaHei UI", sans-serif; cursor: pointer; appearance: none; -webkit-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%239ca4bd' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 5px center; }
.pl-target-select option { background: #1c202b; color: var(--pl-text); }
.pl-target-select:focus-visible { outline: 2px solid #a79cff; outline-offset: 2px; border-radius: 6px; }
.pl-targetbar-empty { flex: 1; font-size: 11.5px; color: var(--pl-muted); padding: 4px 2px; }

/* Templates */
.pl-toolbar { display: flex; align-items: center; gap: 8px; }
.pl-search { position: relative; flex: 1; min-width: 0; }
.pl-search > .pl-icon { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--pl-muted); pointer-events: none; }
.pl-search .pl-input { padding-left: 32px; height: 36px; }
.pl-toolbar--spaced { margin-top: 10px; }
.pl-form-card { margin-top: 10px; padding: 12px; border-radius: 12px; border: 1px solid rgba(141, 127, 255, .23); background: rgba(141, 127, 255, .055); display: flex; flex-direction: column; gap: 10px; }
.pl-form-card.is-editing { border-color: rgba(58, 216, 193, .24); background: rgba(58, 216, 193, .045); }
.pl-form-title { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 12.5px; font-weight: 650; color: #d9d5ff; }
.pl-form-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); gap: 8px; }
.pl-field-inline { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.pl-field-inline > span { color: var(--pl-muted); font-size: 10.5px; padding-left: 1px; }
.pl-form-card .pl-textarea { min-height: 92px; resize: vertical; }
.pl-form-error { color: #ffc1ca; background: rgba(255, 113, 131, .09); border: 1px solid rgba(255, 113, 131, .2); border-radius: 8px; padding: 7px 9px; font-size: 11.5px; line-height: 1.5; overflow-wrap: anywhere; }
.pl-form-actions { display: flex; align-items: center; justify-content: flex-end; gap: 7px; }
.pl-form-actions--split { justify-content: flex-start; flex-wrap: wrap; }
.pl-form-actions .pl-grow { flex: 1; min-width: 4px; }
.pl-list { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.pl-card { padding: 10px 11px; border-radius: 12px; border: 1px solid var(--pl-border); background: rgba(255, 255, 255, .03); transition: border-color .15s ease, background .15s ease; }
.pl-card:hover { border-color: var(--pl-border-strong); background: rgba(255, 255, 255, .043); }
.pl-card-head { display: flex; align-items: center; gap: 7px; min-width: 0; }
.pl-card-title { flex: 1; min-width: 0; margin: 0; color: #eef0f8; font-size: 13px; font-weight: 650; line-height: 1.4; overflow-wrap: anywhere; }
.pl-card-preview { margin: 4px 0 8px; color: var(--pl-text-2); font-size: 12px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.pl-card-foot { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.pl-card-meta { margin-right: auto; color: var(--pl-muted); font-size: 10.5px; white-space: nowrap; }
.pl-empty { padding: 25px 16px; text-align: center; border: 1px dashed rgba(164, 177, 214, .2); border-radius: 12px; margin-top: 10px; }
.pl-empty-icon { width: 40px; height: 40px; display: grid; place-items: center; margin: 0 auto 9px; border-radius: 12px; color: #a99fff; background: rgba(141, 127, 255, .1); }
.pl-empty-title { margin: 0 0 4px; color: var(--pl-text-2); font-size: 12.5px; font-weight: 600; }
.pl-empty-text { margin: 0 auto; max-width: 300px; color: var(--pl-muted); font-size: 11.5px; line-height: 1.6; }

/* Built-in categorized prompt library */
.pl-category-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.pl-category-chip {
  display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 9px; margin: 0; border-radius: 999px;
  border: 1px solid var(--pl-border) !important; background: rgba(255, 255, 255, .032) !important; color: var(--pl-text-2) !important;
  font: 550 11.5px/1 Inter, "Microsoft YaHei UI", sans-serif !important; white-space: nowrap; cursor: pointer; appearance: none;
  transition: background .15s ease, border-color .15s ease, color .15s ease;
}
.pl-category-chip:hover { background: rgba(255, 255, 255, .075) !important; color: var(--pl-text) !important; border-color: var(--pl-border-strong) !important; }
.pl-category-chip.is-active { color: #f1eeff !important; background: rgba(141, 127, 255, .18) !important; border-color: rgba(141, 127, 255, .48) !important; }
.pl-category-chip:focus-visible { outline: 2px solid #a79cff; outline-offset: 2px; }
.pl-category-count { display: inline-grid; place-items: center; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px; background: rgba(255, 255, 255, .07); color: var(--pl-muted); font-size: 9.5px; font-weight: 650; }
.pl-category-chip.is-active .pl-category-count { background: rgba(141, 127, 255, .22); color: #d3cdff; }
.pl-library-card .pl-card-preview { -webkit-line-clamp: 3; margin-bottom: 9px; }
.pl-toolbar-note { flex: none; color: var(--pl-muted); font-size: 10.5px; white-space: nowrap; }

/* Common words / glossary */
.pl-phrase-intro { margin: 0 0 9px; color: var(--pl-muted); font-size: 11.5px; line-height: 1.55; }
.pl-phrase-form { padding: 11px; border-radius: 12px; border: 1px solid var(--pl-border); background: rgba(255, 255, 255, .032); display: flex; flex-direction: column; gap: 8px; }
.pl-phrase-form.is-editing { border-color: rgba(58, 216, 193, .25); background: rgba(58, 216, 193, .045); }
.pl-phrase-form .pl-form-grid { grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); }
.pl-phrase-bottom { display: flex; align-items: center; gap: 7px; }
.pl-phrase-bottom .pl-input { height: 34px; flex: 1; min-width: 0; font-size: 12px; }
.pl-phrase-card { display: flex; align-items: center; gap: 4px; padding: 5px 6px 5px 8px; border-radius: 11px; border: 1px solid var(--pl-border); background: rgba(255, 255, 255, .03); transition: border-color .15s ease, background .15s ease; }
.pl-phrase-card:hover { border-color: rgba(141, 127, 255, .34); background: rgba(141, 127, 255, .055); }
.pl-phrase-main { flex: 1; min-width: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 5px 7px; padding: 5px 4px; margin: 0; border: 0 !important; border-radius: 6px; background: transparent !important; color: inherit !important; text-align: left; cursor: pointer; appearance: none; }
.pl-phrase-pair { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; min-width: 0; line-height: 1.5; }
.pl-phrase-zh { color: var(--pl-text-2); font-size: 12px; }
.pl-phrase-arrow { color: #7f88a1; display: inline-flex; }
.pl-phrase-en { color: #d7d1ff; font-size: 12.5px; font-weight: 620; overflow-wrap: anywhere; transition: color .15s ease; }
.pl-phrase-main:hover .pl-phrase-en { color: #fff; }
.pl-phrase-main:hover .pl-phrase-arrow { color: #afa5ff; }
.pl-phrase-actions { display: flex; align-items: center; gap: 1px; flex: none; }
.pl-phrase-actions .pl-icon-btn { width: 27px; height: 27px; }
.pl-confirm-label { color: #ffb2bd; font-size: 11px; padding: 0 2px; }

/* Settings dialog */
.pl-modal-backdrop { position: fixed; inset: 0; z-index: 1200; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(5, 8, 15, .68); backdrop-filter: blur(5px); pointer-events: auto; animation: pl-fade-in .14s ease-out; }
.pl-modal { width: min(600px, 100%); max-height: calc(100vh - 32px); display: flex; flex-direction: column; overflow: hidden; border-radius: 18px; border: 1px solid rgba(171, 182, 224, .2); background: linear-gradient(180deg, #1d2130 0%, #171b26 100%); box-shadow: 0 30px 90px rgba(0, 0, 0, .64), 0 3px 14px rgba(0, 0, 0, .35); animation: pl-modal-in .18s cubic-bezier(.2, .8, .2, 1); }
.pl-modal-head { flex: none; display: flex; align-items: flex-start; gap: 11px; padding: 19px 20px 14px; }
.pl-modal-head .pl-brandmark { width: 38px; height: 38px; border-radius: 12px; background: linear-gradient(135deg, #8b7cff, #5a54db); box-shadow: 0 5px 16px rgba(92, 78, 228, .34); }
.pl-modal-heading { flex: 1; min-width: 0; }
.pl-modal-title { margin: 0 0 3px; font-size: 17px; font-weight: 720; line-height: 1.3; color: #f7f7ff; letter-spacing: .01em; }
.pl-modal-subtitle { margin: 0; color: var(--pl-muted); font-size: 12px; line-height: 1.55; }
.pl-settings-form { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.pl-modal-body { flex: 1; min-height: 0; overflow-y: auto; padding: 0 20px 6px; scrollbar-width: thin; scrollbar-color: rgba(160, 170, 200, .25) transparent; }
.pl-security-note { display: flex; align-items: flex-start; gap: 8px; padding: 9px 11px; margin-bottom: 15px; border-radius: 10px; border: 1px solid rgba(70, 214, 154, .17); background: rgba(70, 214, 154, .065); color: #b9dacd; font-size: 11.5px; line-height: 1.6; }
.pl-security-note .pl-icon { flex: none; color: var(--pl-green); margin-top: 2px; }
.pl-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 13px; }
.pl-field-label-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.pl-field-label { color: #d9deec; font-size: 12px; font-weight: 600; letter-spacing: .01em; }
.pl-field-hint { margin: 0; color: var(--pl-muted); font-size: 11.5px; line-height: 1.55; }
.pl-select-wrap { position: relative; }
.pl-select { width: 100%; height: 39px; padding: 0 34px 0 11px; margin: 0; border: 1px solid var(--pl-border-strong); border-radius: 9px; background-color: rgba(8, 11, 18, .42); color: var(--pl-text); font: 500 13px/1.4 Inter, "Microsoft YaHei UI", sans-serif; outline: none; cursor: pointer; appearance: none; -webkit-appearance: none; transition: border-color .15s ease, box-shadow .15s ease; }
.pl-select:hover { border-color: rgba(164, 177, 214, .38); }
.pl-select:focus { border-color: rgba(141, 127, 255, .82); box-shadow: 0 0 0 3px rgba(141, 127, 255, .14); }
.pl-select option { background: #1c202b; color: var(--pl-text); }
.pl-select-arrow { position: absolute; right: 11px; top: 50%; transform: translateY(-50%); color: var(--pl-muted); pointer-events: none; }
.pl-provider-desc { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.pl-key-wrap { position: relative; }
.pl-input--key { height: 39px; padding-right: 43px; font-family: ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace; letter-spacing: .02em; }
.pl-key-reveal { position: absolute; right: 4px; top: 4px; width: 31px; height: 31px; }
.pl-key-state { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 8px; min-height: 17px; color: var(--pl-muted); font-size: 11.5px; line-height: 1.5; }
.pl-key-state.is-ok { color: #9dddc3; }
.pl-key-state.is-warn { color: #ffd28c; }
.pl-key-state .pl-link-btn { color: #a99fff !important; }
.pl-reset-btn { font-size: 11px !important; }
.pl-advanced { margin: 1px 0 8px; padding-top: 11px; border-top: 1px solid rgba(255, 255, 255, .065); }
.pl-advanced summary { display: inline-flex; align-items: center; gap: 5px; color: var(--pl-text-2); font-size: 12px; font-weight: 550; cursor: pointer; user-select: none; list-style: none; }
.pl-advanced summary::-webkit-details-marker { display: none; }
.pl-advanced summary .pl-icon { transition: transform .15s ease; color: var(--pl-muted); }
.pl-advanced[open] summary .pl-icon { transform: rotate(180deg); }
.pl-advanced-row { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
.pl-advanced-row .pl-input { width: 110px; height: 34px; }
.pl-advanced-row label { color: var(--pl-text-2); font-size: 12px; }
.pl-advanced-row small { color: var(--pl-muted); font-size: 11px; }
.pl-status { display: flex; align-items: flex-start; gap: 8px; margin: 1px 0 12px; padding: 10px 11px; border-radius: 10px; border: 1px solid transparent; font-size: 12px; line-height: 1.55; overflow-wrap: anywhere; }
.pl-status > .pl-icon, .pl-status > .pl-spinner { flex: none; margin-top: 2px; }
.pl-status--error { color: #ffd0d6; background: rgba(255, 113, 131, .09); border-color: rgba(255, 113, 131, .23); }
.pl-status--error > .pl-icon { color: var(--pl-red); }
.pl-status--success { color: #c5f4df; background: rgba(70, 214, 154, .085); border-color: rgba(70, 214, 154, .23); }
.pl-status--success > .pl-icon { color: var(--pl-green); }
.pl-status--loading { color: #d8d4ff; background: rgba(141, 127, 255, .09); border-color: rgba(141, 127, 255, .23); }
.pl-status-body { flex: 1; min-width: 0; }
.pl-status-sample { margin-top: 6px; padding-top: 6px; border-top: 1px solid rgba(255, 255, 255, .1); color: var(--pl-text); white-space: pre-wrap; overflow-wrap: anywhere; }
.pl-modal-foot { flex: none; display: flex; align-items: center; gap: 8px; padding: 13px 20px; border-top: 1px solid rgba(255, 255, 255, .065); background: rgba(10, 13, 21, .28); }
.pl-foot-spacer { flex: 1; min-width: 4px; }
.pl-modal-foot .pl-btn { height: 36px; }
.pl-conflict-modal { width: min(540px, 100%); }
.pl-conflict-modal .pl-modal-head { padding-bottom: 12px; }
.pl-conflict-body { padding: 0 20px 20px; overflow-y: auto; }
.pl-conflict-body .pl-lede { margin-bottom: 10px; line-height: 1.65; }
.pl-conflict-body .pl-result-card { margin: 0; }

/* Toasts with undo */
.pl-toast-host { position: fixed; left: 50%; bottom: 26px; z-index: 1300; transform: translateX(-50%); width: min(590px, calc(100vw - 24px)); display: flex; flex-direction: column; align-items: center; gap: 8px; pointer-events: none; }
.pl-toast { pointer-events: auto; display: flex; align-items: center; gap: 9px; width: auto; max-width: 100%; min-height: 44px; padding: 8px 9px 8px 12px; border-radius: 12px; border: 1px solid rgba(171, 182, 224, .22); background: rgba(29, 33, 47, .98); color: var(--pl-text); box-shadow: 0 12px 36px rgba(0, 0, 0, .45), inset 0 1px 0 rgba(255, 255, 255, .06); font-size: 12.5px; line-height: 1.5; animation: pl-toast-in .22s cubic-bezier(.2, .8, .2, 1); backdrop-filter: blur(12px); }
.pl-toast > .pl-icon { flex: none; }
.pl-toast--success { border-color: rgba(70, 214, 154, .25); }
.pl-toast--success > .pl-icon { color: var(--pl-green); }
.pl-toast--error { border-color: rgba(255, 113, 131, .3); }
.pl-toast--error > .pl-icon { color: var(--pl-red); }
.pl-toast--info > .pl-icon { color: #ada3ff; }
.pl-toast-message { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.pl-toast-action { flex: none; height: 28px; display: inline-flex; align-items: center; gap: 4px; padding: 0 9px; margin: 0; border: 1px solid rgba(141, 127, 255, .28) !important; border-radius: 7px; background: rgba(141, 127, 255, .15) !important; color: #d7d1ff !important; font: 600 11.5px/1 Inter, "Microsoft YaHei UI", sans-serif !important; cursor: pointer; appearance: none; }
.pl-toast-action:hover { background: rgba(141, 127, 255, .27) !important; color: white !important; }
.pl-toast-close { width: 26px; height: 26px; }
.pl-toast--leaving { animation: pl-toast-out .16s ease-in forwards; }

@keyframes pl-spin { to { transform: rotate(360deg); } }
@keyframes pl-pop-in { from { opacity: 0; transform: translateY(-4px) scale(.985); } to { opacity: 1; transform: none; } }
@keyframes pl-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes pl-modal-in { from { opacity: 0; transform: translateY(8px) scale(.985); } to { opacity: 1; transform: none; } }
@keyframes pl-toast-in { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes pl-toast-out { to { opacity: 0; transform: translateY(5px); } }

@media (max-width: 430px) {
  .pl-header { padding: 12px 11px 9px 12px; gap: 8px; }
  .pl-body { padding: 12px 11px 14px; }
  .pl-provider-chip { max-width: 94px; }
  .pl-target { min-height: 55px; padding: 7px; gap: 7px; }
  .pl-target-glyph { width: 30px; height: 30px; }
  .pl-form-grid { grid-template-columns: 1fr; }
  .pl-modal-head { padding: 16px 15px 12px; }
  .pl-modal-body { padding: 0 15px 6px; }
  .pl-modal-foot { padding: 12px 15px; flex-wrap: wrap; }
  .pl-modal-foot .pl-btn { padding: 0 11px; }
}
@media (prefers-reduced-motion: reduce) {
  .pl-popover, .pl-modal-backdrop, .pl-modal, .pl-toast { animation: none; }
  .pl-target, .pl-btn, .pl-inline-btn { transition: none; }
  .pl-spinner { animation-duration: 1.4s; }
}

/* ComfyUI-native neutral theme: flat charcoal surfaces, fine borders, restrained blue accent. */
.pl-inline-btn {
  border-color: rgba(255, 255, 255, .11); border-radius: 7px; background: #2b2d31; color: #d5d8dc;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .22);
}
.pl-inline-btn:hover:not(:disabled) { background: #35383d; border-color: rgba(255, 255, 255, .19); color: #fff; box-shadow: 0 2px 5px rgba(0, 0, 0, .26); }
.pl-inline-btn.pl-quick-translate { min-width: 50px; padding: 0 6px; background: #2b2d31; border-color: rgba(255, 255, 255, .12); color: #c5c9ce; box-shadow: 0 1px 2px rgba(0, 0, 0, .22); }
.pl-inline-btn.pl-quick-translate:hover:not(:disabled) { background: #36393e; border-color: rgba(255, 255, 255, .2); color: #f3f4f6; box-shadow: 0 2px 5px rgba(0, 0, 0, .26); }
.pl-inline-btn.pl-quick-translate.is-loading { min-width: 50px; background: #34373b; border-color: rgba(255, 255, 255, .14); color: #d8dbe0; }
.pl-inline-btn.pl-ext-trigger { min-width: 28px; width: 28px; padding: 0; gap: 0; background: #2b2d31; border-color: rgba(255, 255, 255, .12); color: #c5c9ce; box-shadow: 0 1px 2px rgba(0, 0, 0, .22); }
.pl-inline-btn.pl-ext-trigger:hover:not(:disabled) { background: #36393e; border-color: rgba(255, 255, 255, .2); color: #f3f4f6; box-shadow: 0 2px 5px rgba(0, 0, 0, .26); }

.pl-popover { border: 1px solid rgba(255, 255, 255, .11); border-radius: 12px; background: #222427; box-shadow: var(--pl-shadow); backdrop-filter: none; }
.pl-panel--sidebar { background: #1f2124; }
.pl-brandmark { border: 1px solid rgba(255, 255, 255, .08); border-radius: 8px; background: #2c2f33; color: #8fbff7; box-shadow: none; }
.pl-brand-name { color: #f0f1f3; font-weight: 650; letter-spacing: .01em; }
.pl-brand-sub { color: var(--pl-muted); letter-spacing: .035em; }
.pl-provider-chip { background: rgba(255, 255, 255, .035) !important; border-color: rgba(255, 255, 255, .09) !important; color: #b8bdc4 !important; }
.pl-provider-chip:hover { background: rgba(255, 255, 255, .07) !important; border-color: rgba(255, 255, 255, .16) !important; color: #eceef0 !important; }

.pl-tabs { border-color: rgba(255, 255, 255, .065); background: #1b1d1f; }
.pl-tab { color: #8c929b !important; font-weight: 550; }
.pl-tab:hover { color: #c6cad0 !important; }
.pl-tab[aria-selected="true"] { color: #f2f3f4 !important; background: #303337 !important; box-shadow: inset 0 1px 0 rgba(255, 255, 255, .055); }
.pl-tab[aria-selected="true"] .pl-icon { color: #7db7fa; }
.pl-tab-badge { background: #2b2e32; color: #9da3ac; }
.pl-tab[aria-selected="true"] .pl-tab-badge { background: rgba(77, 159, 255, .16); color: #a9d1ff; }

.pl-btn { border-color: rgba(255, 255, 255, .1) !important; border-radius: 7px; background: #2b2d31 !important; color: #c9cdd2 !important; box-shadow: none; }
.pl-btn:hover:not(:disabled) { background: #35383d !important; border-color: rgba(255, 255, 255, .17) !important; color: #f3f4f6 !important; }
.pl-btn--primary { border-color: rgba(255, 255, 255, .1) !important; background: #2f8df0 !important; color: #fff !important; box-shadow: 0 1px 2px rgba(0, 0, 0, .22) !important; }
.pl-btn--primary:hover:not(:disabled) { background: #3a99f7 !important; color: #fff !important; filter: none; }
.pl-btn--soft { border-color: rgba(77, 159, 255, .25) !important; background: rgba(77, 159, 255, .11) !important; color: #a8d0ff !important; }
.pl-btn--soft:hover:not(:disabled) { border-color: rgba(77, 159, 255, .38) !important; background: rgba(77, 159, 255, .18) !important; color: #d5eaff !important; }
.pl-btn--danger { border-color: rgba(227, 111, 123, .26) !important; background: rgba(227, 111, 123, .1) !important; color: #f0a1aa !important; }
.pl-btn--danger:hover:not(:disabled) { border-color: rgba(227, 111, 123, .4) !important; background: rgba(227, 111, 123, .17) !important; color: #ffd0d5 !important; }
.pl-link-btn { color: #8fc1fb !important; }
.pl-link-btn:hover { color: #bddcff !important; }

.pl-input, .pl-textarea { border-color: rgba(255, 255, 255, .13); border-radius: 7px; background: #1b1d1f; box-shadow: none; }
.pl-input::placeholder, .pl-textarea::placeholder { color: #6f747d; }
.pl-input:hover, .pl-textarea:hover { border-color: rgba(255, 255, 255, .21); }
.pl-input:focus, .pl-textarea:focus { border-color: #4d9fff; background: #1b1d1f; box-shadow: 0 0 0 2px rgba(77, 159, 255, .15); }
.pl-select { border-color: rgba(255, 255, 255, .13); border-radius: 7px; background-color: #1b1d1f; }
.pl-select:hover { border-color: rgba(255, 255, 255, .21); }
.pl-select:focus { border-color: #4d9fff; box-shadow: 0 0 0 2px rgba(77, 159, 255, .15); }
.pl-select option, .pl-target-select option { background: #242629; color: var(--pl-text); }

.pl-category { border-radius: 5px; background: #2d3034; color: #b9bec6; font-weight: 500; }
.pl-form-title { color: #c8ccd2; font-weight: 600; }
.pl-form-title .pl-icon { color: #8ab9ef; }
.pl-empty-icon { border-radius: 8px; background: #2a2d31; color: #8fa1b6; }
.pl-form-card { border-color: rgba(255, 255, 255, .1); border-radius: 9px; background: #1e2023; }
.pl-form-card.is-editing { border-color: rgba(77, 159, 255, .25); background: #1f2226; }
.pl-form-error { border-color: rgba(227, 111, 123, .22); background: rgba(227, 111, 123, .08); color: #efb0b6; }
.pl-category-chip { border-color: rgba(255, 255, 255, .1) !important; background: #292b2f !important; color: #b4bac2 !important; font-weight: 500 !important; }
.pl-category-chip:hover { border-color: rgba(255, 255, 255, .17) !important; background: #33363b !important; color: #e4e6e9 !important; }
.pl-category-chip.is-active { border-color: rgba(77, 159, 255, .42) !important; background: rgba(77, 159, 255, .13) !important; color: #cbe4ff !important; }
.pl-category-count { background: rgba(255, 255, 255, .06); color: #8f959e; font-weight: 600; }
.pl-category-chip.is-active .pl-category-count { background: rgba(77, 159, 255, .17); color: #b8d9ff; }
.pl-card { border-color: rgba(255, 255, 255, .075); border-radius: 9px; background: rgba(255, 255, 255, .022); }
.pl-card:hover { border-color: rgba(255, 255, 255, .14); background: rgba(255, 255, 255, .035); }
.pl-card-title { color: #e5e7ea; font-weight: 600; }
.pl-card-preview { color: #adb2ba; }
.pl-card-meta { color: #7e858e; }

.pl-phrase-intro { color: var(--pl-muted); }
.pl-phrase-form { border-color: rgba(255, 255, 255, .09); border-radius: 9px; background: #1e2023; }
.pl-phrase-form.is-editing { border-color: rgba(77, 159, 255, .25); background: #1f2226; }
.pl-phrase-card { border-color: rgba(255, 255, 255, .075); border-radius: 8px; background: rgba(255, 255, 255, .022); }
.pl-phrase-card:hover { border-color: rgba(255, 255, 255, .14); background: rgba(255, 255, 255, .035); }
.pl-phrase-zh { color: #adb2ba; }
.pl-phrase-arrow { color: #707780; }
.pl-phrase-en { color: #d9e7f8; font-weight: 600; }
.pl-phrase-main:hover .pl-phrase-arrow { color: #8c929b; }

.pl-targetbar { border-color: rgba(255, 255, 255, .085); border-radius: 8px; background: #26282c; color: #9ba1aa; }
.pl-targetbar-label { color: #858b94; }
.pl-target-select { color: #d5d8dc; }

.pl-modal { border: 1px solid rgba(255, 255, 255, .12); border-radius: 14px; background: #222427; box-shadow: 0 22px 60px rgba(0, 0, 0, .5), 0 2px 10px rgba(0, 0, 0, .3); }
.pl-modal-head .pl-brandmark { width: 38px; height: 38px; border-radius: 9px; background: #2c2f33; box-shadow: none; }
.pl-modal-title { color: #f0f1f3; font-weight: 680; }
.pl-security-note { border-color: rgba(255, 255, 255, .08); background: #26292c; color: #aeb4bc; }
.pl-security-note .pl-icon { color: #78c69a; }
.pl-field-label { color: #d3d6da; font-weight: 600; }
.pl-key-state.is-ok { color: #83cba4; }
.pl-key-state.is-warn { color: #d9b16b; }
.pl-advanced { border-top-color: rgba(255, 255, 255, .07); }
.pl-modal-foot { border-top-color: rgba(255, 255, 255, .07); background: #1e2023; }
.pl-status--loading { border-color: rgba(77, 159, 255, .23); background: rgba(77, 159, 255, .08); color: #bddcff; }
.pl-status--success { border-color: rgba(88, 196, 145, .2); background: rgba(88, 196, 145, .075); color: #b9dfc9; }
.pl-status--error { border-color: rgba(227, 111, 123, .23); background: rgba(227, 111, 123, .085); color: #f1bcc1; }

.pl-result-card { border-color: rgba(255, 255, 255, .1); background: #26282c; }
.pl-result-head { color: #d3d6da; }
.pl-result-head .pl-icon { color: #d8a752; }
.pl-result-preview { border-color: rgba(255, 255, 255, .08); background: #1b1d1f; color: #d9dce0; }
.pl-result-actions .pl-btn--ghost { background: transparent !important; }

.pl-toast { border-color: rgba(255, 255, 255, .12); background: #25272a; box-shadow: 0 10px 28px rgba(0, 0, 0, .4); backdrop-filter: none; }
.pl-toast--success { border-color: rgba(88, 196, 145, .23); }
.pl-toast--error { border-color: rgba(227, 111, 123, .28); }
.pl-toast--info > .pl-icon { color: #7db7fa; }
.pl-toast-action { border-color: rgba(77, 159, 255, .28) !important; background: rgba(77, 159, 255, .12) !important; color: #b8d9ff !important; }
.pl-toast-action:hover { background: rgba(77, 159, 255, .2) !important; color: #e5f2ff !important; }

/* Secondary/legacy accents use the same quiet blue-grey family. */
.pl-footnote .pl-icon { color: #7da8d9; }
.pl-progress { border-color: rgba(77, 159, 255, .2); background: rgba(77, 159, 255, .07); }
.pl-banner--info { border-color: rgba(77, 159, 255, .2); background: rgba(77, 159, 255, .075); color: #c2dcf8; }
.pl-banner--info > .pl-icon { color: #7db7fa; }
.pl-spinner--lg { color: #6caef5; }
.pl-tone-violet, .pl-tone-teal, .pl-tone-rose, .pl-tone-sky, .pl-tone-amber, .pl-tone-indigo, .pl-tone-emerald, .pl-tone-orange, .pl-tone-crimson { --tone: 125, 151, 183; --tone-text: #acc8e8; }

/* AI instruction editor launched from the gray button beside "翻译". */
.pl-inline-btn.pl-ai-trigger { min-width: 50px; padding: 0 6px; background: #2b2d31; border-color: rgba(255, 255, 255, .12); color: #c5c9ce; box-shadow: 0 1px 2px rgba(0, 0, 0, .22); }
.pl-inline-btn.pl-ai-trigger:hover:not(:disabled) { background: #36393e; border-color: rgba(255, 255, 255, .2); color: #f3f4f6; box-shadow: 0 2px 5px rgba(0, 0, 0, .26); }
.pl-inline-btn.pl-ai-trigger.is-loading { min-width: 50px; background: #34373b; border-color: rgba(255, 255, 255, .14); color: #d8dbe0; }
.pl-ai-popover {
  position: fixed; left: 0; top: 0; z-index: 81; width: 430px; max-width: calc(100vw - 24px); max-height: calc(100vh - 24px);
  display: flex; flex-direction: column; overflow: hidden; pointer-events: auto;
  border: 1px solid rgba(255, 255, 255, .11); border-radius: 12px; background: #222427; box-shadow: var(--pl-shadow);
  animation: pl-pop-in .16s cubic-bezier(.2, .8, .2, 1);
}
.pl-ai-head { flex: none; display: flex; align-items: center; gap: 9px; padding: 13px 11px 9px 13px; }
.pl-ai-mark { width: 32px; height: 32px; flex: none; display: grid; place-items: center; border-radius: 8px; border: 1px solid rgba(255, 255, 255, .08); background: #2c2f33; color: #8fbff7; }
.pl-ai-titles { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.pl-ai-title { color: #f0f1f3; font-size: 13.5px; font-weight: 650; line-height: 1.25; }
.pl-ai-subtitle { color: var(--pl-muted); font-size: 10.5px; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pl-ai-body { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 13px 7px; scrollbar-width: thin; scrollbar-color: rgba(160, 170, 200, .25) transparent; }
.pl-ai-label { display: block; margin: 0 0 6px 1px; color: #d3d6da; font-size: 12px; font-weight: 600; }
.pl-ai-instruction { display: block; width: 100%; min-height: 96px; height: auto; line-height: 1.6; resize: vertical; }
.pl-ai-instruction:disabled { opacity: .68; cursor: wait; resize: none; }
.pl-ai-current { display: flex; align-items: flex-start; gap: 8px; margin-top: 9px; padding: 7px 9px; border: 1px solid rgba(255, 255, 255, .07); border-radius: 7px; background: #1d1f21; }
.pl-ai-current-label { flex: none; padding-top: 1px; color: #7f858e; font-size: 10.5px; line-height: 1.5; }
.pl-ai-current-text { min-width: 0; margin: 0; color: #9fa5ae; font-size: 11.5px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.pl-ai-error { display: flex; align-items: flex-start; gap: 7px; margin-top: 9px; padding: 8px 9px; border: 1px solid rgba(227, 111, 123, .23); border-radius: 7px; background: rgba(227, 111, 123, .085); color: #f1bcc1; font-size: 11.5px; line-height: 1.55; overflow-wrap: anywhere; }
.pl-ai-error[hidden] { display: none !important; }
.pl-ai-error > .pl-icon { flex: none; margin-top: 2px; color: #e36f7b; }
.pl-ai-error-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.pl-ai-hint { margin-top: 7px; color: var(--pl-muted); font-size: 11px; line-height: 1.55; }
.pl-ai-foot { flex: none; display: flex; align-items: center; gap: 6px; padding: 10px 13px; border-top: 1px solid rgba(255, 255, 255, .07); background: #1e2023; }
.pl-ai-shortcut { color: #7f858e; font-size: 10.5px; white-space: nowrap; }
.pl-ai-foot .pl-btn { height: 34px; }
.pl-ai-submit .pl-spinner { width: 13px; height: 13px; border-width: 1.6px; }
`;
