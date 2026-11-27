"""Settings dialog (SPEC/03 §4)."""

from __future__ import annotations

import logging
import threading
from pathlib import Path
from typing import Any

from PySide6.QtCore import Qt, QUrl, Signal
from PySide6.QtGui import QDesktopServices, QFontDatabase
from PySide6.QtWidgets import (
    QCheckBox,
    QComboBox,
    QDialog,
    QDialogButtonBox,
    QFileDialog,
    QFormLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPushButton,
    QSpinBox,
    QTabWidget,
    QTreeWidget,
    QTreeWidgetItem,
    QVBoxLayout,
    QWidget,
)

from ..config import load_sync_config, user_state_dir
from ..core.chunking import CHUNK_MODES, DEFAULT_CHUNK_MODE
from ..core.semantics import folder_included, normalize_folder_key
from ..util import is_within
from . import i18n, theme

_LEVELS = ("normal", "secret", "secretfile")
#: Example endpoint shown as a placeholder — an address, not translatable copy.
_ENDPOINT_EXAMPLE = "https://s3.example.com"
_LEVEL_KEYS = {
    "normal": "level.normal",
    "secret": "level.secret",
    "secretfile": "level.secretfile",
}


def _error_text(exc: Exception) -> str:
    """Return a user-facing message for an exception (reuses ``ui.app.error_message``)."""
    from .app import error_message  # noqa: PLC0415 - import cycle safety, call time only

    try:
        return error_message(exc)
    except Exception:  # noqa: BLE001 - a message must never raise
        return str(exc)


class FingerprintScanDialog(QDialog):
    """Modal «put your finger on the sensor» dialog running one verification.

    ``fprintd-verify`` blocks until a finger is presented (or the timeout expires), so the
    scan runs in a worker thread and the outcome arrives through a Qt signal — the dialog
    and the rest of the app stay responsive, and Cancel stops the scan immediately.
    """

    #: Emitted from the worker thread with the scan payload (``ok``/``reason``/...).
    scan_finished = Signal(object)

    def __init__(self, controller: Any, *, action: str, parent: Any = None) -> None:
        """Build the dialog; ``action`` is ``enable`` (store the key) or ``verify``."""
        super().__init__(parent)
        self._controller = controller
        self._action = action
        self._cancel = threading.Event()
        self._thread: threading.Thread | None = None
        self._done = False
        #: The worker's payload: keys ``ok``, ``reason``, ``message``, ``verification``.
        self.result_payload: dict[str, Any] = {}
        self.setModal(True)
        self.setMinimumWidth(380)

        layout = QVBoxLayout(self)
        self.title_label = QLabel(self)
        self.title_label.setWordWrap(True)
        font = self.title_label.font()
        font.setBold(True)
        self.title_label.setFont(font)
        layout.addWidget(self.title_label)
        self.status_label = QLabel(self)
        self.status_label.setWordWrap(True)
        self.status_label.setObjectName("fingerprint-scan-status")
        layout.addWidget(self.status_label)
        self.hint_label = QLabel(self)
        self.hint_label.setWordWrap(True)
        layout.addWidget(self.hint_label)
        self.cancel_button = QPushButton(self)
        self.cancel_button.clicked.connect(self.reject)
        layout.addWidget(self.cancel_button)

        self.scan_finished.connect(self._on_scan_finished)
        self.retranslate()

    # ---------------------------------------------------------------- lifecycle
    def showEvent(self, event: Any) -> None:  # noqa: N802 - Qt naming
        """Start the scan once the dialog is on screen."""
        super().showEvent(event)
        if self._thread is None:
            thread = threading.Thread(
                target=self._run_scan, name="vault-fingerprint", daemon=True
            )
            self._thread = thread
            thread.start()

    def reject(self) -> None:
        """Cancel a running scan and close."""
        self._cancel.set()
        super().reject()

    def _run_scan(self) -> None:
        """Verify a finger (and, for ``enable``, store the wrapped key) off the GUI thread."""
        from ..core import fingerprint

        payload: dict[str, Any] = {
            "action": self._action,
            "ok": False,
            "reason": "",
            "message": "",
            "verification": None,
        }
        try:
            verification = fingerprint.verify(cancel=self._cancel)
            payload.update(
                ok=verification.matched,
                reason=verification.reason,
                message=verification.message,
                verification=verification,
            )
            if verification.matched and self._action == "enable":
                session = getattr(self._controller, "session", None)
                if session is None or session.is_locked:
                    payload.update(ok=False, reason="vault_locked")
                else:
                    payload["state"] = session.quick_unlock_enable(verification)
        except Exception as exc:  # noqa: BLE001 - report, never crash the dialog
            payload.update(ok=False, reason="error", message=_error_text(exc))
        self.scan_finished.emit(payload)

    def _on_scan_finished(self, payload: dict[str, Any]) -> None:
        """Close the dialog with the scan outcome (a late result after Cancel is dropped)."""
        if self._done:
            return
        self._done = True
        self.result_payload = dict(payload)
        if payload.get("ok"):
            self.accept()
            return
        if payload.get("reason") == "cancelled":
            super().reject()
            return
        self.reject()

    # ------------------------------------------------------------------- i18n
    def retranslate(self) -> None:
        """Re-apply translated strings."""
        self.setWindowTitle(i18n.tr("fingerprint.scan_title"))
        self.title_label.setText(i18n.tr("fingerprint.scan_title"))
        self.status_label.setText(i18n.tr("fingerprint.scan_waiting"))
        self.hint_label.setText(i18n.tr("fingerprint.scan_hint"))
        self.cancel_button.setText(i18n.tr("fingerprint.scan_cancel"))


class SettingsDialog(QDialog):
    """The tabbed settings dialog; all writes go through ``vault.set_settings``."""

    def __init__(self, controller: Any, parent: Any = None) -> None:
        """Build the dialog from the current vault settings."""
        super().__init__(parent)
        self._controller = controller
        self._settings = controller.get_settings()
        self.setModal(True)
        self.resize(560, 460)

        layout = QVBoxLayout(self)
        self.tabs = QTabWidget(self)
        layout.addWidget(self.tabs, 1)

        self._build_general()
        self._build_vault()
        self._build_semantic()
        self._build_importer()
        self._build_web()
        self._build_fingerprint()
        self._build_sync()
        self._build_log()

        self.buttons = QDialogButtonBox(self)
        self.buttons.addButton(QDialogButtonBox.Ok)
        self.buttons.addButton(QDialogButtonBox.Cancel)
        self.buttons.accepted.connect(self._on_accept)
        self.buttons.rejected.connect(self.reject)
        layout.addWidget(self.buttons)

        self.retranslate()
        i18n.bind(self, self.retranslate)

    # ------------------------------------------------------------------ tabs
    def _build_general(self) -> None:
        """Build the General tab."""
        page = QWidget(self)
        form = QFormLayout(page)
        self.language_combo = QComboBox(page)
        self.language_combo.addItem("", "fa")
        self.language_combo.addItem("", "en")
        index = self.language_combo.findData(self._controller.language)
        if index >= 0:
            self.language_combo.setCurrentIndex(index)
        form.addRow(self._language_label(), self.language_combo)

        self.theme_combo = QComboBox(page)
        for choice in theme.THEMES:
            self.theme_combo.addItem("", choice)
        current = str(self._controller.config.data.get("theme", "system"))
        theme_index = self.theme_combo.findData(current)
        if theme_index >= 0:
            self.theme_combo.setCurrentIndex(theme_index)
        self.theme_combo.currentIndexChanged.connect(self._on_theme_changed)
        form.addRow(self._theme_label(), self.theme_combo)

        self.calendar_combo = QComboBox(page)
        self.calendar_combo.addItem("", "jalali")
        self.calendar_combo.addItem("", "gregorian")
        calendar_index = self.calendar_combo.findData(
            self._controller.calendar_preference()
        )
        if calendar_index >= 0:
            self.calendar_combo.setCurrentIndex(calendar_index)
        form.addRow(self._label("settings.calendar"), self.calendar_combo)

        #: Any family the device has (the dialog lists them all; the page applies it). The first
        #: entry is the built-in stack, which keeps the bundled Vazirmatn for Persian.
        self.font_combo = QComboBox(page)
        self.font_combo.addItem("", "")
        for family in sorted(QFontDatabase.families(), key=str.casefold):
            self.font_combo.addItem(family, family)
        current_font = str(self._controller.config.data.get("font", "") or "")
        font_index = self.font_combo.findData(current_font) if current_font else 0
        self.font_combo.setCurrentIndex(max(0, font_index))
        self.font_combo.currentIndexChanged.connect(self._on_font_changed)
        form.addRow(self._label("settings.font"), self.font_combo)

        home_row = QHBoxLayout()
        self.home_edit = QLineEdit(str(self._controller.vault_home), page)
        self.home_edit.setReadOnly(True)
        self.open_home_button = QPushButton(page)
        self.open_home_button.clicked.connect(self._open_home)
        home_row.addWidget(self.home_edit, 1)
        home_row.addWidget(self.open_home_button)
        form.addRow(self._label("settings.vault_home"), home_row)

        self.autolock_spin = QSpinBox(page)
        self.autolock_spin.setRange(0, 24 * 60)
        self.autolock_spin.setSuffix("")
        seconds = int(self._settings.get("auto_lock_seconds", 0) or 0)
        self.autolock_spin.setValue(max(0, seconds // 60))
        form.addRow(self._label("settings.auto_lock"), self.autolock_spin)

        self.minimized_check = QCheckBox(page)
        self.minimized_check.setChecked(bool(self._controller.start_minimized))
        form.addRow(self._label("settings.start_minimized"), self.minimized_check)
        self.tabs.addTab(page, "")

    def _build_vault(self) -> None:
        """Build the Vault tab."""
        page = QWidget(self)
        form = QFormLayout(page)
        self.level_combo = QComboBox(page)
        for level in _LEVELS:
            self.level_combo.addItem("", level)
        index = self.level_combo.findData(
            self._settings.get("default_sensitivity", "normal")
        )
        if index >= 0:
            self.level_combo.setCurrentIndex(index)
        form.addRow(self._label("settings.default_sensitivity"), self.level_combo)

        threshold = int(self._settings.get("plain_threshold_bytes", 0) or 0)
        self.threshold_label = QLabel(f"{threshold // (1024 * 1024)} MB", page)
        form.addRow(self._label("settings.plain_threshold"), self.threshold_label)
        self.threshold_hint = QLabel(page)
        self.threshold_hint.setWordWrap(True)
        form.addRow(self.threshold_hint)

        self.verify_button = QPushButton(page)
        self.verify_button.clicked.connect(self._verify)
        form.addRow(self.verify_button)

        #: The purge action scans every note (unused = no reference anywhere), so it runs on
        #: demand and asks before deleting anything.
        self.orphan_hint = QLabel(page)
        self.orphan_hint.setWordWrap(True)
        self.orphan_hint.setEnabled(False)
        form.addRow(self._label("settings.orphans"), self.orphan_hint)
        self.orphan_button = QPushButton(page)
        self.orphan_button.clicked.connect(self._purge_orphans)
        form.addRow(self.orphan_button)
        self.tabs.addTab(page, "")

    def _build_semantic(self) -> None:
        """Build the Semantic tab."""
        page = QWidget(self)
        form = QFormLayout(page)
        semantic = self._settings.get("semantic") or {}
        try:
            status = self._controller.dispatch_ui("vault.status", {}) or {}
            self._default_db_path = str(
                (status.get("semantic") or {}).get("db_path") or ""
            )
        except Exception:  # noqa: BLE001 - the default is only a hint
            self._default_db_path = ""
        self.semantic_check = QCheckBox(page)
        self.semantic_check.setChecked(bool(semantic.get("enabled")))
        form.addRow(self._label("settings.semantic_enable"), self.semantic_check)
        self.semantic_model = QLineEdit(str(semantic.get("model", "")), page)
        form.addRow(self._label("settings.semantic_model"), self.semantic_model)
        self.chunk_combo = QComboBox(page)
        for mode in CHUNK_MODES:
            self.chunk_combo.addItem("", mode)
        selected = self.chunk_combo.findData(
            str(semantic.get("chunking") or DEFAULT_CHUNK_MODE)
        )
        self.chunk_combo.setCurrentIndex(selected if selected >= 0 else 0)
        form.addRow(self._label("settings.semantic_chunking"), self.chunk_combo)

        # Folder scope: checked = included; unchecked folders are skipped (cheap and safe).
        self._folder_states: dict[str, bool] = {
            normalize_folder_key(str(key)): bool(value)
            for key, value in (semantic.get("folder_states") or {}).items()
        }
        self._updating_tree = False
        folder_box = QWidget(page)
        folder_layout = QVBoxLayout(folder_box)
        folder_layout.setContentsMargins(0, 0, 0, 0)
        self.folder_tree = QTreeWidget(folder_box)
        self.folder_tree.setHeaderHidden(True)
        self.folder_tree.setUniformRowHeights(True)
        self.folder_tree.setMaximumHeight(180)
        self._populate_folder_tree()
        self.folder_tree.itemChanged.connect(self._on_folder_toggled)
        folder_layout.addWidget(self.folder_tree)
        folder_buttons = QHBoxLayout()
        self.select_all_button = QPushButton(folder_box)
        self.select_all_button.clicked.connect(lambda: self._set_all_folders(True))
        self.deselect_all_button = QPushButton(folder_box)
        self.deselect_all_button.clicked.connect(lambda: self._set_all_folders(False))
        folder_buttons.addWidget(self.select_all_button)
        folder_buttons.addWidget(self.deselect_all_button)
        folder_layout.addLayout(folder_buttons)
        form.addRow(self._label("settings.semantic_folders"), folder_box)

        # Vector cache location (defaults under the user's home, outside the vault).
        self.db_path_edit = QLineEdit(str(semantic.get("db_path") or ""), page)
        self.db_path_edit.setPlaceholderText(self._default_db_path)
        db_row = QWidget(page)
        db_layout = QHBoxLayout(db_row)
        db_layout.setContentsMargins(0, 0, 0, 0)
        db_layout.addWidget(self.db_path_edit, 1)
        self.db_browse_button = QPushButton(db_row)
        self.db_browse_button.clicked.connect(self._browse_db_path)
        db_layout.addWidget(self.db_browse_button)
        form.addRow(self._label("settings.semantic_db_path"), db_row)
        self.db_hint = QLabel(page)
        self.db_hint.setWordWrap(True)
        self.db_hint.setTextInteractionFlags(Qt.TextSelectableByMouse)
        form.addRow(self.db_hint)

        self.semantic_status = QLabel(page)
        self.semantic_status.setWordWrap(True)
        form.addRow(self.semantic_status)
        self.cache_line = QLabel(page)
        self.cache_line.setWordWrap(True)
        form.addRow(self.cache_line)
        self.clear_cache_button = QPushButton(page)
        self.clear_cache_button.clicked.connect(self._clear_cache)
        form.addRow(self.clear_cache_button)
        self.index_button = QPushButton(page)
        self.index_button.clicked.connect(self._index_now)
        form.addRow(self.index_button)
        self.tabs.addTab(page, "")

    def _clear_cache(self) -> None:
        """Delete the local embedding cache after a confirmation."""
        question = QMessageBox.question(
            self,
            i18n.tr("settings.semantic_cache_clear"),
            i18n.tr("settings.semantic_cache_clear_confirm"),
        )
        if question != QMessageBox.Yes:
            return
        try:
            self._controller.dispatch_ui("vault.semantic_cache_clear", {})
        except Exception as exc:  # noqa: BLE001 - show a friendly error
            QMessageBox.warning(self, i18n.tr("settings.title"), str(exc))
            return
        self._refresh_semantic_status()

    def _populate_folder_tree(self) -> None:
        """Fill the folder tree with checkable items reflecting the stored scope."""
        self._updating_tree = True
        try:
            self.folder_tree.clear()
            try:
                tree = self._controller.dispatch_ui("vault.tree", {}).get("tree") or []
            except Exception:  # noqa: BLE001 - a locked vault has no folders yet
                tree = []
            for node in tree:
                self._add_folder_item(self.folder_tree.invisibleRootItem(), node)
            self.folder_tree.expandAll()
        finally:
            self._updating_tree = False

    def _add_folder_item(self, parent: Any, node: dict) -> None:
        """Add ``node`` (and its folder children) under ``parent``."""
        if not node.get("is_dir"):
            return
        key = normalize_folder_key(str(node.get("path") or ""))
        item = QTreeWidgetItem(parent, [str(node.get("name") or key)])
        item.setData(0, Qt.ItemDataRole.UserRole, key)
        item.setFlags(item.flags() | Qt.ItemFlag.ItemIsUserCheckable)
        included = folder_included(key, self._folder_states)
        item.setCheckState(
            0, Qt.CheckState.Checked if included else Qt.CheckState.Unchecked
        )
        for child in node.get("children") or []:
            self._add_folder_item(item, child)

    def _on_folder_toggled(self, item: QTreeWidgetItem, column: int) -> None:
        """Record the override for ``item`` and let its descendants inherit it."""
        if self._updating_tree:
            return
        key = str(item.data(0, Qt.ItemDataRole.UserRole))
        checked = item.checkState(0) == Qt.CheckState.Checked
        self._folder_states[key] = checked
        self._clear_descendant_overrides(item)
        self._updating_tree = True
        try:
            self._apply_subtree_check(item, checked)
        finally:
            self._updating_tree = False

    def _clear_descendant_overrides(self, item: QTreeWidgetItem) -> None:
        """Forget explicit choices below ``item`` so they inherit again."""
        for index in range(item.childCount()):
            child = item.child(index)
            child_key = str(child.data(0, Qt.ItemDataRole.UserRole))
            self._folder_states.pop(child_key, None)
            self._clear_descendant_overrides(child)

    def _apply_subtree_check(self, item: Any, checked: bool) -> None:
        """Set every checkbox below ``item`` (inclusive of its children) in one pass."""
        state = Qt.CheckState.Checked if checked else Qt.CheckState.Unchecked
        for index in range(item.childCount()):
            child = item.child(index)
            child.setCheckState(0, state)
            self._apply_subtree_check(child, checked)

    def _set_all_folders(self, checked: bool) -> None:
        """Select or deselect every folder in one click."""
        self._folder_states = {} if checked else {"*": False}
        self._updating_tree = True
        try:
            self._apply_subtree_check(self.folder_tree.invisibleRootItem(), checked)
        finally:
            self._updating_tree = False

    def _browse_db_path(self) -> None:
        """Pick a directory for the vector cache."""
        chosen = QFileDialog.getExistingDirectory(
            self,
            i18n.tr("settings.semantic_db_path"),
            self.db_path_edit.text().strip() or str(Path.home()),
        )
        if chosen:
            self.db_path_edit.setText(chosen)

    def _build_importer(self) -> None:
        """Build the Importer tab."""
        page = QWidget(self)
        form = QFormLayout(page)
        importer = self._settings.get("import_joplin") or {}
        self.mirror_edit = QLineEdit(str(importer.get("mirror_root", "")), page)
        form.addRow(self._label("settings.mirror_root"), self.mirror_edit)
        self.globs_edit = QLineEdit(
            ", ".join(importer.get("sensitive_globs") or []), page
        )
        form.addRow(self._label("settings.sensitive_globs"), self.globs_edit)
        self.import_button = QPushButton(page)
        self.import_button.clicked.connect(self._run_import)
        form.addRow(self.import_button)
        self.reindex_button = QPushButton(page)
        self.reindex_button.clicked.connect(self._run_reindex)
        form.addRow(self.reindex_button)
        self.tabs.addTab(page, "")

    def _build_web(self) -> None:
        """Build the Web UI tab (SPEC/09 §A.1)."""
        page = QWidget(self)
        form = QFormLayout(page)
        web = self._settings.get("web") or {}
        self.web_enabled = QCheckBox(page)
        self.web_enabled.setChecked(bool(web.get("enabled", True)))
        form.addRow(self._label("settings.web_enabled"), self.web_enabled)
        self.web_host = QLineEdit(str(web.get("host", "127.0.0.1")), page)
        form.addRow(self._label("settings.web_host"), self.web_host)
        self.web_port = QSpinBox(page)
        self.web_port.setRange(0, 65535)
        self.web_port.setValue(int(web.get("port", 8788) or 0))
        form.addRow(self._label("settings.web_port"), self.web_port)
        self.web_lan = QCheckBox(page)
        self.web_lan.setChecked(bool(web.get("allow_lan", False)))
        form.addRow(self._label("settings.web_allow_lan"), self.web_lan)
        self.web_open = QCheckBox(page)
        self.web_open.setChecked(bool(web.get("open_browser_on_start", False)))
        form.addRow(self._label("settings.web_open_browser"), self.web_open)
        # The add-on switch lives here because it is the same listener the Web UI tab describes:
        # the add-on talks to the loopback bridge and fills forms from the credential folder.
        browser = self._settings.get("browser") or {}
        self.browser_autofill = QCheckBox(page)
        self.browser_autofill.setChecked(bool(browser.get("enabled", True)))
        form.addRow(self._label("settings.browser_autofill"), self.browser_autofill)
        # Saving is a second switch, not a sub-option of filling: it is the only path by which
        # anything the browser saw can *write* into the credential folder.
        self.browser_save = QCheckBox(page)
        self.browser_save.setChecked(bool(browser.get("save_enabled", True)))
        form.addRow(self._label("settings.browser_save"), self.browser_save)
        self.browser_save_hint = QLabel(page)
        self.browser_save_hint.setWordWrap(True)
        self.browser_save_hint.setEnabled(False)
        form.addRow(self.browser_save_hint)
        self.browser_hint = QLabel(page)
        self.browser_hint.setWordWrap(True)
        self.browser_hint.setEnabled(False)
        form.addRow(self.browser_hint)
        self.web_url = QLabel(page)
        self.web_url.setWordWrap(True)
        self.web_url.setTextInteractionFlags(Qt.TextSelectableByMouse)
        web_server = getattr(self._controller, "web", None)
        if web_server is not None:
            self.web_url.setText(f"http://{web_server.host}:{web_server.port}/")
        else:
            self.web_url.setText(i18n.tr("common.dash"))
        form.addRow(self._label("settings.web_url"), self.web_url)
        if getattr(self._controller, "ui_mode", "classic") != "shell":
            # The embedded page needs no listener; the tab stays built (the save path reads its
            # widgets) but is hidden where a separate web UI does not exist.
            self.tabs.addTab(page, "")

    def _build_fingerprint(self) -> None:
        """Build the quick-unlock (fingerprint) tab.

        Quick unlock stores a wrapped copy of the master key **machine-locally** (user data
        dir, ``0600``), released only after a successful ``fprintd`` verification; it is
        never part of the vault settings, so it is not synced.
        """
        page = QWidget(self)
        form = QFormLayout(page)
        self.fingerprint_status = QLabel(page)
        self.fingerprint_status.setWordWrap(True)
        form.addRow(self._label("settings.fingerprint_status"), self.fingerprint_status)

        self.fingerprint_device = QLabel(page)
        self.fingerprint_device.setWordWrap(True)
        form.addRow(self._label("settings.fingerprint_device"), self.fingerprint_device)

        row = QHBoxLayout()
        self.fingerprint_enable_button = QPushButton(page)
        self.fingerprint_enable_button.clicked.connect(self._fingerprint_enable)
        self.fingerprint_test_button = QPushButton(page)
        self.fingerprint_test_button.clicked.connect(self._fingerprint_test)
        self.fingerprint_disable_button = QPushButton(page)
        self.fingerprint_disable_button.clicked.connect(self._fingerprint_disable)
        row.addWidget(self.fingerprint_enable_button)
        row.addWidget(self.fingerprint_test_button)
        row.addWidget(self.fingerprint_disable_button)
        form.addRow(row)

        self.fingerprint_hint = QLabel(page)
        self.fingerprint_hint.setWordWrap(True)
        form.addRow(self.fingerprint_hint)
        self.tabs.addTab(page, "")

    def _build_sync(self) -> None:
        """Build the S3 sync tab (coordinates in the vault, keys machine-local)."""
        page = QWidget(self)
        form = QFormLayout(page)
        sync = self._settings.get("sync") or {}
        credentials = load_sync_config()
        self.sync_enabled = QCheckBox(page)
        self.sync_enabled.setChecked(bool(sync.get("enabled")))
        form.addRow(self._label("settings.sync_enabled"), self.sync_enabled)
        self.sync_bucket = QLineEdit(str(sync.get("bucket", "")), page)
        form.addRow(self._label("settings.sync_bucket"), self.sync_bucket)
        self.sync_prefix = QLineEdit(str(sync.get("prefix", "")), page)
        form.addRow(self._label("settings.sync_prefix"), self.sync_prefix)
        self.sync_endpoint = QLineEdit(str(sync.get("endpoint", "")), page)
        self.sync_endpoint.setPlaceholderText(_ENDPOINT_EXAMPLE)
        form.addRow(self._label("settings.sync_endpoint"), self.sync_endpoint)
        self.sync_region = QLineEdit(str(sync.get("region", "")), page)
        form.addRow(self._label("settings.sync_region"), self.sync_region)
        self.sync_access = QLineEdit(str(credentials.get("access_key", "")), page)
        self.sync_access.setEchoMode(QLineEdit.EchoMode.Password)
        form.addRow(self._label("settings.sync_access_key"), self.sync_access)
        self.sync_secret = QLineEdit(str(credentials.get("secret_key", "")), page)
        self.sync_secret.setEchoMode(QLineEdit.EchoMode.Password)
        form.addRow(self._label("settings.sync_secret_key"), self.sync_secret)
        self.sync_hint = QLabel(page)
        self.sync_hint.setWordWrap(True)
        form.addRow(self.sync_hint)
        self.sync_state = QLabel(page)
        self.sync_state.setWordWrap(True)
        form.addRow(self.sync_state)
        buttons = QHBoxLayout()
        self.sync_test_button = QPushButton(page)
        self.sync_test_button.clicked.connect(self._sync_test)
        self.sync_now_button = QPushButton(page)
        self.sync_now_button.clicked.connect(self._sync_now)
        self.sync_acquire_button = QPushButton(page)
        self.sync_acquire_button.clicked.connect(self._sync_acquire)
        self.sync_release_button = QPushButton(page)
        self.sync_release_button.clicked.connect(self._sync_release)
        buttons.addWidget(self.sync_test_button)
        buttons.addWidget(self.sync_now_button)
        buttons.addWidget(self.sync_acquire_button)
        buttons.addWidget(self.sync_release_button)
        form.addRow(buttons)
        self.tabs.addTab(page, "")

    def _sync_test(self) -> None:
        """Persist the settings, then test the S3 connection."""
        self._on_accept()
        self._controller.test_sync_connection()

    def _sync_now(self) -> None:
        """Persist the settings, then run the mirror in the background."""
        self._on_accept()
        self._controller.sync_now()

    def _sync_acquire(self) -> None:
        """Persist the settings, then force-acquire the write lock."""
        self._on_accept()
        self._controller.take_write_access()

    def _sync_release(self) -> None:
        """Persist the settings, then release the write lock."""
        self._on_accept()
        self._controller.release_write_access()

    def _refresh_sync_state(self) -> None:
        """Update the sync state line and enable/disable the action buttons."""
        try:
            sync = self._controller.dispatch_ui("vault.sync_status", {}).get("sync") or {}
        except Exception:  # noqa: BLE001 - a locked vault still shows the tab
            sync = {}
        if not sync.get("configured"):
            state = i18n.tr("status.sync_off")
        elif sync.get("readonly"):
            held = (sync.get("held_by") or {}).get("host") or "?"
            state = i18n.tr("status.sync_readonly") + " · " + i18n.tr(
                "sync.held_by", host=held
            )
        elif sync.get("last_error"):
            state = i18n.tr("status.sync_error") + " · " + i18n.sync_reason(
                str(sync.get("last_error"))
            )
        else:
            state = i18n.tr("status.sync_owned")
        backend = sync.get("backend")
        if backend:
            state = f"{state} · {backend}"
        self.sync_state.setText(i18n.tr("settings.sync_state", state=state))
        journal = (sync.get("mode") or "legacy") == "journal"
        self.sync_hint.setText(
            i18n.tr("settings.sync_hint_journal" if journal else "settings.sync_hint")
        )
        readonly = bool(sync.get("readonly"))
        self.sync_now_button.setVisible(not journal)
        self.sync_acquire_button.setVisible(readonly)
        self.sync_release_button.setVisible(not readonly and bool(sync.get("owned")))
        self.sync_now_button.setEnabled(bool(sync.get("configured")) and not readonly)

    def _build_log(self) -> None:
        """Build the Log tab."""
        page = QWidget(self)
        form = QFormLayout(page)
        self.log_path = user_state_dir() / "daemon.log"
        self.log_edit = QLineEdit(str(self.log_path), page)
        self.log_edit.setReadOnly(True)
        form.addRow(self._label("settings.log_path"), self.log_edit)
        self.open_log_button = QPushButton(page)
        self.open_log_button.clicked.connect(
            lambda: QDesktopServices.openUrl(QUrl.fromLocalFile(str(self.log_path)))
        )
        form.addRow(self.open_log_button)
        self.log_level = QLabel(logging.getLevelName(logging.getLogger().level), page)
        form.addRow(self._label("settings.log_level"), self.log_level)
        self.tabs.addTab(page, "")

    # ------------------------------------------------------------------ helpers
    def _label(self, key: str) -> QLabel:
        """Create a translatable label and remember it."""
        label = QLabel(self)
        if not hasattr(self, "_labels"):
            self._labels: list[tuple[QLabel, str]] = []
        self._labels.append((label, key))
        return label

    def _language_label(self) -> QLabel:
        """Create the language label."""
        return self._label("settings.language")

    def _theme_label(self) -> QLabel:
        """Create the appearance label."""
        return self._label("settings.theme")

    def _on_theme_changed(self) -> None:
        """Apply the appearance choice immediately (the dialog follows along)."""
        choice = self.theme_combo.currentData()
        setter = getattr(self._controller, "set_theme", None)
        if callable(setter):
            try:
                setter(str(choice))
            except Exception:  # noqa: BLE001 - cosmetic
                pass

    def _on_font_changed(self) -> None:
        """Apply the font choice immediately, like the appearance choice."""
        setter = getattr(self._controller, "set_font", None)
        if callable(setter):
            try:
                setter(str(self.font_combo.currentData() or ""))
            except Exception:  # noqa: BLE001 - cosmetic
                pass

    def _open_home(self) -> None:
        """Open the vault home in the desktop file manager."""
        QDesktopServices.openUrl(QUrl.fromLocalFile(str(self._controller.vault_home)))

    def _verify(self) -> None:
        """Run blob verification and show the result."""
        try:
            result = self._controller.dispatch_ui("vault.verify_blobs", {})
        except Exception as exc:  # noqa: BLE001 - show a friendly error
            QMessageBox.warning(self, i18n.tr("settings.verify"), str(exc))
            return
        QMessageBox.information(
            self,
            i18n.tr("settings.verify"),
            i18n.tr(
                "settings.verify_result",
                checked=result.get("checked", 0),
                bad=len(result.get("bad", [])),
            ),
        )

    def _purge_orphans(self) -> None:
        """Count the attachments no note references, then delete them after a confirmation."""
        from PySide6.QtWidgets import QApplication

        QApplication.setOverrideCursor(Qt.CursorShape.WaitCursor)
        try:
            listed = self._controller.dispatch_ui("vault.orphan_attachments", {})
        except Exception as exc:  # noqa: BLE001 - show a friendly error
            QApplication.restoreOverrideCursor()
            QMessageBox.warning(
                self,
                i18n.tr("settings.orphans"),
                i18n.tr("settings.orphan_scan_failed", error=str(exc)),
            )
            return
        QApplication.restoreOverrideCursor()
        count = int(listed.get("count") or 0)
        if count == 0:
            QMessageBox.information(
                self, i18n.tr("settings.orphans"), i18n.tr("settings.orphans_none")
            )
            return
        choice = QMessageBox.question(
            self,
            i18n.tr("settings.purge_orphans"),
            i18n.tr("settings.purge_confirm", count=count),
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.No,
        )
        if choice != QMessageBox.StandardButton.Yes:
            return
        try:
            result = self._controller.dispatch_ui("vault.purge_orphans", {})
        except Exception as exc:  # noqa: BLE001
            QMessageBox.warning(self, i18n.tr("settings.orphans"), str(exc))
            return
        QMessageBox.information(
            self,
            i18n.tr("settings.orphans"),
            i18n.tr("settings.purged", count=int(result.get("deleted") or 0)),
        )
        self._controller.hub.notify()

    def _index_now(self) -> None:
        """Persist the settings, then rebuild the semantic index in the background."""
        self._on_accept()
        self._controller.semantic_index_now()

    # ------------------------------------------------------------ quick unlock
    def _fingerprint_enable(self) -> None:
        """Scan a finger and (re)write the quick-unlock record for this vault."""
        session = getattr(self._controller, "session", None)
        if session is None or session.is_locked:
            QMessageBox.warning(
                self, i18n.tr("settings.title"), i18n.tr("error.VAULT_LOCKED")
            )
            return
        dialog = FingerprintScanDialog(self._controller, action="enable", parent=self)
        accepted = dialog.exec() == QDialog.Accepted
        self._refresh_fingerprint_status()
        if accepted:
            QMessageBox.information(
                self, i18n.tr("settings.title"), i18n.tr("settings.fingerprint_enabled")
            )
        elif dialog.result_payload.get("reason"):
            QMessageBox.warning(
                self,
                i18n.tr("settings.title"),
                i18n.tr(
                    "settings.fingerprint_failed",
                    reason=i18n.reason_text(str(dialog.result_payload.get("reason", ""))),
                ),
            )

    def _fingerprint_test(self) -> None:
        """Run a scan without changing anything (sensor sanity check)."""
        session = getattr(self._controller, "session", None)
        if session is None or session.is_locked:
            QMessageBox.warning(
                self, i18n.tr("settings.title"), i18n.tr("error.VAULT_LOCKED")
            )
            return
        dialog = FingerprintScanDialog(self._controller, action="verify", parent=self)
        if dialog.exec() == QDialog.Accepted:
            QMessageBox.information(
                self, i18n.tr("settings.title"), i18n.tr("settings.fingerprint_test_ok")
            )
        else:
            QMessageBox.warning(
                self,
                i18n.tr("settings.title"),
                i18n.tr(
                    "settings.fingerprint_failed",
                    reason=i18n.reason_text(str(dialog.result_payload.get("reason", ""))),
                ),
            )

    def _fingerprint_disable(self) -> None:
        """Delete the stored quick-unlock record."""
        session = getattr(self._controller, "session", None)
        if session is None or session.is_locked:
            QMessageBox.warning(
                self, i18n.tr("settings.title"), i18n.tr("error.VAULT_LOCKED")
            )
            return
        try:
            removed = session.quick_unlock_disable()
        except Exception as exc:  # noqa: BLE001 - report instead of crashing
            QMessageBox.warning(self, i18n.tr("settings.title"), str(exc))
            return
        self._refresh_fingerprint_status()
        QMessageBox.information(
            self,
            i18n.tr("settings.title"),
            i18n.tr("settings.fingerprint_disabled" if removed else "settings.fingerprint_none"),
        )

    def _refresh_fingerprint_status(self) -> None:
        """Update the quick-unlock status and device lines."""
        session = getattr(self._controller, "session", None)
        state: dict[str, Any] = {}
        try:
            if session is not None and not session.is_locked:
                state = session.quick_unlock_status()
        except Exception:  # noqa: BLE001 - the tab must render even when the probe fails
            state = {}
        if not state:
            self.fingerprint_status.setText(i18n.tr("settings.fingerprint_unavailable"))
            self.fingerprint_device.setText(i18n.tr("common.dash"))
            self.fingerprint_enable_button.setEnabled(False)
            self.fingerprint_test_button.setEnabled(False)
            self.fingerprint_disable_button.setEnabled(False)
            return
        enabled = bool(state.get("enabled"))
        self.fingerprint_status.setText(
            i18n.tr("settings.fingerprint_on" if enabled else "settings.fingerprint_off")
        )
        self.fingerprint_device.setText(
            i18n.tr(
                "settings.fingerprint_device_line",
                device=state.get("device") or "—",
                fingers=", ".join(state.get("fingers") or []) or "—",
                uses=int(state.get("uses") or 0),
            )
        )
        self.fingerprint_enable_button.setEnabled(bool(state.get("available")))
        self.fingerprint_test_button.setEnabled(bool(state.get("available")))
        self.fingerprint_disable_button.setEnabled(enabled)
        self.fingerprint_hint.setText(
            i18n.tr("settings.fingerprint_hint", protection=state.get("protection") or "")
        )

    def _run_import(self) -> None:
        """Persist the current settings, then run the Joplin importer (SPEC/04)."""
        self._on_accept()
        self._controller.import_joplin()

    def _run_reindex(self) -> None:
        """Rebuild the full-text index (reclaims the inline-base64 bloat in the store)."""
        self._on_accept()
        self._controller.reindex_search()

    # ------------------------------------------------------------------ accept
    def _on_accept(self) -> None:
        """Persist the settings through the service."""
        language = self.language_combo.currentData()
        self._controller.set_language(str(language))
        self._controller.set_calendar(str(self.calendar_combo.currentData()))
        self._controller.set_font(str(self.font_combo.currentData() or ""))
        db_path = self.db_path_edit.text().strip()
        if db_path and is_within(Path(db_path), self._controller.vault_home):
            QMessageBox.warning(
                self,
                i18n.tr("settings.title"),
                i18n.tr("settings.semantic_db_inside"),
            )
            return
        sync_payload: dict[str, Any] = {
            "enabled": bool(self.sync_enabled.isChecked()),
            "bucket": self.sync_bucket.text().strip(),
            "prefix": self.sync_prefix.text().strip(),
            "endpoint": self.sync_endpoint.text().strip(),
            "region": self.sync_region.text().strip(),
        }
        # Only overwrite stored credentials when a value was actually typed/prefilled.
        access_key = self.sync_access.text().strip()
        secret_key = self.sync_secret.text().strip()
        if access_key:
            sync_payload["access_key"] = access_key
        if secret_key:
            sync_payload["secret_key"] = secret_key
        payload = {
            "language": str(language),
            "auto_lock_seconds": int(self.autolock_spin.value()) * 60,
            "default_sensitivity": str(self.level_combo.currentData()),
            "semantic": {
                "enabled": bool(self.semantic_check.isChecked()),
                "model": self.semantic_model.text().strip(),
                "chunking": str(self.chunk_combo.currentData()),
                "folder_states": dict(self._folder_states),
                "db_path": db_path,
            },
            "sync": sync_payload,
            "import_joplin": {
                "mirror_root": self.mirror_edit.text().strip(),
                "sensitive_globs": [
                    part.strip()
                    for part in self.globs_edit.text().split(",")
                    if part.strip()
                ],
            },
            "web": {
                "enabled": bool(self.web_enabled.isChecked()),
                "host": self.web_host.text().strip() or "127.0.0.1",
                "port": int(self.web_port.value()),
                "allow_lan": bool(self.web_lan.isChecked()),
                "open_browser_on_start": bool(self.web_open.isChecked()),
            },
            "browser": {
                "enabled": bool(self.browser_autofill.isChecked()),
                "save_enabled": bool(self.browser_save.isChecked()),
            },
        }
        try:
            self._controller.set_settings(payload)
            self._controller.set_ui_option(
                "start_minimized", bool(self.minimized_check.isChecked())
            )
        except Exception as exc:  # noqa: BLE001 - inline rejection instead of crash
            QMessageBox.warning(self, i18n.tr("settings.title"), str(exc))
            return
        self.accept()

    # ------------------------------------------------------------------ i18n
    def retranslate(self) -> None:
        """Re-apply translated strings."""
        self.setWindowTitle(i18n.tr("settings.title"))
        for label, key in getattr(self, "_labels", []):
            label.setText(i18n.tr(key))
        self.tabs.setTabText(0, i18n.tr("settings.tab_general"))
        self.tabs.setTabText(1, i18n.tr("settings.tab_vault"))
        self.tabs.setTabText(2, i18n.tr("settings.tab_semantic"))
        self.tabs.setTabText(3, i18n.tr("settings.tab_importer"))
        self.tabs.setTabText(4, i18n.tr("settings.tab_web"))
        self.browser_hint.setText(i18n.tr("settings.browser_autofill_hint"))
        self.browser_save_hint.setText(i18n.tr("settings.browser_save_hint"))
        self.tabs.setTabText(5, i18n.tr("settings.tab_fingerprint"))
        self.tabs.setTabText(6, i18n.tr("settings.tab_sync"))
        self.tabs.setTabText(7, i18n.tr("settings.tab_log"))
        self.language_combo.setItemText(0, i18n.tr("language.fa"))
        self.language_combo.setItemText(1, i18n.tr("language.en"))
        for index, choice in enumerate(theme.THEMES):
            self.theme_combo.setItemText(index, i18n.tr(f"theme.{choice}"))
        for index, level in enumerate(_LEVELS):
            self.level_combo.setItemText(index, i18n.tr(_LEVEL_KEYS[level]))
        self.open_home_button.setText(i18n.tr("settings.open_folder"))
        self.verify_button.setText(i18n.tr("settings.verify"))
        self.orphan_button.setText(i18n.tr("settings.purge_orphans"))
        self.orphan_hint.setText(i18n.tr("settings.orphans_hint"))
        self.font_combo.setItemText(0, i18n.tr("settings.font_default"))
        self.calendar_combo.setItemText(0, i18n.tr("settings.calendar_jalali"))
        self.calendar_combo.setItemText(1, i18n.tr("settings.calendar_gregorian"))
        self.threshold_hint.setText(i18n.tr("settings.plain_threshold_hint"))
        for position, mode in enumerate(CHUNK_MODES):
            self.chunk_combo.setItemText(position, i18n.tr(f"semantic.chunk_{mode}"))
        self.select_all_button.setText(i18n.tr("settings.semantic_select_all"))
        self.deselect_all_button.setText(i18n.tr("settings.semantic_deselect_all"))
        self.db_browse_button.setText(i18n.tr("settings.semantic_db_browse"))
        self.db_hint.setText(
            i18n.tr("settings.semantic_db_hint", path=self._default_db_path)
        )
        self.clear_cache_button.setText(i18n.tr("settings.semantic_cache_clear"))
        self.index_button.setText(i18n.tr("settings.semantic_index"))
        self.import_button.setText(i18n.tr("settings.run_import"))
        self.reindex_button.setText(i18n.tr("settings.reindex"))
        self.open_log_button.setText(i18n.tr("settings.open_log"))
        self.sync_hint.setText(i18n.tr("settings.sync_hint"))
        self.sync_test_button.setText(i18n.tr("settings.sync_test"))
        self.sync_now_button.setText(i18n.tr("settings.sync_now"))
        self.sync_acquire_button.setText(i18n.tr("settings.sync_acquire"))
        self.sync_release_button.setText(i18n.tr("settings.sync_release"))
        self.fingerprint_enable_button.setText(i18n.tr("settings.fingerprint_enable"))
        self.fingerprint_test_button.setText(i18n.tr("settings.fingerprint_test"))
        self.fingerprint_disable_button.setText(i18n.tr("settings.fingerprint_disable"))
        self._refresh_semantic_status()
        self._refresh_sync_state()
        self._refresh_fingerprint_status()

    def _refresh_semantic_status(self) -> None:
        """Update the semantic availability, cache and last-reset lines."""
        try:
            status = self._controller.dispatch_ui("vault.status", {})
            semantic = status.get("semantic", {})
        except Exception:  # noqa: BLE001
            semantic = {}
        if not semantic.get("enabled"):
            self.semantic_status.setText(i18n.tr("search.semantic_disabled"))
            self.index_button.setEnabled(False)
        elif semantic.get("available"):
            self.semantic_status.setText(
                i18n.tr("search.semantic_available", model=semantic.get("model") or "")
            )
            self.index_button.setEnabled(True)
        else:
            self.semantic_status.setText(
                i18n.tr("search.semantic_unavailable", reason=semantic.get("reason") or "")
            )
            self.index_button.setEnabled(False)
        cache = semantic.get("cache") or {}
        self.cache_line.setText(
            i18n.tr(
                "settings.semantic_cache_line",
                entries=int(cache.get("entries") or 0),
                mb=f"{int(cache.get('bytes') or 0) / 1048576:.1f}",
                rate=f"{float(cache.get('hit_rate') or 0.0) * 100:.0f}",
            )
        )
        self.clear_cache_button.setEnabled(bool(cache.get("path")))
        last_reset = semantic.get("last_reset")
        if last_reset:
            self.semantic_status.setText(
                self.semantic_status.text()
                + " · "
                + i18n.tr(
                    "settings.semantic_last_reset",
                    reason=str(last_reset.get("reason") or ""),
                )
            )


__all__ = ["SettingsDialog"]
