from __future__ import annotations

import logging
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Any

import httpx

import app.config as app_config
from app.models import ScrapedProduct, StoreId, StoreSearchResult
from app.normalizer import enrich_product_unit_price

logger = logging.getLogger(__name__)

DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "en-GB,en;q=0.9",
    "Accept-Encoding": "gzip, deflate",
    "Cache-Control": "no-cache",
}


class BlockedByRetailerError(RuntimeError):
    """Raised when a retailer WAF/rate-limiter returns 403, 429, or an anti-bot challenge."""


class BaseScraper(ABC):
    store_id: StoreId
    use_http2: bool = True
    follow_redirects: bool = True

    def build_client(
        self,
        extra_headers: dict[str, str] | None = None,
        *,
        follow_redirects: bool | None = None,
    ) -> httpx.AsyncClient:
        headers = {**DEFAULT_HEADERS, **(extra_headers or {})}
        return httpx.AsyncClient(
            http2=self.use_http2,
            timeout=app_config.settings.request_timeout_seconds,
            follow_redirects=self.follow_redirects if follow_redirects is None else follow_redirects,
            headers=headers,
            proxy=app_config.settings.proxy_url,
        )

    @staticmethod
    def check_response_status(response: httpx.Response, store_name: str) -> None:
        if response.status_code in (403, 429, 202):
            raise BlockedByRetailerError(
                f"{store_name} returned HTTP {response.status_code} (WAF/bot protection). "
                "Run locally from a UK residential IP or configure SCRAPER_PROXY_URL."
            )
        if response.status_code == 401:
            raise BlockedByRetailerError(
                f"{store_name} requires a valid session token (HTTP 401)."
            )
        response.raise_for_status()

    @abstractmethod
    async def fetch_products(self, query: str, limit: int = 10) -> list[ScrapedProduct]:
        """Fetch raw products from the retailer and return normalized ScrapedProduct items."""

    async def search(self, query: str, limit: int = 10) -> StoreSearchResult:
        now = datetime.now(timezone.utc).isoformat()
        try:
            products = await self.fetch_products(query, limit=limit)
            allow_images = app_config.settings.allow_external_product_images
            enriched = []
            for p in products[:limit]:
                item = enrich_product_unit_price(p)
                if not allow_images:
                    item = item.model_copy(update={"image_url": None})
                enriched.append(item)
            return StoreSearchResult(
                store=self.store_id,
                status="live",
                products=enriched,
                fetched_at=now,
            )
        except BlockedByRetailerError as exc:
            logger.warning("[%s] Blocked: %s", self.store_id, exc)
            return StoreSearchResult(
                store=self.store_id,
                status="blocked",
                message=str(exc),
                products=[],
                fetched_at=now,
            )
        except httpx.TimeoutException:
            msg = (
                f"{self.store_id} request timed out after "
                f"{app_config.settings.request_timeout_seconds:.0f}s."
            )
            logger.warning("[%s] %s", self.store_id, msg)
            return StoreSearchResult(
                store=self.store_id,
                status="error",
                message=msg,
                products=[],
                fetched_at=now,
            )
        except Exception as exc:
            logger.warning("[%s] Unexpected scraper error: %s", self.store_id, type(exc).__name__)
            return StoreSearchResult(
                store=self.store_id,
                status="error",
                message=f"Scraper error: {type(exc).__name__}: {exc}",
                products=[],
                fetched_at=now,
            )


def safe_float(value: Any) -> float | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        cleaned = value.strip().replace("£", "").replace(",", "")
        try:
            return float(cleaned)
        except ValueError:
            return None
    return None
