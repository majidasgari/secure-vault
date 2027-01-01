"""Tests for the per-kind desktop-notification icons."""

from __future__ import annotations

import hashlib
import os
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

try:
    from PySide6.QtGui import QIcon
    from PySide6.QtWidgets import QApplication

    HAVE_QT = True
except ImportError:  # pragma: no cover - environment without PySide6
    HAVE_QT = False

from vault.ui import notif_icons, notifications

KINDS = (
    "read",
    "write",
    "delete",
    "move",
    "mkdir",
    "list",
    "search",
    "secret",
)


class NotifyIconsTest(unittest.TestCase):
    """Icon mapping and SVG validity, without touching Qt."""

    def test_kind_icon_maps_every_kind_to_existing_file(self) -> None:
        """Every activity kind (plus secret) resolves to an existing SVG file."""
        for kind in KINDS:
            with self.subTest(kind=kind):
                path = notif_icons.kind_icon(kind)
                self.assertIsNotNone(path)
                self.assertTrue(path.is_file(), path)

    def test_svgs_are_valid_and_have_64_viewbox(self) -> None:
        """Each icon parses as XML with an svg root and the 0 0 64 64 viewBox."""
        for kind in KINDS:
            with self.subTest(kind=kind):
                path = notif_icons.kind_icon(kind)
                self.assertIsNotNone(path)
                root = ET.parse(path).getroot()
                self.assertEqual(root.tag.rsplit("}", 1)[-1], "svg")
                self.assertEqual(root.attrib.get("viewBox"), "0 0 64 64")

    def test_unknown_kind_returns_none(self) -> None:
        """Unknown or empty kinds have no icon."""
        self.assertIsNone(notif_icons.kind_icon("nope"))
        self.assertIsNone(notif_icons.kind_icon(""))
        self.assertIsNone(notif_icons.kind_icon(None))  # type: ignore[arg-type]

    def test_notify_records_icon(self) -> None:
        """notify records the icon argument and defaults to None."""
        notifications.clear()
        try:
            notifications.notify("T", "B", icon="x.svg")
            self.assertEqual(notifications.recent()[-1]["icon"], "x.svg")
            notifications.notify("T", "B")
            self.assertIsNone(notifications.recent()[-1]["icon"])
        finally:
            notifications.clear()

    def test_icons_are_pairwise_distinct(self) -> None:
        """All eight icons have different content."""
        hashes: dict[str, str] = {}
        for kind in KINDS:
            path = notif_icons.kind_icon(kind)
            self.assertIsNotNone(path)
            digest = hashlib.sha256(Path(path).read_bytes()).hexdigest()
            hashes[kind] = digest
        for i, first in enumerate(KINDS):
            for second in KINDS[i + 1 :]:
                with self.subTest(first=first, second=second):
                    self.assertNotEqual(hashes[first], hashes[second])


@unittest.skipUnless(HAVE_QT, "PySide6 is not installed")
class NotifyIconsQtTest(unittest.TestCase):
    """Icon loading and tray notification behaviour under Qt."""

    @classmethod
    def setUpClass(cls) -> None:
        """Ensure a QApplication exists for QIcon/QSystemTrayIcon."""
        cls.app = QApplication.instance() or QApplication([])

    def test_tray_notify_returns_without_error(self) -> None:
        """notify works with and without an icon even when no tray exists."""
        from vault.ui.tray import TrayIcon

        tray = TrayIcon()
        tray.notify("t", "b")
        icon = notif_icons.kind_icon("read")
        self.assertIsNotNone(icon)
        tray.notify("t", "b", icon=icon)
        tray.hide()

    def test_qicon_is_not_null(self) -> None:
        """The read icon loads as a non-null QIcon."""
        icon = notif_icons.kind_icon("read")
        self.assertIsNotNone(icon)
        self.assertFalse(QIcon(str(icon)).isNull())
