"""Tests for vault.api.service (SPEC/06 §2 test_api_service)."""

from __future__ import annotations

import base64
import unittest

from support import DEFAULT_PASSWORD, tmp_vault
from vault.api.service import Service
from vault.core import semantics
from vault.errors import (
    BadRequest,
    DowngradeForbidden,
    PermissionDenied,
    VaultLocked,
)


def _expect_keys(*keys: str):
    """Return a check asserting every key is present in the result."""

    def check(test: unittest.TestCase, result: dict) -> None:
        for key in keys:
            test.assertIn(key, result)

    return check


def _expect_value(key: str, value):
    """Return a check asserting ``result[key] == value``."""

    def check(test: unittest.TestCase, result: dict) -> None:
        test.assertEqual(result[key], value)

    return check


# (label, method, params, role, expectation). ``expectation`` is either an exception
# class (the call must raise it) or a check callable ``(testcase, result) -> None``.
CASES: list[tuple[str, str, dict, str, object]] = [
    ("status_ui", "vault.status", {}, "ui", _expect_keys("locked", "home", "files")),
    ("status_mcp", "vault.status", {}, "mcp", _expect_keys("by_level", "folders")),
    ("locked_ui", "vault.locked", {}, "ui", _expect_value("locked", False)),
    ("ping_ui", "vault.ping", {}, "ui", _expect_value("pong", True)),
    ("list_root_mcp", "vault.list_folder", {"path": "/"}, "mcp",
     _expect_keys("path", "note", "entries")),
    ("list_notes_ui", "vault.list_folder", {"path": "/notes"}, "ui",
     _expect_keys("path", "note", "entries")),
    ("write_new_mcp", "vault.write_file",
     {"path": "/notes/new.md", "content": "fresh", "sensitivity": "normal"}, "mcp",
     _expect_value("created", True)),
    ("write_update_ui", "vault.write_file",
     {"path": "/notes/new.md", "content": "updated"}, "ui",
     _expect_value("created", False)),
    ("read_new_mcp", "vault.read_file", {"path": "/notes/new.md"}, "mcp",
     _expect_value("content", "updated")),
    ("read_secret_ui", "vault.read_file", {"path": "/notes/secret.md"}, "ui",
     _expect_value("sensitivity", "secret")),
    ("read_secret_mcp", "vault.read_file", {"path": "/notes/secret.md"}, "mcp",
     PermissionDenied),
    ("references_ui", "vault.references", {"path": "/notes/a.md"}, "ui",
     _expect_keys("path", "count", "references")),
    ("references_mcp", "vault.references", {"path": "/notes/a.md"}, "mcp", PermissionDenied),    ("read_lines_ui", "vault.read_lines", {"path": "/notes/a.md", "start": 1, "count": 1},
     "ui", _expect_keys("text", "total_lines")),
    ("write_lines_ui", "vault.write_lines",
     {"path": "/notes/a.md", "text": "gamma", "mode": "append"}, "ui",
     _expect_keys("path", "size", "lines")),
    ("mkdir_mcp", "vault.mkdir", {"path": "/notes/sub"}, "mcp",
     _expect_value("created", True)),
    ("file_ops_mkdir_ui", "vault.file_ops", {"op": "mkdir", "src": "/notes/sub2"}, "ui",
     _expect_value("affected", 1)),
    ("file_ops_copy_ui", "vault.file_ops",
     {"op": "copy", "src": "/notes/a.md", "dst": "/notes/copy.md"}, "ui",
     _expect_value("op", "copy")),
    ("file_ops_move_ui", "vault.file_ops",
     {"op": "move", "src": "/notes/copy.md", "dst": "/notes/moved.md"}, "ui",
     _expect_value("op", "move")),
    ("file_ops_delete_ui", "vault.file_ops",
     {"op": "delete", "src": "/notes/moved.md"}, "ui", _expect_keys("affected")),
    ("set_tags_mcp", "vault.set_tags", {"path": "/notes/a.md", "tags": ["x", "y"]},
     "mcp", _expect_value("tags", ["x", "y"])),
    ("set_sensitivity_raise_mcp", "vault.set_sensitivity",
     {"path": "/notes/new.md", "level": "secret"}, "mcp",
     _expect_value("to", "secret")),
    ("set_sensitivity_lower_mcp", "vault.set_sensitivity",
     {"path": "/notes/new.md", "level": "normal"}, "mcp", DowngradeForbidden),
    ("folder_note_mcp", "vault.folder_note", {"path": "/notes"}, "mcp",
     _expect_keys("note")),
    ("set_folder_note_mcp", "vault.set_folder_note",
     {"path": "/notes", "text": "folder body"}, "mcp",
     _expect_value("updated", True)),
    ("search_filenames_mcp", "vault.search_filenames", {"query": "a"}, "mcp",
     _expect_keys("query", "count", "results")),
    ("search_text_ui", "vault.search_text", {"query": "alpha"}, "ui",
     _expect_keys("query", "count", "results")),
    ("search_semantic_ui", "vault.search_semantic", {"query": "alpha"}, "ui",
     _expect_keys("query", "count", "results")),
    ("request_open_secret_mcp", "vault.request_open_secret",
     {"path": "/secrets/keys.md"}, "mcp", _expect_value("status", "pending")),
    ("request_open_secret_secret_mcp", "vault.request_open_secret",
     {"path": "/notes/secret.md"}, "mcp", PermissionDenied),
    # The web UI (role ``ui``) may hand a secretfile to the desktop native viewer; with no
    # attached desktop it reports handler=False so the browser can say "open the app".
    ("request_open_secret_ui", "vault.request_open_secret",
     {"path": "/secrets/keys.md"}, "ui", _expect_value("handler", False)),
    ("request_open_secret_secret_ui", "vault.request_open_secret",
     {"path": "/notes/secret.md"}, "ui", PermissionDenied),
    ("pending_requests_ui", "vault.pending_requests", {}, "ui",
     _expect_keys("requests")),
    ("access_log_ui", "vault.access_log", {"limit": 5}, "ui",
     _expect_keys("count", "entries")),
    ("read_secret_ui_ok", "vault.read_secret", {"path": "/notes/secret.md"}, "ui",
     _expect_value("content", "secret body")),
    ("read_secret_mcp", "vault.read_secret", {"path": "/notes/secret.md"}, "mcp",
     PermissionDenied),
    ("request_agent_mcp", "vault.request_open_secret",
     {"path": "/secrets/keys.md", "for_agent": True}, "mcp",
     _expect_value("for_agent", True)),
    ("request_agent_ui_ignored", "vault.request_open_secret",
     {"path": "/secrets/keys.md", "for_agent": True}, "ui",
     _expect_value("for_agent", False)),
    ("secret_status_mcp", "vault.secret_status", {"request_id": "nope"}, "mcp",
     _expect_value("status", "unknown")),
    ("get_settings_ui", "vault.get_settings", {}, "ui",
     _expect_keys("plain_threshold_bytes", "auto_lock_seconds")),
    ("set_settings_ui", "vault.set_settings", {"auto_lock_seconds": 120}, "ui",
     _expect_value("updated", True)),
    ("semantic_index_ui", "vault.semantic_index", {}, "ui",
     _expect_keys("indexed", "skipped")),
    ("stats_ui", "vault.stats", {}, "ui",
     _expect_keys("files", "folders", "by_level", "store")),
    ("verify_blobs_ui", "vault.verify_blobs", {}, "ui",
     _expect_keys("checked", "bad")),
    ("unlock_mcp", "vault.unlock", {"password": DEFAULT_PASSWORD}, "mcp",
     PermissionDenied),
    ("lock_mcp", "vault.lock", {}, "mcp", PermissionDenied),
]


class ServiceDispatchTest(unittest.TestCase):
    """Table-driven routing for every service method."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.set_semantic_provider(semantics.StubProvider())
        self.session.write_file("notes/a.md", b"alpha beta")
        self.session.write_file("notes/secret.md", b"secret body")
        self.session.set_sensitivity("notes/secret.md", "secret")
        self.session.write_file("secrets/keys.md", b"token=abc")
        self.session.set_sensitivity("secrets/keys.md", "secretfile")
        self.session.set_folder_note("notes", "a folder note")
        semantics.index_all(self.session)
        self.service = Service(self.session)

    def tearDown(self) -> None:
        self.session.close()

    def test_sync_journal_is_open_to_agents(self) -> None:
        """An agent may run the multi-device sync; the browser role may not.

        The scratch vault is a legacy mirror, so ``ui``/``mcp`` pass the policy check and fail
        on the mode instead — that is what proves the role was allowed, not the other refusal.
        """
        for role in ("ui", "mcp"):
            with self.subTest(role=role):
                with self.assertRaises(BadRequest):
                    self.service.dispatch("vault.sync_journal", {}, role=role, session_id="t")
        with self.assertRaises(PermissionDenied):
            self.service.dispatch("vault.sync_journal", {}, role="browser", session_id="t")

    def test_delete_with_purge_orphans_only_removes_exclusive_attachments(self) -> None:
        """A note delete carries the pictures no other note uses — and only those."""
        self.session.mkdir("attachments")
        self.session.write_file("attachments/one.png", b"png")
        self.session.write_file("attachments/two.png", b"png")
        self.session.write_file(
            "notes/pic.md",
            b"![a](vault:/attachments/one.png)\n![b](vault:/attachments/two.png)\n",
        )
        self.session.write_file("notes/other.md", b"![b](../attachments/two.png)\n")
        self.service.dispatch(
            "vault.file_ops",
            {"op": "delete", "src": "/notes/pic.md", "purge_orphans": True},
            role="ui",
            session_id="t",
        )
        self.assertIsNone(self.session.index.get_file("attachments/one.png"))
        self.assertIsNotNone(self.session.index.get_file("attachments/two.png"))

    def test_delete_without_the_flag_keeps_both(self) -> None:
        self.session.mkdir("attachments")
        self.session.write_file("attachments/one.png", b"png")
        self.session.write_file("notes/pic.md", b"![a](vault:/attachments/one.png)\n")
        self.service.dispatch(
            "vault.file_ops", {"op": "delete", "src": "/notes/pic.md"},
            role="ui", session_id="t",
        )
        self.assertIsNotNone(self.session.index.get_file("attachments/one.png"))

    def test_orphan_endpoints_are_ui_only(self) -> None:
        self.session.mkdir("attachments")
        self.session.write_file("attachments/lost.png", b"png")
        listed = self.service.dispatch(
            "vault.orphan_attachments", {}, role="ui", session_id="t"
        )
        self.assertEqual(listed["count"], 1)
        with self.assertRaises(PermissionDenied):
            self.service.dispatch("vault.purge_orphans", {}, role="mcp", session_id="t")
        purged = self.service.dispatch("vault.purge_orphans", {}, role="ui", session_id="t")
        self.assertEqual(purged["deleted"], 1)

    def test_dispatch_table(self) -> None:
        """Every documented method routes correctly (>30 cases)."""
        self.assertGreater(len(CASES), 30)
        for label, method, params, role, expectation in CASES:
            with self.subTest(case=label):
                if isinstance(expectation, type) and issubclass(expectation, Exception):
                    with self.assertRaises(expectation):
                        self.service.dispatch(
                            method, dict(params), role=role, session_id="t"
                        )
                else:
                    result = self.service.dispatch(
                        method, dict(params), role=role, session_id="t"
                    )
                    self.assertIsInstance(result, dict)
                    expectation(self, result)  # type: ignore[operator]

    def test_unknown_method(self) -> None:
        """An unknown method raises BadRequest('unknown_method')."""
        with self.assertRaises(BadRequest) as ctx:
            self.service.dispatch("vault.nope", {}, role="ui", session_id="t")
        self.assertEqual(ctx.exception.message, "unknown_method")

    def test_unknown_role(self) -> None:
        """A role outside {ui, mcp} is rejected."""
        with self.assertRaises(BadRequest):
            self.service.dispatch("vault.status", {}, role="root", session_id="t")

    def test_ui_only_methods_denied_to_mcp(self) -> None:
        """read_secret and unlock are never reachable with an mcp role."""
        with self.assertRaises(PermissionDenied):
            self.service.dispatch(
                "vault.read_secret", {"path": "/notes/secret.md"},
                role="mcp", session_id="t",
            )
        with self.assertRaises(PermissionDenied):
            self.service.dispatch(
                "vault.unlock", {"password": DEFAULT_PASSWORD},
                role="mcp", session_id="t",
            )

    def test_dispatch_logs_one_row_per_call(self) -> None:
        """Each dispatch appends a row with the role source, tool and outcome."""
        self.service.dispatch("vault.list_folder", {"path": "/"}, role="mcp", session_id="sock-9")
        rows = self.session.access_log(limit=5, source="mcp")
        match = [r for r in rows if r["tool"] == "vault.list_folder"]
        self.assertTrue(match)
        self.assertEqual(match[0]["outcome"], "allow")
        self.assertEqual(match[0]["session"], "sock-9")

    def test_dispatch_logs_denied_call(self) -> None:
        """A role refusal is recorded as a deny row for the dispatch layer."""
        with self.assertRaises(PermissionDenied):
            self.service.dispatch(
                "vault.read_secret", {"path": "/notes/secret.md"},
                role="mcp", session_id="sock-10",
            )
        rows = self.session.access_log(limit=5, source="mcp")
        match = [r for r in rows if r["tool"] == "vault.read_secret"]
        self.assertTrue(match)
        self.assertEqual(match[0]["outcome"], "deny")
        self.assertEqual(match[0]["code"], "PERMISSION_DENIED")


class ServiceSemanticWiringTest(unittest.TestCase):
    """The service builds the semantic provider from settings.

    Regression: ``get_provider`` existed but was never called, so enabling semantic
    search still returned ``PROVIDER_UNAVAILABLE``.
    """

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.meta.settings["semantic"] = {
            "enabled": False,
            "provider": "stub",
            "model": "stub",
        }
        self.session.meta.save()
        self.service = Service(self.session)
        self.session.write_file("notes/a.md", b"quantum physics")

    def tearDown(self) -> None:
        self.session.close()

    def test_set_settings_enables_semantic_index(self) -> None:
        """Enabling through the API makes index/search work without injection."""
        self.service.dispatch(
            "vault.set_settings", {"semantic": {"enabled": True}},
            role="ui", session_id="t",
        )
        result = self.service.dispatch(
            "vault.semantic_index", {"force": True}, role="ui", session_id="t"
        )
        self.assertGreaterEqual(result["indexed"], 1)
        found = self.service.dispatch(
            "vault.search_semantic", {"query": "quantum physics"},
            role="ui", session_id="t",
        )
        self.assertGreaterEqual(found["count"], 1)

    def test_semantic_status_and_scoped_reindex_via_mcp(self) -> None:
        """An agent can read the status and rebuild just one subtree."""
        status = self.service.dispatch(
            "vault.semantic_status", {}, role="mcp", session_id="t"
        )
        self.assertIn("semantic", status)
        self.service.dispatch(
            "vault.set_settings", {"semantic": {"enabled": True}},
            role="ui", session_id="t",
        )
        result = self.service.dispatch(
            "vault.semantic_reindex", {"path": "/notes"}, role="mcp", session_id="t"
        )
        self.assertGreaterEqual(result["indexed"], 1)

    def test_folder_states_and_db_path_are_validated(self) -> None:
        """Folder scope normalizes, and a malformed value is rejected."""
        self.service.dispatch(
            "vault.set_settings",
            {"semantic": {"folder_states": {"/private": False, "notes": True},
                          "db_path": "/tmp/semantic-cache.db"}},
            role="ui", session_id="t",
        )
        settings = self.service.dispatch(
            "vault.get_settings", {}, role="ui", session_id="t"
        )
        self.assertEqual(
            settings["semantic"]["folder_states"], {"private": False, "notes": True}
        )
        self.assertEqual(settings["semantic"]["db_path"], "/tmp/semantic-cache.db")
        with self.assertRaises(BadRequest):
            self.service.dispatch(
                "vault.set_settings", {"semantic": {"folder_states": []}},
                role="ui", session_id="t",
            )


class ServiceNotesAndDigestTest(unittest.TestCase):
    """File notes, folder digests and agent-readable tags."""

    def setUp(self) -> None:
        """Create a vault with a folder note and two files."""
        self.session = tmp_vault()
        self.session.write_file("notes/a.md", "# Title\nbody line\n".encode())
        self.session.write_file("notes/b.md", b"beta")
        self.session.set_folder_note("notes", "folder desc")
        self.service = Service(self.session)

    def tearDown(self) -> None:
        """Release the vault."""
        self.session.close()

    def test_file_note_roundtrip_and_listing(self) -> None:
        """A file note is returned by file_note and shown in the listing."""
        self.service.dispatch(
            "vault.set_file_note", {"path": "/notes/a.md", "text": "short desc"},
            role="ui", session_id="t",
        )
        got = self.service.dispatch(
            "vault.file_note", {"path": "/notes/a.md"}, role="mcp", session_id="t"
        )
        self.assertEqual(got["note"], "short desc")
        listing = self.service.dispatch(
            "vault.list_folder", {"path": "/notes"}, role="ui", session_id="t"
        )
        by_path = {entry["path"]: entry for entry in listing["entries"]}
        self.assertEqual(by_path["/notes/a.md"]["note"], "short desc")

    def test_digest_includes_notes_and_first_line(self) -> None:
        """digest returns the folder note plus children notes/first lines."""
        self.service.dispatch(
            "vault.set_file_note", {"path": "/notes/a.md", "text": "a desc"},
            role="ui", session_id="t",
        )
        info = self.service.dispatch(
            "vault.digest", {"path": "/notes", "depth": 1}, role="mcp", session_id="t"
        )
        self.assertEqual(info["note"], "folder desc")
        by_name = {entry["name"]: entry for entry in info["entries"]}
        self.assertEqual(by_name["a.md"]["note"], "a desc")
        self.assertEqual(by_name["a.md"]["first_line"], "# Title")
        self.assertEqual(by_name["b.md"]["first_line"], "beta")

    def test_version_history_is_ui_only(self) -> None:
        """The UI can list versions and diff them; the mcp role cannot."""
        self.session.write_file("notes/v.md", b"v1")
        self.session.write_file("notes/v.md", b"v2")
        listing = self.service.dispatch(
            "vault.versions", {"path": "/notes/v.md"}, role="ui", session_id="t"
        )
        self.assertEqual(listing["count"], 2)
        diff = self.service.dispatch(
            "vault.diff",
            {"path": "/notes/v.md", "from_version": 1, "to_version": 2},
            role="ui", session_id="t",
        )
        self.assertIn("hunks", diff)
        with self.assertRaises(PermissionDenied):
            self.service.dispatch(
                "vault.versions", {"path": "/notes/v.md"}, role="mcp", session_id="t"
            )

    def test_tags_are_readable_by_agents(self) -> None:
        """all_tags and files_by_tag are read-only but open to the mcp role."""
        self.service.dispatch(
            "vault.set_tags", {"path": "/notes/a.md", "tags": ["x"]},
            role="ui", session_id="t",
        )
        tags = self.service.dispatch("vault.all_tags", {}, role="mcp", session_id="t")
        self.assertIn("x", {tag["name"] for tag in tags["tags"]})
        by_tag = self.service.dispatch(
            "vault.files_by_tag", {"tag": "x"}, role="mcp", session_id="t"
        )
        self.assertEqual(by_tag["count"], 1)


class ServiceLockedModeTest(unittest.TestCase):
    """Metadata commands work while locked; content commands do not."""

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.write_file("notes/a.md", b"body")
        self.session.lock()
        self.service = Service(self.session)

    def tearDown(self) -> None:
        self.session.close()

    def test_list_folder_while_locked(self) -> None:
        """list_folder and search_filenames work while locked; read_file does not."""
        listing = self.service.dispatch(
            "vault.list_folder", {"path": "/"}, role="mcp", session_id="t"
        )
        self.assertTrue(listing["entries"])
        found = self.service.dispatch(
            "vault.search_filenames", {"query": "a"}, role="mcp", session_id="t"
        )
        self.assertTrue(found["results"])
        with self.assertRaises(VaultLocked):
            self.service.dispatch(
                "vault.read_file", {"path": "/notes/a.md"}, role="mcp", session_id="t"
            )


if __name__ == "__main__":
    unittest.main()


class BinaryReadTest(unittest.TestCase):
    """``vault.read_file`` with ``binary`` returns the exact bytes, base64-encoded.

    Pictures have no text form: decoding them as UTF-8 raises, so a caller that needs the
    bytes (the desktop image viewer) asks for them explicitly instead of guessing an encoding.
    """

    PNG = bytes.fromhex(
        "89504e470d0a1a0a0000000d4948445200000002000000030806000000"
        "6e1f0f0a0000000d49444154789c6360606060000000050001069c9e9c"
        "8c0000000049454e44ae426082"
    )

    def setUp(self) -> None:
        self.session = tmp_vault()
        self.session.write_file("notes/picture.png", self.PNG)
        self.session.write_file("secrets/scan.png", self.PNG)
        self.session.set_sensitivity("secrets/scan.png", "secret")
        self.service = Service(self.session)

    def tearDown(self) -> None:
        self.session.close()

    def test_binary_read_returns_the_bytes(self) -> None:
        """The payload carries base64 the caller can decode back to the original file."""
        result = self.service.dispatch(
            "vault.read_file", {"path": "/notes/picture.png", "binary": True}, role="ui",
            session_id="ui",
        )
        self.assertEqual(result["encoding"], "base64")
        self.assertEqual(base64.b64decode(result["content_base64"]), self.PNG)
        self.assertEqual(result["size"], len(self.PNG))
        self.assertEqual(result["name"], "picture.png")

    def test_encoding_base64_implies_binary(self) -> None:
        """Asking for the ``base64`` encoding is the same thing as ``binary``."""
        result = self.service.dispatch(
            "vault.read_file", {"path": "/notes/picture.png", "encoding": "base64"},
            role="ui", session_id="ui",
        )
        self.assertEqual(base64.b64decode(result["content_base64"]), self.PNG)

    def test_plain_read_of_a_picture_still_reports_the_error(self) -> None:
        """Without the flag the caller gets the honest decode error, not mojibake."""
        with self.assertRaises(BadRequest):
            self.service.dispatch(
                "vault.read_file", {"path": "/notes/picture.png"}, role="ui", session_id="ui"
            )

    def test_binary_read_keeps_the_sensitivity_gate(self) -> None:
        """A ``secret`` picture still needs the role that may read it."""
        with self.assertRaises(PermissionDenied):
            self.service.dispatch(
                "vault.read_file", {"path": "/secrets/scan.png", "binary": True}, role="mcp",
                session_id="mcp",
            )
        allowed = self.service.dispatch(
            "vault.read_file", {"path": "/secrets/scan.png", "binary": True}, role="ui",
            session_id="ui",
        )
        self.assertEqual(base64.b64decode(allowed["content_base64"]), self.PNG)
