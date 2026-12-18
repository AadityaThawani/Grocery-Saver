from __future__ import annotations

import hashlib
import hmac
import math
import re
import secrets
import time
from collections import deque

from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

import app.config as app_config

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_EMAIL_RE = re.compile(
    r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$"
)

CSP_POLICY = (
    "default-src 'self'; "
    "script-src 'self' 'wasm-unsafe-eval'; "
    "worker-src 'self' blob:; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: blob:; "
    "font-src 'self' data:; "
    "connect-src 'self' https://www.lidl.co.uk https://generativelanguage.googleapis.com; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "form-action 'self'"
)


def sanitize_text(value: str) -> str:
    """Strip unsafe ASCII control characters and trim surrounding whitespace."""
    return _CONTROL_CHARS_RE.sub("", value).strip()


def is_valid_email(value: str) -> bool:
    """Validate email syntax without spaces or control characters."""
    if not value or len(value) > 254:
        return False
    if any(ch.isspace() for ch in value):
        return False
    return bool(_EMAIL_RE.match(value))


def hash_identifier(value: str) -> str:
    """Deterministic SHA-256 hash of a normalized identifier for constant-time comparison."""
    normalized = value.strip().lower().encode("utf-8")
    return hashlib.sha256(normalized).hexdigest()


def extract_client_ip(request: Request) -> str:
    """Extract client IP behind Cloudflare/reverse-proxy headers without logging it."""
    cf_ip = request.headers.get("CF-Connecting-IP")
    if cf_ip and cf_ip.strip():
        return cf_ip.strip()
    xff = request.headers.get("X-Forwarded-For")
    if xff:
        first_hop = xff.split(",")[0].strip()
        if first_hop:
            return first_hop
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def verify_admin_token(token_header: str | None) -> bool:
    """Constant-time check against ADMIN_API_TOKEN (fails closed if unset)."""
    expected = app_config.settings.admin_api_token
    if not expected or not token_header:
        return False
    return hmac.compare_digest(token_header.strip(), expected)


class SlidingWindowRateLimiter:
    """Bounded in-memory sliding-window rate limiter keyed by salted hashed IP."""

    def __init__(self, max_keys: int = 10_000) -> None:
        self._salt = secrets.token_bytes(16)
        self._max_keys = max_keys
        self._windows: dict[tuple[str, str], deque[float]] = {}

    def _key(self, bucket: str, client_ip: str) -> tuple[str, str]:
        ip_hash = hashlib.sha256(self._salt + client_ip.encode("utf-8")).hexdigest()
        return (bucket, ip_hash)

    def check(
        self,
        bucket: str,
        client_ip: str,
        limit: int,
        window_seconds: int,
    ) -> tuple[bool, int]:
        if limit <= 0:
            return False, max(1, window_seconds)

        now = time.monotonic()
        cutoff = now - window_seconds
        key = self._key(bucket, client_ip)

        if key not in self._windows and len(self._windows) >= self._max_keys:
            # Prune expired keys first, then evict oldest if still at capacity
            expired = [k for k, dq in self._windows.items() if not dq or dq[-1] <= cutoff]
            for k in expired:
                del self._windows[k]
            while len(self._windows) >= self._max_keys:
                oldest_key = next(iter(self._windows))
                del self._windows[oldest_key]

        dq = self._windows.setdefault(key, deque())
        while dq and dq[0] <= cutoff:
            dq.popleft()

        if len(dq) >= limit:
            retry_after = max(1, int(math.ceil(dq[0] + window_seconds - now)))
            return False, retry_after

        dq.append(now)
        return True, 0

    def reset(self) -> None:
        self._windows.clear()


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach security headers (CSP, HSTS, X-Content-Type-Options, Referrer-Policy, etc.)."""

    async def dispatch(
        self,
        request: Request,
        call_next: RequestResponseEndpoint,
    ) -> Response:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy",
            "camera=(self), microphone=(), geolocation=(), payment=()",
        )
        response.headers.setdefault(
            "Strict-Transport-Security",
            "max-age=31536000; includeSubDomains",
        )
        response.headers.setdefault("Content-Security-Policy", CSP_POLICY)
        return response
