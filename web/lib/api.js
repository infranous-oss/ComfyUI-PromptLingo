/** Same-origin client for the Python backend. */

export class ApiError extends Error {
  constructor(code, message, status = 0, details = null) {
    super(message || "请求失败");
    this.name = "ApiError";
    this.code = code || "unknown_error";
    this.status = status;
    this.details = details;
  }
}

export class PromptLingoApi {
  constructor(fetchApi, base = "/promptlingo") {
    this.fetchApi = fetchApi;
    this.base = base;
  }

  async request(path, { method = "GET", body } = {}) {
    const options = { method, headers: { Accept: "application/json" } };
    if (body !== undefined) {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }
    let response;
    try {
      response = await this.fetchApi(`${this.base}${path}`, options);
    } catch {
      throw new ApiError("network_error", "无法连接 PromptLingo 后端。请确认插件已安装、ComfyUI 已重启并刷新页面。");
    }
    let data = null;
    let text = "";
    try {
      text = await response.text();
      if (text) data = JSON.parse(text);
    } catch {
      // Handled below with a useful message rather than exposing raw HTML.
    }
    if (!response.ok || !data || data.ok !== true) {
      const error = data?.error;
      if (error && typeof error.message === "string") {
        throw new ApiError(error.code, error.message, response.status, error);
      }
      if (response.status === 404) {
        throw new ApiError("backend_not_found", "没有找到 PromptLingo 后端接口。请确认插件已完整安装并重启 ComfyUI。", 404);
      }
      throw new ApiError("http_error", `请求失败（HTTP ${response.status}）。请稍后重试，或查看 ComfyUI 控制台日志。`, response.status);
    }
    return data;
  }

  bootstrap() {
    return this.request("/bootstrap");
  }

  saveSettings(payload) {
    return this.request("/settings", { method: "PUT", body: payload });
  }

  translate(text, target) {
    return this.request("/translate", { method: "POST", body: { text, target } });
  }

  rewrite(text, instruction) {
    return this.request("/rewrite", { method: "POST", body: { text, instruction } });
  }

  createTemplate(payload) {
    return this.request("/templates", { method: "POST", body: payload });
  }

  updateTemplate(id, payload) {
    return this.request(`/templates/${encodeURIComponent(id)}`, { method: "PUT", body: payload });
  }

  deleteTemplate(id) {
    return this.request(`/templates/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  createPhrase(payload) {
    return this.request("/phrases", { method: "POST", body: payload });
  }

  updatePhrase(id, payload) {
    return this.request(`/phrases/${encodeURIComponent(id)}`, { method: "PUT", body: payload });
  }

  deletePhrase(id) {
    return this.request(`/phrases/${encodeURIComponent(id)}`, { method: "DELETE" });
  }
}
