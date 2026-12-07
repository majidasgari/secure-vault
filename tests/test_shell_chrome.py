"""The shell window's frame: no system title bar, and the page rounding its own corners.

The frameless window is not just a colour: the OS decoration is removed with a window flag, the
window stops painting behind the page (or the corners would be square), and the page is told to
round itself. Settings → General can put the OS frame back, which is the same call.
"""

from __future__ import annotations

import os
import unittest
from types import SimpleNamespace

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from PySide6.QtCore import Qt
from PySide6.QtWidgets import QApplication

from support import tmp_vault
from vault.api.service import Service
from vault.shell.window import FRAMELESS_KEY, ShellWindow, _edge_flags


class _Stub(SimpleNamespace):
    """A controller stand-in: the window's menus and slots may call anything on it."""

    def __getattr__(self, name: str):
        return lambda *args, **kwargs: None


class ShellChromeTest(unittest.TestCase):
    """The window flag, the transparency and the edges the page asks for."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.qapp = QApplication.instance() or QApplication(["secure-vault-chrome"])
        cls.session = tmp_vault()
        cls.controller = _Stub(
            config=SimpleNamespace(data={}, window=None),
            service=Service(cls.session),
            session=cls.session,
            language="fa",
            calendar_preference=lambda: "jalali",
            font_preference=lambda: "",
        )
        cls.window = ShellWindow(cls.controller)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.window.shutdown()

    def test_default_is_frameless_and_transparent(self) -> None:
        """No preference stored: the OS title bar is off and nothing paints behind the page."""
        self.assertTrue(self.window.frameless)
        self.assertTrue(self.window.windowFlags() & Qt.WindowType.FramelessWindowHint)
        self.assertTrue(self.window.testAttribute(Qt.WidgetAttribute.WA_TranslucentBackground))
        self.assertEqual(self.window.page.backgroundColor().alpha(), 0)

    def test_preference_brings_the_os_frame_back(self) -> None:
        """Turning the option off restores the decoration and the opaque page background."""
        self.controller.config.data[FRAMELESS_KEY] = False
        try:
            self.window.apply_chrome()
            self.assertFalse(self.window.windowFlags() & Qt.WindowType.FramelessWindowHint)
            self.assertFalse(self.window.testAttribute(Qt.WidgetAttribute.WA_TranslucentBackground))
            self.assertEqual(self.window.page.backgroundColor().alpha(), 255)
        finally:
            self.controller.config.data[FRAMELESS_KEY] = True
            self.window.apply_chrome()

    def test_new_entry_actions_answer_from_the_controller(self) -> None:
        """The page's «new password file / new card» forms go through the controller."""
        self.controller.new_credential = lambda values: (
            "/رمزها/عمومی/x.md" if values and values.get("site") else None
        )
        made = self.window._native("new_credential", {"site": "x"})
        self.assertEqual(made, {"ok": True, "path": "/رمزها/عمومی/x.md"})
        self.assertEqual(self.window._native("new_credential", {}), {"ok": False, "path": ""})
        #: A controller that cannot create entries is reported, never raised into the page.
        self.controller.new_card = lambda values: None
        self.assertEqual(self.window._native("new_card", {"bank": "x"}), {"ok": False, "path": ""})

    def test_about_returns_the_facts_the_page_shows(self) -> None:
        """About is a page now: it asks for version/python/qt instead of a native dialog."""
        info = self.window._native("about", {})
        self.assertTrue(info["ok"])
        self.assertTrue(info["version"])
        self.assertTrue(info["python"])

    def test_edges_and_window_actions(self) -> None:
        """The page's edge spec reaches Qt as flags, and the buttons reach the window."""
        edges = _edge_flags("left top")
        self.assertTrue(edges & Qt.Edge.LeftEdge)
        self.assertTrue(edges & Qt.Edge.TopEdge)
        self.assertFalse(edges & Qt.Edge.RightEdge)
        self.assertEqual(self.window._native("window", {"action": "maximize"}), {"ok": True})
        self.assertTrue(self.window.isMaximized())
        self.assertEqual(self.window._native("window", {"action": "nonsense"}), {"ok": False})


if __name__ == "__main__":
    unittest.main()
