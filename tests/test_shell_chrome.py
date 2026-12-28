"""The shell window's frame: no system title bar, and the page rounding its own corners.

The frameless window is not just a colour: the OS decoration is removed with a window flag, the
window stops painting behind the page (or the corners would be square), and the page is told to
round itself. Settings → General can put the OS frame back, which is the same call.
"""

from __future__ import annotations

import os
import re
import unittest
from pathlib import Path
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


class WindowEdgeTokenTest(unittest.TestCase):
    """The frameless window's edge tokens and the rule that paints them."""

    #: selector -> (--window-edge, --window-shadow)
    THEMES = {
        ":root": ("#66696e", "rgba(0, 0, 0, 0.42)"),
        '[data-theme="light"]': ("#9c9ea3", "rgba(15, 23, 42, 0.18)"),
        ':root[data-preset="midnight"]': ("#626773", "rgba(0, 0, 0, 0.42)"),
        '[data-theme="light"][data-preset="midnight"]': ("#9a9fac", "rgba(15, 23, 42, 0.18)"),
        ':root[data-preset="paper"]': ("#6c6963", "rgba(0, 0, 0, 0.42)"),
        '[data-theme="light"][data-preset="paper"]': ("#a39f99", "rgba(15, 23, 42, 0.18)"),
        ':root[data-preset="forest"]': ("#646c69", "rgba(0, 0, 0, 0.42)"),
        '[data-theme="light"][data-preset="forest"]': ("#9aa39f", "rgba(15, 23, 42, 0.18)"),
        ':root[data-preset="nord"]': ("#71767f", "rgba(0, 0, 0, 0.42)"),
        '[data-theme="light"][data-preset="nord"]': ("#9ea2aa", "rgba(15, 23, 42, 0.18)"),
    }

    @classmethod
    def setUpClass(cls) -> None:
        cls.css = (
            Path(__file__).resolve().parent.parent
            / "src" / "vault" / "webui" / "styles.css"
        ).read_text(encoding="utf-8")

    def block(self, selector: str) -> str:
        """The declarations between `selector {` and the first closing brace."""
        match = re.search(re.escape(selector) + r"\s*\{([^}]*)\}", self.css)
        self.assertIsNotNone(match, f"missing CSS block: {selector}")
        return match.group(1)

    @staticmethod
    def tokens(body: str) -> dict[str, str]:
        return {
            name: value.strip()
            for name, value in re.findall(r"(--[\w-]+)\s*:\s*([^;]+);", body)
        }

    @staticmethod
    def luminance(hex_colour: str) -> float:
        value = hex_colour.lstrip("#")
        channels = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        linear = [
            channel / 12.92
            if channel <= 0.04045
            else ((channel + 0.055) / 1.055) ** 2.4
            for channel in channels
        ]
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]

    @classmethod
    def contrast(cls, first: str, second: str) -> float:
        a, b = cls.luminance(first), cls.luminance(second)
        lighter, darker = max(a, b), min(a, b)
        return (lighter + 0.05) / (darker + 0.05)

    def test_every_theme_defines_the_window_edge_tokens(self) -> None:
        for selector in self.THEMES:
            with self.subTest(selector=selector):
                tokens = self.tokens(self.block(selector))
                self.assertIn("--window-edge", tokens)
                self.assertIn("--window-shadow", tokens)

    def test_window_edge_token_values(self) -> None:
        for selector, (edge, shadow) in self.THEMES.items():
            with self.subTest(selector=selector):
                tokens = self.tokens(self.block(selector))
                self.assertEqual(tokens["--window-edge"], edge)
                self.assertEqual(tokens["--window-shadow"], shadow)

    def test_window_edge_contrast_against_bg_and_panel(self) -> None:
        for selector, (edge, _) in self.THEMES.items():
            with self.subTest(selector=selector):
                tokens = self.tokens(self.block(selector))
                for surface in ("--bg", "--panel"):
                    ratio = self.contrast(edge, tokens[surface])
                    self.assertGreaterEqual(
                        ratio,
                        2.2,
                        f"{selector} {edge} on {surface} {tokens[surface]} is {ratio:.2f}:1",
                    )

    def test_frameless_rule_uses_window_edge_and_shadow(self) -> None:
        body = self.block("html.frameless body::after")
        self.assertIn("border: 1px solid var(--window-edge)", body)
        self.assertIn("box-shadow: inset 0 0 20px var(--window-shadow)", body)
        self.assertNotRegex(body, r"border\s*:[^;]*var\(--border\)")

    def test_maximized_rule_drops_border_and_shadow(self) -> None:
        body = self.block("html.frameless.maximized body::after")
        self.assertIn("border: 0", body)
        self.assertIn("box-shadow: none", body)


if __name__ == "__main__":
    unittest.main()
