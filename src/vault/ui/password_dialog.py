"""The random-password dialog: length and character classes, one visible value, «استفاده».

It is the only UI that *invents* a secret — the generator itself lives in
:mod:`vault.core.password` so it stays Qt-free and testable. The form and the viewer both open
this dialog, so a password created in either place comes from the same rules.
"""

from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtGui import QFont
from PySide6.QtWidgets import (
    QCheckBox,
    QDialog,
    QDialogButtonBox,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QPushButton,
    QSpinBox,
    QVBoxLayout,
    QWidget,
)

from ..core import password as password_core
from . import i18n

#: Families tried for the generated value (it must be unambiguous at a glance).
_MONOSPACE = ("ui-monospace", "DejaVu Sans Mono", "Consolas", "monospace")


class PasswordDialog(QDialog):
    """Generate a random password with the class and length the user picks."""

    def __init__(self, parent: QWidget | None = None, *, length: int | None = None) -> None:
        """Build the dialog and generate the first value."""
        super().__init__(parent)
        self.setWindowTitle(i18n.tr("password.title"))
        self._password = ""
        layout = QVBoxLayout(self)

        self.value = QLineEdit(self)
        self.value.setReadOnly(True)
        self.value.setLayoutDirection(Qt.LayoutDirection.LeftToRight)
        font = QFont(self.value.font())
        font.setFamilies(list(_MONOSPACE))
        font.setPointSize(font.pointSize() + 2)
        self.value.setFont(font)
        layout.addWidget(self.value)

        options = QGridLayout()
        options.setHorizontalSpacing(16)
        self.length_box = QSpinBox(self)
        self.length_box.setRange(password_core.MIN_LENGTH, password_core.MAX_LENGTH)
        self.length_box.setValue(
            password_core.DEFAULT_LENGTH if length is None else int(length)
        )
        self.length_box.setLayoutDirection(Qt.LayoutDirection.LeftToRight)
        options.addWidget(QLabel(i18n.tr("password.length"), self), 0, 0)
        options.addWidget(self.length_box, 0, 1)
        self.lower_box = QCheckBox(i18n.tr("password.lower"), self)
        self.upper_box = QCheckBox(i18n.tr("password.upper"), self)
        self.digits_box = QCheckBox(i18n.tr("password.digits"), self)
        self.symbols_box = QCheckBox(i18n.tr("password.symbols"), self)
        for box in (self.lower_box, self.upper_box, self.digits_box, self.symbols_box):
            box.setChecked(True)
        options.addWidget(self.lower_box, 1, 0)
        options.addWidget(self.upper_box, 1, 1)
        options.addWidget(self.digits_box, 2, 0)
        options.addWidget(self.symbols_box, 2, 1)
        self.readable_box = QCheckBox(i18n.tr("password.readable"), self)
        options.addWidget(self.readable_box, 3, 0, 1, 2)
        layout.addLayout(options)

        self.hint = QLabel(self)
        self.hint.setStyleSheet("color: palette(mid);")
        self.hint.setWordWrap(True)
        self.hint.setVisible(False)
        layout.addWidget(self.hint)

        row = QHBoxLayout()
        self.regenerate_button = QPushButton(i18n.tr("password.regenerate"), self)
        self.regenerate_button.clicked.connect(self.generate)
        row.addWidget(self.regenerate_button)
        row.addStretch(1)
        layout.addLayout(row)

        self.buttons = QDialogButtonBox(
            QDialogButtonBox.StandardButton.Ok | QDialogButtonBox.StandardButton.Cancel,
            self,
        )
        self.buttons.button(QDialogButtonBox.StandardButton.Ok).setText(i18n.tr("password.use"))
        self.buttons.button(QDialogButtonBox.StandardButton.Cancel).setText(
            i18n.tr("common.cancel")
        )
        self.buttons.accepted.connect(self.accept)
        self.buttons.rejected.connect(self.reject)
        layout.addWidget(self.buttons)

        for signal in (
            self.lower_box.toggled,
            self.upper_box.toggled,
            self.digits_box.toggled,
            self.symbols_box.toggled,
            self.readable_box.toggled,
        ):
            signal.connect(self.generate)
        self.length_box.valueChanged.connect(self.generate)
        self.generate()

    # ------------------------------------------------------------------ actions
    def options(self) -> dict[str, object]:
        """Return the chosen generator options (the shape ``generate_password`` expects)."""
        return {
            "length": self.length_box.value(),
            "lower": self.lower_box.isChecked(),
            "upper": self.upper_box.isChecked(),
            "digits": self.digits_box.isChecked(),
            "symbols": self.symbols_box.isChecked(),
            "readable": self.readable_box.isChecked(),
        }

    def generate(self) -> str:
        """Regenerate the value from the current options and show it."""
        try:
            self._password = password_core.generate_password(**self.options())
        except ValueError:
            self._password = ""
        self.value.setText(self._password)
        #: With no character class there is nothing to use: say so and disable «استفاده» instead
        #: of handing back an empty secret that would silently clear the field.
        self.hint.setText(i18n.tr("password.empty") if not self._password else "")
        self.hint.setVisible(not self._password)
        self.buttons.button(QDialogButtonBox.StandardButton.Ok).setEnabled(bool(self._password))
        return self._password

    def password(self) -> str:
        """Return the value currently shown."""
        return self._password


def prompt_password(parent: QWidget | None = None, *, length: int | None = None) -> str | None:
    """Show the generator; ``None`` when it was dismissed (nothing is chosen then)."""
    dialog = PasswordDialog(parent, length=length)
    if dialog.exec() != QDialog.DialogCode.Accepted:
        return None
    return dialog.password() or None


__all__ = ["PasswordDialog", "prompt_password"]
