"""Tests for vault.core.session (SPEC/06 §2 test_session)."""

from __future__ import annotations

import unittest
from unittest import mock

from support import DEFAULT_PASSWORD, assert_no_plaintext, tmp_vault
from vault.core import session as session_module
from vault.errors import (
    BadRequest,
    DowngradeForbidden,
    NotFound,
    PermissionDenied,
    Unauthorized,
    VaultLocked,
)

#: A 1x1 PNG, used as a favicon label in the metadata tests.
FAVICON = (
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ"
    "AAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)


class SessionLifecycleTest(unittest.TestCase):
    """Create/unlock/lock and lock-state enforcement."""

    def setUp(self) -> None:
        self.session = tmp_vault()

    def tearDown(self) -> None:
        self.session.close()

    def test_create_unlock_lock_unlock(self) -> None:
        """The create -> lock -> unlock cycle works."""
        self.assertFalse(self.session.is_locked)
        self.session.lock()
        self.assertTrue(self.session.is_locked)
        self.session.unlock(DEFAULT_PASSWORD)
        self.assertFalse(self.session.is_locked)

    def test_wrong_password(self) -> None:
        """A wrong password raises Unauthorized('bad_password')."""
        self.session.lock()
        with self.assertRaises(Unauthorized) as ctx:
            self.session.unlock("definitely wrong")
        self.assertEqual(ctx.exception.message, "bad_password")

    def test_locked_methods_raise(self) -> None:
        """Content methods raise VaultLocked while locked."""
        self.session.write_file("a.md", b"content")
        self.session.lock()
        calls = [
            lambda: self.session.read_text("a.md"),
            lambda: self.session.write_file("b.md", b"x"),
            lambda: self.session.mkdir("d"),
            lambda: self.session.delete("a.md"),
            lambda: self.session.set_tags("a.md", []),
            lambda: self.session.folder_note("a.md"),
            lambda: self.session.set_folder_note("a.md", "x"),
            lambda: self.session.search_text("content"),
            lambda: self.session.set_sensitivity("a.md", "secret"),
        ]
        for call in calls:
            with self.assertRaises(VaultLocked):
                call()

    def test_list_folder_works_while_locked(self) -> None:
        """Metadata listing works while locked; content does not."""
        self.session.write_file("a.md", b"content")
        self.session.lock()
        result = self.session.list_folder("/")
        self.assertIn("a.md", {e["logical_path"] for e in result["entries"]})
        with self.assertRaises(VaultLocked):
            self.session.read_text("a.md")


class SessionFileOpsTest(unittest.TestCase):
    """File, directory, tag and note operations."""

    def setUp(self) -> None:
        self.session = tmp_vault()

    def tearDown(self) -> None:
        self.session.close()

    def test_file_operations(self) -> None:
        """write/read/move/copy/delete/mkdir/tags/folder notes."""
        session = self.session
        session.mkdir("notes")
        session.write_file("notes/a.md", b"hello")
        self.assertEqual(session.read_text("notes/a.md"), "hello")
        session.write_file("notes/b.md", b"world")
        session.move("notes/b.md", "notes/c.md")
        self.assertEqual(session.read_text("notes/c.md"), "world")
        session.copy("notes/c.md", "notes/d.md")
        self.assertEqual(session.read_text("notes/d.md"), "world")
        session.set_tags("notes/a.md", ["x", "y"])
        self.assertEqual(session.index.get_tags("notes/a.md"), ["x", "y"])
        session.set_folder_note("notes", "یادداشت")
        self.assertEqual(session.folder_note("notes"), "یادداشت")
        session.delete("notes/d.md")
        with self.assertRaises(NotFound):
            session.read_text("notes/d.md")

    def test_write_lines(self) -> None:
        """write_lines appends and inserts."""
        session = self.session
        session.write_file("log.txt", b"one")
        session.write_lines("log.txt", "two", mode="append")
        self.assertEqual(session.read_text("log.txt"), "one\ntwo")
        session.write_lines("log.txt", "zero", mode="prepend")
        self.assertEqual(session.read_text("log.txt"), "zero\none\ntwo")
        session.write_lines("log.txt", "mid", mode="insert", at_line=1)
        self.assertEqual(session.read_text("log.txt"), "zero\nmid\none\ntwo")


class SessionPolicyTest(unittest.TestCase):
    """Policy enforcement for the MCP source and the access log."""

    def setUp(self) -> None:
        self.session = tmp_vault()

    def tearDown(self) -> None:
        self.session.close()

    def test_mcp_cannot_create_secret(self) -> None:
        """Creating a non-normal file from MCP is denied; normal is allowed."""
        with self.assertRaises(PermissionDenied):
            self.session.write_file(
                "mcp-secret.md", b"x", source="mcp", sensitivity="secret"
            )
        row = self.session.write_file("mcp-normal.md", b"x", source="mcp")
        self.assertEqual(row["sensitivity"], "normal")

    def test_mcp_may_raise_but_not_lower(self) -> None:
        """MCP may raise sensitivity, never lower it."""
        self.session.write_file("f.md", b"x", source="mcp")
        row = self.session.set_sensitivity("f.md", "secret", source="mcp")
        self.assertEqual(row["sensitivity"], "secret")
        with self.assertRaises(DowngradeForbidden):
            self.session.set_sensitivity("f.md", "normal", source="mcp")

    def test_mcp_read_secret_denied_and_logged(self) -> None:
        """Reading a secret file from MCP is denied and logged."""
        self.session.write_file("sec.md", b"top secret body")
        self.session.set_sensitivity("sec.md", "secret", source="ui")
        with self.assertRaises(PermissionDenied):
            self.session.read_file("sec.md", source="mcp")
        rows = self.session.index.access_log(limit=1)
        self.assertEqual(rows[0]["outcome"], "deny")
        self.assertEqual(rows[0]["code"], "PERMISSION_DENIED")
        self.assertEqual(rows[0]["target_path"], "sec.md")
        self.assertEqual(rows[0]["source"], "mcp")

    def test_mcp_can_maintain_existing_secret(self) -> None:
        """MCP may overwrite content of an existing secret file."""
        self.session.write_file("keep.md", b"v1")
        self.session.set_sensitivity("keep.md", "secret", source="ui")
        row = self.session.write_file("keep.md", b"v2", source="mcp")
        self.assertEqual(row["sensitivity"], "secret")


class SecretRequestTest(unittest.TestCase):
    """request_open_secret / resolve_open_secret handoff."""

    def setUp(self) -> None:
        self.session = tmp_vault()

    def tearDown(self) -> None:
        self.session.close()

    def test_request_open_secretfile(self) -> None:
        """A secretfile request is pending/shown and never returns content."""
        self.session.write_file("sf.md", b"native only content")
        self.session.set_sensitivity("sf.md", "secretfile", source="ui")
        calls: list[dict] = []

        def callback(request: dict) -> str:
            calls.append(request)
            return "shown"

        self.session.on_secret_request = callback
        result = self.session.request_open_secret("sf.md", source="mcp")
        self.assertEqual(result["status"], "shown")
        self.assertTrue(calls)
        self.assertEqual(calls[0]["path"], "sf.md")
        self.assertNotIn("native only content", str(result))

    def test_request_pending_and_resolve(self) -> None:
        """Without a callback the request stays pending and can be resolved."""
        self.session.write_file("sf.md", b"x")
        self.session.set_sensitivity("sf.md", "secretfile", source="ui")
        self.session.on_secret_request = None
        result = self.session.request_open_secret("sf.md", source="mcp")
        self.assertEqual(result["status"], "pending")
        self.assertTrue(self.session.pending_requests())
        resolved = self.session.resolve_open_secret(result["request_id"], approved=True)
        self.assertEqual(resolved["status"], "shown")
        self.assertEqual(self.session.pending_requests(), [])

    def test_request_secret_denied(self) -> None:
        """Requesting a merely secret file is denied."""
        self.session.write_file("s.md", b"x")
        self.session.set_sensitivity("s.md", "secret", source="ui")
        with self.assertRaises(PermissionDenied):
            self.session.request_open_secret("s.md", source="mcp")


class SessionMiscTest(unittest.TestCase):
    """Auto-lock, status, plain storage and plaintext leakage."""

    def test_auto_lock_due(self) -> None:
        """auto_lock_due follows the patched clock and honours 0 = disabled."""
        session = tmp_vault()
        try:
            with mock.patch.object(session_module, "now_ms", return_value=1000):
                session.touch()
            with mock.patch.object(session_module, "now_ms", return_value=1000 + 901_000):
                self.assertTrue(session.auto_lock_due())
            with mock.patch.object(session_module, "now_ms", return_value=1000):
                session.touch()
                self.assertFalse(session.auto_lock_due())
            session.meta.settings["auto_lock_seconds"] = 0
            with mock.patch.object(session_module, "now_ms", return_value=10_000_000):
                self.assertFalse(session.auto_lock_due())
        finally:
            session.close()

    def test_status(self) -> None:
        """status() carries the documented keys."""
        session = tmp_vault()
        try:
            session.write_file("a.md", b"hello")
            status = session.status()
            for key in (
                "locked",
                "home",
                "files",
                "folders",
                "by_level",
                "semantic",
                "auto_lock_seconds",
                "store",
            ):
                self.assertIn(key, status)
            self.assertEqual(status["home"], str(session.home))
            self.assertFalse(status["locked"])
        finally:
            session.close()

    def test_large_file_stored_plain(self) -> None:
        """An 11 MB file with a 1 MB threshold is stored plain."""
        session = tmp_vault(plain_threshold=1024 * 1024)
        try:
            row = session.write_file("big.bin", b"\x00" * (11 * 1024 * 1024))
            self.assertEqual(row["encrypted"], 0)
            self.assertEqual(session.read_file("big.bin")[:4], b"\x00\x00\x00\x00")
        finally:
            session.close()

    def test_no_plaintext_leakage(self) -> None:
        """A marker in a normal note never appears in the vault home."""
        session = tmp_vault()
        try:
            marker = b"TOP-SECRET-MARKER"
            session.write_file("note.md", b"body " + marker)
            assert_no_plaintext(session.home, [marker])
        finally:
            session.close()

    def test_encrypted_content_not_in_store(self) -> None:
        """An encrypted file's content never appears in the encrypted store."""
        session = tmp_vault(plain_threshold=1024 * 1024)
        try:
            marker = b"ENCRYPTED-MARKER-7c1"
            session.write_file("enc.txt", b"hello " + marker)
            assert_no_plaintext(session.home, [marker])
        finally:
            session.close()


if __name__ == "__main__":
    unittest.main()


class EmojiLabelTest(unittest.TestCase):
    """The emoji label of a folder/file (SPEC/01 §6)."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.mkdir("notes")
        self.session.write_file("notes/a.md", b"# a\n")

    def tearDown(self) -> None:
        self.session.close()

    def _entry(self, folder: str, name: str) -> dict:
        """Return the listing row for ``name`` inside ``folder``."""
        entries = self.session.list_folder(folder)["entries"]
        wanted = name if folder == "/" else f"{folder.strip('/')}/{name}"
        return next(item for item in entries if item["logical_path"] == wanted)

    def test_label_a_folder_and_a_file(self) -> None:
        """Both kinds of row can carry a label and it reaches every listing."""
        self.session.set_emoji("notes", "🗂️")
        self.session.set_emoji("notes/a.md", "📝")
        self.assertEqual(self._entry("/", "notes")["emoji"], "🗂️")
        self.assertEqual(self._entry("notes", "a.md")["emoji"], "📝")

    def test_digest_carries_the_label(self) -> None:
        """The digest (what the tree and the desktop app read) carries it too."""
        self.session.set_emoji("notes", "🗂️")
        self.session.set_emoji("notes/a.md", "📝")
        data = self.session.digest("notes", depth=1)
        self.assertEqual(data["emoji"], "🗂️")
        entry = next(item for item in data["entries"] if item["name"] == "a.md")
        self.assertEqual(entry["emoji"], "📝")

    def test_clearing_a_label(self) -> None:
        """``None`` and an empty string both remove the label."""
        self.session.set_emoji("notes", "🗂️")
        self.session.set_emoji("notes", None)
        self.assertIsNone(self._entry("/", "notes")["emoji"])
        self.session.set_emoji("notes", "📁")
        self.session.set_emoji("notes", "")
        self.assertIsNone(self._entry("/", "notes")["emoji"])

    def test_label_is_metadata_visible_while_locked(self) -> None:
        """It labels the name, so the locked vault still shows it."""
        self.session.set_emoji("notes", "🗂️")
        self.session.lock()
        self.assertEqual(self._entry("/", "notes")["emoji"], "🗂️")

    def test_locked_session_cannot_change_it(self) -> None:
        """Writing metadata is a write: a locked session refuses it."""
        self.session.lock()
        with self.assertRaises(VaultLocked):
            self.session.set_emoji("notes", "🗂️")

    def test_label_survives_a_move(self) -> None:
        """A rename/move keeps the row's label (it is metadata on the path)."""
        self.session.set_emoji("notes", "🗂️")
        self.session.move("notes", "archive")
        self.assertEqual(self._entry("/", "archive")["emoji"], "🗂️")

    def test_label_survives_rewriting_the_file(self) -> None:
        """Overwriting the content must not lose the label."""
        self.session.set_emoji("notes/a.md", "📝")
        self.session.write_file("notes/a.md", b"# a\n\nmore\n")
        self.assertEqual(self._entry("notes", "a.md")["emoji"], "📝")

    def test_search_results_carry_the_label(self) -> None:
        """Filename search rows carry it, so a result list renders like a listing."""
        self.session.set_emoji("notes/a.md", "📝")
        hits = self.session.search_filenames("a.md")
        self.assertEqual(len(hits), 1)
        self.assertEqual(hits[0]["emoji"], "📝")

    def test_favicon_label_reaches_every_listing(self) -> None:
        """An icon is metadata on the same row and is returned beside the emoji."""
        icon = FAVICON
        self.session.set_icon("notes", icon)
        self.session.set_icon("notes/a.md", icon)
        self.assertEqual(self._entry("/", "notes")["icon"], icon)
        self.assertEqual(self._entry("notes", "a.md")["icon"], icon)
        data = self.session.digest("notes", depth=1)
        self.assertEqual(data["icon"], icon)
        child = next(item for item in data["entries"] if item["name"] == "a.md")
        self.assertEqual(child["icon"], icon)
        hits = self.session.search_filenames("a.md")
        self.assertEqual(hits[0]["icon"], icon)

    def test_clearing_and_validating_a_favicon(self) -> None:
        """``None`` clears it; a non-image or oversized value is refused."""
        self.session.set_icon("notes", FAVICON)
        self.session.set_icon("notes", None)
        self.assertIsNone(self._entry("/", "notes")["icon"])
        with self.assertRaises(BadRequest):
            self.session.set_icon("notes", "not-an-image")
        with self.assertRaises(BadRequest):
            self.session.set_icon("notes", "data:image/png;base64," + "A" * (200 * 1024))

    def test_favicon_survives_a_move_and_a_rewrite(self) -> None:
        """The label is on the path, exactly like the emoji."""
        self.session.set_icon("notes/a.md", FAVICON)
        self.session.move("notes/a.md", "notes/b.md")
        self.assertEqual(self._entry("notes", "b.md")["icon"], FAVICON)
        self.session.write_file("notes/b.md", b"# b\n\nmore\n")
        self.assertEqual(self._entry("notes", "b.md")["icon"], FAVICON)

    def test_label_and_folder_note_are_independent(self) -> None:
        """The note and the emoji are two separate fields on the same row."""
        self.session.set_folder_note("notes", "یادداشت پوشه")
        self.session.set_emoji("notes", "🗂️")
        self.session.set_emoji("notes", None)
        self.assertEqual(self.session.folder_note("notes"), "یادداشت پوشه")

    def test_invalid_values_are_refused(self) -> None:
        """A word, or a paragraph, is not a label."""
        with self.assertRaises(BadRequest):
            self.session.set_emoji("notes", "not an emoji")
        with self.assertRaises(BadRequest):
            self.session.set_emoji("notes", "📁" * 20)

    def test_unknown_path_is_refused(self) -> None:
        """Labelling something that does not exist fails loudly."""
        with self.assertRaises(NotFound):
            self.session.set_emoji("ghost", "⭐")


class MoveReferencesTest(unittest.TestCase):
    """A rename travels: the notes that point at the file are rewritten with it."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.mkdir("attachments")
        self.session.write_file("attachments/old.png", b"\x89PNG\r\n\x1a\n not text")
        self.session.write_file(
            "notes/embed.md",
            "![pic](vault:/attachments/old.png)\n\n![again](<../../assets/old.png>)\n".encode(),
        )
        self.session.write_file("notes/other.md", b"no references here\n")

    def tearDown(self) -> None:
        self.session.close()

    def _text(self, path: str) -> str:
        return self.session.read_file(path).decode("utf-8")

    def test_the_notes_point_at_the_new_name(self) -> None:
        """Both the vault path and the relative reference follow the rename."""
        result = self.session.move("attachments/old.png", "attachments/new.png")
        self.assertEqual(result["references_updated"], 1)
        text = self._text("notes/embed.md")
        self.assertIn("vault:/attachments/new.png", text)
        self.assertIn("../../assets/new.png", text)
        self.assertNotIn("old.png", text)
        # The file itself moved, and an untouched note stayed untouched (and unversioned).
        self.assertEqual(self.session.index.require_file("attachments/new.png")["is_dir"], 0)
        self.assertEqual(self.session.index.version_count(
            int(self.session.index.require_file("notes/other.md")["id"])), 1)

    def test_the_rewritten_note_keeps_a_version_of_its_old_text(self) -> None:
        """A repointed note is an ordinary edit: the previous text is still recoverable."""
        file_id = int(self.session.index.require_file("notes/embed.md")["id"])
        self.session.move("attachments/old.png", "attachments/new.png")
        self.assertEqual(self.session.index.version_count(file_id), 2)
        old = self.session.version_text("notes/embed.md", 1)
        self.assertIn("old.png", old)

    def test_a_name_that_only_ends_the_same_way_is_left_alone(self) -> None:
        """`data.png` is not a reference to `a.png`."""
        self.session.write_file("attachments/a.png", b"png")
        self.session.write_file("notes/lookalike.md", b"see data.png here\n")
        result = self.session.move("attachments/a.png", "attachments/b.png")
        self.assertEqual(result["references_updated"], 0)
        self.assertEqual(self._text("notes/lookalike.md"), "see data.png here\n")

    def test_a_gated_note_is_not_rewritten(self) -> None:
        """Its text may not be read by this path, so it is left alone — and not counted."""
        self.session.write_file("notes/hidden.md", b"![x](vault:/attachments/old.png)\n")
        self.session.set_sensitivity("notes/hidden.md", "secret")
        result = self.session.move("attachments/old.png", "attachments/new.png")
        self.assertEqual(result["references_updated"], 1)
        self.assertIn("old.png", self.session.read_file("notes/hidden.md").decode("utf-8"))

    def test_moving_a_folder_rewrites_the_paths_under_it(self) -> None:
        """A folder move is the same rule with a longer path."""
        self.session.write_file("notes/in-folder.md", b"![x](vault:/attachments/old.png)\n")
        result = self.session.move("attachments", "pics")
        self.assertEqual(result["references_updated"], 2)
        self.assertIn("vault:/pics/old.png", self._text("notes/in-folder.md"))
        self.assertIn("vault:/pics/old.png", self._text("notes/embed.md"))

    def test_a_binary_is_never_decoded(self) -> None:
        """The scan skips what is not text instead of failing on it."""
        self.session.write_file("notes/blob.bin", b"\x00\xff\xfe binary old.png")
        result = self.session.move("attachments/old.png", "attachments/new.png")
        self.assertEqual(result["references_updated"], 1)


class FindReferencesTest(unittest.TestCase):
    """The read-only twin of the rename scan: which notes point at this file?"""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.mkdir("attachments")
        self.session.write_file("attachments/pic.png", b"\x89PNG\r\n\x1a\n not text")
        self.session.write_file(
            "notes/embed.md", b"![pic](vault:/attachments/pic.png)\n"
        )
        self.session.write_file(
            "notes/relative.md", b"![pic](../attachments/pic.png)\n"
        )
        self.session.write_file("notes/bare.md", b"see pic.png here\n")
        self.session.write_file("notes/other.md", b"nothing to see\n")

    def tearDown(self) -> None:
        self.session.close()

    def _paths(self) -> list[str]:
        return sorted(
            item["path"] for item in self.session.find_references("attachments/pic.png")["references"]
        )

    def test_the_vault_path_the_relative_path_and_the_bare_name_all_match(self) -> None:
        self.assertEqual(self._paths(), ["notes/bare.md", "notes/embed.md", "notes/relative.md"])

    def test_the_file_itself_is_not_a_reference(self) -> None:
        self.assertNotIn("attachments/pic.png", self._paths())

    def test_an_unreferenced_file_has_no_references(self) -> None:
        self.session.write_file("attachments/unused.png", b"png")
        self.assertEqual(self.session.find_references("attachments/unused.png")["references"], [])

    def test_a_lookalike_name_is_not_a_reference(self) -> None:
        self.session.write_file("notes/lookalike.md", b"see data.png here\n")
        self.assertNotIn("notes/lookalike.md", self._paths())

    def test_a_gated_note_is_not_listed(self) -> None:
        """Its text may not be read here, so the listing stays silent about it."""
        self.session.write_file("notes/hidden.md", b"![x](vault:/attachments/pic.png)\n")
        self.session.set_sensitivity("notes/hidden.md", "secret")
        self.assertNotIn("notes/hidden.md", self._paths())


class OrphanAttachmentsTest(unittest.TestCase):
    """Attachments nothing uses can be purged; a note delete takes its exclusive pictures."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.mkdir("attachments")
        self.session.write_file("attachments/used.png", b"png")
        self.session.write_file("attachments/unused.png", b"png")
        self.session.write_file("attachments/shared.png", b"png")
        self.session.write_file("notes/a.md", b"![u](vault:/attachments/used.png)\n"
                                             b"![s](vault:/attachments/shared.png)\n")
        self.session.write_file("notes/b.md", b"![s](../attachments/shared.png)\n")

    def tearDown(self) -> None:
        self.session.close()

    def test_only_the_unreferenced_attachment_is_an_orphan(self) -> None:
        self.assertEqual(self.session.orphan_attachments(), ["attachments/unused.png"])

    def test_a_reference_from_a_secret_note_still_counts(self) -> None:
        """A picture a gated note uses must never be purged as unused."""
        self.session.write_file("secrets/s.md", b"![x](vault:/attachments/unused.png)\n")
        self.session.set_sensitivity("secrets/s.md", "secretfile")
        self.assertEqual(self.session.orphan_attachments(), [])

    def test_purge_deletes_only_the_orphans(self) -> None:
        result = self.session.purge_orphan_attachments()
        self.assertEqual(result["deleted"], 1)
        self.assertEqual(result["paths"], ["attachments/unused.png"])
        with self.assertRaises(Exception):
            self.session.index.require_file("attachments/unused.png")
        self.assertIsNotNone(self.session.index.require_file("attachments/used.png"))

    def test_exclusive_attachments_follow_a_note_delete(self) -> None:
        self.assertEqual(
            self.session.attachments_only_used_by("notes/a.md"), ["attachments/used.png"]
        )
        self.assertEqual(self.session.attachments_only_used_by("notes/b.md"), [])
        self.assertNotIn(
            "attachments/shared.png", self.session.attachments_only_used_by("notes/a.md")
        )


class VerifyBlobsTest(unittest.TestCase):
    """The integrity check decrypts the whole vault, so it lives in the session and reports progress."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.write_file("notes/a.md", b"alpha")
        self.session.write_file("notes/b.md", b"beta")

    def tearDown(self) -> None:
        self.session.close()

    def test_a_healthy_vault_passes_and_reports_progress(self) -> None:
        progress: dict = {}
        result = self.session.verify_blobs(progress=progress)
        self.assertEqual(result["checked"], 2)
        self.assertEqual(result["bad"], [])
        self.assertEqual(progress["total"], 2)
        self.assertEqual(progress["done"], 2)
        self.assertTrue(progress["finished"])

    def test_a_missing_blob_is_reported_by_its_path(self) -> None:
        self.session.index.conn.execute(
            "UPDATE files SET blob_id='deadbeef' WHERE logical_path='notes/a.md'"
        )
        self.session.index.conn.commit()
        result = self.session.verify_blobs()
        self.assertEqual(result["bad"], ["/notes/a.md"])
        self.assertEqual(result["checked"], 2, "the rest is still checked")
