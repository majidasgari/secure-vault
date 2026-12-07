"""The shell's HTML panels: the secret viewer and the settings page (SPEC/03 §0, §4).

These tests pin the Python half each page talks to. They are deliberately not widget tests: the
page is exercised in a real browser by the probe recipe in the ops notes, while here we check the
contract — the fields the viewer exposes, the payload the settings form writes, and the rule that
the settings snapshot never carries a stored S3 key.
"""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from PySide6.QtCore import QObject
from PySide6.QtWidgets import QApplication

from support import REPO_ROOT

from vault.api.service import Service
from vault.core.semantics import normalize_folder_key
from vault.shell.settingswindow import SettingsBridge
from vault.shell.viewerwindow import (
    ViewerBridge,
    _favicon_urls,
    _image_data_uri,
)
from vault.ui import i18n

WEBUI_DIR = REPO_ROOT / "src" / "vault" / "webui"

#: A 1x1 PNG, used as a favicon label in the metadata tests.
FAVICON = (
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ"
    "AAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)

BODY = (
    "# GitHub\n\n"
    "سایت: github.com | دسته: برنامه‌نویسی\n\n"
    "نام کاربری: demo\n"
    "گذرواژه: demo-pass\n"
    "آدرس: https://github.com/login\n"
    "کد یکبارمصرف (otp): otpauth://totp/demo?secret=JBSWY3DPEHPK3PXP\n\n"
    "## یادداشت\nخط اول\nخط دوم\n"
)

CARD = (
    "# بانک ملی — کارت 1234\n"
    "سایت: کارت | دسته: بانک و پرداخت\n"
    "بانک: بانک ملی\n"
    "شماره کارت: 6037991234567890\n"
    "CVV2: 1234\n"
    "رمز دوم: 5678\n"
    "صاحب حساب: علی رضایی\n"
    "تاریخ انقضا: 10/07\n"
)


class _Window(QObject):
    """The tiny part of the window the viewer bridge touches."""

    def __init__(self) -> None:
        """Start with nothing asked and nothing closed."""
        super().__init__()
        self.closed = 0

    def try_close(self) -> None:
        """Record a close request."""
        self.closed += 1


class _ViewerController:
    """A controller that writes through the real service (like ``VaultApplication.save_file``)."""

    def __init__(self, session) -> None:
        """Bind to a scratch session."""
        self.session = session
        self.service = Service(session)
        self.saved: list[tuple[str, str]] = []
        self.hub = SimpleNamespace(notify=lambda: None)

    def dispatch_ui(self, method: str, params: dict) -> dict:
        """Dispatch as the UI role, like ``VaultApplication``."""
        return self.service.dispatch(method, params, role="ui", session_id="ui")

    def save_file(self, path: str, text: str) -> None:
        """Write the body exactly the way the app does."""
        self.saved.append((path, text))
        self.service.dispatch(
            "vault.write_file", {"path": path, "content": text}, role="ui", session_id="ui"
        )


class ViewerBridgeTest(unittest.TestCase):
    """The viewer page's data contract."""

    @classmethod
    def setUpClass(cls) -> None:
        """One offscreen QApplication for the clipboard and translations."""
        cls.app = QApplication.instance() or QApplication(["sv-viewer-bridge"])
        i18n.set_language("fa")

    def setUp(self) -> None:
        """Build a bridge over a credential body."""
        from support import tmp_vault

        self.session = tmp_vault()
        self.window = _Window()
        self.controller = _ViewerController(self.session)
        self.bridge = ViewerBridge(self.controller, self.window)
        self.bridge.load("/رمزها/برنامه‌نویسی/github.com.md", BODY)

    def state(self) -> dict:
        """Return the current snapshot."""
        return json.loads(self.bridge.state())

    def test_credential_fields_and_note(self) -> None:
        """A login is parsed into its rows, and the note is the free text."""
        state = self.state()
        self.assertEqual(state["title"], "GitHub")
        self.assertTrue(state["has_entry"])
        self.assertFalse(state["is_card"])
        keys = [field["key"] for field in state["fields"]]
        self.assertEqual(keys, ["username", "password", "url"])
        password = next(field for field in state["fields"] if field["key"] == "password")
        self.assertTrue(password["secret"])
        self.assertTrue(password["generate"])
        self.assertIn("خط اول", state["note"])
        self.assertFalse(state["note"].startswith("یادداشت"))
        self.assertTrue(state["otp"]["present"])
        self.assertTrue(state["otp"]["live"])

    def test_set_note_edits_only_the_note_body(self) -> None:
        """The note tab's text replaces the prose; the heading and every field stay put."""
        result = json.loads(self.bridge.set_note("خط تازه\nخط دوم"))
        self.assertTrue(result["ok"])
        self.assertEqual(result["state"]["note"], "خط تازه\nخط دوم")
        self.assertIn("نام کاربری: demo", self.bridge.text)
        self.assertIn("## یادداشت\nخط تازه\nخط دوم", self.bridge.text)
        self.assertEqual(self.bridge.text.count("## یادداشت"), 1)
        self.assertNotIn("خط اول", self.bridge.text)

    def test_set_note_creates_the_heading_on_a_body_without_one(self) -> None:
        """A credential with no note region gets the standard heading, not a bare paragraph."""
        self.bridge.load("/x/entry.md", "# Site\n\nusername: u\npassword: p\n")
        result = json.loads(self.bridge.set_note("hello"))
        self.assertTrue(result["ok"])
        self.assertIn("## یادداشت\nhello", self.bridge.text)
        self.assertEqual(result["state"]["note"], "hello")
        cleared = json.loads(self.bridge.set_note(""))
        self.assertTrue(cleared["ok"])
        self.assertEqual(cleared["state"]["note"], "")
        self.assertIn("## یادداشت", self.bridge.text)

    def test_set_field_rewrites_only_that_line(self) -> None:
        """Editing a username keeps the rest of the body byte-for-byte."""
        result = json.loads(self.bridge.set_field("username", "new-user"))
        self.assertTrue(result["ok"])
        self.assertIn("نام کاربری: new-user", self.bridge.text)
        self.assertIn("گذرواژه: demo-pass", self.bridge.text)
        self.assertIn("## یادداشت\nخط اول", self.bridge.text)

    def test_generate_password_puts_a_new_secret_in_the_body(self) -> None:
        """The dice action returns the value it wrote."""
        result = json.loads(self.bridge.generate_password())
        self.assertTrue(result["ok"])
        self.assertNotEqual(result["value"], "demo-pass")
        self.assertIn(f"گذرواژه: {result['value']}", self.bridge.text)
        self.assertIn(result["value"], result["state"]["raw"])

    def test_set_otp_rejects_an_unreadable_value(self) -> None:
        """An OTP that is neither a URI nor a valid seed is refused, not stored."""
        before = self.bridge.text
        result = json.loads(self.bridge.set_otp("not a code"))
        self.assertFalse(result["ok"])
        self.assertEqual(self.bridge.text, before)
        ok = json.loads(self.bridge.set_otp("JBSWY3DPEHPK3PXP"))
        self.assertTrue(ok["ok"])
        self.assertTrue(ok["state"]["otp"]["present"])

    def test_copy_goes_to_the_clipboard_and_the_notice_hides_the_value(self) -> None:
        """A copy names the path and the field, never the secret."""
        result = json.loads(self.bridge.copy("password"))
        self.assertTrue(result["ok"])
        self.assertEqual(QApplication.clipboard().text(), "demo-pass")
        from vault.ui import notifications

        notice = notifications.recent()[-1]
        self.assertIn("/رمزها/برنامه‌نویسی/github.com.md", notice["body"])
        self.assertNotIn("demo-pass", notice["body"])

    def test_save_writes_through_the_controller_and_clears_dirty(self) -> None:
        """Save is the same call the classic viewer makes, and keeps the secret level."""
        self.session.write_file("رمزها/برنامه‌نویسی/github.com.md", BODY.encode("utf-8"))
        self.session.set_sensitivity("رمزها/برنامه‌نویسی/github.com.md", "secretfile")
        self.bridge.load("/رمزها/برنامه‌نویسی/github.com.md", BODY)
        self.bridge.set_field("username", "saved-user")
        self.assertTrue(self.state()["dirty"])
        result = json.loads(self.bridge.save(self.bridge.text))
        self.assertTrue(result["ok"])
        self.assertFalse(result["state"]["dirty"])
        self.assertEqual(len(self.controller.saved), 1)
        saved = self.session.read_file("رمزها/برنامه‌نویسی/github.com.md").decode()
        self.assertIn("saved-user", saved)
        entry = self.session.index.require_file("رمزها/برنامه‌نویسی/github.com.md")
        self.assertEqual(str(entry["sensitivity"]), "secretfile")

    def test_card_gets_a_masked_preview_and_brand_colour(self) -> None:
        """A Shetab card shows the bank's colour and hides the middle digits."""
        self.bridge.load("/رمزها/بانک و پرداخت/بانک ملی/x.md", CARD)
        state = self.state()
        self.assertTrue(state["is_card"])
        self.assertEqual(state["card"]["bank_label"], "بانک ملی ایران")
        self.assertIn("••••", state["card"]["number_masked"])
        self.assertTrue(state["card"]["number_masked"].endswith("7890"))
        keys = [field["key"] for field in state["fields"]]
        self.assertIn("card_number", keys)
        self.assertIn("card_cvv2", keys)

    def test_the_favicon_helpers_pick_the_site_and_keep_the_png_small(self) -> None:
        """The site host comes from the entry's URL; the image is re-encoded as a 32 px PNG."""
        urls = _favicon_urls(BODY, "/رمزها/برنامه‌نویسی/github.com.md")
        self.assertEqual(urls[0], "https://github.com/favicon.ico")
        self.assertIn("https://github.com/apple-touch-icon.png", urls)
        local = _favicon_urls("آدرس: http://127.0.0.1:8788/login", "/x.md")
        self.assertEqual(local[0], "http://127.0.0.1:8788/favicon.ico")
        import base64

        png = base64.b64decode(FAVICON.split(",", 1)[1])
        uri = _image_data_uri(png)
        self.assertTrue(uri.startswith("data:image/png;base64,"))
        self.assertTrue(uri.split(",", 1)[1])
        self.assertEqual(_image_data_uri(b"not an image"), "")

    def test_setting_and_clearing_the_icon_reaches_the_snapshot(self) -> None:
        """The viewer's header learns about the label and can remove it again."""
        self.session.write_file("notes/x.md", b"# X\n\nusername: u\n")
        self.session.set_icon("notes/x.md", FAVICON)
        self.bridge.load("/notes/x.md", "# X\n\nusername: u\n")
        self.assertEqual(self.state()["icon"], FAVICON)
        result = json.loads(self.bridge.clear_icon())
        self.assertTrue(result["ok"])
        self.assertEqual(result["state"]["icon"], "")
        entry = self.session.index.require_file("notes/x.md")
        self.assertIsNone(entry["icon"])

    def test_close_asks_the_window(self) -> None:
        """The page's close button is routed through the window's unsaved-edit guard."""
        json.loads(self.bridge.close())
        self.assertEqual(self.window.closed, 1)


class _SettingsController:
    """A controller good enough for the settings bridge (no Qt widgets)."""

    def __init__(self, home: Path) -> None:
        """Seed a representative config and settings document."""
        self.vault_home = home
        self.language = "fa"
        self.start_minimized = False
        self.config = SimpleNamespace(data={"theme": "dark", "font": "", "calendar": "jalali"})
        self.hub = SimpleNamespace(notify=lambda: None)
        self.session = None
        self.web = None
        self.saved: list[dict] = []
        self.ui_options: list[tuple[str, object]] = []
        self.settings = {
            "auto_lock_seconds": 300,
            "default_sensitivity": "normal",
            "plain_threshold_bytes": 25 * 1024 * 1024,
            "semantic": {
                "enabled": True,
                "model": "sentence-transformers/demo",
                "chunking": "paragraph",
                "folder_states": {"رمزها": False},
            },
            "import_joplin": {"mirror_root": "/mirror", "sensitive_globs": ["*.key"]},
            "web": {
                "enabled": False,
                "host": "127.0.0.1",
                "port": 8788,
                "allow_lan": False,
            },
            "browser": {"enabled": True, "save_enabled": False},
            "sync": {"enabled": False, "bucket": "", "prefix": ""},
        }

    def get_settings(self) -> dict:
        """Return the fake settings document."""
        return dict(self.settings)

    def dispatch_ui(self, method: str, params: dict) -> dict:
        """Answer the three status calls the snapshot makes."""
        if method == "vault.status":
            return {
                "semantic": {
                    "db_path": "/tmp/sv-semantic",
                    "enabled": True,
                    "available": True,
                    "model": "demo",
                    "cache": {"entries": 2, "bytes": 1048576, "hit_rate": 0.5},
                }
            }
        if method == "vault.tree":
            return {
                "tree": [
                    {
                        "is_dir": True,
                        "path": "رمزها",
                        "name": "رمزها",
                        "children": [
                            {
                                "is_dir": True,
                                "path": "رمزها/ایمیل",
                                "name": "ایمیل",
                                "children": [],
                            }
                        ],
                    },
                    {"is_dir": False, "path": "note.md", "name": "note.md"},
                ]
            }
        if method == "vault.sync_status":
            return {"sync": {"configured": False, "mode": "journal"}}
        if method == "vault.verify_blobs":
            return {"checked": 3, "bad": []}
        if method == "vault.orphan_attachments":
            return {"count": 2}
        if method == "vault.purge_orphans":
            return {"deleted": 2}
        raise AssertionError(f"unexpected dispatch: {method}")

    def set_language(self, lang: str) -> None:
        """Record the language switch."""
        self.language = lang

    def set_theme(self, choice: str) -> None:
        """Record the theme switch."""
        self.config.data["theme"] = choice

    def set_calendar(self, mode: str) -> None:
        """Record the calendar switch."""
        self.config.data["calendar"] = mode

    def set_font(self, family: str) -> None:
        """Record the font switch."""
        self.config.data["font"] = family

    def set_settings(self, payload: dict) -> None:
        """Record a saved settings payload."""
        self.saved.append(payload)

    def set_ui_option(self, key: str, value: object) -> None:
        """Record a UI-only option."""
        self.ui_options.append((key, value))

    def font_preference(self) -> str:
        """Return the chosen font."""
        return ""

    def calendar_preference(self) -> str:
        """Return the chosen calendar."""
        return "jalali"

    def semantic_index_now(self) -> None:
        """No-op for the action test."""
        return

    def import_joplin(self) -> None:
        """No-op for the action test."""
        return

    def reindex_search(self) -> None:
        """No-op for the action test."""
        return

    def open_log_file(self) -> None:
        """No-op for the action test."""
        return


class SettingsBridgeTest(unittest.TestCase):
    """The settings page's data contract."""

    @classmethod
    def setUpClass(cls) -> None:
        """One offscreen QApplication for the font database and i18n."""
        cls.app = QApplication.instance() or QApplication(["sv-settings-bridge"])
        i18n.set_language("fa")

    def setUp(self) -> None:
        """Build a bridge over a fake controller and a temporary home."""
        self.tmp = tempfile.TemporaryDirectory()
        self.home = Path(self.tmp.name) / "vault"
        self.home.mkdir()
        self.controller = _SettingsController(self.home)
        with patch("vault.shell.settingswindow.load_sync_config", return_value={}):
            self.bridge = SettingsBridge(self.controller, None)

    def tearDown(self) -> None:
        """Remove the temporary vault home."""
        self.tmp.cleanup()

    def state(self) -> dict:
        """Return the snapshot under the same credential patch as ``setUp``."""
        with patch("vault.shell.settingswindow.load_sync_config", return_value={}):
            return json.loads(self.bridge.state())

    def test_snapshot_exposes_the_form_and_the_folder_tree(self) -> None:
        """Every tab has data, and the folder list is flattened with its normalized keys."""
        state = self.state()
        data = state["data"]
        self.assertEqual(data["language"], "fa")
        self.assertEqual(data["auto_lock_minutes"], 5)
        self.assertEqual(data["plain_threshold"], "25 MB")
        self.assertEqual(len(data["levels"]), 3)
        self.assertTrue(data["semantic"]["folders"])
        self.assertEqual(
            data["semantic"]["folders"][0]["path"], normalize_folder_key("رمزها")
        )
        self.assertEqual(data["semantic"]["folders"][1]["depth"], 2)
        self.assertTrue(state["strings"]["settings.tab_general"])
        self.assertTrue(state["strings"]["settings.tab_log_hint"])

    def test_snapshot_never_carries_a_stored_sync_key(self) -> None:
        """The page learns only whether a key exists, never the key."""
        with patch(
            "vault.shell.settingswindow.load_sync_config",
            return_value={"access_key": "AKIA-SECRET", "secret_key": "very-secret"},
        ):
            raw = self.bridge.state()
            state = json.loads(raw)
        self.assertNotIn("AKIA-SECRET", raw)
        self.assertNotIn("very-secret", raw)
        self.assertTrue(state["data"]["sync"]["access_present"])
        self.assertTrue(state["data"]["sync"]["secret_present"])

    def test_save_writes_the_same_payload_the_dialog_writes(self) -> None:
        """The form's payload reaches ``vault.set_settings`` and the UI option."""
        payload = {
            "language": "fa",
            "theme": "light",
            "calendar": "gregorian",
            "font": "",
            "start_minimized": True,
            "frameless": True,
            "auto_lock_seconds": 600,
            "default_sensitivity": "secret",
            "semantic": {
                "enabled": False,
                "model": "m",
                "chunking": "sentence",
                "folder_states": {"رمزها": False},
                "db_path": "/tmp/elsewhere",
            },
            "import_joplin": {"mirror_root": "/m", "sensitive_globs": ["*.pem"]},
            "web": {
                "enabled": True,
                "host": "127.0.0.1",
                "port": 9000,
                "allow_lan": False,
                "open_browser_on_start": True,
            },
            "browser": {"enabled": False, "save_enabled": False},
            "sync": {
                "enabled": True,
                "bucket": "bk",
                "prefix": "p",
                "endpoint": "https://s3.example.com",
                "region": "default",
                "access_key": "AK",
            },
        }
        with patch("vault.shell.settingswindow.load_sync_config", return_value={}):
            result = json.loads(self.bridge.save(json.dumps(payload)))
        self.assertTrue(result["ok"])
        self.assertEqual(self.controller.config.data["theme"], "light")
        self.assertEqual(len(self.controller.saved), 1)
        written = self.controller.saved[0]
        self.assertEqual(written["default_sensitivity"], "secret")
        self.assertEqual(written["sync"]["access_key"], "AK")
        self.assertEqual(written["browser"]["save_enabled"], False)
        self.assertEqual(
            self.controller.ui_options,
            [("start_minimized", True), ("frameless", True)],
        )

    def test_a_vector_cache_inside_the_vault_is_refused(self) -> None:
        """The DB path may not live inside the synced vault."""
        payload = {
            "semantic": {"db_path": str(self.home / "semantic")},
            "sync": {},
            "web": {},
            "browser": {},
            "import_joplin": {},
        }
        with patch("vault.shell.settingswindow.load_sync_config", return_value={}):
            result = json.loads(self.bridge.save(json.dumps(payload)))
        self.assertFalse(result["ok"])
        self.assertEqual(result["error"], i18n.tr("settings.semantic_db_inside"))
        self.assertEqual(self.controller.saved, [])

    def test_purge_is_two_step(self) -> None:
        """Counting does not delete; the confirm call does."""
        first = json.loads(self.bridge.action("purge", "{}"))
        self.assertTrue(first["ok"])
        self.assertTrue(first["needs_confirm"])
        second = json.loads(self.bridge.action("purge", json.dumps({"confirm": True})))
        self.assertTrue(second["ok"])
        self.assertIn("2", second["message"])

    def test_verify_action_reports_the_counts(self) -> None:
        """Verify returns the same sentence the dialog shows."""
        result = json.loads(self.bridge.action("verify", "{}"))
        self.assertTrue(result["ok"])
        self.assertIn("3", result["message"])


class PanelSourceTest(unittest.TestCase):
    """The pages exist, use the bridge, and the shell routes to them."""

    def test_pages_and_scripts_exist(self) -> None:
        """Both pages have their HTML, CSS and JS beside the SPA."""
        for name in (
            "viewer.html", "viewer.css", "viewer.js",
            "settings.html", "settings.css", "settings.js",
        ):
            self.assertTrue((WEBUI_DIR / name).is_file(), name)

    def test_pages_talk_to_their_bridge(self) -> None:
        """Each page reads its state from the matching QWebChannel object."""
        self.assertIn("objects.viewer", (WEBUI_DIR / "viewer.js").read_text(encoding="utf-8"))
        self.assertIn("objects.settings", (WEBUI_DIR / "settings.js").read_text(encoding="utf-8"))
        self.assertIn('id="v-fields"', (WEBUI_DIR / "viewer.html").read_text(encoding="utf-8"))
        self.assertIn(
            'aria-orientation="vertical"',
            (WEBUI_DIR / "settings.html").read_text(encoding="utf-8"),
        )

    def test_the_otp_modal_is_wired(self) -> None:
        """The add/change buttons open the modal with no event object as the initial value.

        Regression: the click listener used to pass the ``MouseEvent`` as ``initial`` and
        ``askValue`` wrote it into the input, and a stale ``#v-modal-error`` lookup threw
        before the modal was shown — so the button looked dead.
        """
        js = (WEBUI_DIR / "viewer.js").read_text(encoding="utf-8")
        html = (WEBUI_DIR / "viewer.html").read_text(encoding="utf-8")
        self.assertIn(
            '$("v-add-otp-btn").addEventListener("click", function () { addOtp(); });', js
        )
        self.assertIn(
            '$("v-otp-change").addEventListener("click", function () { addOtp(); });', js
        )
        self.assertIn('typeof initial === "string"', js)
        self.assertNotIn("v-modal-error", js)
        self.assertIn('id="v-modal-input"', html)

    def test_the_note_tab_is_editable(self) -> None:
        """The note tab has an editor, and its Apply writes the prose through the bridge."""
        html = (WEBUI_DIR / "viewer.html").read_text(encoding="utf-8")
        js = (WEBUI_DIR / "viewer.js").read_text(encoding="utf-8")
        self.assertIn('id="v-note-text"', html)
        self.assertIn('id="v-note-apply"', html)
        self.assertIn("bridge.set_note", js)
        self.assertIn('$("v-note-apply").addEventListener("click", applyNote);', js)

    def test_the_shell_routes_secrets_and_settings_to_the_pages(self) -> None:
        """The controller opens the HTML panel in shell mode and keeps the dialog for classic."""
        source = (REPO_ROOT / "src" / "vault" / "ui" / "app.py").read_text(encoding="utf-8")
        self.assertIn("from ..shell.viewerwindow import ViewerWindow", source)
        self.assertIn("from ..shell.settingswindow import SettingsWindow", source)
        self.assertIn('if self.ui_mode == "shell":', source)


if __name__ == "__main__":  # pragma: no cover - manual invocation
    unittest.main()
