"""The secret viewer as an HTML page (SPEC/03 §2.4).

The classic window keeps :mod:`vault.ui.viewer` (plain Qt widgets); the shell opens this page
instead. It is still a *separate, off-the-record document*: the note body the main SPA renders is
never in the same DOM as a password, the page may load nothing from the network, and every value
it shows is a field the user explicitly opened.

Python owns the entry body. The page sends one action (change this field, add a code, save the
raw text) and receives a complete snapshot back, so the credential format is parsed in exactly
one place.
"""

from __future__ import annotations

import base64
import json
import logging
from typing import Any
from urllib.parse import urlsplit

from PySide6.QtCore import QBuffer, QIODevice, QObject, QUrl, Qt, Slot
from PySide6.QtGui import QDesktopServices, QImage
from PySide6.QtNetwork import QNetworkAccessManager, QNetworkReply, QNetworkRequest
from PySide6.QtWidgets import QApplication, QMessageBox

from ..core import credentials, icons as icon_mod, password, totp
from ..ui import i18n, notifications, theme, viewer as native_viewer
from .panel import WebPanel

LOG = logging.getLogger(__name__)

#: Card field key -> the spellings the body may use.
_CARD_LABEL_MAP = {
    "card_bank": credentials.CARD_LABEL_ALIASES["bank"],
    "card_number": credentials.CARD_LABEL_ALIASES["number"],
    "card_expiry": credentials.CARD_LABEL_ALIASES["expiry"],
    "card_cvv2": credentials.CARD_LABEL_ALIASES["cvv2"],
    "card_pin2": credentials.CARD_LABEL_ALIASES["pin2"],
    "card_account": credentials.CARD_LABEL_ALIASES["account"],
    "card_sheba": credentials.CARD_LABEL_ALIASES["sheba"],
    "card_holder": credentials.CARD_LABEL_ALIASES["holder"],
}

_LOGIN_LABELS = {
    "username": credentials.USERNAME_LABELS,
    "password": credentials.PASSWORD_LABELS,
    "url": credentials.URL_LABELS,
    "site": credentials.SITE_LABELS,
}

#: Notification text key per copied field (never the value itself).
_COPY_KEYS = {
    "username": "viewer.copied_username",
    "password": "viewer.copied_password",
    "otp": "viewer.copied_otp",
    "card_number": "viewer.copied_card",
    "card_cvv2": "viewer.copied_cvv2",
    "card_pin2": "viewer.copied_pin2",
}


def _with_field(text: str, labels: tuple[str, ...], value: str) -> str:
    """Return ``text`` with the first matching field line set to ``value``.

    The same shape as :meth:`vault.ui.viewer.SecretViewer._with_field`: everything else stays
    byte-for-byte, and a missing field is inserted before the note region.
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


#: The heading a note-less body gets when the user writes its first note.
NOTE_HEADING = "یادداشت"


def _split_note_region(text: str) -> tuple[str, str, str]:
    """Split a body into ``(before_the_heading, heading, note_body)``.

    Unlike :func:`vault.ui.viewer.split_notes`, the heading is not folded into the note: the page
    shows and edits only the prose under ``##``, and writing it back keeps the heading untouched.
    """
    lines = str(text or "").splitlines()
    for index, line in enumerate(lines):
        if line.strip().startswith("##"):
            heading = line.strip().lstrip("#").strip()
            body = "\n".join(lines[index + 1:]).strip("\n")
            return "\n".join(lines[:index]), heading, body
    return str(text or ""), "", ""


def _replace_note(text: str, note: str) -> str:
    """Return ``text`` with the note body replaced (adding ``## یادداشت`` when absent)."""
    lines = str(text or "").splitlines()
    for index, line in enumerate(lines):
        if line.strip().startswith("##"):
            result = "\n".join(lines[: index + 1] + ([note] if note else []))
            if str(text or "").endswith("\n") and not result.endswith("\n"):
                result += "\n"
            return result
    base = str(text or "").rstrip("\n")
    result = (base + "\n\n" if base else "") + f"## {NOTE_HEADING}"
    if note:
        result += "\n" + note
    return result + "\n"


def _site_origin(value: str) -> tuple[str, str]:
    """Return ``(scheme, netloc)`` for a URL or host string, keeping a non-default port.

    ``credentials.normalize_host`` deliberately drops the port (it answers "which site is this");
    a favicon request needs the exact origin, including ``:8788`` on a staging host.
    """
    text = str(value or "").strip()
    if not text:
        return "", ""
    if "://" not in text:
        text = "https://" + text
    parts = urlsplit(text)
    scheme = parts.scheme if parts.scheme in ("http", "https") else "https"
    host = credentials.normalize_host(parts.hostname or "")
    if not host:
        return "", ""
    if ":" in host and not host.startswith("["):
        host = f"[{host}]"
    try:
        port = parts.port
    except ValueError:
        port = None
    if port and not ((scheme == "http" and port == 80) or (scheme == "https" and port == 443)):
        host = f"{host}:{port}"
    return scheme, host


def _favicon_urls(text: str, path: str) -> list[str]:
    """Return the candidate favicon URLs for the entry's site (empty when it has none)."""
    parsed = credentials.parse_entry(text, logical=path)
    values = [parsed.get("url"), parsed.get("site"), parsed.get("title"), path.rsplit("/", 1)[-1]]
    scheme = ""
    host = ""
    for value in values:
        scheme, host = _site_origin(str(value or ""))
        if host:
            break
    if not host:
        return []
    urls = [f"{scheme}://{host}/favicon.ico"]
    if scheme == "https":
        urls.append(f"https://{host}/apple-touch-icon.png")
        urls.append(f"http://{host}/favicon.ico")
    return urls


def _image_data_uri(data: bytes) -> str:
    """Normalise downloaded favicon bytes to a 32 px PNG ``data:`` URI (``""`` on failure)."""
    if not data:
        return ""
    image = QImage.fromData(data)
    if image.isNull():
        return ""
    image = image.scaled(
        32,
        32,
        Qt.AspectRatioMode.KeepAspectRatio,
        Qt.TransformationMode.SmoothTransformation,
    )
    buffer = QBuffer()
    if not buffer.open(QIODevice.OpenModeFlag.WriteOnly):
        return ""
    try:
        if not image.save(buffer, "PNG"):
            return ""
        payload = bytes(buffer.data())
    finally:
        buffer.close()
    if not payload or len(payload) > icon_mod.MAX_BYTES:
        return ""
    return "data:image/png;base64," + base64.b64encode(payload).decode("ascii")


def _shade(color: str, factor: float) -> str:
    """Return ``color`` mixed towards black (factor < 1) or white (factor > 1)."""
    raw = str(color or "").lstrip("#")
    if len(raw) != 6:
        return "#111827"
    try:
        parts = [int(raw[index:index + 2], 16) for index in (0, 2, 4)]
    except ValueError:
        return "#111827"
    if factor <= 1:
        mixed = [int(part * factor) for part in parts]
    else:
        mixed = [int(part + (255 - part) * (factor - 1)) for part in parts]
    return "#" + "".join(f"{max(0, min(255, part)):02x}" for part in mixed)


class ViewerBridge(QObject):
    """The QWebChannel object the viewer page talks to."""

    def __init__(
        self,
        controller: Any,
        window: Any,
        *,
        tray: Any = None,
    ) -> None:
        """Bind the bridge to the controller and the window that owns it."""
        super().__init__(window)
        self.controller = controller
        self.window = window
        self.tray = tray
        self.path = ""
        self.text = ""
        self.saved_text = ""
        #: Outbound favicon requests (the page polls the id it got back).
        self._net = QNetworkAccessManager(self)
        self._icon_seq = 0
        self._icon_requests: dict[str, dict[str, Any]] = {}

    # ------------------------------------------------------------------ loading
    def load(self, path: str, text: str) -> None:
        """Show a new entry in this (already built) page."""
        self.path = path
        self.text = text
        self.saved_text = text

    @property
    def dirty(self) -> bool:
        """True when the body differs from what was saved."""
        return self.text != self.saved_text

    # ----------------------------------------------------------------- snapshot
    def snapshot(self) -> dict[str, Any]:
        """Return everything the page renders, with values already parsed."""
        parsed = credentials.parse_entry(self.text, logical=self.path)
        card = dict(parsed.get("card") or {})
        is_card = bool(parsed.get("is_card"))
        _head, _heading, note = _split_note_region(self.text)
        fields: list[dict[str, Any]] = []
        if is_card:
            if card.get("bank"):
                fields.append(self._field("card_bank", "viewer.card_bank", card["bank"]))
            if card.get("number"):
                fields.append(
                    self._field("card_number", "viewer.card_number", card["number"],
                                secret=True, mono=True)
                )
            if card.get("holder"):
                fields.append(self._field("card_holder", "viewer.card_holder", card["holder"]))
            if card.get("expiry"):
                fields.append(
                    self._field("card_expiry", "viewer.card_expiry", card["expiry"], mono=True)
                )
            if card.get("cvv2"):
                fields.append(
                    self._field("card_cvv2", "viewer.card_cvv2", card["cvv2"],
                                secret=True, mono=True)
                )
            if card.get("pin2"):
                fields.append(
                    self._field("card_pin2", "viewer.card_pin2", card["pin2"],
                                secret=True, mono=True)
                )
            if card.get("account"):
                fields.append(
                    self._field("card_account", "viewer.card_account", card["account"], mono=True)
                )
            if card.get("sheba"):
                fields.append(
                    self._field("card_sheba", "viewer.card_sheba", card["sheba"], mono=True)
                )
        else:
            if parsed.get("username"):
                fields.append(
                    self._field("username", "viewer.username", str(parsed["username"]), mono=True)
                )
            if parsed.get("password"):
                fields.append(
                    self._field("password", "viewer.password", str(parsed["password"]),
                                secret=True, mono=True, generate=True)
                )
            if parsed.get("url"):
                fields.append(
                    self._field("url", "viewer.url", str(parsed["url"]),
                                mono=True, link=True)
                )
            if parsed.get("site") and not parsed.get("url"):
                fields.append(
                    self._field("site", "viewer.site", str(parsed["site"]), mono=True)
                )

        color, bank_label = native_viewer.bank_style(str(card.get("bank") or ""))
        title = str(parsed.get("title") or self.path.rsplit("/", 1)[-1])
        subtitle = " · ".join(
            part for part in (str(parsed.get("site") or ""), str(parsed.get("category") or ""))
            if part
        ) or i18n.tr("viewer.title")

        return {
            "path": self.path,
            "name": self.path.rsplit("/", 1)[-1],
            "title": title,
            "subtitle": subtitle,
            "lang": i18n.lang if i18n.lang in ("fa", "en") else "fa",
            "dir": "rtl" if i18n.lang != "en" else "ltr",
            "theme": "dark" if theme.is_dark() else "light",
            "fields": fields,
            "has_entry": bool(fields),
            "is_card": is_card,
            "card": {
                "bank": str(card.get("bank") or ""),
                "bank_label": bank_label,
                "color": color,
                "color_dark": _shade(color, 0.62),
                "number_masked": native_viewer.mask_card_number(str(card.get("number") or "")),
                "holder": str(card.get("holder") or ""),
                "expiry": str(card.get("expiry") or ""),
            },
            "note": note,
            "icon": self.icon_value(),
            "otp": self.otp_snapshot(),
            "raw": self.text,
            "dirty": self.dirty,
            "strings": self.strings(),
        }

    @staticmethod
    def _field(
        key: str,
        label_key: str,
        value: str,
        *,
        secret: bool = False,
        mono: bool = False,
        generate: bool = False,
        link: bool = False,
    ) -> dict[str, Any]:
        """One display row of the entry."""
        return {
            "key": key,
            "label": i18n.tr(label_key),
            "value": str(value or ""),
            "secret": bool(secret),
            "mono": bool(mono),
            "generate": bool(generate),
            "link": bool(link),
            "editable": True,
        }

    def strings(self) -> dict[str, str]:
        """Every label the page needs (translated once per snapshot)."""
        tr = i18n.tr
        return {
            "title": tr("viewer.title"),
            "tab_entry": tr("viewer.tab_entry"),
            "tab_note": tr("viewer.tab_note"),
            "save": tr("viewer.save"),
            "copy_all": tr("viewer.copy_all"),
            "copy": tr("viewer.copy_field"),
            "raw": tr("web.raw"),
            "close": tr("web.close"),
            "cancel": tr("web.cancel"),
            "reveal": tr("viewer.reveal"),
            "edit": tr("viewer.edit_field"),
            "generate": tr("viewer.generate_password"),
            "otp_title": tr("viewer.otp_title"),
            "copy_otp": tr("viewer.copy_otp"),
            "change_otp": tr("viewer.change_otp"),
            "add_otp": tr("viewer.add_otp"),
            "add_otp_prompt": tr("viewer.add_otp_prompt"),
            "otp_static": tr("viewer.otp_static"),
            "no_note": tr("viewer.no_note"),
            "notes": tr("viewer.notes"),
            "note_edit": tr("viewer.note_edit"),
            "note_apply": tr("viewer.note_apply"),
            "note_applied": tr("viewer.note_applied"),
            "note_hint": tr("viewer.note_hint"),
            "fetch_icon": tr("viewer.fetch_icon"),
            "icon_short": tr("viewer.icon_short"),
            "refresh_icon": tr("viewer.refresh_icon"),
            "remove_icon": tr("viewer.remove_icon"),
            "icon_fetching": tr("viewer.icon_fetching"),
            "icon_saved": tr("viewer.icon_saved"),
            "icon_removed": tr("viewer.icon_removed"),
            "icon_failed": tr("viewer.icon_failed"),
            "icon_no_site": tr("viewer.icon_no_site"),
            "secret_text": tr("viewer.secret_text"),
            "empty": tr("viewer.empty"),
            "changed": tr("viewer.changed"),
            "copied": tr("notification.copied"),
            "generated": tr("notification.generated"),
            "saved": tr("notification.saved"),
            "save_failed": tr("editor.save_failed"),
            "copy_failed": tr("viewer.copy_failed"),
            "open_site": tr("viewer.open_site"),
            "open_failed": tr("viewer.open_failed"),
            "empty_value": tr("common.dash"),
        }

    def icon_value(self) -> str:
        """Return the entry's favicon data URI (``""`` when it has none)."""
        session = getattr(self.controller, "session", None)
        index = getattr(session, "index", None)
        if index is None or not self.path:
            return ""
        try:
            row = index.require_file(self.path.lstrip("/"))
            return str(row.get("icon") or "")
        except Exception:  # noqa: BLE001 - a missing row (a new entry) simply has no icon
            return ""

    def otp_snapshot(self) -> dict[str, Any]:
        """The live/stored one-time code, if the body has one."""
        value = totp.otp_value_from_body(self.text)
        code = totp.value_to_code(value) if value else None
        if code is None:
            return {"present": False}
        payload = code.to_dict()
        payload["present"] = True
        payload["remaining_label"] = (
            i18n.tr("viewer.otp_remaining", seconds=code.remaining)
            if code.live and code.remaining is not None
            else i18n.tr("viewer.otp_static")
        )
        return payload

    # ------------------------------------------------------------------- slots
    @Slot(result=str)
    def state(self) -> str:
        """Return the first (or a refreshed) snapshot."""
        return self._json(self.snapshot())

    @Slot(str, str, result=str)
    def set_field(self, key: str, value: str) -> str:
        """Replace one field in the body and return the new snapshot."""
        labels = _LOGIN_LABELS.get(key) or _CARD_LABEL_MAP.get(key)
        if labels is None:
            return self._json({"ok": False, "error": i18n.tr("viewer.edit_field")})
        self.text = _with_field(self.text, labels, str(value or "").strip())
        return self._json({"ok": True, "state": self.snapshot()})

    @Slot(result=str)
    def generate_password(self) -> str:
        """Generate a new random password, put it in the body, and return it for display."""
        new = password.generate_password()
        self.text = _with_field(self.text, credentials.PASSWORD_LABELS, new)
        snapshot = self.snapshot()
        notifications.notify(
            i18n.tr("notification.generated"),
            i18n.tr("viewer.generated_password", path=self.path),
            tray=self.tray,
        )
        return self._json({"ok": True, "value": new, "state": snapshot})

    @Slot(str, result=str)
    def set_raw(self, text: str) -> str:
        """Take the raw editor's text (the page debounces it; no save yet)."""
        self.text = str(text or "")
        return self._json({"ok": True, "state": self.snapshot()})

    @Slot(str, result=str)
    def set_otp(self, value: str) -> str:
        """Add or replace the OTP field after checking that the value is readable."""
        text = str(value or "").strip()
        if not text:
            return self._json({"ok": False, "error": i18n.tr("viewer.otp_invalid")})
        if totp.value_to_code(text) is None:
            return self._json({"ok": False, "error": i18n.tr("viewer.otp_invalid")})
        self.text = _with_field(self.text, credentials.OTP_LABELS, text)
        return self._json({"ok": True, "state": self.snapshot()})

    @Slot(str, result=str)
    def set_note(self, text: str) -> str:
        """Replace the prose under the note heading (the heading itself is kept)."""
        self.text = _replace_note(self.text, str(text or "").strip("\n"))
        return self._json({"ok": True, "state": self.snapshot()})

    @Slot(result=str)
    def fetch_icon(self) -> str:
        """Start fetching the site's favicon; the page polls :meth:`icon_status`."""
        urls = _favicon_urls(self.text, self.path)
        if not urls:
            return self._json(
                {"ok": False, "done": True, "error": i18n.tr("viewer.icon_no_site")}
            )
        self._icon_seq += 1
        request_id = str(self._icon_seq)
        self._icon_requests[request_id] = {"done": False, "ok": False}
        self._start_icon_request(request_id, urls, self.path)
        return self._json({"ok": True, "pending": True, "id": request_id})

    @Slot(str, result=str)
    def icon_status(self, request_id: str) -> str:
        """Answer one poll: still running, or the finished icon/snapshot."""
        state = self._icon_requests.get(str(request_id))
        if state is None:
            return self._json(
                {"ok": False, "done": True, "error": i18n.tr("viewer.icon_failed")}
            )
        if not state.get("done"):
            return self._json({"ok": True, "done": False})
        self._icon_requests.pop(str(request_id), None)
        return self._json(state)

    @Slot(result=str)
    def clear_icon(self) -> str:
        """Remove the favicon label (the emoji remains as the fallback)."""
        try:
            self.controller.dispatch_ui(
                "vault.set_icon", {"path": self.path, "icon": None}
            )
            self._notify_changed()
        except Exception as exc:  # noqa: BLE001 - report in the page
            LOG.warning("could not clear the icon for %s", self.path, exc_info=True)
            return self._json(
                {"ok": False, "error": str(exc), "state": self.snapshot()}
            )
        return self._json(
            {"ok": True, "message": i18n.tr("viewer.icon_removed"), "state": self.snapshot()}
        )

    # ------------------------------------------------------------------ favicon
    def _start_icon_request(
        self, request_id: str, urls: list[str], path: str
    ) -> None:
        """Request the first candidate; the reply tries the next one on a miss."""
        state = self._icon_requests.get(request_id)
        if state is None or not urls:
            return
        url = urls.pop(0)
        state["remaining"] = urls
        request = QNetworkRequest(QUrl(url))
        try:
            request.setTransferTimeout(7000)
        except Exception:  # noqa: BLE001 - older Qt: the reply still times out eventually
            pass
        request.setHeader(
            QNetworkRequest.KnownHeaders.UserAgentHeader,
            "Mozilla/5.0 (X11; Linux x86_64) SecureVault/0.1",
        )
        request.setRawHeader(b"Accept", b"image/*,*/*;q=0.8")
        request.setAttribute(
            QNetworkRequest.Attribute.RedirectPolicyAttribute,
            QNetworkRequest.RedirectPolicy.NoLessSafeRedirectPolicy,
        )
        reply = self._net.get(request)
        reply.finished.connect(lambda: self._icon_reply(request_id, reply, path))

    def _icon_reply(self, request_id: str, reply: Any, path: str) -> None:
        """Turn a downloaded favicon into a 32 px PNG data URI and store it."""
        state = self._icon_requests.get(request_id)
        try:
            if state is None:
                return
            if reply.error() == QNetworkReply.NetworkError.NoError:
                uri = _image_data_uri(bytes(reply.readAll()))
                if uri:
                    self.controller.dispatch_ui(
                        "vault.set_icon", {"path": path, "icon": uri}
                    )
                    self._notify_changed()
                    state.update(
                        {
                            "done": True,
                            "ok": True,
                            **({"state": self.snapshot()} if path == self.path else {}),
                        }
                    )
                    return
            remaining = list(state.get("remaining") or [])
            if remaining:
                self._start_icon_request(request_id, remaining, path)
                return
            state.update(
                {"done": True, "ok": False, "error": i18n.tr("viewer.icon_failed")}
            )
        except Exception as exc:  # noqa: BLE001 - a failed fetch is a message, not a crash
            LOG.warning("favicon fetch failed for %s", path, exc_info=True)
            state.update({"done": True, "ok": False, "error": str(exc)})
        finally:
            try:
                reply.deleteLater()
            except Exception:  # noqa: BLE001
                pass

    def _notify_changed(self) -> None:
        """Ask the main page to refresh its listings after a label change."""
        hub = getattr(self.controller, "hub", None)
        if hub is not None:
            try:
                hub.notify()
            except Exception:  # noqa: BLE001 - a refresh is best effort
                pass

    @Slot(str, result=str)
    def save(self, text: str) -> str:
        """Write the body back to the vault (the same call the classic viewer makes)."""
        if text is not None:
            self.text = str(text)
        try:
            self.controller.save_file(self.path, self.text)
        except Exception as exc:  # noqa: BLE001 - report, never crash the page
            LOG.warning("the viewer could not save %s", self.path, exc_info=True)
            return self._json({"ok": False, "error": str(exc), "state": self.snapshot()})
        self.saved_text = self.text
        notifications.notify(
            i18n.tr("notification.saved"),
            i18n.tr("viewer.saved", path=self.path),
            tray=self.tray,
        )
        return self._json({"ok": True, "state": self.snapshot()})

    @Slot(str, result=str)
    def copy(self, key: str) -> str:
        """Put one value (or the whole body) on the clipboard and record a notice."""
        value = self._value_for(key)
        if not value:
            return self._json({"ok": False, "error": i18n.tr("viewer.copy_failed")})
        QApplication.clipboard().setText(value)
        notice = _COPY_KEYS.get(key)
        if key in ("all", "raw"):
            body = i18n.tr("viewer.copied_body", path=self.path)
        elif notice:
            body = i18n.tr(notice, path=self.path)
        else:
            body = i18n.tr("viewer.copied_field", path=self.path)
        notifications.notify(i18n.tr("notification.copied"), body, tray=self.tray)
        return self._json({"ok": True})

    @Slot(result=str)
    def otp(self) -> str:
        """Return the current code without re-rendering anything else."""
        return self._json(self.otp_snapshot())

    @Slot(str, result=str)
    def open_url(self, value: str) -> str:
        """Open an http(s) address in the system browser (never a file or a custom scheme)."""
        url = str(value or "").strip()
        if not url.startswith(("http://", "https://")):
            return self._json({"ok": False})
        return self._json({"ok": bool(QDesktopServices.openUrl(QUrl(url)))})

    @Slot(result=str)
    def close(self) -> str:
        """Ask the window to close; it decides about unsaved edits."""
        self.window.try_close()
        return self._json({"ok": True})

    # ------------------------------------------------------------------ helpers
    def _value_for(self, key: str) -> str:
        """Return the current value behind one copy button."""
        if key in ("all", "raw"):
            return self.text
        if key == "otp":
            value = totp.otp_value_from_body(self.text)
            code = totp.value_to_code(value) if value else None
            return code.code if code is not None else ""
        parsed = credentials.parse_entry(self.text, logical=self.path)
        card = dict(parsed.get("card") or {})
        return {
            "username": str(parsed.get("username") or ""),
            "password": str(parsed.get("password") or ""),
            "url": str(parsed.get("url") or ""),
            "site": str(parsed.get("site") or ""),
            "card_number": str(card.get("number") or ""),
            "card_cvv2": str(card.get("cvv2") or ""),
            "card_pin2": str(card.get("pin2") or ""),
            "card_holder": str(card.get("holder") or ""),
            "card_expiry": str(card.get("expiry") or ""),
            "card_account": str(card.get("account") or ""),
            "card_sheba": str(card.get("sheba") or ""),
            "card_bank": str(card.get("bank") or ""),
        }.get(key, "")

    @staticmethod
    def _json(payload: dict[str, Any]) -> str:
        """Encode one bridge answer."""
        return json.dumps(payload, ensure_ascii=False)


class ViewerWindow(WebPanel):
    """The page window; one per shell, reused for every secret the user opens."""

    def __init__(self, controller: Any, parent: Any = None, *, tray: Any = None) -> None:
        """Build the window and its bridge."""
        self.controller = controller
        self._tray = tray
        #: The bridge is created before the QWebChannel (it must be), but the window object
        #: itself is not ready until ``WebPanel`` has run; the parent is set right after.
        bridge = ViewerBridge(controller, None, tray=tray)
        super().__init__(
            parent,
            page_name="viewer.html",
            bridge=bridge,
            object_name="viewer",
            title=i18n.tr("viewer.title"),
            width=780,
            height=640,
            minimum=(440, 420),
        )
        bridge.window = self
        bridge.setParent(self)

    def show_entry(self, path: str, text: str) -> bool:
        """Load one entry and bring the window forward (False when the user cancelled)."""
        if self.isVisible() and self.bridge.dirty and not self._confirm_discard():
            return False
        self.bridge.load(path, text)
        self.set_title(f"{i18n.tr('viewer.title')} — {path}")
        self.show()
        self.raise_()
        self.activateWindow()
        self.run("window.__viewerRefresh && window.__viewerRefresh();")
        return True

    # ------------------------------------------------------------------- close
    def try_close(self) -> bool:
        """Close the window, asking first when the body has unsaved edits."""
        if not self._confirm_discard():
            return False
        self._clear()
        self.hide()
        return True

    def _clear(self) -> None:
        """Drop the entry from the page and from the bridge (closing is not just hiding)."""
        try:
            self.bridge.load("", "")
            self.run("window.__viewerRefresh && window.__viewerRefresh()")
        except Exception:  # noqa: BLE001 - a closing page is not an error
            pass

    def _confirm_discard(self) -> bool:
        """Ask about unsaved edits exactly once."""
        if not self.bridge.dirty:
            return True
        choice = QMessageBox.question(
            self,
            i18n.tr("editor.unsaved_title"),
            i18n.tr("editor.unsaved_text"),
            QMessageBox.StandardButton.Save
            | QMessageBox.StandardButton.Discard
            | QMessageBox.StandardButton.Cancel,
            QMessageBox.StandardButton.Save,
        )
        if choice == QMessageBox.StandardButton.Cancel:
            return False
        if choice == QMessageBox.StandardButton.Save:
            result = json.loads(self.bridge.save(self.bridge.text))
            return bool(result.get("ok"))
        return True

    def closeEvent(self, event: Any) -> None:  # noqa: N802 - Qt API
        """The window's X goes through the same guard (never ``QDialog.reject`` recursion)."""
        if not self._confirm_discard():
            event.ignore()
            return
        self._clear()
        event.accept()

    def reject(self) -> None:
        """Esc closes like the button, not by hiding unconditionally."""
        self.try_close()


__all__ = ["ViewerBridge", "ViewerWindow"]
