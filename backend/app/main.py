from __future__ import annotations

import asyncio
from typing import Annotated

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from app.cache import cache
from app.config import settings
from app.models import (
    ALL_STORES,
    STORE_CATALOG,
    ComparedBasketItem,
    ComparedStoreOffer,
    CompareRequest,
    CompareResponse,
    ScrapeStatus,
    SearchResponse,
    StoreBasketSummary,
    StoreId,
    StoreMeta,
)
from app.scrapers.registry import search_all_stores

app = FastAPI(
    title="Grocery Saver API",
    version="2.0.0",
    description=(
        "Real-time UK supermarket price comparison API supporting "
        "Sainsbury's, Waitrose, Tesco, Lidl, Aldi, and Ocado."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict[str, object]:
    return {
        "status": "ok",
        "stores": list(ALL_STORES),
        "cache": cache.stats(),
    }


@app.get("/api/stores", response_model=list[StoreMeta])
async def list_stores() -> list[StoreMeta]:
    return [STORE_CATALOG[s] for s in ALL_STORES]


@app.get("/api/search", response_model=SearchResponse)
async def search_products(
    q: Annotated[str, Query(min_length=2, max_length=120)],
    stores: Annotated[str | None, Query(description="Comma-separated store IDs")] = None,
    limit: Annotated[int, Query(ge=1, le=20)] = 6,
    refresh: Annotated[bool, Query(description="Bypass cache and fetch fresh prices")] = False,
) -> SearchResponse:
    selected_stores: list[StoreId] = list(ALL_STORES)
    if stores:
        requested = [s.strip().lower() for s in stores.split(",") if s.strip()]
        valid = [s for s in requested if s in STORE_CATALOG]
        if valid:
            selected_stores = valid  # type: ignore[assignment]

    by_store, suggestions = await search_all_stores(
        query=q.strip(),
        stores=selected_stores,
        limit=limit,
        bypass_cache=refresh,
    )
    return SearchResponse(query=q.strip(), stores=by_store, suggestions=suggestions)


@app.post("/api/compare", response_model=CompareResponse)
async def compare_basket(payload: CompareRequest) -> CompareResponse:
    target_stores: list[StoreId] = payload.stores or list(ALL_STORES)

    if not payload.items:
        empty_summaries = {
            s: StoreBasketSummary(
                store=s,
                total=0.0,
                matched_items=0,
                total_items=0,
                complete=True,
                status="live",
            )
            for s in target_stores
        }
        return CompareResponse(
            items=[],
            store_summaries=empty_summaries,
            best_single_store=None,
            split_basket_total=0.0,
            split_basket_matched_items=0,
            potential_savings=0.0,
        )

    # Search all unique item queries concurrently
    unique_queries = list(dict.fromkeys(item.query.strip() for item in payload.items))
    search_tasks = [
        search_all_stores(query=q, stores=target_stores, limit=6) for q in unique_queries
    ]
    search_results = await asyncio.gather(*search_tasks)
    query_to_store_results = {
        q: res[0] for q, res in zip(unique_queries, search_results)
    }

    compared_items: list[ComparedBasketItem] = []
    store_totals: dict[StoreId, float] = {s: 0.0 for s in target_stores}
    store_matched_counts: dict[StoreId, int] = {s: 0 for s in target_stores}
    store_statuses: dict[StoreId, ScrapeStatus] = {s: "live" for s in target_stores}
    split_total = 0.0
    split_matched = 0

    for basket_item in payload.items:
        store_map = query_to_store_results[basket_item.query.strip()]
        offers: dict[StoreId, ComparedStoreOffer] = {}

        cheapest_store: StoreId | None = None
        cheapest_line_total: float | None = None
        cheapest_unit_store: StoreId | None = None
        cheapest_unit_price: float | None = None

        for store_id in target_stores:
            store_res = store_map[store_id]
            # Track worst status per store across basket
            if store_res.status in ("blocked", "error"):
                store_statuses[store_id] = store_res.status
            elif store_res.status == "cached" and store_statuses[store_id] == "live":
                store_statuses[store_id] = "cached"

            products = store_res.products
            selected_id = basket_item.selected_product_ids.get(store_id)
            matched = None
            if selected_id:
                matched = next(
                    (p for p in products if p.store_product_id == selected_id),
                    None,
                )
            if matched is None and products:
                matched = products[0]

            line_total: float | None = None
            if matched is not None:
                unit_eff = matched.effective_price(payload.use_loyalty_prices)
                line_total = round(unit_eff * basket_item.quantity, 2)
                store_totals[store_id] = round(store_totals[store_id] + line_total, 2)
                store_matched_counts[store_id] += 1

                if cheapest_line_total is None or line_total < cheapest_line_total:
                    cheapest_line_total = line_total
                    cheapest_store = store_id

                if matched.unit_price is not None:
                    if cheapest_unit_price is None or matched.unit_price < cheapest_unit_price:
                        cheapest_unit_price = matched.unit_price
                        cheapest_unit_store = store_id

            offers[store_id] = ComparedStoreOffer(
                store=store_id,
                status=store_res.status,
                message=store_res.message,
                matched_product=matched,
                alternatives=products[:6],
                line_total=line_total,
                is_cheapest=False,
            )

        if cheapest_store is not None:
            offers[cheapest_store].is_cheapest = True
            split_total = round(split_total + (cheapest_line_total or 0.0), 2)
            split_matched += 1

        compared_items.append(
            ComparedBasketItem(
                id=basket_item.id,
                query=basket_item.query,
                quantity=basket_item.quantity,
                offers=offers,
                cheapest_store=cheapest_store,
                cheapest_unit_price_store=cheapest_unit_store,
            )
        )

    total_items = len(payload.items)
    summaries: dict[StoreId, StoreBasketSummary] = {}
    for store_id in target_stores:
        matched_cnt = store_matched_counts[store_id]
        summaries[store_id] = StoreBasketSummary(
            store=store_id,
            total=round(store_totals[store_id], 2),
            matched_items=matched_cnt,
            total_items=total_items,
            complete=(matched_cnt == total_items and total_items > 0),
            status=store_statuses[store_id],
        )

    # Best single store: prefer complete baskets first; otherwise highest match count then lowest total
    stores_with_matches = [s for s in target_stores if summaries[s].matched_items > 0]
    best_single_store: StoreId | None = None
    if stores_with_matches:
        best_single_store = min(
            stores_with_matches,
            key=lambda s: (-summaries[s].matched_items, summaries[s].total),
        )

    # Potential savings: compare most expensive vs cheapest among stores with the best coverage
    potential_savings = 0.0
    if best_single_store is not None:
        max_coverage = summaries[best_single_store].matched_items
        comparable = [
            summaries[s].total
            for s in stores_with_matches
            if summaries[s].matched_items == max_coverage
        ]
        if len(comparable) >= 2:
            potential_savings = round(max(comparable) - min(comparable), 2)

    return CompareResponse(
        items=compared_items,
        store_summaries=summaries,
        best_single_store=best_single_store,
        split_basket_total=round(split_total, 2),
        split_basket_matched_items=split_matched,
        potential_savings=potential_savings,
    )


@app.delete("/api/cache")
async def clear_cache() -> dict[str, int]:
    deleted = cache.clear()
    return {"cleared_entries": deleted}


# --- Serve the built frontend (single-port deployment) ---
from pathlib import Path as _Path  # noqa: E402

from fastapi import HTTPException  # noqa: E402
from fastapi.responses import FileResponse  # noqa: E402

_DIST = _Path(__file__).resolve().parent.parent.parent / "dist"


if _DIST.is_dir():

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404)
        candidate = (_DIST / full_path).resolve()
        if full_path and candidate.is_file() and _DIST in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(_DIST / "index.html")
