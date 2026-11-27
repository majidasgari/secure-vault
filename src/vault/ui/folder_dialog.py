"""A folder's name and emoji in one dialog (new folder and rename).

The emoji is the folder's own label, exactly the value the tree and the lists draw, so creating
a folder and giving it a face is one step instead of create-then-hunt-for-the-menu.
"""

from __future__ import annotations

from typing import Any

from PySide6.QtWidgets import (
    QDialog,
    QDialogButtonBox,
    QFormLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QPushButton,
    QVBoxLayout,
)

from . import i18n
from .emoji_dialog import EmojiDialog

#: Longest emoji label the vault accepts (see ``core/emoji.py``).
EMOJI_MAX = 16


class FolderDialog(QDialog):
    """Ask for a folder name and its emoji."""

    def __init__(
        self,
        parent: Any = None,
        *,
        title: str,
        prompt: str,
        name: str = "",
        emoji: str = "",
        groups: list[dict[str, Any]] | None = None,
    ) -> None:
        """Build the dialog; ``groups`` is the emoji palette (an empty palette still allows text)."""
        super().__init__(parent)
        self.setWindowTitle(title)
        self._groups = list(groups or [])
        layout = QVBoxLayout(self)
        form = QFormLayout()
        self.name_edit = QLineEdit(name, self)
        self.name_edit.setPlaceholderText(prompt)
        form.addRow(self._label(prompt), self.name_edit)

        emoji_row = QHBoxLayout()
        self.emoji_edit = QLineEdit((emoji or "").strip(), self)
        self.emoji_edit.setMaxLength(EMOJI_MAX)
        self.emoji_edit.setPlaceholderText(i18n.tr("emoji.custom"))
        self.pick_button = QPushButton(i18n.tr("dialog.emoji"), self)
        self.pick_button.clicked.connect(self._pick)
        emoji_row.addWidget(self.emoji_edit, 1)
        emoji_row.addWidget(self.pick_button)
        form.addRow(self._label(i18n.tr("menu.emoji")), emoji_row)
        layout.addLayout(form)

        self.buttons = QDialogButtonBox(
            QDialogButtonBox.StandardButton.Ok | QDialogButtonBox.StandardButton.Cancel,
            self,
        )
        self.buttons.accepted.connect(self._accept_if_named)
        self.buttons.rejected.connect(self.reject)
        layout.addWidget(self.buttons)
        self.name_edit.textChanged.connect(self._sync_ok)
        self._sync_ok()
        self.resize(420, 150)

    def _label(self, text: str) -> QLabel:
        return QLabel(text, self)

    def _pick(self) -> None:
        """Open the palette and take its answer into the field."""
        dialog = EmojiDialog(
            self._groups,
            self.emoji_edit.text().strip() or None,
            self.name_edit.text().strip() or "",
            self,
        )
        if dialog.exec() == QDialog.DialogCode.Accepted:
            self.emoji_edit.setText(dialog.value() or "")

    def _sync_ok(self) -> None:
        ok_button = self.buttons.button(QDialogButtonBox.StandardButton.Ok)
        if ok_button is not None:
            ok_button.setEnabled(bool(self.name_edit.text().strip()))

    def _accept_if_named(self) -> None:
        if self.name_edit.text().strip():
            self.accept()

    def values(self) -> tuple[str, str | None]:
        """Return ``(name, emoji-or-None)``."""
        return self.name_edit.text().strip(), (self.emoji_edit.text().strip() or None)


def prompt_folder(
    parent: Any,
    *,
    title: str,
    prompt: str,
    name: str = "",
    emoji: str = "",
    groups: list[dict[str, Any]] | None = None,
) -> tuple[str, str | None] | None:
    """Show the dialog; ``None`` when it was dismissed."""
    dialog = FolderDialog(
        parent, title=title, prompt=prompt, name=name, emoji=emoji, groups=groups
    )
    if dialog.exec() != QDialog.DialogCode.Accepted:
        return None
    return dialog.values()


__all__ = ["EMOJI_MAX", "FolderDialog", "prompt_folder"]
