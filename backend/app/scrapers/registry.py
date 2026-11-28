from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from typing import Iterable, Literal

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

        enriched = [enrich_product_unit_price(p) for p in products]
        ranked = rank_products_for_query(normalized_query, enriched)[:limit]
        result = StoreSearchResult(
            store=store,
            status="live",
            source=source,
            products=ranked,
            fetched_at=now,
        )
        if cache_result and ranked:
            cache_backend.set(store, normalized_query, result)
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
    cache_backend: SQLiteCache = default_cache,
) -> StoreSearchResult:
    normalized_query = strip_store_branding(query)

    if not bypass_cache:
        cached = cache_backend.get(store, normalized_query)
        if cached is not None:
            ranked = rank_products_for_query(normalized_query, cached.products)
            return cached.model_copy(update={"products": ranked[:limit]})

    scraper = SCRAPERS[store]
    result = await scraper.search(normalized_query, limit=limit)

    if result.status == "live" and result.products:
        ranked = rank_products_for_query(normalized_query, result.products)
        result = result.model_copy(update={"products": ranked[:limit]})
        cache_backend.set(store, normalized_query, result)

    return result


async def search_all_stores(
    query: str,
    stores: Iterable[StoreId] | None = None,
    limit: int = 8,
    bypass_cache: bool = False,
    cache_backend: SQLiteCache = default_cache,
) -> tuple[dict[StoreId, StoreSearchResult], list[ScrapedProduct]]:
    target_stores: list[StoreId] = list(stores) if stores is not None else list(ALL_STORES)
    tasks = [
        search_store(
            store=s,
            query=query,
            limit=limit,
            bypass_cache=bypass_cache,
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
