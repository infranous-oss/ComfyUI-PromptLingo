from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from promptlingo.errors import ConflictError, NotFoundError, PromptLingoError, ValidationError
from promptlingo.providers import PROVIDER_PRESETS
from promptlingo.seed_prompts import DEFAULT_PROMPT_ENTRIES, DEFAULT_PROMPT_GROUPS, DEFAULT_PROMPT_SEED_VERSION
from promptlingo.store import PromptLingoStore


class StoreTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self._temp = tempfile.TemporaryDirectory()
        self.store = PromptLingoStore(self._temp.name)

    def tearDown(self) -> None:
        self._temp.cleanup()

    def test_fresh_settings_cover_every_provider_without_secrets(self) -> None:
        settings = self.store.get_public_settings()
        self.assertEqual(settings["active"], "deepseek")
        self.assertEqual(settings["timeout_seconds"], 90)
        self.assertEqual(settings["default_target"], "en_tags")
        self.assertEqual(set(settings["profiles"]), {p.id for p in PROVIDER_PRESETS})
        for profile in settings["profiles"].values():
            self.assertNotIn("api_key", profile)
            self.assertFalse(profile["has_key"])
        self.assertFalse(self.store.settings_path.exists())

    def test_key_is_persisted_but_only_mask_is_public(self) -> None:
        secret = "sk-super-secret-value-987654321"
        public = self.store.save_settings(
            {
                "active": "deepseek",
                "timeout_seconds": 75,
                "default_target": "en_natural",
                "profile": {"base_url": "https://api.deepseek.com/", "model": "deepseek-flash", "api_key": secret},
            }
        )
        self.assertEqual(public["timeout_seconds"], 75)
        self.assertEqual(public["default_target"], "en_natural")
        profile = public["profiles"]["deepseek"]
        self.assertTrue(profile["has_key"])
        self.assertEqual(profile["api_key_hint"], "••••••••4321")
        serialized = json.dumps(public, ensure_ascii=False)
        self.assertNotIn(secret, serialized)
        self.assertNotIn("api_key\"", serialized)

        raw = json.loads(self.store.settings_path.read_text(encoding="utf-8"))
        self.assertEqual(raw["profiles"]["deepseek"]["api_key"], secret)
        self.assertEqual(raw["profiles"]["deepseek"]["base_url"], "https://api.deepseek.com")
        reloaded = PromptLingoStore(self._temp.name).get_public_settings()
        self.assertTrue(reloaded["profiles"]["deepseek"]["has_key"])
        self.assertEqual(reloaded["timeout_seconds"], 75)
        self.assertEqual(reloaded["default_target"], "en_natural")
        self.assertEqual(raw["default_target"], "en_natural")

    def test_blank_key_keeps_saved_key_and_clear_removes_it(self) -> None:
        secret = "sk-keep-me-12345678"
        self.store.save_settings({"active": "deepseek", "profile": {"base_url": "https://api.deepseek.com", "model": "m", "api_key": secret}})
        kept = self.store.save_settings({"active": "deepseek", "profile": {"base_url": "https://api.deepseek.com", "model": "m2", "api_key": ""}})
        self.assertTrue(kept["profiles"]["deepseek"]["has_key"])
        self.assertEqual(self.store.get_active_profile()["api_key"], secret)
        cleared = self.store.save_settings({"active": "deepseek", "profile": {"base_url": "https://api.deepseek.com", "model": "m2", "clear_key": True}})
        self.assertFalse(cleared["profiles"]["deepseek"]["has_key"])
        self.assertEqual(self.store.get_active_profile()["api_key"], "")

    def test_new_key_overrides_clear_flag(self) -> None:
        old = "old-key-12345678"
        new = "new-key-87654321"
        self.store.save_settings({"active": "deepseek", "profile": {"base_url": "https://api.deepseek.com", "model": "m", "api_key": old}})
        result = self.store.save_settings({"active": "deepseek", "profile": {"base_url": "https://api.deepseek.com", "model": "m", "api_key": new, "clear_key": True}})
        self.assertEqual(result["profiles"]["deepseek"]["api_key_hint"][-4:], "4321")
        self.assertEqual(self.store.get_active_profile()["api_key"], new)

    def test_switching_providers_never_reuses_another_providers_key(self) -> None:
        self.store.save_settings({"active": "deepseek", "profile": {"base_url": "https://api.deepseek.com", "model": "deepseek-flash", "api_key": "sk-deepseek-123456"}})
        selected = self.store.save_settings(
            {"active": "openai", "profile": {"base_url": "https://api.openai.com/v1", "model": "gpt-5.4-mini"}}
        )
        self.assertEqual(selected["active"], "openai")
        self.assertFalse(selected["profiles"]["openai"]["has_key"])
        runtime = self.store.get_active_profile()
        self.assertEqual(runtime["id"], "openai")
        self.assertEqual(runtime["api_key"], "")
        self.assertTrue(selected["profiles"]["deepseek"]["has_key"])

    def test_invalid_settings_are_rejected_without_writing(self) -> None:
        bad_payloads = [
            {"active": "does-not-exist", "profile": {}},
            {"active": "custom", "timeout_seconds": 2, "profile": {"base_url": "http://localhost:1234/v1", "model": "m"}},
            {"active": "custom", "timeout_seconds": True, "profile": {"base_url": "http://localhost:1234/v1", "model": "m"}},
            {"active": "deepseek", "profile": {"base_url": "ftp://example.com", "model": "m"}},
            {"active": "deepseek", "profile": {"base_url": "https://user:pass@example.com/v1", "model": "m"}},
            {"active": "deepseek", "profile": {"base_url": "https://example.com/v1?key=x", "model": "m"}},
            {"active": "deepseek", "profile": {"base_url": "https://example.com/v1", "model": "   "}},
            {"active": "deepseek", "profile": {"base_url": "https://example.com/v1", "model": "m", "api_key": 123}},
            {"active": "deepseek", "default_target": "klingon", "profile": {"base_url": "https://example.com/v1", "model": "m"}},
            {"active": "deepseek", "default_target": 42, "profile": {"base_url": "https://example.com/v1", "model": "m"}},
        ]
        for payload in bad_payloads:
            with self.subTest(payload=payload):
                with self.assertRaises(ValidationError):
                    self.store.save_settings(payload)
        self.assertFalse(self.store.settings_path.exists())

    def test_templates_crud_searchable_fields_and_duplicate_names(self) -> None:
        first = self.store.create_template({"name": "  电影感人像  ", "category": " 人像 ", "content": "  中文提示词，\n第二行  "})
        self.assertEqual(first["name"], "电影感人像")
        self.assertEqual(first["category"], "人像")
        self.assertEqual(first["content"], "  中文提示词，\n第二行  ")
        self.assertRegex(first["id"], r"^[0-9a-f]{32}$")
        self.assertEqual(first["created_at"], first["updated_at"])
        with self.assertRaises(ConflictError) as duplicate:
            self.store.create_template({"name": "电影感人像", "content": "other"})
        self.assertEqual(duplicate.exception.code, "template_name_exists")
        second = self.store.create_template({"name": "Cat", "content": "a cat"})
        self.assertEqual([t["id"] for t in self.store.list_templates()], [second["id"], first["id"]])
        updated = self.store.update_template(first["id"], {"category": "", "content": "新的内容"})
        self.assertEqual(updated["name"], "电影感人像")
        self.assertEqual(updated["content"], "新的内容")
        self.assertEqual([t["id"] for t in self.store.list_templates()], [first["id"], second["id"]])
        with self.assertRaises(ConflictError):
            self.store.update_template(first["id"], {"name": "cat"})
        self.store.delete_template(second["id"])
        self.assertEqual([t["id"] for t in self.store.list_templates()], [first["id"]])
        with self.assertRaises(NotFoundError):
            self.store.delete_template(second["id"])

    def test_template_validation(self) -> None:
        with self.assertRaises(ValidationError) as missing:
            self.store.create_template({"name": " ", "content": "x"})
        self.assertEqual(missing.exception.field, "name")
        with self.assertRaises(ValidationError) as empty:
            self.store.create_template({"name": "a", "content": "   "})
        self.assertEqual(empty.exception.field, "content")
        with self.assertRaises(ValidationError):
            self.store.create_template({"name": "a" * 81, "content": "x"})
        with self.assertRaises(ValidationError):
            self.store.create_template({"name": "a", "content": "x" * 20001})
        with self.assertRaises(ValidationError):
            self.store.create_template({"name": "a", "content": ["not", "text"]})

    def test_phrases_crud_and_duplicate_source(self) -> None:
        item = self.store.create_phrase({"zh": " 杰作 ", "en": " masterpiece ", "category": " 画质 "})
        self.assertEqual((item["zh"], item["en"], item["category"]), ("杰作", "masterpiece", "画质"))
        with self.assertRaises(ConflictError) as duplicate:
            self.store.create_phrase({"zh": "杰作", "en": "master work"})
        self.assertEqual(duplicate.exception.code, "phrase_exists")
        self.store.create_phrase({"zh": "杰作般的", "en": "masterful"})
        updated = self.store.update_phrase(item["id"], {"en": "masterpiece, best quality"})
        self.assertEqual(updated["en"], "masterpiece, best quality")
        with self.assertRaises(ConflictError):
            self.store.update_phrase(item["id"], {"zh": "杰作般的"})
        self.store.delete_phrase(item["id"])
        self.assertEqual([p["zh"] for p in self.store.list_phrases()], ["杰作般的"])
        with self.assertRaises(NotFoundError):
            self.store.update_phrase(item["id"], {"en": "x"})

    def test_glossary_matches_only_present_terms_longest_first(self) -> None:
        self.store.create_phrase({"zh": "高", "en": "high"})
        self.store.create_phrase({"zh": "高细节", "en": "highly detailed"})
        self.store.create_phrase({"zh": "杰作", "en": "masterpiece"})
        self.store.create_phrase({"zh": "masterpiece", "en": "unused"})
        matches = self.store.match_glossary("一幅高细节的杰作 MASTERPIECE")
        self.assertEqual([m["zh"] for m in matches], ["masterpiece", "高细节", "杰作", "高"])
        self.assertEqual(matches[1], {"zh": "高细节", "en": "highly detailed"})
        self.assertEqual(self.store.match_glossary("没有匹配"), [])

    def test_starter_vocabulary_is_unique_categorized_and_one_term_one_expression(self) -> None:
        self.assertEqual(len(DEFAULT_PROMPT_ENTRIES), 210)
        self.assertEqual(len({zh.casefold() for zh, _, _ in DEFAULT_PROMPT_ENTRIES}), 210)
        self.assertEqual(len({en.casefold() for _, en, _ in DEFAULT_PROMPT_ENTRIES}), 210)
        counts = {category: len(entries) for category, entries in DEFAULT_PROMPT_GROUPS}
        self.assertEqual(counts["人物"], 14)
        self.assertEqual(counts["风格"], 19)
        self.assertEqual(counts["构图"], 15)
        for category, entries in DEFAULT_PROMPT_GROUPS:
            self.assertLessEqual(len(category), 30)
            for zh, en in entries:
                self.assertTrue(zh and zh == zh.strip())
                self.assertTrue(en and en == en.strip())
                self.assertNotIn("，", en)
                self.assertNotIn(".", en)
                self.assertNotIn("\n", en)

    def test_default_phrases_seed_once_and_deletions_stay_deleted(self) -> None:
        self.assertEqual(self.store.list_phrases(), [])
        self.assertEqual(self.store.ensure_default_phrases(), 210)
        items = self.store.list_phrases()
        self.assertEqual(len(items), 210)
        self.assertEqual(items[0]["zh"], "少女")
        self.assertEqual(items[0]["category"], "人物")
        by_term = {item["zh"]: item for item in items}
        self.assertEqual(by_term["橘猫"]["en"], "orange cat")
        self.assertEqual(by_term["微笑"]["category"], "表情")
        raw = json.loads(self.store.phrases_path.read_text(encoding="utf-8"))
        self.assertEqual(raw["seed_version"], DEFAULT_PROMPT_SEED_VERSION)

        self.assertEqual(self.store.ensure_default_phrases(), 0)
        self.store.delete_phrase(by_term["橘猫"]["id"])
        edited = self.store.update_phrase(by_term["微笑"]["id"], {"en": "gentle smile", "category": "我的表情"})
        self.assertEqual(edited["en"], "gentle smile")
        self.assertEqual(self.store.ensure_default_phrases(), 0)
        remaining = {item["zh"]: item for item in self.store.list_phrases()}
        self.assertEqual(len(remaining), 209)
        self.assertNotIn("橘猫", remaining)
        self.assertEqual(remaining["微笑"]["en"], "gentle smile")
        self.assertEqual(remaining["微笑"]["category"], "我的表情")

    def test_default_seed_merges_with_legacy_user_entries_without_overwriting(self) -> None:
        self.store.create_phrase({"zh": "橘猫", "en": "my own orange cat", "category": "我的标签"})
        self.store.create_phrase({"zh": "我的自定义词", "en": "my custom expression", "category": "我的分类"})
        self.assertEqual(self.store.ensure_default_phrases(), 209)
        items = self.store.list_phrases()
        self.assertEqual(len(items), 211)
        self.assertEqual([item["zh"] for item in items[:2]], ["我的自定义词", "橘猫"])
        by_term = {item["zh"]: item for item in items}
        self.assertEqual(by_term["橘猫"]["en"], "my own orange cat")
        self.assertEqual(by_term["我的自定义词"]["category"], "我的分类")
        self.assertEqual(by_term["杰作"]["en"], "masterpiece")
        self.assertEqual(self.store.ensure_default_phrases(), 0)
        self.assertEqual(len(self.store.list_phrases()), 211)
        raw = json.loads(self.store.phrases_path.read_text(encoding="utf-8"))
        self.assertEqual(raw["seed_version"], DEFAULT_PROMPT_SEED_VERSION)

    def test_seeded_terms_are_used_by_the_glossary(self) -> None:
        self.store.ensure_default_phrases()
        matches = {pair["zh"]: pair["en"] for pair in self.store.match_glossary("一只橘猫在微笑，画面有柔和光线和浅景深")}
        self.assertEqual(matches["橘猫"], "orange cat")
        self.assertEqual(matches["微笑"], "smiling")
        self.assertEqual(matches["柔和光线"], "soft lighting")
        self.assertEqual(matches["浅景深"], "shallow depth of field")

    def test_corrupt_file_is_reported_as_storage_error(self) -> None:
        self.store.data_dir.mkdir(parents=True, exist_ok=True)
        self.store.templates_path.write_text("{not json", encoding="utf-8")
        with self.assertRaises(PromptLingoError) as ctx:
            self.store.list_templates()
        self.assertEqual(ctx.exception.code, "storage_error")


if __name__ == "__main__":
    unittest.main()
