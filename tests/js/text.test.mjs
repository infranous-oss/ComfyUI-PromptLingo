import assert from "node:assert/strict";
import test from "node:test";

import { filterPhrases, filterTemplates, insertPhrase, isHttpUrl, normaliseQuery, replaceSelection } from "../../web/lib/text.js";
import { TARGETS, findTarget } from "../../web/lib/targets.js";

test("target codes are unique and match the backend contract", () => {
  assert.equal(new Set(TARGETS.map((t) => t.code)).size, TARGETS.length);
  assert.deepEqual(TARGETS.map((t) => t.code), ["en_tags", "en_natural", "ja", "ko", "zh", "fr", "de", "es", "ru"]);
  assert.equal(findTarget("en_tags").label, "英文提示词");
  assert.equal(findTarget("missing"), null);
});

test("insertPhrase starts cleanly in an empty prompt", () => {
  assert.deepEqual(insertPhrase("", 0, 0, "masterpiece"), { value: "masterpiece", caret: 11 });
  assert.deepEqual(insertPhrase("", 0, 0, "  masterpiece  "), { value: "masterpiece", caret: 11 });
});

test("insertPhrase appends with a comma and space when needed", () => {
  const result = insertPhrase("a cat", 5, 5, "masterpiece");
  assert.deepEqual(result, { value: "a cat, masterpiece", caret: 18 });
});

test("insertPhrase respects existing punctuation and whitespace", () => {
  assert.deepEqual(insertPhrase("a cat, ", 7, 7, "masterpiece"), { value: "a cat, masterpiece", caret: 18 });
  assert.deepEqual(insertPhrase("a cat，", 6, 6, "masterpiece"), { value: "a cat，masterpiece", caret: 17 });
  assert.deepEqual(insertPhrase("", 0, 0, "best quality").value, "best quality");
});

test("insertPhrase handles Chinese prose and both sides", () => {
  assert.deepEqual(insertPhrase("一只猫", 3, 3, "masterpiece"), { value: "一只猫, masterpiece", caret: 16 });
  assert.equal(insertPhrase("一只猫在窗边", 1, 1, "masterpiece").value, "一, masterpiece, 只猫在窗边");
  assert.equal(insertPhrase("中文，", 3, 3, "masterpiece").value, "中文，masterpiece");
});

test("insertPhrase replaces a selected range and clamps invalid ranges", () => {
  assert.equal(insertPhrase("a dog running", 2, 5, "cat").value, "a cat running");
  assert.equal(insertPhrase("abc def", 99, 99, "x").value, "abc def, x");
  assert.equal(insertPhrase("abc def", 99, -3, "x").value, "x");
  assert.equal(insertPhrase("abc", 3, 3, "   ").value, "abc");
});

test("multiple consecutive phrases chain with commas from the returned caret", () => {
  let state = { value: "一只橘猫", caret: 4 };
  for (const term of ["orange cat", "smiling", "soft lighting"]) {
    state = insertPhrase(state.value, state.caret, state.caret, term);
  }
  assert.equal(state.value, "一只橘猫, orange cat, smiling, soft lighting");
  assert.equal(state.caret, state.value.length);
});

test("replaceSelection inserts literal template text without smart punctuation", () => {
  assert.deepEqual(replaceSelection("hello world", 6, 11, "世界"), { value: "hello 世界", caret: 8 });
  assert.deepEqual(replaceSelection("", 0, 0, "a, b, c"), { value: "a, b, c", caret: 7 });
  assert.equal(replaceSelection("abc", 2, 1, "X").value, "aXc");
});

test("search helpers are case-insensitive and cover all user-visible fields", () => {
  assert.equal(normaliseQuery("  CyberPunk "), "cyberpunk");
  const templates = [
    { name: "赛博朋克人像", category: "人像", content: "cyberpunk portrait, neon" },
    { name: "风景", category: "自然", content: "mountain lake" },
  ];
  assert.equal(filterTemplates(templates, "NEON").length, 1);
  assert.equal(filterTemplates(templates, "自然")[0].name, "风景");
  assert.equal(filterTemplates(templates, "  ").length, 2);
  assert.equal(filterTemplates(templates, "missing").length, 0);
  const phrases = [
    { zh: "杰作", en: "masterpiece", category: "画质" },
    { zh: "电影光效", en: "cinematic lighting", category: "光影" },
  ];
  assert.equal(filterPhrases(phrases, "MASTER")[0].zh, "杰作");
  assert.equal(filterPhrases(phrases, "光影")[0].en, "cinematic lighting");
  assert.equal(filterPhrases(null, "x").length, 0);
});

test("URL validation accepts only http(s) with a host", () => {
  assert.equal(isHttpUrl("https://api.deepseek.com"), true);
  assert.equal(isHttpUrl("http://127.0.0.1:11434/v1"), true);
  assert.equal(isHttpUrl("not a url"), false);
  assert.equal(isHttpUrl("file:///etc/passwd"), false);
  assert.equal(isHttpUrl("javascript:alert(1)"), false);
});
