from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


def _parse_cooldown_seconds() -> int:
    raw = os.getenv("GROCERY_REFRESH_COOLDOWN", os.getenv("GROCERY_CACHE_TTL", "21600"))
    # Hard minimum 5 minutes (300s) — never allow 10-second polling against retailers.
    return max(300, int(raw))


def _default_cache_db_path() -> Path:
    explicit = os.getenv("GROCERY_CACHE_DB")
    if explicit:
        return Path(explicit)
    if os.getenv("VERCEL"):
        return Path("/tmp/grocery_saver_cache.db")
    return Path(__file__).resolve().parent.parent / "cache.db"


@dataclass(frozen=True)
class Settings:
    cache_db_path: Path = _default_cache_db_path()
    refresh_cooldown_seconds: int = _parse_cooldown_seconds()
    cache_ttl_seconds: int = _parse_cooldown_seconds()
    request_timeout_seconds: float = min(20.0, max(2.0, float(os.getenv("SCRAPER_TIMEOUT", "7.0"))))
    max_upstream_calls_per_day: int = max(0, min(5000, int(os.getenv("MAX_UPSTREAM_CALLS_PER_DAY", "500"))))
    scraping_enabled: bool = os.getenv("SCRAPING_ENABLED", "true").lower() == "true"
    allow_external_product_images: bool = (
        os.getenv("ALLOW_EXTERNAL_PRODUCT_IMAGES", "false").lower() == "true"
    )
    admin_api_token: str | None = os.getenv("ADMIN_API_TOKEN") or None
    contact_forward_webhook: str | None = os.getenv("CONTACT_FORWARD_WEBHOOK") or None
    proxy_url: str | None = os.getenv("SCRAPER_PROXY_URL") or os.getenv("HTTPS_PROXY") or None
    rate_limit_api_per_min: int = max(1, int(os.getenv("RATE_LIMIT_API_PER_MIN", "30")))
    rate_limit_forms_per_hour: int = max(1, int(os.getenv("RATE_LIMIT_FORMS_PER_HOUR", "5")))
    rate_limit_votes_per_hour: int = max(1, int(os.getenv("RATE_LIMIT_VOTES_PER_HOUR", "30")))
    cors_origins: tuple[str, ...] = tuple(
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:8080,http://127.0.0.1:8080,http://localhost:5173"
        ).split(",")
        if origin.strip()
    )


settings = Settings()
