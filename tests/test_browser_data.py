"""Tests for the browser-data layer: pure helpers, store/session methods and journal ops."""

from __future__ import annotations

import json
import shutil
import tempfile
import unicodedata
import unittest
from pathlib import Path
from unittest import mock

from support import DEFAULT_PASSWORD, tmp_vault
from vault.core import browser_data as bd
from vault.core import journal
from vault.core.session import VaultSession
from vault.errors import BadRequest, SyncReadOnly, VaultLocked


def clone_vault(session: VaultSession, tmp: Path, name: str = "b") -> VaultSession:
    """Create a second unlocked session over a byte-copy of ``session``'s vault home."""
    home = tmp / name
    shutil.copytree(session.home, home)
    runtime = tmp / f"runtime-{name}"
    runtime.mkdir(parents=True, exist_ok=True)
    other = VaultSession(home, runtime_dir=runtime)
    other.unlock(DEFAULT_PASSWORD)
    return other


class BrowserDataTest(unittest.TestCase):
    """Normalisation, validation and search helpers in ``core/browser_data.py``."""

    def test_bookmark_url_rules(self) -> None:
        self.assertEqual(
            bd.normalize_bookmark_url("  https://example.com/a?b=1 \n"),
            "https://example.com/a?b=1",
        )
        for value in (
            "",
            "   ",
            "example.com/no-scheme",
            "https://exa mple.com/",
            "1https://example.com/",
            "https://example.com/" + "x" * 2048,
        ):
            with self.subTest(value=value[:40]):
                with self.assertRaises(BadRequest) as ctx:
                    bd.normalize_bookmark_url(value)
                self.assertEqual(ctx.exception.message, "bookmark_url_invalid")
        with self.assertRaises(BadRequest):
            bd.normalize_bookmark_url(42)
        self.assertEqual(
            bd.normalize_bookmark_url("mailto:user@example.com"),
            "mailto:user@example.com",
        )
        self.assertEqual(
            bd.normalize_bookmark_url("https://example.com/\x01x"),
            "https://example.com/x",
        )

    def test_bookmark_title_and_description(self) -> None:
        nfd = unicodedata.normalize("NFD", "آزمایش")
        self.assertEqual(bd.normalize_bookmark_title(f"  {nfd}   متن  "), "آزمایش متن")
        self.assertEqual(bd.normalize_bookmark_title("a\x01 b\t c"), "a b c")
        self.assertEqual(bd.normalize_bookmark_title("a\x1fb"), "ab")
        for value in ("", "   ", "x" * 301, 7):
            with self.subTest(value=value):
                with self.assertRaises(BadRequest) as ctx:
                    bd.normalize_bookmark_title(value)
                self.assertEqual(ctx.exception.message, "bookmark_title_invalid")
        self.assertEqual(bd.normalize_bookmark_description(None), "")
        self.assertEqual(bd.normalize_bookmark_description(" a\x00b "), "ab")
        self.assertEqual(len(bd.normalize_bookmark_description("x" * 5000)), 4000)
        with self.assertRaises(BadRequest) as ctx:
            bd.normalize_bookmark_description(123)
        self.assertEqual(ctx.exception.message, "invalid_field")
        self.assertEqual(ctx.exception.details, {"field": "description"})

    def test_bookmark_category_and_history_helpers(self) -> None:
        self.assertEqual(bd.normalize_bookmark_category(None), "")
        self.assertEqual(
            bd.normalize_bookmark_category("  کار   و سازمان  "), "کار و سازمان"
        )
        self.assertEqual(bd.normalize_bookmark_category("a\x1cb"), "ab")
        self.assertEqual(len(bd.normalize_bookmark_category("x" * 100)), 60)
        with self.assertRaises(BadRequest) as ctx:
            bd.normalize_bookmark_category(5)
        self.assertEqual(ctx.exception.message, "invalid_field")
        self.assertEqual(ctx.exception.details, {"field": "category"})

        self.assertEqual(
            bd.normalize_history_url("  file:///tmp/x  "), "file:///tmp/x"
        )
        with self.assertRaises(BadRequest) as ctx:
            bd.normalize_history_url("nope")
        self.assertEqual(ctx.exception.message, "history_url_invalid")
        self.assertEqual(
            bd.normalize_history_url("https://example.com/" + "x" * 4076),
            "https://example.com/" + "x" * 4076,
        )
        with self.assertRaises(BadRequest):
            bd.normalize_history_url("https://example.com/" + "x" * 4077)

        self.assertEqual(bd.normalize_history_title(None), "")
        self.assertEqual(bd.normalize_history_title(1234), "1234")
        self.assertEqual(bd.normalize_history_title(" a\x07  b "), "a b")
        self.assertEqual(bd.normalize_history_title("a\x1db"), "ab")
        self.assertEqual(bd.normalize_history_title("x" * 50, limit=10), "x" * 10)
        self.assertEqual(bd.normalize_visit_count(True), 1)
        self.assertEqual(bd.normalize_visit_count("9"), 1)
        self.assertEqual(bd.normalize_visit_count(0), 1)
        self.assertEqual(bd.normalize_visit_count(7), 7)
        self.assertEqual(bd.normalize_visit_count(10**9), 1_000_000)

    def test_fold_query_and_hermes_id(self) -> None:
        self.assertEqual(bd.fold("يادداشت"), bd.fold("یادداشت"))
        self.assertTrue(bd.matches_query("", "anything"))
        self.assertTrue(bd.matches_query("   ", "anything"))
        self.assertTrue(
            bd.matches_query("یادداشت‌ها", "یادداشت‌های من", "https://example.com")
        )
        self.assertTrue(
            bd.matches_query("تست", "متن تست", "https://example.com/تست")
        )
        self.assertFalse(bd.matches_query("تست دیگر", "متن تست"))
        self.assertTrue(bd.matches_query("EXAMPLE", "https://example.com/"))

        first = bd.hermes_bookmark_id("https://example.com/a")
        second = bd.hermes_bookmark_id("https://example.com/a")
        other = bd.hermes_bookmark_id("https://example.com/b")
        self.assertEqual(first, second)
        self.assertNotEqual(first, other)
        self.assertTrue(first.startswith("bm_hermes_"))
        self.assertEqual(len(first), len("bm_hermes_") + 16)
        self.assertEqual(bd.BOOKMARK_SORTS, ("updated_desc", "title_asc", "created_desc"))
        self.assertEqual(bd.MAX_SYNC_HISTORY_ENTRIES, 500)
        self.assertEqual(bd.MAX_SYNC_BOOKMARKS, 500)
        self.assertEqual(bd.MAX_SYNC_REMOVE, 500)
        self.assertEqual(bd.MAX_SYNC_CHATS, 50)
        self.assertEqual(bd.MAX_SYNC_CHAT_CHARS, 4_000_000)

    def test_hermes_id_is_sha1_prefix(self) -> None:
        import hashlib

        url = "https://example.com/x"
        expected = "bm_hermes_" + hashlib.sha1(url.encode("utf-8")).hexdigest()[:16]
        self.assertEqual(bd.hermes_bookmark_id(url), expected)


class BookmarkSessionTest(unittest.TestCase):
    """Create/edit/delete/list bookmarks through the session (and the store beneath it)."""

    def setUp(self) -> None:
        self.session = tmp_vault()

    def tearDown(self) -> None:
        self.session.close()

    def test_create_update_preserves_created_at_and_source(self) -> None:
        saved = self.session.save_bookmark(
            url=" https://example.com/a ",
            title="  عنوان   نخست  ",
            description=" توضیح ",
            category=" کار ",
            source="ui",
        )
        self.assertTrue(saved["created"])
        bookmark = saved["bookmark"]
        self.assertEqual(bookmark["id"][:3], "bm_")
        self.assertEqual(bookmark["url"], "https://example.com/a")
        self.assertEqual(bookmark["title"], "عنوان نخست")
        self.assertEqual(bookmark["description"], "توضیح")
        self.assertEqual(bookmark["category"], "کار")
        self.assertEqual(bookmark["source"], "ui")
        self.assertEqual(self.session.store.count_bookmarks(), 1)

        updated = self.session.save_bookmark(
            bookmark_id=bookmark["id"],
            url="https://example.com/b",
            title="عنوان دوم",
            description="تغییر",
            category="",
            source="browser",
        )
        self.assertFalse(updated["created"])
        row = updated["bookmark"]
        self.assertEqual(row["id"], bookmark["id"])
        self.assertEqual(row["created_at"], bookmark["created_at"])
        self.assertEqual(row["source"], "ui", "an edit keeps the original source")
        self.assertGreaterEqual(row["updated_at"], bookmark["updated_at"])
        self.assertEqual(row["url"], "https://example.com/b")
        self.assertEqual(row["description"], "تغییر")
        self.assertEqual(row["category"], "")

        chosen = self.session.save_bookmark(
            bookmark_id="custom-bookmark_1",
            url="https://example.com/custom",
            title="سفارشی",
        )
        self.assertTrue(chosen["created"])
        self.assertEqual(chosen["bookmark"]["id"], "custom-bookmark_1")
        with self.assertRaises(BadRequest) as ctx:
            self.session.save_bookmark(
                bookmark_id="has space", url="https://example.com/x", title="بد"
            )
        self.assertEqual(ctx.exception.message, "invalid_bookmark_id")
        with self.assertRaises(BadRequest):
            self.session.save_bookmark(
                bookmark_id="x" * 121, url="https://example.com/x", title="بد"
            )

    def test_delete_returns_deleted_flag(self) -> None:
        bookmark = self.session.save_bookmark(
            url="https://example.com/delete", title="حذف"
        )["bookmark"]
        self.assertEqual(
            self.session.delete_bookmark(bookmark["id"]), {"deleted": True}
        )
        self.assertEqual(
            self.session.delete_bookmark(bookmark["id"]), {"deleted": False}
        )
        self.assertIsNone(self.session.store.get_bookmark(bookmark["id"]))
        with self.assertRaises(BadRequest):
            self.session.delete_bookmark("")
        with self.assertRaises(BadRequest):
            self.session.delete_bookmark("x" * 121)

    def test_sync_hermes_bookmarks_is_refused_on_a_read_only_vault(self) -> None:
        manager = mock.Mock(readonly=True, lock_info={"host": "other-host"})
        with mock.patch.object(self.session, "_sync_manager", manager), mock.patch.object(
            self.session, "sync_mode", return_value="legacy"
        ):
            with self.assertRaises(SyncReadOnly):
                self.session.sync_hermes_bookmarks([], [], actor="browser")

    def test_list_filters_sorting_and_facets(self) -> None:
        with mock.patch("vault.core.session.now_ms") as clock:
            clock.side_effect = [1000, 1100, 2000, 2100, 3000, 3100, 4000, 4100]
            self.session.save_bookmark(
                bookmark_id="b1",
                url="https://one.example/",
                title="Beta کار",
                description="متن ویژه",
                category="کار",
            )
            self.session.save_bookmark(
                bookmark_id="b2",
                url="https://two.example/",
                title="alpha",
                category="",
            )
            self.session.save_bookmark(
                bookmark_id="b3",
                url="https://three.example/",
                title="Gamma",
                category="خانه",
            )
            self.session.save_bookmark(
                bookmark_id="b4",
                url="https://four.example/",
                title="Delta",
                category="",
            )
        listed = self.session.list_bookmarks()
        self.assertEqual(listed["total"], 4)
        self.assertEqual(
            [item["id"] for item in listed["bookmarks"]], ["b4", "b3", "b2", "b1"]
        )
        self.assertEqual(
            listed["categories"],
            [{"name": "خانه", "count": 1}, {"name": "کار", "count": 1}],
        )
        self.assertEqual(listed["uncategorized"], 2)

        filtered = self.session.list_bookmarks(query="ویژه")
        self.assertEqual([item["id"] for item in filtered["bookmarks"]], ["b1"])
        self.assertEqual(filtered["total"], 1)
        self.assertEqual(filtered["uncategorized"], 2, "facets are over all rows")

        uncategorized = self.session.list_bookmarks(category="")
        self.assertEqual(
            {item["id"] for item in uncategorized["bookmarks"]}, {"b2", "b4"}
        )
        # Category comparison is folded, so case/forms do not matter.
        by_category = self.session.list_bookmarks(category="کار")
        self.assertEqual([item["id"] for item in by_category["bookmarks"]], ["b1"])

        by_title = self.session.list_bookmarks(sort="title_asc")
        self.assertEqual(
            [item["id"] for item in by_title["bookmarks"]], ["b2", "b1", "b4", "b3"]
        )
        by_created = self.session.list_bookmarks(sort="created_desc")
        self.assertEqual(
            [item["id"] for item in by_created["bookmarks"]], ["b4", "b3", "b2", "b1"]
        )
        with self.assertRaises(BadRequest) as ctx:
            self.session.list_bookmarks(sort="bogus")
        self.assertEqual(ctx.exception.message, "invalid_sort")

    def test_list_bookmarks_pagination_keeps_total_and_facets(self) -> None:
        with mock.patch("vault.core.session.now_ms") as clock:
            clock.side_effect = [1000, 1100, 2000, 2100, 3000, 3100, 4000, 4100, 5000, 5100]
            for index, category in (
                (1, "کار"),
                (2, ""),
                (3, "خانه"),
                (4, ""),
                (5, "کار"),
            ):
                self.session.save_bookmark(
                    bookmark_id=f"b{index}",
                    url=f"https://{index}.example/",
                    title=f"Bookmark {index}",
                    category=category,
                )
        page1 = self.session.list_bookmarks(limit=2, offset=0)
        page2 = self.session.list_bookmarks(limit=2, offset=2)
        self.assertEqual(
            [item["id"] for item in page1["bookmarks"]], ["b5", "b4"]
        )
        self.assertEqual(
            [item["id"] for item in page2["bookmarks"]], ["b3", "b2"]
        )
        for page in (page1, page2):
            self.assertEqual(page["total"], 5)
            self.assertEqual(
                page["categories"],
                [{"name": "خانه", "count": 1}, {"name": "کار", "count": 2}],
            )
            self.assertEqual(page["uncategorized"], 2)
        last = self.session.list_bookmarks(limit=2, offset=4)
        self.assertEqual([item["id"] for item in last["bookmarks"]], ["b1"])
        self.assertEqual(last["total"], 5)
        beyond = self.session.list_bookmarks(limit=2, offset=10)
        self.assertEqual(beyond["bookmarks"], [])
        self.assertEqual(beyond["total"], 5)
        self.assertEqual(beyond["uncategorized"], 2)

        filtered = self.session.list_bookmarks(
            query="Bookmark", category="", limit=1, offset=1
        )
        self.assertEqual(filtered["total"], 2)
        self.assertEqual([item["id"] for item in filtered["bookmarks"]], ["b2"])
        self.assertEqual(filtered["uncategorized"], 2)

        with self.assertRaises(BadRequest) as ctx:
            self.session.list_bookmarks(limit="nope")
        self.assertEqual(ctx.exception.message, "invalid_limit")
        with self.assertRaises(BadRequest) as ctx:
            self.session.list_bookmarks(limit=None)
        self.assertEqual(ctx.exception.message, "invalid_limit")
        with self.assertRaises(BadRequest) as ctx:
            self.session.list_bookmarks(offset="nope")
        self.assertEqual(ctx.exception.message, "invalid_offset")

    def test_bookmark_writes_are_audited_without_content_and_need_unlock(self) -> None:
        activity: list[dict] = []
        self.session.on_activity = activity.append
        marker_url = "https://secret-marker-bookmark.example/path"
        marker_title = "عنوان-محرمانه-یکتا"
        marker_description = "توضیح-محرمانه-یکتا"
        saved = self.session.save_bookmark(
            url=marker_url,
            title=marker_title,
            description=marker_description,
            category="دسته‌اسرار",
        )
        rows = self.session.access_log(limit=50)
        self.assertTrue(rows)
        logged = json.dumps(rows, ensure_ascii=False)
        for marker in (marker_url, marker_title, marker_description, "دسته‌اسرار"):
            self.assertNotIn(marker, logged)
        events = json.dumps(activity, ensure_ascii=False)
        for marker in (marker_url, marker_title, marker_description, "دسته‌اسرار"):
            self.assertNotIn(marker, events)
        saved_id = saved["bookmark"]["id"]
        self.session.delete_bookmark(saved_id)
        locked = tmp_vault()
        try:
            locked.lock()
            with self.assertRaises(VaultLocked):
                locked.save_bookmark(url="https://x.example/", title="x")
            with self.assertRaises(VaultLocked):
                locked.list_bookmarks()
            with self.assertRaises(VaultLocked):
                locked.record_history([])
        finally:
            locked.close()


class HistorySessionTest(unittest.TestCase):
    """record_history/list_history/delete_history/clear_history over a scratch vault."""

    def setUp(self) -> None:
        self.session = tmp_vault()

    def tearDown(self) -> None:
        self.session.close()

    def test_record_history_validation_and_upsert_max(self) -> None:
        written = self.session.record_history(
            [
                {
                    "url": "https://a.example/",
                    "title": "صفحه الف",
                    "visited_at": 1700000000,  # seconds -> milliseconds
                    "visit_count": 2,
                    "updated_at": 1700000000000,
                },
                {
                    "url": "https://b.example/",
                    "title": "  صفحه   ب  ",
                    "visited_at": 1700000005000,
                    "visit_count": 4,
                    "updated_at": 1700000006000,
                },
                {"url": "not-a-url", "title": "bad", "visited_at": 1700000007000},
                {"url": "https://c.example/", "title": "bad time", "visited_at": "x"},
                "not a dict",
            ],
            source="hermes",
        )
        self.assertEqual(written, 2)
        rows = {row["url"]: row for row in self.session.store.all_history()}
        self.assertEqual(set(rows), {"https://a.example/", "https://b.example/"})
        self.assertEqual(rows["https://a.example/"]["visited_at"], 1700000000000)
        self.assertEqual(rows["https://a.example/"]["title"], "صفحه الف")
        self.assertEqual(rows["https://a.example/"]["source"], "hermes")
        self.assertEqual(rows["https://b.example/"]["title"], "صفحه ب")
        self.assertEqual(rows["https://b.example/"]["updated_at"], 1700000006000)

        # A lower visited_at/visit_count must never lower the stored maxima.
        self.assertEqual(
            self.session.record_history(
                [
                    {
                        "url": "https://a.example/",
                        "title": "عنوان تازه",
                        "visited_at": 1600000000000,
                        "visit_count": 1,
                        "updated_at": 1700000100000,
                    }
                ],
                source="hermes",
            ),
            1,
        )
        row = self.session.store.get_history_entry("https://a.example/")
        self.assertEqual(row["visited_at"], 1700000000000)
        self.assertEqual(row["visit_count"], 2)
        self.assertEqual(row["title"], "عنوان تازه")
        self.assertEqual(row["updated_at"], 1700000100000)
        with self.assertRaises(BadRequest) as ctx:
            self.session.record_history("not-a-list")
        self.assertEqual(ctx.exception.message, "invalid_entries")

    def test_list_history_filters_time_and_pagination(self) -> None:
        entries = [
            {"url": "https://a.example/", "title": "آلفا", "visited_at": 1_700_000_001_000, "visit_count": 1},
            {"url": "https://b.example/", "title": "بتا", "visited_at": 1_700_000_002_000, "visit_count": 2},
            {"url": "https://c.example/", "title": "گاما", "visited_at": 1_700_000_003_000, "visit_count": 3},
            {"url": "https://d.example/", "title": "آلفا دوم", "visited_at": 1_700_000_004_000, "visit_count": 1},
        ]
        self.assertEqual(
            self.session.record_history(entries, source="hermes"), 4
        )
        all_rows = self.session.list_history()
        self.assertEqual(all_rows["total"], 4)
        self.assertEqual(
            [row["url"] for row in all_rows["entries"]],
            [
                "https://d.example/",
                "https://c.example/",
                "https://b.example/",
                "https://a.example/",
            ],
        )
        self.assertEqual(
            set(all_rows["entries"][0]),
            {"url", "title", "visited_at", "visit_count", "source"},
        )
        query = self.session.list_history(query="آلفا")
        self.assertEqual(query["total"], 2)
        ranged = self.session.list_history(
            from_ms=1_700_000_002_000, to_ms=1_700_000_003_000
        )
        self.assertEqual(
            {row["url"] for row in ranged["entries"]},
            {"https://b.example/", "https://c.example/"},
        )
        page = self.session.list_history(limit=2, offset=1)
        self.assertEqual(page["total"], 4)
        self.assertEqual(
            [row["url"] for row in page["entries"]],
            ["https://c.example/", "https://b.example/"],
        )
        clamped = self.session.list_history(limit=0)
        self.assertEqual(len(clamped["entries"]), 1)

    def test_delete_history_and_clear_history(self) -> None:
        entries = [
            {"url": "https://a.example/", "title": "A", "visited_at": 1_700_000_001_000},
            {"url": "https://b.example/", "title": "B", "visited_at": 1_700_000_002_000},
            {"url": "https://c.example/", "title": "C", "visited_at": 1_700_000_003_000},
        ]
        self.session.record_history(entries)
        self.assertEqual(
            self.session.delete_history("https://b.example/"), {"deleted": True}
        )
        self.assertEqual(
            self.session.delete_history("https://b.example/"), {"deleted": False}
        )
        self.assertIsNone(self.session.store.get_history_entry("https://b.example/"))
        with self.assertRaises(BadRequest):
            self.session.delete_history("")

        cleared = self.session.clear_history(before_ms=1_700_000_002_000)
        self.assertEqual(cleared, {"removed": 1})
        self.assertIsNone(self.session.store.get_history_entry("https://a.example/"))
        self.assertIsNotNone(self.session.store.get_history_entry("https://c.example/"))
        cleared_all = self.session.clear_history()
        self.assertEqual(cleared_all, {"removed": 1})
        self.assertEqual(self.session.store.count_history(), 0)
        self.assertEqual(self.session.clear_history(), {"removed": 0})


class BrowserJournalTest(unittest.TestCase):
    """Journal ops are sealed, recorded once per mutation and applied on a peer session."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.bridge_ops: list[dict] = []
        self._pending_before = 0

    def tearDown(self) -> None:
        self.session.close()

    def new_ops(self) -> list[dict]:
        """Return ops recorded on the primary session since the previous call."""
        all_ops = journal.pending(self.session.index, limit=1000)
        fresh = all_ops[self._pending_before :]
        self._pending_before = len(all_ops)
        return fresh

    def test_bookmark_ops_are_sealed_and_apply_on_peer(self) -> None:
        self.assertIn("bookmark", journal.OP_KINDS)
        self.assertIn("webhistory", journal.OP_KINDS)
        marker_url = "https://sealed-marker-bookmark.example/path-9f3a"
        marker_title = "عنوان-محرمانه-ژورنال-۸۸"
        marker_description = "توضیح-محرمانه-ژورنال"
        with tempfile.TemporaryDirectory() as tmp:
            peer = clone_vault(self.session, Path(tmp))
            try:
                saved = self.session.save_bookmark(
                    url=marker_url,
                    title=marker_title,
                    description=marker_description,
                    category="دسته",
                )
                ops = self.new_ops()
                self.assertEqual(len(ops), 1)
                op = ops[0]
                self.assertEqual(op["kind"], "bookmark")
                self.assertEqual(op["path"], f"bookmarks/{saved['bookmark']['id']}")
                self.assertEqual(op["payload"]["action"], "upsert")
                self.assertIn("sealed", op["payload"])
                raw = json.dumps(op, ensure_ascii=False, sort_keys=True)
                for marker in (marker_url, marker_title, marker_description):
                    self.assertNotIn(marker, raw)
                self.assertEqual(peer.apply_journal_op(op), "applied")
                restored = peer.store.get_bookmark(saved["bookmark"]["id"])
                self.assertIsNotNone(restored)
                self.assertEqual(restored["url"], marker_url)
                self.assertEqual(restored["title"], marker_title)
                self.assertEqual(restored["description"], marker_description)
                self.assertEqual(restored["category"], "دسته")

                self.session.delete_bookmark(saved["bookmark"]["id"])
                delete_ops = self.new_ops()
                self.assertEqual(len(delete_ops), 1)
                self.assertEqual(delete_ops[0]["payload"]["action"], "delete")
                self.assertEqual(peer.apply_journal_op(delete_ops[0]), "applied")
                self.assertIsNone(peer.store.get_bookmark(saved["bookmark"]["id"]))
            finally:
                peer.close()

    def test_history_ops_are_sealed_and_apply_add_delete_clear(self) -> None:
        marker_url = "https://sealed-marker-history.example/path-7c1b"
        marker_title = "عنوان-تاریخچه-محرمانه-۷۷"
        with tempfile.TemporaryDirectory() as tmp:
            peer = clone_vault(self.session, Path(tmp))
            try:
                written = self.session.record_history(
                    [
                        {
                            "url": marker_url,
                            "title": marker_title,
                            "visited_at": 1_700_000_001_000,
                            "visit_count": 2,
                        },
                        {
                            "url": "https://keep.example/",
                            "title": "بماند",
                            "visited_at": 1_700_000_002_000,
                        },
                    ],
                    source="hermes",
                )
                self.assertEqual(written, 2)
                ops = self.new_ops()
                self.assertEqual(len(ops), 1)
                op = ops[0]
                self.assertEqual(op["kind"], "webhistory")
                self.assertEqual(op["path"], "browser/history")
                self.assertNotIn("entries", op["payload"])
                self.assertIn("sealed", op["payload"])
                raw = json.dumps(op, ensure_ascii=False, sort_keys=True)
                self.assertNotIn(marker_url, raw)
                self.assertNotIn(marker_title, raw)
                self.assertEqual(peer.apply_journal_op(op), "applied")
                self.assertEqual(peer.store.count_history(), 2)
                self.assertEqual(
                    peer.store.get_history_entry(marker_url)["visit_count"], 2
                )

                self.session.delete_history(marker_url)
                delete_ops = self.new_ops()
                self.assertEqual(len(delete_ops), 1)
                self.assertIn("removed", json.loads(
                    peer._open_note(delete_ops[0]["payload"]["sealed"])
                ))
                self.assertEqual(peer.apply_journal_op(delete_ops[0]), "applied")
                self.assertIsNone(peer.store.get_history_entry(marker_url))

                self.session.clear_history(before_ms=1_700_000_003_000)
                clear_ops = self.new_ops()
                self.assertEqual(len(clear_ops), 1)
                self.assertEqual(peer.apply_journal_op(clear_ops[0]), "applied")
                self.assertIsNone(peer.store.get_history_entry("https://keep.example/"))

                self.session.record_history(
                    [
                        {
                            "url": marker_url,
                            "title": "دوباره",
                            "visited_at": 1_700_000_005_000,
                            "updated_at": 1_700_000_005_000,
                        }
                    ]
                )
                self.session.clear_history()
                clear_all_ops = self.new_ops()
                self.assertEqual(len(clear_all_ops), 2)
                for op in clear_all_ops:
                    self.assertEqual(peer.apply_journal_op(op), "applied")
                self.assertEqual(peer.store.count_history(), 0)
            finally:
                peer.close()

    def test_peer_keeps_newer_history_and_ignores_older_updated_at(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            peer = clone_vault(self.session, Path(tmp))
            try:
                peer.store.upsert_history_entry(
                    {
                        "url": "https://newer.example/",
                        "title": "نسخه تازه",
                        "visited_at": 1_700_000_009_000,
                        "visit_count": 5,
                        "source": "hermes",
                        "created_at": 1_700_000_009_000,
                        "updated_at": 1_700_000_009_000,
                    }
                )
                peer.flush()
                self.session.record_history(
                    [
                        {
                            "url": "https://newer.example/",
                            "title": "نسخه قدیمی",
                            "visited_at": 1_700_000_001_000,
                            "visit_count": 1,
                            "updated_at": 1_700_000_001_000,
                        }
                    ]
                )
                ops = self.new_ops()
                self.assertEqual(len(ops), 1)
                self.assertEqual(peer.apply_journal_op(ops[0]), "applied")
                row = peer.store.get_history_entry("https://newer.example/")
                self.assertEqual(row["title"], "نسخه تازه")
                self.assertEqual(row["visited_at"], 1_700_000_009_000)
                self.assertEqual(row["visit_count"], 5)
            finally:
                peer.close()

    def test_peer_keeps_local_rows_newer_than_removed_and_remove_all(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            peer = clone_vault(self.session, Path(tmp))
            try:
                for url, title, updated in (
                    ("https://newer.example/", "تازه", 1_700_000_009_000),
                    ("https://stale.example/", "کهنه", 1_700_000_002_000),
                    ("https://older.example/", "قدیمی", 1_700_000_001_000),
                ):
                    peer.store.upsert_history_entry(
                        {
                            "url": url,
                            "title": title,
                            "visited_at": updated,
                            "visit_count": 1,
                            "source": "hermes",
                            "created_at": updated,
                            "updated_at": updated,
                        }
                    )
                peer.flush()
                removed_payload = {
                    "entries": [],
                    "removed": [
                        {
                            "url": "https://newer.example/",
                            "updated_at": 1_700_000_005_000,
                        },
                        {
                            "url": "https://older.example/",
                            "updated_at": 1_700_000_005_000,
                        },
                    ],
                }
                self.session._journal_op(
                    "webhistory",
                    "browser/history",
                    bump=False,
                    sealed=self.session._seal_note(
                        json.dumps(removed_payload, ensure_ascii=False, sort_keys=True)
                    ),
                )
                ops = self.new_ops()
                self.assertEqual(len(ops), 1)
                self.assertEqual(peer.apply_journal_op(ops[0]), "applied")
                self.assertIsNotNone(
                    peer.store.get_history_entry("https://newer.example/")
                )
                self.assertIsNone(
                    peer.store.get_history_entry("https://older.example/")
                )
                self.assertIsNotNone(
                    peer.store.get_history_entry("https://stale.example/")
                )

                remove_all_payload = {
                    "entries": [],
                    "remove_all": True,
                    "updated_at": 1_700_000_005_000,
                }
                self.session._journal_op(
                    "webhistory",
                    "browser/history",
                    bump=False,
                    sealed=self.session._seal_note(
                        json.dumps(
                            remove_all_payload, ensure_ascii=False, sort_keys=True
                        )
                    ),
                )
                ops = self.new_ops()
                self.assertEqual(len(ops), 1)
                self.assertEqual(peer.apply_journal_op(ops[0]), "applied")
                self.assertIsNotNone(
                    peer.store.get_history_entry("https://newer.example/")
                )
                self.assertIsNone(
                    peer.store.get_history_entry("https://stale.example/")
                )
            finally:
                peer.close()


if __name__ == "__main__":
    unittest.main()
