"""Persistent auth store for Remote MCP: static Bearer tokens + OAuth 2.1 (PKCE + DCR).

Stored machine-locally at ``user_config_dir()/remote_auth.json`` with mode ``0600`` (never
inside the synced vault home). Tokens and OAuth secrets are stored as SHA-256 digests only.
The admin password protecting ``/oauth/authorize`` is hashed with Argon2id (or PBKDF2-SHA256
fallback if ``argon2-cffi`` is unavailable).
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import threading
import time
import urllib.parse
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from ..config import user_config_dir
from ..util import atomic_write_bytes, now_ms, restrict

AUTH_FILENAME = "remote_auth.json"
ACCESS_TOKEN_TTL_SECONDS = 3600
REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 3600
AUTH_CODE_TTL_SECONDS = 300
CSRF_TTL_SECONDS = 600
SUPPORTED_SCOPES = ("vault:read", "vault:write", "profile:read", "profile:write")


@dataclass(frozen=True)
class AuthPrincipal:
    """Authenticated caller resolved from a static Bearer token or OAuth access token."""

    id: str
    name: str
    kind: str  # "bearer" | "oauth"
    read_only: bool = False
    hide_secrets: bool = False
    scope: str = "vault:read vault:write profile:read profile:write"


def _sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _hash_password(password: str) -> str:
    """Hash ``password`` with Argon2id when available, else PBKDF2-HMAC-SHA256."""
    try:
        from argon2 import PasswordHasher  # noqa: PLC0415

        return PasswordHasher().hash(password)
    except Exception:  # noqa: BLE001 - fallback keeps stdlib self-contained
        salt = secrets.token_bytes(16)
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 600_000)
        return (
            "pbkdf2_sha256$600000$"
            + base64.b64encode(salt).decode("ascii")
            + "$"
            + base64.b64encode(dk).decode("ascii")
        )


def _verify_password(password: str, stored_hash: str) -> bool:
    """Verify ``password`` against an Argon2id or PBKDF2-HMAC-SHA256 hash."""
    if not stored_hash or not password:
        return False
    if stored_hash.startswith("$argon2"):
        try:
            from argon2 import PasswordHasher  # noqa: PLC0415

            return PasswordHasher().verify(stored_hash, password)
        except Exception:  # noqa: BLE001
            return False
    if stored_hash.startswith("pbkdf2_sha256$"):
        try:
            _, rounds_s, salt_b64, dk_b64 = stored_hash.split("$", 3)
            salt = base64.b64decode(salt_b64)
            expected = base64.b64decode(dk_b64)
            actual = hashlib.pbkdf2_hmac(
                "sha256", password.encode("utf-8"), salt, int(rounds_s)
            )
            return hmac.compare_digest(actual, expected)
        except Exception:  # noqa: BLE001
            return False
    return False


def _validate_redirect_uri(uri: str) -> bool:
    """Allow ``https://`` anywhere and ``http://`` only on loopback hosts."""
    if not isinstance(uri, str) or not uri:
        return False
    parsed = urllib.parse.urlsplit(uri)
    if parsed.scheme == "https" and parsed.netloc:
        return True
    if parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1", "::1"):
        return True
    return False


def _pkce_s256(verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")


def remote_auth_path() -> Path:
    """Default machine-local path for ``remote_auth.json``."""
    return user_config_dir() / AUTH_FILENAME


class RemoteAuthStore:
    """Thread-safe store for static Bearer tokens and OAuth 2.1 clients/tokens."""

    def __init__(self, path: Path | str | None = None) -> None:
        self.path = Path(path) if path is not None else remote_auth_path()
        self._lock = threading.RLock()
        self._data: dict[str, Any] = {
            "version": 1,
            "admin_password_hash": None,
            "tokens": [],
            "oauth_clients": {},
            "oauth_tokens": {},
            "refresh_tokens": {},
        }
        self._auth_codes: dict[str, dict[str, Any]] = {}
        self._csrf_tokens: dict[str, float] = {}
        self.reload()

    # ------------------------------------------------------------------ persistence
    def reload(self) -> None:
        with self._lock:
            if not self.path.exists():
                return
            try:
                loaded = json.loads(self.path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                return
            if isinstance(loaded, dict):
                self._data["version"] = int(loaded.get("version") or 1)
                self._data["admin_password_hash"] = loaded.get("admin_password_hash")
                self._data["tokens"] = (
                    list(loaded["tokens"]) if isinstance(loaded.get("tokens"), list) else []
                )
                for key in ("oauth_clients", "oauth_tokens", "refresh_tokens"):
                    self._data[key] = (
                        dict(loaded[key]) if isinstance(loaded.get(key), dict) else {}
                    )

    def _save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        payload = json.dumps(self._data, ensure_ascii=False, indent=2).encode("utf-8")
        atomic_write_bytes(self.path, payload)
        restrict(self.path, 0o600)

    # ------------------------------------------------------------------ admin password
    def has_admin_password(self) -> bool:
        with self._lock:
            return bool(self._data.get("admin_password_hash"))

    def set_admin_password(self, password: str) -> None:
        if not password or len(password) < 6:
            raise ValueError("Admin password must be at least 6 characters")
        with self._lock:
            self._data["admin_password_hash"] = _hash_password(password)
            self._save()

    def verify_admin_password(self, password: str) -> bool:
        with self._lock:
            stored = str(self._data.get("admin_password_hash") or "")
        return _verify_password(password, stored)

    # ------------------------------------------------------------------ static bearer tokens
    def create_token(
        self,
        name: str,
        *,
        read_only: bool = False,
        hide_secrets: bool = False,
    ) -> tuple[dict[str, Any], str]:
        label = name.strip() or "client"
        raw = "sv_" + secrets.token_urlsafe(32)
        token_id = uuid.uuid4().hex[:12]
        record = {
            "id": token_id,
            "name": label,
            "prefix": raw[:10],
            "sha256": _sha256_hex(raw),
            "created_at": now_ms(),
            "last_used_at": None,
            "revoked": False,
            "read_only": bool(read_only),
            "hide_secrets": bool(hide_secrets),
        }
        with self._lock:
            self._data["tokens"].append(record)
            self._save()
        public = {k: v for k, v in record.items() if k != "sha256"}
        return public, raw

    def list_tokens(self) -> list[dict[str, Any]]:
        with self._lock:
            return [
                {k: v for k, v in row.items() if k != "sha256"}
                for row in self._data["tokens"]
            ]

    def revoke_token(self, token_id: str) -> bool:
        with self._lock:
            for row in self._data["tokens"]:
                if row.get("id") == token_id and not row.get("revoked"):
                    row["revoked"] = True
                    self._save()
                    return True
        return False

    # ------------------------------------------------------------------ bearer verification
    def verify_bearer(self, raw_token: str) -> AuthPrincipal | None:
        if not isinstance(raw_token, str) or not raw_token:
            return None
        digest = _sha256_hex(raw_token)
        now_s = time.time()
        with self._lock:
            for row in self._data["tokens"]:
                if row.get("revoked"):
                    continue
                if hmac.compare_digest(digest, str(row.get("sha256") or "")):
                    row["last_used_at"] = now_ms()
                    # Best-effort persist last_used_at only if stale > 60s
                    return AuthPrincipal(
                        id=str(row["id"]),
                        name=str(row["name"]),
                        kind="bearer",
                        read_only=bool(row.get("read_only")),
                        hide_secrets=bool(row.get("hide_secrets")),
                    )
            entry = self._data["oauth_tokens"].get(digest)
            if isinstance(entry, dict) and not entry.get("revoked"):
                if float(entry.get("expires_at") or 0) > now_s:
                    client_id = str(entry.get("client_id") or "")
                    client = self._data["oauth_clients"].get(client_id)
                    if isinstance(client, dict) and not client.get("revoked"):
                        scope = str(entry.get("scope") or " ".join(SUPPORTED_SCOPES))
                        read_only = (
                            "vault:write" not in scope and "profile:write" not in scope
                        )
                        return AuthPrincipal(
                            id=client_id[:12],
                            name=str(entry.get("client_name") or client.get("client_name") or "oauth"),
                            kind="oauth",
                            read_only=read_only,
                            hide_secrets=False,
                            scope=scope,
                        )
        return None

    # ------------------------------------------------------------------ OAuth 2.1 DCR
    def register_oauth_client(self, payload: dict[str, Any]) -> dict[str, Any]:
        redirect_uris = payload.get("redirect_uris")
        if not isinstance(redirect_uris, list) or not redirect_uris:
            raise ValueError("redirect_uris must be a non-empty list")
        valid_uris = [str(u) for u in redirect_uris if _validate_redirect_uri(str(u))]
        if len(valid_uris) != len(redirect_uris):
            raise ValueError("redirect_uris must use https:// or http://localhost")

        auth_method = str(payload.get("token_endpoint_auth_method") or "none")
        if auth_method not in ("none", "client_secret_post", "client_secret_basic"):
            auth_method = "none"
        client_id = "svc_" + secrets.token_urlsafe(18)
        client_secret: str | None = None
        secret_hash: str | None = None
        if auth_method != "none":
            client_secret = "svs_" + secrets.token_urlsafe(24)
            secret_hash = _sha256_hex(client_secret)
        client_name = str(payload.get("client_name") or "MCP Client").strip() or "MCP Client"
        grant_types = payload.get("grant_types")
        if not isinstance(grant_types, list) or not grant_types:
            grant_types = ["authorization_code", "refresh_token"]

        record: dict[str, Any] = {
            "client_id": client_id,
            "client_name": client_name,
            "redirect_uris": valid_uris,
            "grant_types": [str(g) for g in grant_types],
            "response_types": ["code"],
            "token_endpoint_auth_method": auth_method,
            "client_secret_hash": secret_hash,
            "created_at": now_ms(),
            "revoked": False,
        }
        with self._lock:
            self._data["oauth_clients"][client_id] = record
            self._save()

        response: dict[str, Any] = {
            "client_id": client_id,
            "client_name": client_name,
            "redirect_uris": valid_uris,
            "grant_types": record["grant_types"],
            "response_types": ["code"],
            "token_endpoint_auth_method": auth_method,
            "client_id_issued_at": int(record["created_at"] // 1000),
        }
        if client_secret is not None:
            response["client_secret"] = client_secret
            response["client_secret_expires_at"] = 0
        return response

    def get_oauth_client(self, client_id: str) -> dict[str, Any] | None:
        with self._lock:
            client = self._data["oauth_clients"].get(client_id)
            if isinstance(client, dict) and not client.get("revoked"):
                return {k: v for k, v in client.items() if k != "client_secret_hash"}
        return None

    def verify_client_secret(self, client_id: str, client_secret: str | None) -> bool:
        with self._lock:
            client = self._data["oauth_clients"].get(client_id)
            if not isinstance(client, dict) or client.get("revoked"):
                return False
            stored = client.get("client_secret_hash")
            if not stored:
                return True  # public PKCE client
            if not client_secret:
                return False
            return hmac.compare_digest(_sha256_hex(client_secret), str(stored))

    def list_oauth_clients(self) -> list[dict[str, Any]]:
        with self._lock:
            return [
                {k: v for k, v in c.items() if k != "client_secret_hash"}
                for c in self._data["oauth_clients"].values()
            ]

    def revoke_oauth_client(self, client_id: str) -> bool:
        with self._lock:
            client = self._data["oauth_clients"].get(client_id)
            if not isinstance(client, dict):
                return False
            client["revoked"] = True
            for entry in self._data["oauth_tokens"].values():
                if entry.get("client_id") == client_id:
                    entry["revoked"] = True
            for entry in self._data["refresh_tokens"].values():
                if entry.get("client_id") == client_id:
                    entry["revoked"] = True
            self._save()
            return True

    # ------------------------------------------------------------------ CSRF + auth code
    def create_csrf_token(self) -> str:
        token = secrets.token_urlsafe(24)
        with self._lock:
            now_s = time.time()
            self._csrf_tokens = {k: v for k, v in self._csrf_tokens.items() if v > now_s}
            self._csrf_tokens[token] = now_s + CSRF_TTL_SECONDS
        return token

    def consume_csrf_token(self, token: str) -> bool:
        with self._lock:
            exp = self._csrf_tokens.pop(token, None)
            return exp is not None and exp > time.time()

    def create_auth_code(
        self,
        *,
        client_id: str,
        redirect_uri: str,
        code_challenge: str,
        code_challenge_method: str,
        scope: str = "",
        resource: str = "",
    ) -> str:
        if code_challenge_method != "S256" or not code_challenge:
            raise ValueError("PKCE S256 code_challenge is required")
        code = secrets.token_urlsafe(32)
        with self._lock:
            now_s = time.time()
            self._auth_codes = {
                k: v for k, v in self._auth_codes.items() if v["expires_at"] > now_s
            }
            self._auth_codes[code] = {
                "client_id": client_id,
                "redirect_uri": redirect_uri,
                "code_challenge": code_challenge,
                "code_challenge_method": code_challenge_method,
                "scope": scope or " ".join(SUPPORTED_SCOPES),
                "resource": resource,
                "expires_at": now_s + AUTH_CODE_TTL_SECONDS,
            }
        return code

    def _issue_tokens(self, client_id: str, client_name: str, scope: str) -> dict[str, Any]:
        now_s = time.time()
        access = "sva_" + secrets.token_urlsafe(32)
        refresh = "svr_" + secrets.token_urlsafe(32)
        self._data["oauth_tokens"][_sha256_hex(access)] = {
            "client_id": client_id,
            "client_name": client_name,
            "scope": scope,
            "created_at": now_ms(),
            "expires_at": now_s + ACCESS_TOKEN_TTL_SECONDS,
            "revoked": False,
        }
        self._data["refresh_tokens"][_sha256_hex(refresh)] = {
            "client_id": client_id,
            "client_name": client_name,
            "scope": scope,
            "created_at": now_ms(),
            "expires_at": now_s + REFRESH_TOKEN_TTL_SECONDS,
            "revoked": False,
        }
        # Prune expired tokens opportunistically.
        self._data["oauth_tokens"] = {
            k: v
            for k, v in self._data["oauth_tokens"].items()
            if not v.get("revoked") and float(v.get("expires_at") or 0) > now_s
        }
        self._save()
        return {
            "access_token": access,
            "token_type": "Bearer",
            "expires_in": ACCESS_TOKEN_TTL_SECONDS,
            "refresh_token": refresh,
            "scope": scope,
        }

    def exchange_auth_code(
        self,
        *,
        code: str,
        client_id: str,
        redirect_uri: str,
        code_verifier: str,
    ) -> dict[str, Any]:
        with self._lock:
            entry = self._auth_codes.pop(code, None)
            if not entry or entry["expires_at"] <= time.time():
                raise ValueError("invalid_or_expired_code")
            if entry["client_id"] != client_id:
                raise ValueError("client_mismatch")
            if entry["redirect_uri"] != redirect_uri:
                raise ValueError("redirect_uri_mismatch")
            if not code_verifier:
                raise ValueError("missing_code_verifier")
            expected = _pkce_s256(code_verifier)
            if not hmac.compare_digest(expected, str(entry["code_challenge"])):
                raise ValueError("invalid_code_verifier")
            client = self._data["oauth_clients"].get(client_id)
            if not isinstance(client, dict) or client.get("revoked"):
                raise ValueError("unknown_or_revoked_client")
            return self._issue_tokens(
                client_id, str(client.get("client_name") or "oauth"), entry["scope"]
            )

    def refresh_oauth_token(
        self, *, refresh_token: str, client_id: str | None = None
    ) -> dict[str, Any]:
        digest = _sha256_hex(refresh_token)
        now_s = time.time()
        with self._lock:
            entry = self._data["refresh_tokens"].get(digest)
            if not isinstance(entry, dict) or entry.get("revoked"):
                raise ValueError("invalid_refresh_token")
            if float(entry.get("expires_at") or 0) <= now_s:
                raise ValueError("expired_refresh_token")
            owner_id = str(entry.get("client_id") or "")
            if client_id and owner_id != client_id:
                raise ValueError("client_mismatch")
            client = self._data["oauth_clients"].get(owner_id)
            if not isinstance(client, dict) or client.get("revoked"):
                raise ValueError("unknown_or_revoked_client")
            entry["revoked"] = True
            return self._issue_tokens(
                owner_id,
                str(entry.get("client_name") or client.get("client_name") or "oauth"),
                str(entry.get("scope") or " ".join(SUPPORTED_SCOPES)),
            )

    def revoke_oauth_token(self, token: str) -> bool:
        digest = _sha256_hex(token)
        with self._lock:
            changed = False
            for bucket in ("oauth_tokens", "refresh_tokens"):
                entry = self._data[bucket].get(digest)
                if isinstance(entry, dict) and not entry.get("revoked"):
                    entry["revoked"] = True
                    changed = True
            if changed:
                self._save()
            return changed

    def stats(self) -> dict[str, int]:
        with self._lock:
            active_tokens = sum(1 for t in self._data["tokens"] if not t.get("revoked"))
            active_clients = sum(
                1 for c in self._data["oauth_clients"].values() if not c.get("revoked")
            )
            return {
                "token_count": active_tokens,
                "oauth_client_count": active_clients,
                "has_admin_password": int(bool(self._data.get("admin_password_hash"))),
            }


__all__ = [
    "AUTH_FILENAME",
    "SUPPORTED_SCOPES",
    "AuthPrincipal",
    "RemoteAuthStore",
    "remote_auth_path",
]
