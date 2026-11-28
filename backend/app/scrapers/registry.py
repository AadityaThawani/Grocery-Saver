from __future__ import annotations

import asyncio
from typing import Iterable

from app.cache import SQLiteCache, cache as default_cache
from app.models import ALL_STORES, ScrapedProduct, StoreId, StoreSearchResult
from app.normalizer import rank_products_for_query, strip_store_branding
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

    # Build merged ranked suggestions across all stores that returned products
    all_products: list[ScrapedProduct] = []
    for store_id in target_stores:
        all_products.extend(by_store[store_id].products[:3])

    merged = rank_products_for_query(query, all_products)[:15]
    return by_store, merged
