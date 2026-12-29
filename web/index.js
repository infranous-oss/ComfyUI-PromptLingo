import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";
import { PromptLingoApp } from "./lib/app.js";

app.registerExtension({
  name: "PromptLingo.PromptAssistant",
  async setup() {
    try {
      window.__PROMPTLINGO__?.destroy?.();
      const controller = new PromptLingoApp(app, api);
      window.__PROMPTLINGO__ = controller;
      window.PromptLingo = { version: "1.0.0", openSettings: () => controller.openSettings() };
      await controller.start();
      console.info("[PromptLingo] 提示词汉化插件已加载，Translation / Templates / Common words ready.");
    } catch (error) {
      console.error("[PromptLingo] Failed to initialise extension", error);
    }
  },
});
