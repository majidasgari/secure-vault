"""Tests for encrypted chat logs: validation, storage, search, encryption, and sync."""

from __future__ import annotations

import shutil
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

from support import DEFAULT_PASSWORD, tmp_vault
from vault.core import chats as chats_mod
from vault.core import journal, sync_ops
from vault.core.session import VaultSession
from vault.errors import BadRequest, NotFound, VaultLocked


class _MemoryS3:
    """Minimal in-memory S3-compatible bucket for multi-device journal sync tests."""

    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}

    def put(self, key: str, data: bytes, *, if_none_match: bool = False) -> bool:
        if if_none_match and key in self.objects:
            return False
        self.objects[key] = bytes(data)
        return True

    def get(self, key: str) -> bytes | None:
        return self.objects.get(key)

    def list(self, prefix: str = "") -> list[dict[str, object]]:
        return [
            {"key": k, "size": len(v)}
            for k, v in sorted(self.objects.items())
            if k.startswith(prefix)
        ]


class ChatHelpersTest(unittest.TestCase):
    """Pure validation, timestamp parsing, and match excerpting."""

    def test_parse_timestamp_formats(self) -> None:
        # ISO with timezone offset
        ms_offset = chats_mod.parse_timestamp("2025-03-10T18:45:00+03:30")
        expected = int(
            datetime(2025, 3, 10, 15, 15, 0, tzinfo=timezone.utc).timestamp() * 1000
        )
        self.assertEqual(ms_offset, expected)

        # ISO with Z
        ms_z = chats_mod.parse_timestamp("2025-03-10T15:15:00Z")
        self.assertEqual(ms_z, expected)

        # Naive ISO treated as UTC
        ms_naive = chats_mod.parse_timestamp("2025-03-10T15:15:00")
        self.assertEqual(ms_naive, expected)

        # Epoch seconds vs milliseconds
        sec = expected // 1000
        self.assertEqual(chats_mod.parse_timestamp(sec), sec * 1000)
        self.assertEqual(chats_mod.parse_timestamp(str(sec)), sec * 1000)
        self.assertEqual(chats_mod.parse_timestamp(expected), expected)

        # Invalid rejected
        with self.assertRaises(BadRequest):
            chats_mod.parse_timestamp("not-a-date")
        with self.assertRaises(BadRequest):
            chats_mod.parse_timestamp(True)

    def test_validate_chat_id(self) -> None:
        generated = chats_mod.validate_chat_id(None)
        self.assertTrue(generated.startswith("chat_"))
        self.assertEqual(chats_mod.validate_chat_id("my-chat.01_test"), "my-chat.01_test")
        with self.assertRaises(BadRequest):
            chats_mod.validate_chat_id("../escape")
        with self.assertRaises(BadRequest):
            chats_mod.validate_chat_id("has space")

    def test_normalize_messages_roles_and_optional_thinking(self) -> None:
        msgs = chats_mod.normalize_messages(
            [
                {"role": "human", "content": "سلام"},
                {"role": "ai", "content": "درود", "thinking": "بررسی سوال"},
                {"role": "assistant", "content": "بدون تفکر", "thinking": "   "},
                {"role": "system", "content": "دستور سیستم", "timestamp": "2025-01-01T00:00:00Z"},
            ]
        )
        self.assertEqual([m["role"] for m in msgs], ["user", "assistant", "assistant", "system"])
        self.assertNotIn("thinking", msgs[0])
        self.assertEqual(msgs[1]["thinking"], "بررسی سوال")
        self.assertNotIn("thinking", msgs[2])
        self.assertIn("timestamp", msgs[3])

        # Thinking-only message allowed
        only_think = chats_mod.normalize_messages([{"role": "assistant", "content": "", "thinking": "تحلیل"}])
        self.assertEqual(only_think[0]["thinking"], "تحلیل")

        # Completely empty message rejected
        with self.assertRaises(BadRequest):
            chats_mod.normalize_messages([{"role": "user", "content": "   "}])

        # Unknown role rejected
        with self.assertRaises(BadRequest):
            chats_mod.normalize_messages([{"role": "wizard", "content": "hi"}])

    def test_find_chat_match_priority(self) -> None:
        msgs = [
            {"role": "user", "content": "سوال درباره پایتون"},
            {"role": "assistant", "content": "پاسخ کوتاه", "thinking": "تحلیل دقیق کوانتوم"},
        ]
        hit_title = chats_mod.find_chat_match("گفتگو پایتون", msgs, "claude", ["برنامه‌نویسی"], "پایتون")
        self.assertEqual(hit_title["match_field"], "title")

        hit_msg = chats_mod.find_chat_match("عنوان", msgs, "claude", [], "پاسخ")
        self.assertEqual(hit_msg["match_field"], "message")
        self.assertEqual(hit_msg["message_index"], 1)
        self.assertEqual(hit_msg["message_role"], "assistant")

        hit_think = chats_mod.find_chat_match("عنوان", msgs, "claude", [], "کوانتوم", include_thinking=True)
        self.assertEqual(hit_think["match_field"], "thinking")
        self.assertEqual(hit_think["message_index"], 1)


class ChatSessionTest(unittest.TestCase):
    """End-to-end encrypted storage, FTS5 search, locking, encryption invariant, and sync."""

    def setUp(self) -> None:
        self.session = tmp_vault()

    def tearDown(self) -> None:
        self.session.close()

    def test_historical_timestamp_sorting_and_thinking(self) -> None:
        old = self.session.save_chat(
            title="چت قدیمی",
            chat_time="2024-06-01T12:00:00Z",
            source="claude",
            model="claude-3.5",
            tags=["آرشیو", "پایتون"],
            messages=[
                {"role": "user", "content": "سوال قدیمی"},
                {"role": "assistant", "content": "پاسخ قدیمی", "thinking": "استدلال مخفی"},
            ],
            actor="mcp",
        )
        new = self.session.save_chat(
            title="چت جدیدتر",
            chat_time="2025-05-20T09:30:00+03:30",
            source="gemini",
            messages=[
                {"role": "user", "content": "سلام"},
                {"role": "assistant", "content": "سلام! چطور کمک کنم؟"},
            ],
            actor="mcp",
        )
        self.assertTrue(old["created"])
        self.assertTrue(old["has_thinking"])
        self.assertFalse(new["has_thinking"])

        listed = self.session.list_chats()
        self.assertEqual(listed["total"], 2)
        self.assertEqual([c["id"] for c in listed["chats"]], [new["id"], old["id"]])
        self.assertEqual({s["source"] for s in listed["sources"]}, {"claude", "gemini"})

        without_thinking = self.session.get_chat(old["id"], include_thinking=False)
        self.assertNotIn("thinking", without_thinking["messages"][1])
        with_thinking = self.session.get_chat(old["id"], include_thinking=True)
        self.assertEqual(with_thinking["messages"][1]["thinking"], "استدلال مخفی")

    def test_idempotent_update_and_append(self) -> None:
        first = self.session.save_chat(
            chat_id="shared-thread-1",
            title="طراحی معماری",
            chat_time="2025-02-01T10:00:00Z",
            source="hermes",
            messages=[{"role": "user", "content": "ایده اولیه"}],
        )
        self.assertTrue(first["created"])

        updated = self.session.save_chat(
            chat_id="shared-thread-1",
            title="طراحی معماری نسخه ۲",
            chat_time="2025-02-01T10:00:00Z",
            source="hermes",
            messages=[{"role": "user", "content": "ایده اولیه"}],
        )
        self.assertFalse(updated["created"])
        self.assertEqual(updated["created_at"], first["created_at"])
        self.assertEqual(updated["title"], "طراحی معماری نسخه ۲")

        appended = self.session.append_chat_messages(
            "shared-thread-1",
            [{"role": "assistant", "content": "پیشنهاد جدید", "thinking": "بررسی گزینه‌ها"}],
        )
        self.assertEqual(appended["appended"], 1)
        self.assertEqual(appended["message_count"], 2)
        self.assertTrue(appended["has_thinking"])

    def test_search_persian_thinking_filters_and_substring(self) -> None:
        self.session.save_chat(
            chat_id="c1",
            title="تحليل داده",  # Arabic yeh
            chat_time="2025-01-10T10:00:00Z",
            source="claude",
            tags=["داده"],
            messages=[
                {"role": "user", "content": "كتاب خوب درباره شبكه"},  # Arabic kaf
                {"role": "assistant", "content": "پاسخ نهایی", "thinking": "واژه_خاص_تفکر_۹۹"},
            ],
        )
        self.session.save_chat(
            chat_id="c2",
            title="برنامه سفر",
            chat_time="2025-03-10T10:00:00Z",
            source="gemini",
            tags=["سفر"],
            messages=[
                {"role": "user", "content": "مسیر تهران به شیراز با قطار"},
            ],
        )

        # Persian normalization (Persian yeh/kaf matching Arabic yeh/kaf)
        res_fa = self.session.search_chats("کتاب شبکه")
        self.assertEqual(res_fa["count"], 1)
        self.assertEqual(res_fa["results"][0]["id"], "c1")

        # Thinking match included vs excluded
        hit_with_think = self.session.search_chats("واژه_خاص_تفکر", include_thinking=True)
        self.assertEqual(hit_with_think["count"], 1)
        self.assertEqual(hit_with_think["results"][0]["match_field"], "thinking")

        hit_no_think = self.session.search_chats("واژه_خاص_تفکر", include_thinking=False)
        self.assertEqual(hit_no_think["count"], 0)

        # Source & tag filters
        hit_src = self.session.search_chats("تهران", source="claude")
        self.assertEqual(hit_src["count"], 0)
        hit_src_ok = self.session.search_chats("تهران", source="gemini", tag="سفر")
        self.assertEqual(hit_src_ok["count"], 1)

        # Infix substring fallback
        hit_infix = self.session.search_chats("خاص_تفکر")
        self.assertEqual(hit_infix["count"], 1)

    def test_delete_and_reindex(self) -> None:
        self.session.save_chat(
            chat_id="del-1",
            title="قابل حذف",
            messages=[{"role": "user", "content": "محتوای یکتا برای حذف"}],
        )
        self.session.reindex_search()
        self.assertEqual(self.session.search_chats("یکتا")["count"], 1)

        deleted = self.session.delete_chat("del-1")
        self.assertTrue(deleted["deleted"])
        self.assertEqual(self.session.search_chats("یکتا")["count"], 0)
        with self.assertRaises(NotFound):
            self.session.get_chat("del-1")
        with self.assertRaises(NotFound):
            self.session.delete_chat("del-1")

    def test_locked_mode_blocks_all_chat_operations(self) -> None:
        saved = self.session.save_chat(
            chat_id="lock-1",
            title="قفل شده",
            messages=[{"role": "user", "content": "متن"}],
        )
        self.session.lock()
        with self.assertRaises(VaultLocked):
            self.session.list_chats()
        with self.assertRaises(VaultLocked):
            self.session.get_chat(saved["id"])
        with self.assertRaises(VaultLocked):
            self.session.search_chats("قفل")
        with self.assertRaises(VaultLocked):
            self.session.save_chat(title="x", messages=[{"role": "user", "content": "y"}])
        with self.assertRaises(VaultLocked):
            self.session.append_chat_messages(saved["id"], [{"role": "user", "content": "z"}])
        with self.assertRaises(VaultLocked):
            self.session.delete_chat(saved["id"])

    def test_no_plaintext_chat_data_anywhere_in_vault_home(self) -> None:
        m_title = "CHAT-TITLE-MARKER-98f1a2"
        m_body = "CHAT-BODY-MARKER-77c3b4"
        m_think = "CHAT-THINK-MARKER-55d9e6"
        self.session.save_chat(
            chat_id="enc-check-1",
            title=m_title,
            source="claude",
            messages=[{"role": "user", "content": m_body, "thinking": m_think}],
        )
        self.session.flush()
        home = self.session.home
        hits: list[str] = []
        for p in home.rglob("*"):
            if p.is_file():
                data = p.read_bytes()
                for marker in (m_title, m_body, m_think):
                    if marker.encode("utf-8") in data:
                        hits.append(f"{p.relative_to(home)}:{marker}")
        self.assertEqual(hits, [], f"plaintext chat markers leaked to disk: {hits}")

    def test_multi_device_journal_sync_for_chats(self) -> None:
        tmp = Path(tempfile.mkdtemp(prefix="sv-chat-sync-"))
        try:
            home_a = tmp / "a"
            home_b = tmp / "b"
            s_a = VaultSession.create(home_a, DEFAULT_PASSWORD)
            s_a.set_sync_mode("journal")
            # Clone vault metadata so B shares the same master key & vault_id.
            shutil.copytree(home_a, home_b)
            s_b = VaultSession(home_b)
            s_b.unlock(DEFAULT_PASSWORD)
            # Ensure distinct client IDs for A and B
            s_a._journal_client = "client-a"
            s_b._journal_client = "client-b"

            bucket = _MemoryS3()
            t_a = sync_ops.OpsTransport(
                bucket,
                prefix="v/",
                vault_id=str(s_a.meta.vault_id or ""),
                client_id="client-a",
                blob_path=lambda bid: s_a.fs.blob_path(bid),
                handler=s_a.apply_journal_op,
            )
            t_b = sync_ops.OpsTransport(
                bucket,
                prefix="v/",
                vault_id=str(s_b.meta.vault_id or ""),
                client_id="client-b",
                blob_path=lambda bid: s_b.fs.blob_path(bid),
                handler=s_b.apply_journal_op,
            )

            s_a.save_chat(
                chat_id="sync-chat-1",
                title="گفتگو همگام",
                chat_time="2025-04-01T14:20:00Z",
                source="claude",
                tags=["سینک"],
                messages=[
                    {"role": "user", "content": "سلام از دستگاه الف"},
                    {"role": "assistant", "content": "پاسخ همگام‌شده", "thinking": "تفکر الف"},
                ],
            )
            t_a.push(s_a.index)
            t_b.pull(s_b.index)

            got_b = s_b.get_chat("sync-chat-1")
            self.assertEqual(got_b["title"], "گفتگو همگام")
            self.assertEqual(got_b["messages"][1]["thinking"], "تفکر الف")
            self.assertEqual(s_b.search_chats("همگام")["count"], 1)

            # Delete propagates from A to B
            s_a.delete_chat("sync-chat-1")
            t_a.push(s_a.index)
            t_b.pull(s_b.index)
            with self.assertRaises(NotFound):
                s_b.get_chat("sync-chat-1")
            self.assertEqual(s_b.search_chats("همگام")["count"], 0)

            s_a.close()
            s_b.close()
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_project_facets_filters_sorting_search_pagination_and_bulk_delete(self) -> None:
        self.session.save_chat(
            chat_id="p1",
            title="Alpha task",
            chat_time="2025-01-01T10:00:00Z",
            source="claude",
            project="secure-vault",
            model="sonnet",
            tags=["arch", "backend"],
            messages=[{"role": "user", "content": "one"}],
        )
        self.session.save_chat(
            chat_id="p2",
            title="Beta task",
            chat_time="2025-02-01T10:00:00Z",
            source="antigravity",
            project="najm-portal",
            model="neon",
            tags=["ui"],
            messages=[
                {"role": "user", "content": "two"},
                {"role": "assistant", "content": "reply", "thinking": "deep note"},
            ],
        )
        self.session.save_chat(
            chat_id="p3",
            title="Gamma task",
            chat_time="2025-03-01T10:00:00Z",
            source="antigravity",
            project="",
            model="neon",
            messages=[
                {"role": "user", "content": "three"},
                {"role": "assistant", "content": "four"},
                {"role": "user", "content": "five"},
            ],
        )

        # Project filter & __none__ sentinel
        sv_list = self.session.list_chats(project="secure-vault")
        self.assertEqual([c["id"] for c in sv_list["chats"]], ["p1"])
        none_list = self.session.list_chats(project="__none__")
        self.assertEqual([c["id"] for c in none_list["chats"]], ["p3"])

        # Facets
        facets = sv_list["facets"]
        self.assertEqual({x["name"] for x in facets["projects"]}, {"secure-vault", "najm-portal"})
        self.assertEqual({x["name"] for x in facets["sources"]}, {"claude", "antigravity"})
        self.assertEqual({x["name"] for x in facets["models"]}, {"sonnet", "neon"})
        self.assertEqual({x["name"] for x in facets["tags"]}, {"arch", "backend", "ui"})

        # has_thinking filter
        only_think = self.session.list_chats(has_thinking=True)
        self.assertEqual([c["id"] for c in only_think["chats"]], ["p2"])
        no_think = self.session.list_chats(has_thinking=False)
        self.assertEqual({c["id"] for c in no_think["chats"]}, {"p1", "p3"})

        # Sorting
        self.assertEqual(
            [c["id"] for c in self.session.list_chats(sort="time_asc")["chats"]],
            ["p1", "p2", "p3"],
        )
        self.assertEqual(
            [c["id"] for c in self.session.list_chats(sort="messages_desc")["chats"]],
            ["p3", "p2", "p1"],
        )
        self.assertEqual(
            [c["id"] for c in self.session.list_chats(sort="title_asc")["chats"]],
            ["p1", "p2", "p3"],
        )

        # Search by project name returns match_field == "project"
        proj_hit = self.session.search_chats("najm-portal")
        self.assertEqual(proj_hit["total"], 1)
        self.assertEqual(proj_hit["results"][0]["match_field"], "project")

        # Search pagination
        page1 = self.session.search_chats("task", limit=2, offset=0, sort="time_asc")
        page2 = self.session.search_chats("task", limit=2, offset=2, sort="time_asc")
        self.assertEqual(page1["total"], 3)
        self.assertEqual([r["id"] for r in page1["results"]], ["p1", "p2"])
        self.assertEqual([r["id"] for r in page2["results"]], ["p3"])

        # Bulk delete
        res = self.session.delete_chats(["p1", "p3", "missing-id"])
        self.assertEqual(set(res["deleted"]), {"p1", "p3"})
        self.assertEqual(res["not_found"], ["missing-id"])
        self.assertEqual(res["count"], 2)
        self.assertEqual(self.session.list_chats()["total"], 1)

    def test_store_migrates_pre_project_chats_schema(self) -> None:
        import sqlite3
        from vault.core.store import SecureStore

        self.session.save_chat(
            chat_id="legacy-1",
            title="Legacy chat",
            source="claude",
            messages=[{"role": "user", "content": "kept across migration"}],
        )
        conn = self.session.store._conn
        assert conn is not None
        # Simulate an older store without `project` column on chats/fts_chats.
        conn.execute("DROP TABLE fts_chats")
        conn.execute("ALTER TABLE chats RENAME TO chats_new")
        conn.execute(
            "CREATE TABLE chats("
            "chat_id TEXT PRIMARY KEY, title TEXT NOT NULL, chat_time INTEGER NOT NULL, "
            "source TEXT NOT NULL DEFAULT '', model TEXT NOT NULL DEFAULT '', "
            "tags_json TEXT NOT NULL DEFAULT '[]', messages_json TEXT NOT NULL, "
            "message_count INTEGER NOT NULL DEFAULT 0, has_thinking INTEGER NOT NULL DEFAULT 0, "
            "preview TEXT NOT NULL DEFAULT '', blob_id TEXT, "
            "created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"
        )
        conn.execute(
            "INSERT INTO chats SELECT chat_id, title, chat_time, source, model, tags_json, "
            "messages_json, message_count, has_thinking, preview, blob_id, created_at, updated_at "
            "FROM chats_new"
        )
        conn.execute("DROP TABLE chats_new")
        conn.execute(
            "CREATE VIRTUAL TABLE fts_chats USING fts5("
            "title, body, thinking, source, tags, chat_id UNINDEXED, "
            'tokenize="unicode61 remove_diacritics 2")'
        )
        conn.commit()

        SecureStore._migrate_chats(conn)
        conn.commit()

        chat_cols = {str(r["name"]) for r in conn.execute("PRAGMA table_info(chats)").fetchall()}
        fts_cols = {str(r["name"]) for r in conn.execute("PRAGMA table_info(fts_chats)").fetchall()}
        self.assertIn("project", chat_cols)
        self.assertIn("project", fts_cols)
        got = self.session.get_chat("legacy-1")
        self.assertEqual(got["title"], "Legacy chat")
        self.assertEqual(got["project"], "")
        self.assertEqual(self.session.search_chats("migration")["total"], 1)

    def test_store_open_migrates_pre_project_chats_schema(self) -> None:
        from vault.core.store import SecureStore

        self.session.save_chat(
            chat_id="legacy-open-1",
            title="Legacy chat open",
            source="claude",
            messages=[{"role": "user", "content": "kept across reopen migration"}],
        )
        home = self.session.home
        master_key = bytes(self.session._master_key)
        runtime = self.session._runtime
        conn = self.session.store._conn
        assert conn is not None
        old_fts_row = conn.execute(
            "SELECT title, body, thinking, source, tags, chat_id FROM fts_chats "
            "WHERE chat_id=?",
            ("legacy-open-1",),
        ).fetchone()
        # Simulate an older store without `project` column on chats/fts_chats.
        conn.execute("DROP TABLE fts_chats")
        conn.execute("ALTER TABLE chats RENAME TO chats_new")
        conn.execute(
            "CREATE TABLE chats("
            "chat_id TEXT PRIMARY KEY, title TEXT NOT NULL, chat_time INTEGER NOT NULL, "
            "source TEXT NOT NULL DEFAULT '', model TEXT NOT NULL DEFAULT '', "
            "tags_json TEXT NOT NULL DEFAULT '[]', messages_json TEXT NOT NULL, "
            "message_count INTEGER NOT NULL DEFAULT 0, has_thinking INTEGER NOT NULL DEFAULT 0, "
            "preview TEXT NOT NULL DEFAULT '', blob_id TEXT, "
            "created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"
        )
        conn.execute(
            "INSERT INTO chats SELECT chat_id, title, chat_time, source, model, tags_json, "
            "messages_json, message_count, has_thinking, preview, blob_id, created_at, updated_at "
            "FROM chats_new"
        )
        conn.execute("DROP TABLE chats_new")
        conn.execute(
            "CREATE VIRTUAL TABLE fts_chats USING fts5("
            "title, body, thinking, source, tags, chat_id UNINDEXED, "
            'tokenize="unicode61 remove_diacritics 2")'
        )
        if old_fts_row is not None:
            conn.execute(
                "INSERT INTO fts_chats(title, body, thinking, source, tags, chat_id) "
                "VALUES(?,?,?,?,?,?)",
                tuple(old_fts_row),
            )
        self.session.store.mark_dirty()
        self.session.close()

        reopened = SecureStore.open(home, master_key, runtime)
        try:
            conn = reopened._conn
            assert conn is not None
            chat_cols = {
                str(r["name"]) for r in conn.execute("PRAGMA table_info(chats)").fetchall()
            }
            fts_cols = {
                str(r["name"]) for r in conn.execute("PRAGMA table_info(fts_chats)").fetchall()
            }
            self.assertIn("project", chat_cols)
            self.assertIn("project", fts_cols)
            indexes = {
                str(r["name"])
                for r in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='index'"
                ).fetchall()
            }
            self.assertIn("idx_chats_project", indexes)
            got = reopened.get_chat("legacy-open-1")
            self.assertIsNotNone(got)
            assert got is not None
            self.assertEqual(got["title"], "Legacy chat open")
            self.assertEqual(got["project"], "")
            results, total = reopened.search_chats("migration")
            self.assertEqual(total, 1)
            self.assertEqual(results[0]["id"], "legacy-open-1")
        finally:
            reopened.close()


if __name__ == "__main__":
    unittest.main()
