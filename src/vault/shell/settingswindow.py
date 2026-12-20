"""The settings page as HTML (SPEC/03 §4).

The classic window keeps :class:`vault.ui.settings_dialog.SettingsDialog`; the shell opens this
page instead. It is a *form over the same controller calls*: one ``save`` writes the exact payload
the dialog writes, and the action buttons call the same verify/purge/reindex/sync/fingerprint
paths, so nothing here is a second implementation of a setting.
"""

from __future__ import annotations

import json
import logging
import time
from pathlib import Path
from typing import Any

from PySide6.QtCore import QObject, QUrl, Slot
from PySide6.QtGui import QDesktopServices, QFontDatabase
from PySide6.QtWidgets import QDialog, QFileDialog

from ..config import load_sync_config, user_state_dir
from ..core.chunking import CHUNK_MODES, DEFAULT_CHUNK_MODE
from ..core.semantics import normalize_folder_key
from ..ui import i18n, theme
from ..ui.settings_dialog import (
    FingerprintScanDialog,
    _LEVEL_KEYS,
    _LEVELS,
)
from ..util import is_within
from .panel import WebPanel

LOG = logging.getLogger(__name__)

#: Asked once per process: the font list only changes with the system's fonts.
_FONT_FAMILIES: list[str] | None = None

#: (monotonic time, value) of the last fprintd probe, and how long it may be reused.
_FINGERPRINT_CACHE: tuple[float, dict[str, Any]] | None = None
FINGERPRINT_TTL_SECONDS = 60.0

#: Every label the page asks for by i18n key.
_STRING_KEYS = (
    "settings.title",
    "settings.subtitle",
    "settings.unsaved",
    "settings.apply",
    "settings.saved",
    "settings.save_failed",
    "settings.dirty_hint",
    "settings.discard_title",
    "settings.discard_text",
    "settings.confirm_yes",
    "settings.sync_key_stored",
    "settings.semantic_no_folders",
    "settings.tab_general",
    "settings.tab_vault",
    "settings.tab_semantic",
    "settings.tab_importer",
    "settings.tab_web",
    "settings.tab_fingerprint",
    "settings.tab_sync",
    "settings.tab_log",
    "settings.tab_general_hint",
    "settings.tab_vault_hint",
    "settings.tab_semantic_hint",
    "settings.tab_importer_hint",
    "settings.tab_web_hint",
    "settings.tab_fingerprint_hint",
    "settings.tab_sync_hint",
    "settings.tab_log_hint",
    "settings.language",
    "settings.theme",
    "settings.calendar",
    "settings.font",
    "settings.font_default",
    "settings.vault_home",
    "settings.open_folder",
    "settings.auto_lock",
    "settings.start_minimized",
    "settings.frameless",
    "settings.default_sensitivity",
    "settings.plain_threshold",
    "settings.plain_threshold_hint",
    "settings.verify",
    "settings.orphans",
    "settings.orphans_hint",
    "settings.purge_orphans",
    "settings.semantic_enable",
    "settings.semantic_model",
    "settings.semantic_chunking",
    "settings.semantic_folders",
    "settings.semantic_select_all",
    "settings.semantic_deselect_all",
    "settings.semantic_folders_hint",
    "settings.semantic_db_path",
    "settings.semantic_db_browse",
    "settings.semantic_index",
    "settings.semantic_cache_clear",
    "settings.semantic_cache_clear_confirm",
    "settings.mirror_root",
    "settings.sensitive_globs",
    "settings.run_import",
    "settings.reindex",
    "settings.web_enabled",
    "settings.web_host",
    "settings.web_port",
    "settings.web_allow_lan",
    "settings.web_open_browser",
    "settings.web_url",
    "settings.web_shell_hint",
    "settings.browser_autofill",
    "settings.browser_autofill_hint",
    "settings.browser_save",
    "settings.browser_save_hint",
    "settings.fingerprint_status",
    "settings.fingerprint_device",
    "settings.fingerprint_enable",
    "settings.fingerprint_test",
    "settings.fingerprint_disable",
    "settings.sync_enabled",
    "settings.sync_bucket",
    "settings.sync_prefix",
    "settings.sync_endpoint",
    "settings.sync_region",
    "settings.sync_access_key",
    "settings.sync_secret_key",
    "settings.sync_credentials_hint",
    "settings.sync_test",
    "settings.sync_now",
    "settings.sync_acquire",
    "settings.sync_release",
    "settings.log_path",
    "settings.open_log",
    "settings.log_level",
    "web.close",
    "web.cancel",
)


class SettingsBridge(QObject):
    """The QWebChannel object behind the settings page."""

    def __init__(self, controller: Any, window: Any) -> None:
        """Bind the bridge to the controller and the window that owns it."""
        super().__init__(window)
        self.controller = controller
        self.window = window
        #: The page says whether the form differs from the saved state (closing is harmless —
        #: nothing is applied until Save — but the page can still warn).
        self.dirty = False

    # ----------------------------------------------------------------- snapshot
    def strings(self) -> dict[str, str]:
        """Return the translated labels the page asks for by key."""
        return {key: i18n.tr(key) for key in _STRING_KEYS}

    def _settings(self) -> dict[str, Any]:
        """Read the vault settings (a locked vault simply has none)."""
        try:
            return dict(self.controller.get_settings() or {})
        except Exception:  # noqa: BLE001 - the page still renders its defaults
            return {}

    def _status(self) -> dict[str, Any]:
        """Read ``vault.status`` (semantic availability and cache figures)."""
        try:
            return dict(self.controller.dispatch_ui("vault.status", {}) or {})
        except Exception:  # noqa: BLE001
            return {}

    def _folders(self) -> list[dict[str, Any]]:
        """Flatten the vault tree into rows the page renders as a check list."""
        rows: list[dict[str, Any]] = []

        def walk(nodes: list[dict], depth: int) -> None:
            for node in nodes or []:
                if not node.get("is_dir"):
                    continue
                key = normalize_folder_key(str(node.get("path") or ""))
                rows.append(
                    {
                        "path": key,
                        "name": str(node.get("name") or key),
                        "depth": depth,
                    }
                )
                walk(list(node.get("children") or []), depth + 1)

        try:
            tree = self.controller.dispatch_ui("vault.tree", {}).get("tree") or []
        except Exception:  # noqa: BLE001 - a locked vault has no tree
            tree = []
        walk(list(tree), 1)
        return rows

    def _sync_state(self, settings: dict[str, Any]) -> dict[str, Any]:
        """The state line and button visibility of the S3 tab."""
        try:
            sync = self.controller.dispatch_ui("vault.sync_status", {}).get("sync") or {}
        except Exception:  # noqa: BLE001
            sync = {}
        if not sync.get("configured"):
            state = i18n.tr("status.sync_off")
        elif sync.get("readonly"):
            held = (sync.get("held_by") or {}).get("host") or "?"
            state = i18n.tr("status.sync_readonly") + " · " + i18n.tr("sync.held_by", host=held)
        elif sync.get("last_error"):
            state = i18n.tr("status.sync_error") + " · " + i18n.sync_reason(
                str(sync.get("last_error"))
            )
        else:
            state = i18n.tr("status.sync_owned")
        backend = sync.get("backend")
        if backend:
            state = f"{state} · {backend}"
        journal = (sync.get("mode") or "legacy") == "journal"
        return {
            "state_text": i18n.tr("settings.sync_state", state=state),
            "hint_text": i18n.tr("settings.sync_hint_journal" if journal else "settings.sync_hint"),
            "journal": journal,
            "configured": bool(sync.get("configured")),
            "readonly": bool(sync.get("readonly")),
            "owned": bool(sync.get("owned")),
        }

    def _fingerprint_state_live(self) -> dict[str, Any]:
        """The quick-unlock status, using the same strings as the classic tab."""
        session = getattr(self.controller, "session", None)
        state: dict[str, Any] = {}
        try:
            if session is not None and not getattr(session, "is_locked", True):
                state = dict(session.quick_unlock_status() or {})
        except Exception:  # noqa: BLE001 - the tab must render even when the probe fails
            state = {}
        if not state:
            return {
                "status_text": i18n.tr("settings.fingerprint_unavailable"),
                "device_text": i18n.tr("common.dash"),
                "hint_text": "",
                "enabled": False,
                "available": False,
            }
        enabled = bool(state.get("enabled"))
        return {
            "status_text": i18n.tr(
                "settings.fingerprint_on" if enabled else "settings.fingerprint_off"
            ),
            "device_text": i18n.tr(
                "settings.fingerprint_device_line",
                device=state.get("device") or "—",
                fingers=", ".join(state.get("fingers") or []) or "—",
                uses=int(state.get("uses") or 0),
            ),
            "hint_text": i18n.tr(
                "settings.fingerprint_hint", protection=state.get("protection") or ""
            ),
            "enabled": enabled,
            "available": bool(state.get("available")),
        }

    def _semantic_state(self, settings: dict[str, Any], status: dict[str, Any]) -> dict[str, Any]:
        """The semantic tab's values and its two status lines."""
        semantic = dict(settings.get("semantic") or {})
        live = dict(status.get("semantic") or {})
        default_path = str(live.get("db_path") or "")
        enabled = bool(semantic.get("enabled"))
        available = bool(live.get("available"))
        chunking = str(semantic.get("chunking") or DEFAULT_CHUNK_MODE)
        if chunking not in CHUNK_MODES:
            chunking = DEFAULT_CHUNK_MODE
        if not enabled:
            text = i18n.tr("search.semantic_disabled")
        elif available:
            text = i18n.tr("search.semantic_available", model=live.get("model") or "")
        else:
            text = i18n.tr(
                "search.semantic_unavailable", reason=live.get("reason") or ""
            )
        cache = dict(live.get("cache") or {})
        cache_text = i18n.tr(
            "settings.semantic_cache_line",
            entries=int(cache.get("entries") or 0),
            mb=f"{int(cache.get('bytes') or 0) / 1048576:.1f}",
            rate=f"{float(cache.get('hit_rate') or 0.0) * 100:.0f}",
        )
        last_reset = live.get("last_reset")
        if last_reset:
            text += " · " + i18n.tr(
                "settings.semantic_last_reset", reason=str(last_reset.get("reason") or "")
            )
        return {
            "enabled": enabled,
            "model": str(semantic.get("model") or ""),
            "chunking": chunking,
            "chunks": [
                {"value": mode, "label": i18n.tr(f"semantic.chunk_{mode}")}
                for mode in CHUNK_MODES
            ],
            "folders": self._folders(),
            "folder_states": {
                normalize_folder_key(str(key)): bool(value)
                for key, value in (semantic.get("folder_states") or {}).items()
            },
            "db_path": str(semantic.get("db_path") or ""),
            "db_path_default": default_path,
            "db_hint": i18n.tr("settings.semantic_db_hint", path=default_path),
            "status_text": text,
            "cache_text": cache_text,
            "index_enabled": enabled and available,
        }

    def _font_families(self) -> list[str]:
        """Every family the device has, asked once: the font scan is the slowest part of a snapshot."""
        global _FONT_FAMILIES
        if _FONT_FAMILIES is None:
            _FONT_FAMILIES = sorted(QFontDatabase.families(), key=str.casefold)
        return _FONT_FAMILIES

    def _fingerprint_state(self) -> dict[str, Any]:
        """Cached: the fprintd probe is a D-Bus round trip (~1 s) and this form only displays it."""
        global _FINGERPRINT_CACHE
        now = time.monotonic()
        if _FINGERPRINT_CACHE and now - _FINGERPRINT_CACHE[0] < FINGERPRINT_TTL_SECONDS:
            return _FINGERPRINT_CACHE[1]
        value = self._fingerprint_state_live()
        _FINGERPRINT_CACHE = (now, value)
        return value

    def snapshot(self) -> dict[str, Any]:
        """Return the whole form state in one payload."""
        settings = self._settings()
        status = self._status()
        web = dict(settings.get("web") or {})
        browser = dict(settings.get("browser") or {})
        importer = dict(settings.get("import_joplin") or {})
        sync = dict(settings.get("sync") or {})
        credentials = load_sync_config()
        server = getattr(self.controller, "web", None)
        web_url = f"http://{server.host}:{server.port}/" if server is not None else ""
        threshold = int(settings.get("plain_threshold_bytes", 0) or 0)
        fonts = [{"value": "", "label": i18n.tr("settings.font_default")}]
        fonts.extend({"value": family, "label": family} for family in self._font_families())
        try:
            from .. import __version__
        except Exception:  # noqa: BLE001
            __version__ = ""
        return {
            "lang": i18n.lang if i18n.lang in ("fa", "en") else "fa",
            "dir": "rtl" if i18n.lang != "en" else "ltr",
            "theme": "dark" if theme.is_dark() else "light",
            "preset": str(self.controller.config.data.get("theme_preset", "obsidian") or "obsidian"),
            "accent": str(self.controller.config.data.get("accent", "cobalt") or "cobalt"),
            "font": str(self.controller.font_preference() or ""),
            "strings": self.strings(),
            "data": {
                "version": __version__,
                "language": self.controller.language,
                "languages": [
                    {"value": "fa", "label": i18n.tr("language.fa")},
                    {"value": "en", "label": i18n.tr("language.en")},
                ],
                "theme": str(self.controller.config.data.get("theme", "system")),
                "themes": [
                    {"value": choice, "label": i18n.tr(f"theme.{choice}")}
                    for choice in theme.THEMES
                ],
                "calendar": self.controller.calendar_preference(),
                "calendars": [
                    {"value": "jalali", "label": i18n.tr("settings.calendar_jalali")},
                    {"value": "gregorian", "label": i18n.tr("settings.calendar_gregorian")},
                ],
                "font": self.controller.font_preference(),
                "fonts": fonts,
                "vault_home": str(self.controller.vault_home),
                "auto_lock_minutes": max(
                    0, int(settings.get("auto_lock_seconds", 0) or 0) // 60
                ),
                "start_minimized": bool(self.controller.start_minimized),
                "frameless": bool(self.controller.config.data.get("frameless", True)),
                "icon_set": str(self.controller.config.data.get("icon_set", "line") or "line"),
                "default_sensitivity": str(
                    settings.get("default_sensitivity", "normal") or "normal"
                ),
                "levels": [
                    {"value": level, "label": i18n.tr(_LEVEL_KEYS[level])}
                    for level in _LEVELS
                ],
                "plain_threshold": f"{threshold // (1024 * 1024)} MB",
                "semantic": self._semantic_state(settings, status),
                "importer": {
                    "mirror_root": str(importer.get("mirror_root") or ""),
                    "sensitive_globs": ", ".join(importer.get("sensitive_globs") or []),
                },
                "web": {
                    "enabled": bool(web.get("enabled", True)),
                    "host": str(web.get("host", "127.0.0.1")),
                    "port": int(web.get("port", 8788) or 0),
                    "allow_lan": bool(web.get("allow_lan", False)),
                    "open_browser_on_start": bool(web.get("open_browser_on_start", False)),
                    "url": web_url,
                    "autofill": bool(browser.get("enabled", True)),
                    "save": bool(browser.get("save_enabled", True)),
                },
                "fingerprint": self._fingerprint_state(),
                "sync": {
                    "enabled": bool(sync.get("enabled")),
                    "bucket": str(sync.get("bucket") or ""),
                    "prefix": str(sync.get("prefix") or ""),
                    "endpoint": str(sync.get("endpoint") or ""),
                    "endpoint_placeholder": "https://s3.example.com",
                    "region": str(sync.get("region") or ""),
                    "access_present": bool(credentials.get("access_key")),
                    "secret_present": bool(credentials.get("secret_key")),
                    **self._sync_state(settings),
                },
                "log": {
                    "path": str(user_state_dir() / "daemon.log"),
                    "level": logging.getLevelName(logging.getLogger().level),
                },
            },
        }

    # ------------------------------------------------------------------- slots
    @Slot(result=str)
    def state(self) -> str:
        """Return the form snapshot (first render and the page's refresh)."""
        return self._json(self.snapshot())

    @Slot(str, result=str)
    def save(self, payload_json: str) -> str:
        """Write the form through the same controller calls the classic dialog uses."""
        try:
            payload = json.loads(payload_json or "{}")
        except ValueError:
            return self._json({"ok": False, "error": i18n.tr("settings.save_failed")})
        if not isinstance(payload, dict):
            return self._json({"ok": False, "error": i18n.tr("settings.save_failed")})

        language = str(payload.get("language") or self.controller.language)
        if language not in ("fa", "en"):
            language = self.controller.language
        self.controller.set_language(language)
        theme_choice = str(payload.get("theme") or "")
        if theme_choice in ("dark", "light", "system"):
            self.controller.set_theme(theme_choice)
        calendar = str(payload.get("calendar") or "")
        if calendar in ("jalali", "gregorian"):
            self.controller.set_calendar(calendar)
        self.controller.set_font(str(payload.get("font") or ""))

        semantic = dict(payload.get("semantic") or {})
        db_path = str(semantic.get("db_path") or "").strip()
        if db_path and is_within(Path(db_path), self.controller.vault_home):
            return self._json(
                {
                    "ok": False,
                    "error": i18n.tr("settings.semantic_db_inside"),
                    "state": self.snapshot(),
                }
            )
        sync_payload: dict[str, Any] = {
            "enabled": bool((payload.get("sync") or {}).get("enabled")),
            "bucket": str((payload.get("sync") or {}).get("bucket") or "").strip(),
            "prefix": str((payload.get("sync") or {}).get("prefix") or "").strip(),
            "endpoint": str((payload.get("sync") or {}).get("endpoint") or "").strip(),
            "region": str((payload.get("sync") or {}).get("region") or "").strip(),
        }
        access_key = str((payload.get("sync") or {}).get("access_key") or "").strip()
        secret_key = str((payload.get("sync") or {}).get("secret_key") or "").strip()
        if access_key:
            sync_payload["access_key"] = access_key
        if secret_key:
            sync_payload["secret_key"] = secret_key

        web = dict(payload.get("web") or {})
        browser = dict(payload.get("browser") or {})
        importer = dict(payload.get("import_joplin") or {})
        globs = importer.get("sensitive_globs") or []
        if not isinstance(globs, list):
            globs = []
        vault_payload = {
            "language": language,
            "auto_lock_seconds": int(payload.get("auto_lock_seconds") or 0),
            "default_sensitivity": str(payload.get("default_sensitivity") or "normal"),
            "semantic": {
                "enabled": bool(semantic.get("enabled")),
                "model": str(semantic.get("model") or "").strip(),
                "chunking": str(semantic.get("chunking") or DEFAULT_CHUNK_MODE),
                "folder_states": dict(semantic.get("folder_states") or {}),
                "db_path": db_path,
            },
            "sync": sync_payload,
            "import_joplin": {
                "mirror_root": str(importer.get("mirror_root") or "").strip(),
                "sensitive_globs": [str(part).strip() for part in globs if str(part).strip()],
            },
            "web": {
                "enabled": bool(web.get("enabled")),
                "host": str(web.get("host") or "127.0.0.1").strip(),
                "port": int(web.get("port") or 0),
                "allow_lan": bool(web.get("allow_lan")),
                "open_browser_on_start": bool(web.get("open_browser_on_start")),
            },
            "browser": {
                "enabled": bool(browser.get("enabled")),
                "save_enabled": bool(browser.get("save_enabled")),
            },
        }
        try:
            self.controller.set_settings(vault_payload)
            self.controller.set_ui_option(
                "start_minimized", bool(payload.get("start_minimized"))
            )
            self.controller.set_ui_option("frameless", bool(payload.get("frameless")))
            icon_set = str(payload.get("icon_set") or "")
            if icon_set:
                self.controller.set_ui_option("icon_set", icon_set)
        except Exception as exc:  # noqa: BLE001 - report in the page, never crash
            LOG.warning("the settings page could not save", exc_info=True)
            return self._json(
                {"ok": False, "error": str(exc), "state": self.snapshot()}
            )
        self.dirty = False
        return self._json({"ok": True, "state": self.snapshot()})

    # ---------------------------------------------------------------- actions
    @Slot(str, str, result=str)
    def action(self, name: str, args_json: str) -> str:
        """Run one of the page's action buttons."""
        try:
            args = json.loads(args_json or "{}")
        except ValueError:
            args = {}
        if not isinstance(args, dict):
            args = {}
        handler = getattr(self, f"_do_{name}", None)
        if handler is None:
            return self._json({"ok": False, "error": "unknown_action"})
        try:
            result = handler(args) or {}
        except Exception as exc:  # noqa: BLE001 - report, never crash the window
            LOG.warning("settings action %s failed", name, exc_info=True)
            return self._json({"ok": False, "error": str(exc)})
        if not isinstance(result, dict):
            result = {"ok": bool(result)}
        if result.get("ok") and "state" not in result and name in (
            "semantic_index", "import", "reindex", "sync_test", "sync_now",
            "sync_acquire", "sync_release", "fingerprint",
        ):
            result["state"] = self.snapshot()
        return self._json(result)

    @Slot(bool)
    def set_dirty(self, value: bool) -> None:
        """Remember whether the form differs from the saved settings."""
        self.dirty = bool(value)

    @Slot(result=str)
    def close(self) -> str:
        """Ask the settings window to close."""
        self.window.try_close()
        return self._json({"ok": True})

    # ---------------------------------------------------------------- handlers
    def _do_open_home(self, args: dict[str, Any]) -> dict[str, Any]:
        """Open the vault home in the desktop file manager."""
        return {
            "ok": bool(
                QDesktopServices.openUrl(QUrl.fromLocalFile(str(self.controller.vault_home)))
            )
        }

    def _do_verify(self, args: dict[str, Any]) -> dict[str, Any]:
        """Verify every blob and report the count."""
        result = self.controller.dispatch_ui("vault.verify_blobs", {}) or {}
        return {
            "ok": True,
            "message": i18n.tr(
                "settings.verify_result",
                checked=result.get("checked", 0),
                bad=len(result.get("bad", [])),
            ),
        }

    def _do_purge(self, args: dict[str, Any]) -> dict[str, Any]:
        """Count (and, after a confirmation, delete) the unused attachments."""
        if not args.get("confirm"):
            listed = self.controller.dispatch_ui("vault.orphan_attachments", {}) or {}
            count = int(listed.get("count") or 0)
            if count == 0:
                return {"ok": True, "message": i18n.tr("settings.orphans_none")}
            return {
                "ok": True,
                "needs_confirm": True,
                "message": i18n.tr("settings.purge_confirm", count=count),
            }
        result = self.controller.dispatch_ui("vault.purge_orphans", {}) or {}
        self.controller.hub.notify()
        return {
            "ok": True,
            "message": i18n.tr("settings.purged", count=int(result.get("deleted") or 0)),
        }

    def _do_browse_db(self, args: dict[str, Any]) -> dict[str, Any]:
        """Pick the vector-cache directory."""
        start = str(args.get("path") or Path.home())
        chosen = QFileDialog.getExistingDirectory(
            self.window, i18n.tr("settings.semantic_db_path"), start
        )
        return {"ok": bool(chosen), "path": chosen} if chosen else {"ok": False}

    def _do_semantic_index(self, args: dict[str, Any]) -> dict[str, Any]:
        """Rebuild the semantic index in the background."""
        self.controller.semantic_index_now()
        return {"ok": True}

    def _do_semantic_clear(self, args: dict[str, Any]) -> dict[str, Any]:
        """Delete the local embedding cache (the page asks first)."""
        self.controller.dispatch_ui("vault.semantic_cache_clear", {})
        return {"ok": True, "message": i18n.tr("settings.semantic_cache_cleared")}

    def _do_import(self, args: dict[str, Any]) -> dict[str, Any]:
        """Run the Joplin importer."""
        self.controller.import_joplin()
        return {"ok": True}

    def _do_reindex(self, args: dict[str, Any]) -> dict[str, Any]:
        """Rebuild the full-text index."""
        self.controller.reindex_search()
        return {"ok": True}

    def _do_open_log(self, args: dict[str, Any]) -> dict[str, Any]:
        """Open the daemon log with the desktop handler."""
        self.controller.open_log_file()
        return {"ok": True}

    def _do_fingerprint(self, args: dict[str, Any]) -> dict[str, Any]:
        """Enable, test or disable the quick-unlock record."""
        action = str(args.get("action") or "")
        session = getattr(self.controller, "session", None)
        if session is None or getattr(session, "is_locked", True):
            return {"ok": False, "error": i18n.tr("error.VAULT_LOCKED")}
        if action == "disable":
            removed = session.quick_unlock_disable()
            return {
                "ok": True,
                "message": i18n.tr(
                    "settings.fingerprint_disabled" if removed else "settings.fingerprint_none"
                ),
            }
        if action not in ("enable", "verify"):
            return {"ok": False, "error": "unknown_action"}
        dialog = FingerprintScanDialog(
            self.controller,
            action="enable" if action == "enable" else "verify",
            parent=self.window,
        )
        accepted = dialog.exec() == QDialog.DialogCode.Accepted
        if accepted:
            return {
                "ok": True,
                "message": i18n.tr(
                    "settings.fingerprint_enabled"
                    if action == "enable"
                    else "settings.fingerprint_test_ok"
                ),
            }
        reason = str(dialog.result_payload.get("reason") or "")
        return {
            "ok": False,
            "error": i18n.tr(
                "settings.fingerprint_failed", reason=i18n.reason_text(reason)
            ),
        }

    def _do_sync_test(self, args: dict[str, Any]) -> dict[str, Any]:
        """Test the S3 connection (settings are saved first)."""
        self.controller.test_sync_connection()
        return {"ok": True}

    def _do_sync_now(self, args: dict[str, Any]) -> dict[str, Any]:
        """Run one sync in the background."""
        self.controller.sync_now()
        return {"ok": True}

    def _do_sync_acquire(self, args: dict[str, Any]) -> dict[str, Any]:
        """Force-acquire the write lock."""
        self.controller.take_write_access()
        return {"ok": True}

    def _do_sync_release(self, args: dict[str, Any]) -> dict[str, Any]:
        """Release the write lock."""
        self.controller.release_write_access()
        return {"ok": True}

    @staticmethod
    def _json(payload: dict[str, Any]) -> str:
        """Encode one bridge answer."""
        return json.dumps(payload, ensure_ascii=False)


class SettingsWindow(WebPanel):
    """The settings page window (one per shell, reused)."""

    def __init__(self, controller: Any, parent: Any = None) -> None:
        """Build the page and its bridge."""
        self.controller = controller
        bridge = SettingsBridge(controller, None)
        super().__init__(
            parent,
            page_name="settings.html",
            bridge=bridge,
            object_name="settings",
            title=i18n.tr("settings.title"),
            width=980,
            height=720,
            minimum=(560, 470),
        )
        bridge.window = self
        bridge.setParent(self)

    def show_panel(self) -> None:
        """Bring the page forward and refresh its snapshot."""
        self.set_title(i18n.tr("settings.title"))
        self.show()
        self.raise_()
        self.activateWindow()
        self.run("window.__settingsRefresh && window.__settingsRefresh();")

    def try_close(self) -> bool:
        """Hide the window (nothing is applied until Save)."""
        self.hide()
        return True

    def closeEvent(self, event: Any) -> None:  # noqa: N802 - Qt API
        """Closing only hides; saved settings are already in the vault."""
        event.accept()


__all__ = ["SettingsBridge", "SettingsWindow"]
