"""A new credential entry: one small form, and the body the desktop's parser reads back.

The phone writes the same body (``CredentialTemplate.kt``); a test in each repo keeps the two in step.
"""

from __future__ import annotations

from PySide6.QtWidgets import (
    QDialog,
    QDialogButtonBox,
    QFormLayout,
    QHBoxLayout,
    QLineEdit,
    QPushButton,
    QVBoxLayout,
    QWidget,
)

from . import i18n
from .password_dialog import prompt_password

#: Field id -> i18n key, in the order the form shows them.
FIELDS = (
    ("site", "credential.site"),
    ("category", "credential.category"),
    ("username", "credential.username"),
    ("password", "credential.password"),
    ("url", "credential.url"),
    ("otp", "credential.otp"),
)


class CredentialDialog(QDialog):
    """Ask for the fields of a standard credential entry."""

    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setWindowTitle(i18n.tr("credential.new_title"))
        self.edits: dict[str, QLineEdit] = {}
        layout = QVBoxLayout(self)
        form = QFormLayout()
        for field, key in FIELDS:
            edit = QLineEdit(self)
            if field in ("password", "otp"):
                edit.setEchoMode(QLineEdit.EchoMode.Password)
            if field == "password":
                #: A random password is one click away, and the eye lets the user read what was
                #: generated before saving it (the field stays masked otherwise, like KeePassXC).
                form.addRow(i18n.tr(key), self._password_row(edit))
            else:
                form.addRow(i18n.tr(key), edit)
            self.edits[field] = edit
        layout.addLayout(form)
        buttons = QDialogButtonBox(
            QDialogButtonBox.StandardButton.Ok | QDialogButtonBox.StandardButton.Cancel,
            self,
        )
        buttons.accepted.connect(self.accept)
        buttons.rejected.connect(self.reject)
        layout.addWidget(buttons)
        self.edits["site"].textChanged.connect(self._sync_ok)
        self._sync_ok()

    def _password_row(self, edit: QLineEdit) -> QWidget:
        """Return the password field with its reveal and generate buttons beside it."""
        row = QWidget(self)
        line = QHBoxLayout(row)
        line.setContentsMargins(0, 0, 0, 0)
        line.setSpacing(4)
        line.addWidget(edit, 1)
        self.reveal_password_button = QPushButton("👁", row)
        self.reveal_password_button.setFixedWidth(30)
        self.reveal_password_button.setCheckable(True)
        self.reveal_password_button.setToolTip(i18n.tr("web.password_show"))
        self.reveal_password_button.toggled.connect(
            lambda checked: self._reveal_password(edit, checked)
        )
        line.addWidget(self.reveal_password_button)
        self.generate_password_button = QPushButton(i18n.tr("credential.generate_password"), row)
        self.generate_password_button.setToolTip(i18n.tr("password.title"))
        self.generate_password_button.clicked.connect(self.generate_password)
        line.addWidget(self.generate_password_button)
        return row

    def _reveal_password(self, edit: QLineEdit, shown: bool) -> None:
        """Switch the password field between dots and readable text."""
        edit.setEchoMode(QLineEdit.EchoMode.Normal if shown else QLineEdit.EchoMode.Password)
        self.reveal_password_button.setToolTip(
            i18n.tr("web.password_hide" if shown else "web.password_show")
        )

    def generate_password(self) -> str:
        """Ask the generator for a password and put it in the field."""
        value = prompt_password(self)
        if not value:
            return ""
        self.edits["password"].setText(value)
        #: Show the start of the value, not the tail a focused field would scroll to.
        self.edits["password"].setCursorPosition(0)
        return value

    def _sync_ok(self) -> None:
        """The site is the file name: without it there is nothing to create."""
        box = self.findChild(QDialogButtonBox)
        if box is not None:
            box.button(QDialogButtonBox.StandardButton.Ok).setEnabled(
                bool(self.edits["site"].text().strip())
            )

    def values(self) -> dict[str, str]:
        """The entered values, ready for :func:`vault.core.credentials.build_body`."""
        return {field: edit.text() for field, edit in self.edits.items()}


def prompt_credential(parent: QWidget | None = None) -> dict[str, str] | None:
    """Show the form; ``None`` when it was dismissed (nothing is written then)."""
    dialog = CredentialDialog(parent)
    if dialog.exec() != QDialog.DialogCode.Accepted:
        return None
    return dialog.values()
