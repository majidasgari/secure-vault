"""A new bank card: the Shetab fields, and the body the desktop's parser reads back.

Same shape as :mod:`credential_dialog` on purpose — a card is a credential whose fields are the
card's, so one viewer, one search index and one phone template serve both.
"""

from __future__ import annotations

from PySide6.QtWidgets import (
    QComboBox,
    QHBoxLayout,
    QDialog,
    QDialogButtonBox,
    QFormLayout,
    QLabel,
    QLineEdit,
    QVBoxLayout,
    QWidget,
)

from ..core.credentials import digits_only
from . import i18n, viewer

#: Field id -> i18n key, in the order a Shetab card presents them.
FIELDS = (
    ("bank", "card.bank"),
    ("number", "card.number"),
    ("expiry", "card.expiry"),
    ("cvv2", "card.cvv2"),
    ("pin2", "card.pin2"),
    ("account", "card.account"),
    ("sheba", "card.sheba"),
    ("holder", "card.holder"),
)

#: Fields hidden while typing (the echo mode the credential form uses for a password).
SECRET_FIELDS = frozenset({"cvv2", "pin2"})


class CardDialog(QDialog):
    """Ask for the fields of a Shetab card."""

    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setWindowTitle(i18n.tr("card.new_title"))
        self.edits: dict[str, QLineEdit] = {}
        layout = QVBoxLayout(self)

        #: The card itself, live: the bank's colour and the typed values, right in the form.
        self.preview = viewer.BankCardWidget({}, self)
        layout.addWidget(self.preview)

        form = QFormLayout()
        self.bank_combo = QComboBox(self)
        self.bank_combo.setEditable(True)   # any bank the list does not know is typed in
        self.bank_combo.addItem("", "")
        for _needles, _colour, label in viewer.BANK_STYLES:
            self.bank_combo.addItem(label, label)
        self.bank_combo.setCurrentIndex(0)
        form.addRow(i18n.tr("card.bank"), self.bank_combo)
        #: The expiry is two choices, not a string to spell: year and month.
        self.expiry_year = QComboBox(self)
        for year in range(1400, 1421):
            self.expiry_year.addItem(str(year), str(year))
        self.expiry_year.setCurrentIndex(7)  # 1407
        self.expiry_month = QComboBox(self)
        for month in range(1, 13):
            self.expiry_month.addItem("%02d" % month, "%02d" % month)
        expiry_row = QWidget(self)
        expiry_layout = QHBoxLayout(expiry_row)
        expiry_layout.setContentsMargins(0, 0, 0, 0)
        expiry_layout.addWidget(self.expiry_year, 1)
        expiry_layout.addWidget(self.expiry_month, 1)
        for field, key in FIELDS:
            if field == "bank":
                continue
            if field == "expiry":
                form.addRow(i18n.tr(key), expiry_row)
                continue
            edit = QLineEdit(self)
            if field in SECRET_FIELDS:
                edit.setEchoMode(QLineEdit.EchoMode.Password)
            if field == "number":
                edit.setPlaceholderText("6037 9912 3456 7890")
            form.addRow(i18n.tr(key), edit)
            self.edits[field] = edit
        layout.addLayout(form)
        self.bank_combo.currentTextChanged.connect(self._refresh_preview)
        self.expiry_year.currentTextChanged.connect(self._refresh_preview)
        self.expiry_month.currentTextChanged.connect(self._refresh_preview)
        for edit in self.edits.values():
            edit.textChanged.connect(self._refresh_preview)
        hint = QLabel(i18n.tr("card.hint"), self)
        hint.setWordWrap(True)
        hint.setEnabled(False)
        layout.addWidget(hint)
        buttons = QDialogButtonBox(
            QDialogButtonBox.StandardButton.Ok | QDialogButtonBox.StandardButton.Cancel,
            self,
        )
        buttons.accepted.connect(self.accept)
        buttons.rejected.connect(self.reject)
        ok_button = buttons.button(QDialogButtonBox.StandardButton.Ok)
        if ok_button is not None:
            ok_button.setText(i18n.tr("web.save"))
        cancel_button = buttons.button(QDialogButtonBox.StandardButton.Cancel)
        if cancel_button is not None:
            cancel_button.setText(i18n.tr("web.cancel"))
        layout.addWidget(buttons)
        self.edits["number"].textChanged.connect(self._sync_ok)
        self._sync_ok()

    def _refresh_preview(self) -> None:
        """Feed the preview from the form: the card looks like what is being typed."""
        card = {
            "bank": self.bank_combo.currentText().strip(),
            "expiry": self.expiry_value(),
        }
        for field, edit in self.edits.items():
            card[field] = edit.text().strip()
        self.preview.card = card
        self.preview.refresh()

    def _sync_ok(self) -> None:
        """The card number names the entry: without it there is nothing to create."""
        box = self.findChild(QDialogButtonBox)
        if box is not None:
            box.button(QDialogButtonBox.StandardButton.Ok).setEnabled(
                bool(digits_only(self.edits["number"].text()))
            )

    def expiry_value(self) -> str:
        """The expiry as the body stores it: ``YYYY/MM`` (the shape the existing cards use)."""
        year = str(self.expiry_year.currentData() or "")
        month = str(self.expiry_month.currentData() or "")
        return f"{year}/{month}" if year and month else ""

    def values(self) -> dict[str, str]:
        """The entered values, ready for :func:`vault.core.credentials.build_card_body`."""
        values = {field: edit.text() for field, edit in self.edits.items()}
        values["bank"] = self.bank_combo.currentText().strip()
        values["expiry"] = self.expiry_value()
        return values


def prompt_card(parent: QWidget | None = None) -> dict[str, str] | None:
    """Show the form; ``None`` when it was dismissed (nothing is written then)."""
    dialog = CardDialog(parent)
    if dialog.exec() != QDialog.DialogCode.Accepted:
        return None
    return dialog.values()
