"""Native plain-text viewer for ``secret``/``secretfile`` content (SPEC/03 §2.4, §9).

This dialog deliberately uses only Qt widgets: secret content must never reach a web engine. The
module exposes ``last_text`` (and ``uses_web_engine``) so the UI smoke test can assert the native
path was taken.

A credential body gets the actions its fields call for, each with its own copy button:

* **user name** and **password** — copied without ever being displayed (this is how the password is
  handed over: it exists only inside this dialog, so the clipboard is the one place it goes);
* **one-time code** — a live TOTP generated in-process by :mod:`vault.core.totp`, with a countdown
  and a progress bar.

Nothing is sent anywhere and the agent role has no way to ask for any of it: the copy buttons are
built from the parsed body, in the UI process, and the notification a copy raises names the file
and the field only.
"""

from __future__ import annotations

from typing import Any

from PySide6.QtCore import QRectF, Qt, QTimer
from PySide6.QtGui import (
    QColor,
    QFont,
    QKeySequence,
    QLinearGradient,
    QPainter,
    QShortcut,
)
from PySide6.QtWidgets import (
    QApplication,
    QDialog,
    QDialogButtonBox,
    QGridLayout,
    QHBoxLayout,
    QInputDialog,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPlainTextEdit,
    QProgressBar,
    QPushButton,
    QTabWidget,
    QVBoxLayout,
    QWidget,
)

from ..core import credentials, totp
from . import i18n, notifications, theme
from .password_dialog import prompt_password

#: Families tried for the code/secret text (the app font has no tabular digits).
_MONOSPACE = ("ui-monospace", "DejaVu Sans Mono", "Consolas", "monospace")

last_text: str | None = None
"""Content of the most recently opened native viewer (module-level for the tests)."""

last_path: str | None = None
"""Path of the most recently opened native viewer."""

last_otp: dict[str, Any] | None = None
"""Display descriptor of the OTP the last viewer showed (``None`` when it had none)."""

uses_web_engine = False
"""Always False: the native viewer never imports or creates a web view."""

web_views_created = 0
"""Number of web views ever created by this module (always 0)."""


#: Iranian banks and their card colours (a curated approximation of each brand: the card is a
#: *preview*, not a reproduction of the logo — no bank artwork ships with the app).
BANK_STYLES: tuple[tuple[tuple[str, ...], str, str], ...] = (
    (("ملی", "melli"), "#b3122f", "بانک ملی ایران"),
    (("ملت", "mellat"), "#d21f2c", "بانک ملت"),
    (("صادرات", "saderat"), "#0b4f8a", "بانک صادرات ایران"),
    (("تجارت", "tejarat"), "#0a63a8", "بانک تجارت"),
    (("پارسیان", "parsian"), "#0f4c81", "بانک پارسیان"),
    (("پاسارگاد", "pasargad"), "#a8873b", "بانک پاسارگاد"),
    (("سامان", "saman"), "#0099d8", "بانک سامان"),
    (("کشاورزی", "keshavarzi"), "#2f7d3a", "بانک کشاورزی"),
    (("رفاه", "refah"), "#1d6fb8", "بانک رفاه کارگران"),
    (("سپه", "sepah"), "#153f77", "بانک سپه"),
    (("مسکن", "maskan"), "#13795b", "بانک مسکن"),
    (("آینده", "ayandeh"), "#5b3a8e", "بانک آینده"),
    (("شهر", "shahr"), "#0b6e8f", "بانک شهر"),
    (("اقتصاد نوین", "en Bank"), "#b08d2e", "بانک اقتصاد نوین"),
    (("سینا", "sina"), "#0b5f9e", "بانک سینا"),
    (("گردشگری", "gardeshgari"), "#00796b", "بانک گردشگری"),
    (("دی", "dey"), "#a3272d", "بانک دی"),
    (("بلوبانک", "blubank", "blue"), "#0057ff", "بلوبانک"),
    (("خاورمیانه", "middle east"), "#0a3d62", "بانک خاورمیانه"),
    (("مهر ایران", "mehr"), "#0a7a44", "بانک قرض‌الحسنه مهر ایران"),
    (("ایران زمین", "zamin"), "#2e7d32", "بانک ایران زمین"),
)

#: Fallback card colour when the bank is unknown.
BANK_FALLBACK = ("#2b3a55", "کارت بانکی")


def bank_style(name: str) -> tuple[str, str]:
    """Return ``(colour, display name)`` for a card's bank (a substring match, Persian or Latin)."""
    text = str(name or "").strip()
    lowered = text.lower()
    for needles, colour, label in BANK_STYLES:
        if any(needle.lower() in lowered for needle in needles):
            return colour, label
    return BANK_FALLBACK[0], (text or BANK_FALLBACK[1])


def mask_card_number(number: str) -> str:
    """Group a card number in fours, hiding the middle digits (first four and last four stay)."""
    digits = "".join(ch for ch in str(number or "") if ch.isdigit())
    if not digits:
        return ""
    groups = [digits[i:i + 4] for i in range(0, len(digits), 4)]
    if len(groups) >= 3:
        groups = [groups[0]] + ["••••" for _ in groups[1:-1]] + [groups[-1]]
    return " ".join(groups)


class BankCardWidget(QWidget):
    """A small Shetab card preview in the bank's colour (no logo artwork, just the brand name)."""

    WIDTH = 360
    HEIGHT = 210

    def __init__(self, card: dict[str, Any], parent: Any = None) -> None:
        """Build the preview from the parsed card fields."""
        super().__init__(parent)
        self.card = dict(card or {})
        self.color, self.bank_name = bank_style(str(self.card.get("bank") or ""))
        self.number = mask_card_number(str(self.card.get("number") or ""))
        self.holder = str(self.card.get("holder") or "")
        self.expiry = str(self.card.get("expiry") or "")
        self.setMinimumSize(self.WIDTH, self.HEIGHT)
        self.setMaximumHeight(self.HEIGHT)

    def refresh(self) -> None:
        """Re-read the fields after an edit (the bank colour follows a renamed bank)."""
        self.color, self.bank_name = bank_style(str(self.card.get("bank") or ""))
        self.number = mask_card_number(str(self.card.get("number") or ""))
        self.holder = str(self.card.get("holder") or "")
        self.expiry = str(self.card.get("expiry") or "")
        self.update()

    def paintEvent(self, event: Any) -> None:  # noqa: N802 - Qt naming
        """Paint the card: a brand gradient, a chip, the number, the holder and the expiry."""
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        rect = QRectF(self.rect()).adjusted(2, 2, -2, -2)
        gradient = QLinearGradient(rect.topLeft(), rect.bottomRight())
        base = QColor(self.color)
        gradient.setColorAt(0.0, base.lighter(112))
        gradient.setColorAt(1.0, base.darker(145))
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(gradient)
        painter.drawRoundedRect(rect, 16, 16)

        # soft highlight band, so the flat colour does not look like a rectangle
        painter.setBrush(QColor(255, 255, 255, 22))
        painter.drawEllipse(QRectF(rect.left() - 60, rect.top() - 90, rect.width() * 0.9, 200))

        white = QColor("#ffffff")
        painter.setPen(white)
        bank_font = QFont(self.font())
        bank_font.setPointSize(bank_font.pointSize() + 3)
        bank_font.setBold(True)
        painter.setFont(bank_font)
        painter.drawText(
            QRectF(rect.left() + 18, rect.top() + 14, rect.width() - 36, 28),
            int(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter),
            self.bank_name,
        )

        # chip
        chip = QRectF(rect.left() + 20, rect.top() + 58, 42, 32)
        painter.setBrush(QColor("#e8c56a"))
        painter.drawRoundedRect(chip, 6, 6)

        number_font = QFont(self.font())
        number_font.setFamilies(["DejaVu Sans Mono", "Consolas", "monospace"])
        number_font.setPointSize(number_font.pointSize() + 4)
        number_font.setBold(True)
        painter.setFont(number_font)
        #: A card number is LTR even inside an RTL window; the painter would mirror the groups.
        painter.setLayoutDirection(Qt.LayoutDirection.LeftToRight)
        painter.drawText(
            QRectF(rect.left() + 18, rect.top() + 104, rect.width() - 36, 34),
            int(Qt.AlignmentFlag.AlignLeft | Qt.AlignmentFlag.AlignVCenter),
            self.number or "•••• •••• •••• ••••",
        )
        painter.setLayoutDirection(Qt.LayoutDirection.RightToLeft)

        small = QFont(self.font())
        small.setPointSize(max(7, small.pointSize() - 1))
        painter.setFont(small)
        painter.setPen(QColor(255, 255, 255, 210))
        painter.drawText(
            QRectF(rect.left() + 18, rect.bottom() - 52, rect.width() - 36, 20),
            int(Qt.AlignmentFlag.AlignLeft | Qt.AlignmentFlag.AlignVCenter),
            self.expiry or "",
        )
        painter.drawText(
            QRectF(rect.left() + 18, rect.bottom() - 32, rect.width() - 36, 22),
            int(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter),
            self.holder or "",
        )
        painter.end()


def split_notes(text: str) -> tuple[str, str]:
    """Split a body into its ``label: value`` region and the free-text note (below ``##``)."""
    lines = str(text or "").splitlines()
    for index, line in enumerate(lines):
        if line.strip().startswith("##"):
            head = "\n".join(lines[:index])
            note = "\n".join(lines[index:]).lstrip("#").strip()
            return head, note
    return str(text or ""), ""


#: Widest run of characters a wrapped value may keep together (a password is one "word" to Qt).
_WRAP_AT = 16


def break_long(value: str, width: int = _WRAP_AT) -> str:
    """Return ``value`` with zero-width break points so a long unbroken token wraps in a QLabel.

    Qt's word wrap only breaks at word boundaries, so a 40-character password wider than its row
    was painted cut off at the edge — the tail looked deleted, which is exactly what a delimiter
    bug looks like. The break points are invisible and never reach the clipboard or the body: the
    copy button and the row's ``rawValue`` keep the untouched string.
    """
    text = str(value or "")
    if len(text) <= width:
        return text
    return "\u200b".join(text[index:index + width] for index in range(0, len(text), width))


def unwrap(value: str) -> str:
    """Return ``value`` without the zero-width break points :func:`break_long` inserts."""
    return str(value or "").replace("\u200b", "")


#: The character a secret is painted with before it is revealed.
_MASK_CHAR = "\u2022"
#: Widest run of mask characters one row draws (a 60-character secret is not a longer row).
_MASK_MAX = 12


def _mask(value: str) -> str:
    """Return the dots a secret row shows while it is hidden."""
    return _MASK_CHAR * min(len(str(value or "")), _MASK_MAX)


class SecretViewer(QDialog):
    """Native plain-text viewer and editor for a single secret file."""

    def __init__(
        self,
        parent: Any,
        path: str,
        text: str,
        *,
        tray: Any = None,
        controller: Any = None,
        on_save: Any = None,
    ) -> None:
        """Build the viewer for ``path`` showing ``text``."""
        super().__init__(parent)
        self.path = path
        self.text = text
        self._tray = tray
        self._controller = controller or getattr(parent, "controller", None)
        self._on_save = on_save
        self._dirty = False
        self.setModal(False)
        self.resize(680, 500)

        layout = QVBoxLayout(self)
        self.path_label = QLabel(path, self)
        self.path_label.setTextInteractionFlags(Qt.TextSelectableByMouse)
        layout.addWidget(self.path_label)

        #: Two tabs, like KeePassXC: the entry (where every value is edited) and its note, which
        #: is read-only — the note is prose, the editable things are the card/login fields.
        self.tabs = QTabWidget(self)
        self.tab_entry = QWidget(self.tabs)
        self.entry_layout = QVBoxLayout(self.tab_entry)
        self.entry_layout.setContentsMargins(8, 8, 8, 8)
        self.tab_note = QWidget(self.tabs)
        self.note_layout = QVBoxLayout(self.tab_note)
        self.note_layout.setContentsMargins(8, 8, 8, 8)
        self.tabs.addTab(self.tab_entry, "")
        self.tabs.addTab(self.tab_note, "")
        layout.addWidget(self.tabs, 1)

        # --- per-field copy actions for a credential body ---
        # The values exist only inside this dialog (the agent/bridge never receive a secretfile's
        # content), so copying one is the same exposure as the existing whole-body copy: it goes to
        # the user's own clipboard and nowhere else. A button is only built when its field exists.
        parsed = credentials.parse_entry(text or "", logical=path)
        self.username = str(parsed.get("username") or "")
        self.password = str(parsed.get("password") or "")
        # A Shetab card is the same body shape, so the same dialog offers its copy actions
        # (a card number, a CVV2 and a second password are what a payment form asks for).
        card = dict(parsed.get("card") or {})
        self.card_number = str(card.get("number") or "")
        self.card_cvv2 = str(card.get("cvv2") or "")
        self.card_pin2 = str(card.get("pin2") or "")
        self.field_actions = QWidget(self)
        actions = QHBoxLayout(self.field_actions)
        actions.setContentsMargins(0, 0, 0, 0)
        actions.setSpacing(6)
        self.copy_username_button = QPushButton(self.field_actions)
        self.copy_username_button.clicked.connect(self.copy_username)
        self.copy_username_button.setVisible(bool(self.username))
        actions.addWidget(self.copy_username_button)
        self.copy_password_button = QPushButton(self.field_actions)
        self.copy_password_button.clicked.connect(self.copy_password)
        self.copy_password_button.setVisible(bool(self.password))
        actions.addWidget(self.copy_password_button)
        self.copy_card_button = QPushButton(self.field_actions)
        self.copy_card_button.clicked.connect(self.copy_card)
        self.copy_card_button.setVisible(bool(self.card_number))
        actions.addWidget(self.copy_card_button)
        self.copy_cvv2_button = QPushButton(self.field_actions)
        self.copy_cvv2_button.clicked.connect(self.copy_cvv2)
        self.copy_cvv2_button.setVisible(bool(self.card_cvv2))
        actions.addWidget(self.copy_cvv2_button)
        self.copy_pin2_button = QPushButton(self.field_actions)
        self.copy_pin2_button.clicked.connect(self.copy_pin2)
        self.copy_pin2_button.setVisible(bool(self.card_pin2))
        actions.addWidget(self.copy_pin2_button)
        #: «افزودن OTP» sits with the other field actions: the OTP box itself is hidden while the
        #: body has no code, so a button inside it could never be the way to add one.
        self._otp_value = totp.otp_value_from_body(text)
        #: Only an entry that already looks like a login/card may gain a code — a plain secret
        #: note is not a credential, and a button offering an OTP field there would be noise.
        is_entry = bool(
            self.username or self.password or self.card_number or self.card_cvv2
            or self.card_pin2 or parsed.get("site") or parsed.get("url")
        )
        self.add_otp_button = QPushButton(self.field_actions)
        self.add_otp_button.clicked.connect(lambda: self.add_otp())
        self.add_otp_button.setVisible(is_entry and not bool(self._otp_value))
        actions.addWidget(self.add_otp_button)
        self.change_otp_button = QPushButton(self.field_actions)
        self.change_otp_button.clicked.connect(self.change_otp)
        self.change_otp_button.setVisible(bool(self._otp_value))
        actions.addWidget(self.change_otp_button)
        actions.addStretch(1)
        self.field_actions.setVisible(
            bool(self.username or self.password or self.card_number or self.card_cvv2
                 or self.card_pin2 or (is_entry and not self._otp_value))
        )
        self.entry_layout.addWidget(self.field_actions)

        # --- the entry as a form (KeePassXC-like): a row per value, with copy and edit on the
        #     row itself, the note below in its own block, and the raw body behind a toggle.
        self.parsed = parsed
        self.is_card = bool(parsed.get("is_card"))
        self.card = dict(parsed.get("card") or {})
        self.card_preview: BankCardWidget | None = None
        if self.is_card and (self.card.get("number") or self.card.get("sheba")):
            self.card_preview = BankCardWidget(self.card, self)
            self.entry_layout.addWidget(self.card_preview)

        _head, note_text = split_notes(text or "")
        rows: list[tuple[str, str, str, tuple[str, ...], bool]] = []
        if self.is_card:
            if self.card.get("bank"):
                rows.append(("viewer.card_bank", str(self.card["bank"]), str(self.card.get("bank") or ""), credentials.CARD_LABEL_ALIASES["bank"], False))
            if self.card.get("holder"):
                rows.append(("viewer.card_holder", str(self.card["holder"]), str(self.card.get("holder") or ""), credentials.CARD_LABEL_ALIASES["holder"], False))
            if self.card.get("expiry"):
                rows.append(("viewer.card_expiry", str(self.card.get("expiry")), str(self.card.get("expiry") or ""), credentials.CARD_LABEL_ALIASES["expiry"], False))
            if self.card.get("cvv2"):
                rows.append(("viewer.card_cvv2", str(self.card.get("cvv2")), str(self.card.get("cvv2") or ""), credentials.CARD_LABEL_ALIASES["cvv2"], True))
            if self.card.get("pin2"):
                rows.append(("viewer.card_pin2", str(self.card.get("pin2")), str(self.card.get("pin2") or ""), credentials.CARD_LABEL_ALIASES["pin2"], True))
            if self.card.get("account"):
                rows.append(("viewer.card_account", str(self.card.get("account")), str(self.card.get("account") or ""), credentials.CARD_LABEL_ALIASES["account"], False))
            if self.card.get("sheba"):
                rows.append(("viewer.card_sheba", str(self.card.get("sheba")), str(self.card.get("sheba") or ""), credentials.CARD_LABEL_ALIASES["sheba"], False))
        else:
            if self.username:
                rows.append(("viewer.username", self.username, self.username, credentials.USERNAME_LABELS, False))
            if self.password:
                rows.append(("viewer.password", self.password, self.password, credentials.PASSWORD_LABELS, True))
            if str(parsed.get("url") or ""):
                rows.append(("viewer.url", str(parsed["url"]), str(parsed["url"]), credentials.URL_LABELS, False))
            if str(parsed.get("site") or "") and not str(parsed.get("url") or ""):
                rows.append(("viewer.site", str(parsed["site"]), str(parsed["site"]), credentials.SITE_LABELS, False))

        self.fields_box = QWidget(self)
        grid = QGridLayout(self.fields_box)
        grid.setContentsMargins(0, 0, 0, 0)
        grid.setHorizontalSpacing(10)
        grid.setVerticalSpacing(6)
        self._field_values: list[tuple[QLabel, str, bool]] = []
        self._reveal_buttons: list[tuple[QPushButton, QLabel, str]] = []
        for row_index, (key, value, _raw, labels, secret) in enumerate(rows):
            title = QLabel(i18n.tr(key), self.fields_box)
            title.setStyleSheet("color: palette(mid);")
            value_row = QWidget(self.fields_box)
            value_layout = QHBoxLayout(value_row)
            value_layout.setContentsMargins(0, 0, 0, 0)
            value_layout.setSpacing(4)
            shown = QLabel(value_row)
            shown.setTextInteractionFlags(Qt.TextSelectableByMouse)
            shown.setLayoutDirection(Qt.LeftToRight)
            #: A password is literal text, never markup: `AutoText` would turn `<b>x</b>` into
            #: bold "x" and print a value nobody typed.
            shown.setTextFormat(Qt.TextFormat.PlainText)
            shown.setProperty("rawValue", value)
            shown.setText(_mask(value) if secret else break_long(value))
            shown.setWordWrap(True)
            value_layout.addWidget(shown, 1)
            self._field_values.append((shown, value, secret))
            if secret:
                reveal = QPushButton("👁", value_row)
                reveal.setFixedWidth(30)
                reveal.setCheckable(True)
                reveal.setToolTip(i18n.tr("viewer.reveal"))
                reveal.toggled.connect(
                    lambda checked, label=shown: self._toggle_reveal(label, checked)
                )
                value_layout.addWidget(reveal)
                self._reveal_buttons.append((reveal, shown, value))
            copy = QPushButton("📋", value_row)
            copy.setFixedWidth(30)
            copy.setToolTip(i18n.tr("viewer.copy_field"))
            copy.clicked.connect(lambda _=False, raw=value: self._copy_field_value(raw, key))
            value_layout.addWidget(copy)
            if key == "viewer.password":
                #: «ساخت رمز تازه»: a new random password written into the body (save keeps it).
                make = QPushButton("🎲", value_row)
                make.setFixedWidth(30)
                make.setToolTip(i18n.tr("viewer.generate_password"))
                make.clicked.connect(
                    lambda _=False, label=shown: self.generate_password_field(label)
                )
                value_layout.addWidget(make)
            edit = QPushButton("✎", value_row)
            edit.setFixedWidth(30)
            edit.setToolTip(i18n.tr("viewer.edit_field"))
            edit.clicked.connect(
                lambda _=False, label=shown, labels=labels, secret=secret, key=key:
                self.edit_field(label, labels, key, secret=secret)
            )
            value_layout.addWidget(edit)
            grid.addWidget(title, row_index, 0, Qt.AlignTop)
            grid.addWidget(value_row, row_index, 1)
        grid.setColumnStretch(1, 1)
        self.fields_box.setVisible(bool(rows))
        self.entry_layout.addWidget(self.fields_box)

        self.notes_box = QWidget(self)
        notes_layout = QVBoxLayout(self.notes_box)
        notes_layout.setContentsMargins(0, 0, 0, 0)
        notes_layout.setSpacing(2)
        self.notes_title = QLabel(self.notes_box)
        self.notes_label = QLabel(note_text, self.notes_box)
        self.notes_label.setWordWrap(True)
        self.notes_label.setTextInteractionFlags(Qt.TextSelectableByMouse)
        self.notes_label.setStyleSheet(
            "background: palette(alternate-base); border-radius: 6px; padding: 8px;"
        )
        #: The tab itself is labelled «یادداشت»; a second title inside it was noise.
        notes_layout.addWidget(self.notes_label, 1)
        self.notes_box.setVisible(bool(note_text))
        self.empty_note = QLabel(self.tab_note)
        self.empty_note.setStyleSheet("color: palette(mid);")
        self.note_layout.addWidget(self.empty_note)
        self.note_layout.addWidget(self.notes_box, 1)
        self.note_layout.addStretch(1)
        self.empty_note.setVisible(not note_text)

        # --- live one-time code (hidden when the body carries no OTP field) ---
        self._otp_value = totp.otp_value_from_body(text)
        self.otp: totp.OtpCode | None = (
            totp.value_to_code(self._otp_value) if self._otp_value else None
        )
        self.otp_box = QWidget(self)
        otp_layout = QVBoxLayout(self.otp_box)
        otp_layout.setContentsMargins(0, 0, 0, 0)
        otp_layout.setSpacing(4)

        head = QHBoxLayout()
        self.otp_title = QLabel(self.otp_box)
        head.addWidget(self.otp_title)
        head.addStretch(1)
        self.otp_remaining = QLabel(self.otp_box)
        self.otp_remaining.setTextInteractionFlags(Qt.TextSelectableByMouse)
        head.addWidget(self.otp_remaining)
        self.otp_copy_button = QPushButton(self.otp_box)
        self.otp_copy_button.clicked.connect(self.copy_otp)
        head.addWidget(self.otp_copy_button)
        otp_layout.addLayout(head)

        self.otp_code = QLabel(self.otp_box)
        self.otp_code.setTextInteractionFlags(Qt.TextSelectableByMouse)
        self.otp_code.setLayoutDirection(Qt.LeftToRight)
        self.otp_code.setAlignment(Qt.AlignLeft | Qt.AlignVCenter)
        font = QFont(self.otp_code.font())
        font.setFamilies(list(_MONOSPACE))
        font.setPointSize(font.pointSize() + 8)
        font.setBold(True)
        self.otp_code.setFont(font)
        otp_layout.addWidget(self.otp_code)

        self.otp_bar = QProgressBar(self.otp_box)
        self.otp_bar.setTextVisible(False)
        self.otp_bar.setFixedHeight(6)
        self.otp_bar.setLayoutDirection(Qt.LeftToRight)
        otp_layout.addWidget(self.otp_bar)
        self._otp_sheet = ""

        self.otp_box.setVisible(self.otp is not None)
        self.entry_layout.addWidget(self.otp_box)
        self.entry_layout.addStretch(1)

        self.edit = QPlainTextEdit(self)
        self.edit.setReadOnly(False)
        self.edit.setPlainText(text)
        edit_font = QFont(self.edit.font())
        edit_font.setFamilies(list(_MONOSPACE))
        self.edit.setFont(edit_font)
        self.edit.textChanged.connect(self._on_text_changed)
        #: KeePassXC's shape: the form is the dialog, the raw body is an advanced view.
        self.edit.setVisible(False)
        layout.addWidget(self.edit, 1)

        self._save_shortcut = QShortcut(QKeySequence.Save, self)
        self._save_shortcut.activated.connect(self.save)

        self.buttons = QDialogButtonBox(self)
        self.save_button = QPushButton(i18n.tr("viewer.save"), self)
        self.save_button.clicked.connect(self.save)
        self.save_button.setEnabled(False)
        self.buttons.addButton(self.save_button, QDialogButtonBox.ActionRole)
        self.copy_button = QPushButton(i18n.tr("viewer.copy"), self)
        self.copy_button.clicked.connect(self.copy_all)
        self.buttons.addButton(self.copy_button, QDialogButtonBox.ActionRole)
        self.raw_button = QPushButton(i18n.tr("web.raw"), self)
        self.raw_button.setCheckable(True)
        self.raw_button.toggled.connect(self.edit.setVisible)
        self.buttons.addButton(self.raw_button, QDialogButtonBox.ActionRole)
        self.buttons.addButton(QDialogButtonBox.Close)
        self.buttons.rejected.connect(self.close)
        self.buttons.clicked.connect(self._on_clicked)
        layout.addWidget(self.buttons)

        # One tick a second keeps a live code honest without a busy loop; the dialog stops the
        # timer whenever it is not on screen.
        self._timer = QTimer(self)
        self._timer.setInterval(1000)
        self._timer.timeout.connect(self.refresh_otp)
        if self.otp is not None and self.otp.live:
            self._timer.start()

        self.retranslate()
        self._render_otp()
        i18n.bind(self, self.retranslate)

    # --------------------------------------------------------------------- otp
    def _copy_field_value(self, value: str, key: str) -> None:
        """Copy one value from its own row (the notice names the field, never the value)."""
        if not value:
            return
        QApplication.clipboard().setText(value)
        notifications.notify(i18n.tr("notification.copied"), i18n.tr(key), tray=self._tray)

    def _with_field(self, text: str, labels: tuple[str, ...], value: str) -> str:
        """Return ``text`` with the first line whose label matches ``labels`` set to ``value``.

        A missing field is inserted before the note region (the first ``##`` line), exactly where
        the body format expects its fields.
        """
        wanted = {label.strip().lower() for label in labels}
        lines = str(text or "").splitlines()
        out: list[str] = []
        done = False
        for line in lines:
            key, sep, _rest = line.partition(":")
            if sep and not done and key.strip().lower() in wanted:
                out.append(f"{key.strip()}: {value}")
                done = True
            else:
                out.append(line)
        if not done:
            cut = next(
                (index for index, line in enumerate(out) if line.strip().startswith("##")),
                len(out),
            )
            head = out[:cut]
            tail = out[cut:]
            out = head + [f"{labels[0]}: {value}"] + ([""] + tail if tail else [])
        result = "\n".join(out)
        if str(text or "").endswith("\n") and not result.endswith("\n"):
            result += "\n"
        return result

    def _toggle_reveal(self, label: QLabel, shown: bool) -> None:
        """Switch one row between its dots and its real value."""
        raw = str(label.property("rawValue") or "")
        label.setText(break_long(raw) if shown else _mask(raw))

    def _apply_field(
        self,
        label: QLabel,
        labels: tuple[str, ...],
        key: str,
        new: str,
        *,
        secret: bool = False,
    ) -> bool:
        """Write ``new`` into the body and the row (shared by editing and generating)."""
        self.edit.setPlainText(self._with_field(self.edit.toPlainText(), labels, new))
        label.setProperty("rawValue", new)
        revealed = any(
            button.isChecked() for button, shown, _raw in self._reveal_buttons if shown is label
        )
        label.setText(break_long(new) if (not secret or revealed) else _mask(new))
        if self.card_preview is not None:
            field = {
                "viewer.card_bank": "bank",
                "viewer.card_holder": "holder",
                "viewer.card_expiry": "expiry",
                "viewer.card_cvv2": "cvv2",
                "viewer.card_pin2": "pin2",
                "viewer.card_account": "account",
                "viewer.card_sheba": "sheba",
            }.get(key)
            if field:
                self.card_preview.card[field] = new
                self.card_preview.refresh()
        return True

    def edit_field(
        self,
        label: QLabel,
        labels: tuple[str, ...],
        key: str,
        *,
        secret: bool = False,
    ) -> bool:
        """Change one field in place: the dialog asks, the body is rewritten, the row follows."""
        current = str(label.property("rawValue") or "")
        value, accepted = QInputDialog.getText(
            self,
            i18n.tr("viewer.edit_field"),
            i18n.tr(key),
            QLineEdit.EchoMode.Password if secret else QLineEdit.EchoMode.Normal,
            current,
        )
        if not accepted:
            return False
        new = str(value or "").strip()
        if new == current:
            return True
        return self._apply_field(label, labels, key, new, secret=secret)

    def generate_password_field(self, label: QLabel) -> bool:
        """Replace the entry's password with a new random one (the user still has to save)."""
        new = prompt_password(self)
        if not new:
            return False
        applied = self._apply_field(
            label, credentials.PASSWORD_LABELS, "viewer.password", new, secret=True
        )
        #: Show what was generated: a fresh secret nobody can read is a secret nobody can use.
        for button, shown, _raw in self._reveal_buttons:
            if shown is label:
                button.setChecked(True)
        notifications.notify(
            i18n.tr("notification.generated"),
            i18n.tr("viewer.generated_password", path=self.path),
            tray=self._tray,
        )
        return applied

    def change_otp(self) -> bool:
        """Replace the body's OTP value with a new one."""
        return self.add_otp(replace=True)

    def add_otp(self, value: str | None = None, *, replace: bool = False) -> bool:
        """Append an OTP field to the body (a pasted ``otpauth://`` URI or a base32 seed)."""
        if value is None:
            value, accepted = QInputDialog.getText(
                self,
                i18n.tr("viewer.add_otp"),
                i18n.tr("viewer.add_otp_prompt"),
            )
            if not accepted:
                return False
        text = str(value or "").strip()
        if not text:
            return False
        body = self._with_field(self.edit.toPlainText(), credentials.OTP_LABELS, text)
        self.edit.setPlainText(body)
        self._rebuild_otp(body)
        self.add_otp_button.setVisible(False)
        self.change_otp_button.setVisible(True)
        if self._on_save is not None:
            self.save()
        return True

    def _rebuild_otp(self, text: str) -> None:
        """Re-read the OTP field from ``text`` and show/hide the live code box."""
        self._otp_value = totp.otp_value_from_body(text)
        self.otp = totp.value_to_code(self._otp_value) if self._otp_value else None
        self.otp_box.setVisible(self.otp is not None)
        self.change_otp_button.setVisible(bool(self._otp_value))
        self.add_otp_button.setVisible(not bool(self._otp_value))
        if self.otp is not None and self.otp.live:
            self._timer.start()
        else:
            self._timer.stop()
        self._render_otp()

    def refresh_otp(self, at: float | None = None) -> None:
        """Regenerate the code (the timer's slot; ``at`` is for the tests) and re-render."""
        if not self._otp_value:
            return
        fresh = totp.value_to_code(self._otp_value, at)
        if fresh is None:
            return
        self.otp = fresh
        self._render_otp()

    def _render_otp(self) -> None:
        """Paint the current code, countdown and progress bar."""
        if self.otp is None:
            self.otp_box.setVisible(False)
            return
        self.otp_box.setVisible(True)
        self._style_otp()
        self.otp_code.setText(self.otp.display)
        self.otp_bar.setVisible(self.otp.live)
        if self.otp.live and self.otp.remaining is not None:
            self.otp_bar.setRange(0, self.otp.period)
            self.otp_bar.setValue(self.otp.remaining)
            self.otp_remaining.setText(
                i18n.tr("viewer.otp_remaining", seconds=self.otp.remaining)
            )
        else:
            self.otp_remaining.setText(i18n.tr("viewer.otp_static"))

    def _style_otp(self) -> None:
        """Paint the countdown bar with the theme's colours.

        Fusion's default progress bar is a dark track with a dark chunk — invisible on the dark
        theme. The stylesheet is rebuilt only when the colour table changes (a theme switch), not
        on every tick.
        """
        palette = theme.colors()
        sheet = (
            "QProgressBar { background: %(code_bg)s; border: 1px solid %(border)s;"
            " border-radius: 3px; }"
            "QProgressBar::chunk { background: %(accent)s; border-radius: 2px; }"
        ) % {"code_bg": palette["code_bg"], "border": palette["border"],
             "accent": palette["accent"]}
        if sheet != self._otp_sheet:
            self._otp_sheet = sheet
            self.otp_bar.setStyleSheet(sheet)

    def copy_otp(self) -> None:
        """Copy only the code to the clipboard and notify."""
        if self.otp is None:
            return
        self._copy_field(self.otp.code, "viewer.copied_otp")

    def copy_username(self) -> None:
        """Copy the parsed user name to the clipboard and notify."""
        self._copy_field(self.username, "viewer.copied_username")

    def copy_password(self) -> None:
        """Copy the parsed password to the clipboard and notify."""
        self._copy_field(self.password, "viewer.copied_password")

    def copy_card(self) -> None:
        """Copy only the card number to the clipboard and notify."""
        self._copy_field(self.card_number, "viewer.copied_card")

    def copy_cvv2(self) -> None:
        """Copy only the CVV2 to the clipboard and notify."""
        self._copy_field(self.card_cvv2, "viewer.copied_cvv2")

    def copy_pin2(self) -> None:
        """Copy only the second password (رمز دوم) to the clipboard and notify."""
        self._copy_field(self.card_pin2, "viewer.copied_pin2")

    def _copy_field(self, value: str, key: str) -> None:
        """Put one field on the clipboard.

        The value is used once and never stored, logged or put into the notification: the notice
        names the file and the field only, so a tray bubble can never carry a secret.
        """
        if not value:
            return
        QApplication.clipboard().setText(value)
        notifications.notify(
            i18n.tr("notification.copied"),
            i18n.tr(key, path=self.path),
            tray=self._tray,
        )

    # ------------------------------------------------------------------- editing
    def _on_text_changed(self) -> None:
        """Track dirty state and live-refresh credential fields as text is edited."""
        dirty = self.edit.toPlainText() != self.text
        if dirty != self._dirty:
            self._dirty = dirty
            self._update_title()
        self._refresh_parsed()

    def _update_title(self) -> None:
        """Update window title to reflect file path and dirty state."""
        base = i18n.tr("viewer.title")
        title = f"* {base} — {self.path}" if self._dirty else f"{base} — {self.path}"
        self.setWindowTitle(title)
        if hasattr(self, "save_button"):
            self.save_button.setEnabled(self._dirty)

    def _refresh_parsed(self) -> None:
        """Re-parse the body (either saved or while typing) to update copy/OTP actions."""
        current_text = self.edit.toPlainText() if hasattr(self, "edit") else (self.text or "")
        parsed = credentials.parse_entry(current_text, logical=self.path)
        self.username = str(parsed.get("username") or "")
        self.password = str(parsed.get("password") or "")
        if hasattr(self, "copy_username_button"):
            self.copy_username_button.setVisible(bool(self.username))
        card = dict(parsed.get("card") or {})
        self.card_number = str(card.get("number") or "")
        self.card_cvv2 = str(card.get("cvv2") or "")
        self.card_pin2 = str(card.get("pin2") or "")
        if hasattr(self, "copy_password_button"):
            self.copy_password_button.setVisible(bool(self.password))
        if hasattr(self, "copy_card_button"):
            self.copy_card_button.setVisible(bool(self.card_number))
            self.copy_cvv2_button.setVisible(bool(self.card_cvv2))
            self.copy_pin2_button.setVisible(bool(self.card_pin2))
        if hasattr(self, "field_actions"):
            self.field_actions.setVisible(
                bool(self.username or self.password or self.card_number or self.card_cvv2 or self.card_pin2)
            )

        self._otp_value = totp.otp_value_from_body(current_text)
        fresh_otp = (
            totp.value_to_code(self._otp_value) if self._otp_value else None
        )
        self.otp = fresh_otp
        if hasattr(self, "otp_box"):
            self.otp_box.setVisible(self.otp is not None)
            self._render_otp()
        if hasattr(self, "_timer"):
            if self.otp is not None and self.otp.live:
                if not self._timer.isActive():
                    self._timer.start()
            else:
                self._timer.stop()

    def save(self) -> bool:
        """Save edited content back to the vault."""
        global last_text, last_otp, last_actions
        new_text = self.edit.toPlainText()
        if self._controller is not None:
            try:
                self._controller.save_file(self.path, new_text)
            except Exception as exc:  # noqa: BLE001
                QMessageBox.warning(self, i18n.tr("editor.save_failed"), str(exc))
                return False
        elif self._on_save is not None:
            try:
                self._on_save(self.path, new_text)
            except Exception as exc:  # noqa: BLE001
                QMessageBox.warning(self, i18n.tr("editor.save_failed"), str(exc))
                return False

        self.text = new_text
        last_text = new_text
        self._dirty = False
        self._update_title()
        self._refresh_parsed()
        last_otp = self.otp.to_dict() if self.otp is not None else None
        last_actions = {
            "username": bool(self.username),
            "password": bool(self.password),
            "otp": self.otp is not None,
        }
        notifications.notify(
            i18n.tr("notification.saved"),
            i18n.tr("viewer.saved", path=self.path),
            tray=self._tray,
        )
        return True

    # ------------------------------------------------------------------- events
    def showEvent(self, event: Any) -> None:
        """Restart the countdown whenever the viewer comes back on screen."""
        super().showEvent(event)
        if self.otp is not None and self.otp.live:
            self._timer.start()

    def hideEvent(self, event: Any) -> None:
        """Stop the countdown while the viewer is off screen."""
        self._timer.stop()
        super().hideEvent(event)

    def _can_close(self) -> bool:
        """Ask about unsaved edits once, for both the window's Close and Esc/cancel."""
        if not self._dirty:
            return True
        choice = QMessageBox.question(
            self,
            i18n.tr("editor.unsaved_title"),
            i18n.tr("editor.unsaved_text"),
            QMessageBox.Save | QMessageBox.Discard | QMessageBox.Cancel,
            QMessageBox.Save,
        )
        if choice == QMessageBox.Cancel:
            return False
        if choice == QMessageBox.Save:
            return self.save()
        return True

    def closeEvent(self, event: Any) -> None:
        """Ask before closing with unsaved edits; stop countdown.

        The event is accepted here directly instead of going through ``QDialog.closeEvent``:
        that one calls ``reject()``, and a ``reject()`` that closed the window recursed until the
        close was *ignored* — the Close button did nothing at all.
        """
        if not self._can_close():
            event.ignore()
            return
        self._timer.stop()
        event.accept()

    def reject(self) -> None:
        """Esc or the dialog's cancel: the same guard, then hide (never by calling close())."""
        if not self._can_close():
            return
        self._timer.stop()
        super().reject()

    # ------------------------------------------------------------------ buttons
    def _on_clicked(self, button: Any) -> None:
        """Close the dialog when the Close button is pressed."""
        if self.buttons.standardButton(button) == QDialogButtonBox.Close:
            self.close()

    def retranslate(self) -> None:
        """Re-apply translated strings."""
        self._update_title()
        if hasattr(self, "save_button"):
            self.save_button.setText(i18n.tr("viewer.save"))
        self.copy_button.setText(i18n.tr("viewer.copy"))
        self.notes_title.setText(i18n.tr("viewer.notes"))
        self.add_otp_button.setText(i18n.tr("viewer.add_otp"))
        self.change_otp_button.setText(i18n.tr("viewer.change_otp"))
        self.raw_button.setText(i18n.tr("web.raw"))
        self.tabs.setTabText(0, i18n.tr("viewer.tab_entry"))
        self.tabs.setTabText(1, i18n.tr("viewer.tab_note"))
        self.empty_note.setText(i18n.tr("viewer.no_note"))
        close_button = self.buttons.button(QDialogButtonBox.Close)
        if close_button is not None:
            close_button.setText(i18n.tr("web.close"))
        self.copy_username_button.setText(i18n.tr("viewer.copy_username"))
        self.copy_password_button.setText(i18n.tr("viewer.copy_password"))
        self.copy_card_button.setText(i18n.tr("viewer.copy_card"))
        self.copy_cvv2_button.setText(i18n.tr("viewer.copy_cvv2"))
        self.copy_pin2_button.setText(i18n.tr("viewer.copy_pin2"))
        self.otp_title.setText(i18n.tr("viewer.otp_title"))
        self.otp_copy_button.setText(i18n.tr("viewer.copy_otp"))
        self._render_otp()

    def copy_all(self) -> None:
        """Copy the whole content to the clipboard and notify."""
        content = self.edit.toPlainText() if hasattr(self, "edit") else self.text
        QApplication.clipboard().setText(content)
        notifications.notify(
            i18n.tr("notification.copied"),
            i18n.tr("viewer.copied_body", path=self.path),
            tray=self._tray,
        )


def open_viewer(
    parent: Any,
    path: str,
    text: str,
    *,
    tray: Any = None,
    controller: Any = None,
    on_save: Any = None,
) -> SecretViewer:
    """Open (non-modally) the native viewer and remember the last content/OTP/actions."""
    global last_text, last_path, last_otp, last_actions
    last_text = text
    last_path = path
    dialog = SecretViewer(
        parent, path, text, tray=tray, controller=controller, on_save=on_save
    )
    last_otp = dialog.otp.to_dict() if dialog.otp is not None else None
    # Booleans only — never the values, so a self-test can assert the buttons without a secret.
    last_actions = {
        "username": bool(dialog.username),
        "password": bool(dialog.password),
        "otp": dialog.otp is not None,
    }
    dialog.show()
    return dialog


__all__ = [
    "SecretViewer",
    "open_viewer",
    "last_text",
    "last_path",
    "last_otp",
    "last_actions",
    "uses_web_engine",
    "web_views_created",
]
