from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    cache_db_path: Path = Path(
        os.getenv("GROCERY_CACHE_DB", str(Path(__file__).resolve().parent.parent / "cache.db"))
    )
    cache_ttl_seconds: int = int(os.getenv("GROCERY_CACHE_TTL", str(6 * 60 * 60)))  # 6 hours
    request_timeout_seconds: float = float(os.getenv("SCRAPER_TIMEOUT", "12.0"))
    enable_playwright_fallback: bool = (
        os.getenv("ENABLE_PLAYWRIGHT_FALLBACK", "false").lower() == "true"
    )
    proxy_url: str | None = os.getenv("SCRAPER_PROXY_URL") or os.getenv("HTTPS_PROXY") or None
    cors_origins: tuple[str, ...] = tuple(
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:8080,http://127.0.0.1:8080,http://localhost:5173"
        ).split(",")
        if origin.strip()
    )


settings = Settings()
