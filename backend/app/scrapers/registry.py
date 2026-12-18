from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from typing import Iterable, Literal

import app.config as app_config
from app.cache import SQLiteCache, cache as default_cache
from app.models import ALL_STORES, ScrapedProduct, StoreId, StoreSearchResult
from app.normalizer import (
    enrich_product_unit_price,
    rank_products_for_query,
    strip_store_branding,
)
from app.scrapers.aldi import AldiScraper
from app.scrapers.base import BaseScraper
from app.scrapers.lidl import LidlScraper
from app.scrapers.ocado import OcadoScraper
from app.scrapers.sainsburys import SainsburysScraper
from app.scrapers.tesco import TescoScraper
from app.scrapers.waitrose import WaitroseScraper

SCRAPERS: dict[StoreId, BaseScraper] = {
    "sainsburys": SainsburysScraper(),
    "waitrose": WaitroseScraper(),
    "tesco": TescoScraper(),
    "lidl": LidlScraper(),
    "aldi": AldiScraper(),
    "ocado": OcadoScraper(),
}

_MAX_INFLIGHT_LOCKS = 2000
_INFLIGHT_LOCKS: dict[tuple[StoreId, str], asyncio.Lock] = {}


def _get_inflight_lock(store: StoreId, query_norm: str) -> asyncio.Lock:
    key = (store, query_norm)
    lock = _INFLIGHT_LOCKS.get(key)
    if lock is not None:
        return lock

    if len(_INFLIGHT_LOCKS) >= _MAX_INFLIGHT_LOCKS:
        unlocked = [k for k, lk in _INFLIGHT_LOCKS.items() if not lk.locked()]
        for k in unlocked[: len(_INFLIGHT_LOCKS) // 2 or 1]:
            del _INFLIGHT_LOCKS[k]

    lock = asyncio.Lock()
    _INFLIGHT_LOCKS[key] = lock
    return lock


def parse_raw_store_payload(
    store: StoreId,
    query: str,
    body: str,
    source: Literal["browser_direct", "browser_extension"] = "browser_extension",
    limit: int = 8,
    cache_result: bool = False,
    cache_backend: SQLiteCache = default_cache,
) -> StoreSearchResult:
    """
    Parse raw JSON or HTML fetched directly by the user's browser (from their own IP)
    using the exact same store parsers, unit-price normalizer, and relevance ranker.
    """
    now = datetime.now(timezone.utc).isoformat()
    normalized_query = strip_store_branding(query)

    try:
        if store == "lidl":
            products = LidlScraper.parse_response(json.loads(body))
        elif store == "sainsburys":
            products = SainsburysScraper.parse_response(json.loads(body))
        elif store == "waitrose":
            products = WaitroseScraper.parse_response(json.loads(body))
        elif store == "aldi":
            products = AldiScraper.parse_response(json.loads(body))
        elif store == "tesco":
            products = TescoScraper.parse_html(body)
        elif store == "ocado":
            products = OcadoScraper.parse_html(body)
        else:
            return StoreSearchResult(
                store=store,
                status="error",
                source=source,
                message=f"Unsupported store: {store}",
                products=[],
                fetched_at=now,
            )

        allow_images = app_config.settings.allow_external_product_images
        enriched = []
        for p in products:
            item = enrich_product_unit_price(p)
            if not allow_images:
                item = item.model_copy(update={"image_url": None})
            enriched.append(item)

        ranked = rank_products_for_query(normalized_query, enriched)[:limit]
        ranked = cache_backend.enrich_products(ranked, overwrite_price_from_db=False)
        result = StoreSearchResult(
            store=store,
            status="live",
            source=source,
            products=ranked,
            fetched_at=now,
        )
        if cache_result and ranked:
            cache_backend.set(store, normalized_query, result)
            updated = cache_backend.enrich_products(ranked, overwrite_price_from_db=False)
            result = result.model_copy(update={"products": updated})
        return result
    except json.JSONDecodeError:
        return StoreSearchResult(
            store=store,
            status="blocked",
            source=source,
            message=f"{store} did not return valid JSON (likely an anti-bot or interstitial page).",
            products=[],
            fetched_at=now,
        )
    except Exception as exc:
        return StoreSearchResult(
            store=store,
            status="error",
            source=source,
            message=f"Failed to parse {store} response: {type(exc).__name__}: {exc}",
            products=[],
            fetched_at=now,
        )


async def search_store(
    store: StoreId,
    query: str,
    limit: int = 10,
    bypass_cache: bool = False,
    db_only: bool = False,
    cache_backend: SQLiteCache = default_cache,
) -> StoreSearchResult:
    normalized_query = strip_store_branding(query)
    cache_key = " ".join(normalized_query.strip().lower().split())

    if db_only:
        stored = cache_backend.get(store, normalized_query, allow_stale=True)
        if stored is not None:
            ranked = rank_products_for_query(normalized_query, stored.products)
            return stored.model_copy(update={"products": ranked[:limit]})
        return StoreSearchResult(
            store=store,
            status="cached",
            source="cache",
            message="Not yet stored in shared database.",
            products=[],
        )

    if not bypass_cache:
        cached = cache_backend.get(store, normalized_query, allow_stale=False)
        if cached is not None:
            ranked = rank_products_for_query(normalized_query, cached.products)
            return cached.model_copy(update={"products": ranked[:limit]})

    lock = _get_inflight_lock(store, cache_key)
    async with lock:
        if not bypass_cache:
            cached = cache_backend.get(store, normalized_query, allow_stale=False)
            if cached is not None:
                ranked = rank_products_for_query(normalized_query, cached.products)
                return cached.model_copy(update={"products": ranked[:limit]})

        if not app_config.settings.scraping_enabled or not cache_backend.consume_upstream_quota(
            app_config.settings.max_upstream_calls_per_day
        ):
            stale = cache_backend.get(store, normalized_query, allow_stale=True)
            if stale is not None:
                ranked = rank_products_for_query(normalized_query, stale.products)
                return stale.model_copy(
                    update={
                        "products": ranked[:limit],
                        "message": "Showing last saved price (upstream refresh paused or daily cap reached).",
                    }
                )
            return StoreSearchResult(
                store=store,
                status="blocked",
                source="server",
                message="Upstream refresh paused (kill switch or daily cap reached).",
                products=[],
            )

        scraper = SCRAPERS[store]
        result = await scraper.search(normalized_query, limit=limit)

        if result.status == "live" and result.products:
            ranked = rank_products_for_query(normalized_query, result.products)
            trimmed = result.model_copy(update={"products": ranked[:limit]})
            cache_backend.set(store, normalized_query, trimmed)
            enriched = cache_backend.enrich_products(
                trimmed.products, overwrite_price_from_db=False
            )
            return trimmed.model_copy(update={"products": enriched})

        stale = cache_backend.get(store, normalized_query, allow_stale=True)
        if stale is not None:
            ranked = rank_products_for_query(normalized_query, stale.products)
            reason = result.message or "no live matches"
            return stale.model_copy(
                update={
                    "products": ranked[:limit],
                    "message": f"Showing last saved price ({reason})",
                }
            )
        return result


async def search_all_stores(
    query: str,
    stores: Iterable[StoreId] | None = None,
    limit: int = 8,
    bypass_cache: bool = False,
    db_only: bool = False,
    cache_backend: SQLiteCache = default_cache,
) -> tuple[dict[StoreId, StoreSearchResult], list[ScrapedProduct]]:
    target_stores: list[StoreId] = list(stores) if stores is not None else list(ALL_STORES)
    tasks = [
        search_store(
            store=s,
            query=query,
            limit=limit,
            bypass_cache=bypass_cache,
            db_only=db_only,
            cache_backend=cache_backend,
        )
        for s in target_stores
    ]
    results_list = await asyncio.gather(*tasks)
    by_store: dict[StoreId, StoreSearchResult] = {
        res.store: res for res in results_list
    }

    all_products: list[ScrapedProduct] = []
    for store_id in target_stores:
        all_products.extend(by_store[store_id].products[:3])

    merged = rank_products_for_query(query, all_products)[:15]
    return by_store, merged
