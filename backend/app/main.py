from __future__ import annotations

import asyncio
import logging
from pathlib import Path
from typing import Annotated, Any

import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

import app.config as app_config
from app.cache import cache
from app.models import (
    ALL_STORES,
    STORE_CATALOG,
    CastVoteResponse,
    ComparedBasketItem,
    ComparedStoreOffer,
    CompareRequest,
    CompareResponse,
    ContactSubmissionRequest,
    ContactSubmissionResponse,
    FeatureVotesResponse,
    FetchSource,
    ParseRawRequest,
    PrivacyRequestCreate,
    PrivacyRequestResponse,
    ScrapeStatus,
    SearchResponse,
    SelfServicePrivacyRequest,
    SelfServicePrivacyResponse,
    StoreBasketSummary,
    StoreId,
    StoreMeta,
    StoreSearchResult,
)
from app.scrapers.registry import parse_raw_store_payload, search_all_stores
from app.security import (
    SecurityHeadersMiddleware,
    SlidingWindowRateLimiter,
    extract_client_ip,
    is_valid_email,
    sanitize_text,
    verify_admin_token,
)

logger = logging.getLogger(__name__)

app = FastAPI(
    title="Grocery Saver API",
    version="2.2.0",
    description=(
        "UK supermarket price comparison API (TerreneTech) supporting "
        "Sainsbury's, Waitrose, Tesco, Lidl, Aldi, and Ocado with a shared "
        "SQLite price database, runaway-bill safeguards, and UK GDPR/PECR routes."
    ),
)

app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(app_config.settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

rate_limiter = SlidingWindowRateLimiter()


def _enforce_rate_limit(
    request: Request,
    bucket: str,
    limit: int,
    window_seconds: int,
) -> None:
    client_ip = extract_client_ip(request)
    allowed, retry_after = rate_limiter.check(bucket, client_ip, limit, window_seconds)
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail="Too many requests. Please wait before trying again.",
            headers={"Retry-After": str(retry_after)},
        )


def _require_admin(request: Request) -> None:
    if not verify_admin_token(request.headers.get("X-Admin-Token")):
        raise HTTPException(status_code=403, detail="Admin token required")


@app.get("/api/health")
async def health() -> dict[str, object]:
    return {
        "status": "ok",
        "stores": list(ALL_STORES),
        "scraping_enabled": app_config.settings.scraping_enabled,
        "refresh_cooldown_seconds": app_config.settings.refresh_cooldown_seconds,
        "cache": cache.stats(),
    }


@app.get("/api/stores", response_model=list[StoreMeta])
async def list_stores() -> list[StoreMeta]:
    return [STORE_CATALOG[s] for s in ALL_STORES]


@app.get("/api/search", response_model=SearchResponse)
async def search_products(
    request: Request,
    q: Annotated[str, Query(min_length=2, max_length=120)],
    stores: Annotated[str | None, Query(description="Comma-separated store IDs")] = None,
    limit: Annotated[int, Query(ge=1, le=20)] = 6,
    refresh: Annotated[bool, Query(description="Bypass cache (requires X-Admin-Token)")] = False,
) -> SearchResponse:
    _enforce_rate_limit(request, "api", app_config.settings.rate_limit_api_per_min, 60)

    clean_query = sanitize_text(q)
    if len(clean_query) < 2:
        raise HTTPException(status_code=422, detail="Search query must be at least 2 characters.")

    selected_stores: list[StoreId] = list(ALL_STORES)
    if stores:
        requested = [s.strip().lower() for s in stores.split(",") if s.strip()]
        valid = [s for s in requested if s in STORE_CATALOG]
        if valid:
            selected_stores = valid  # type: ignore[assignment]

    allow_refresh = bool(refresh and verify_admin_token(request.headers.get("X-Admin-Token")))

    by_store, suggestions = await search_all_stores(
        query=clean_query,
        stores=selected_stores,
        limit=limit,
        bypass_cache=allow_refresh,
    )
    return SearchResponse(query=clean_query, stores=by_store, suggestions=suggestions)


@app.post("/api/parse-raw", response_model=StoreSearchResult)
async def parse_raw_payload(request: Request, payload: ParseRawRequest) -> StoreSearchResult:
    """Parse raw JSON/HTML fetched directly from the user's browser IP (never writes to shared cache)."""
    _enforce_rate_limit(request, "api", app_config.settings.rate_limit_api_per_min, 60)
    clean_query = sanitize_text(payload.query)
    if not clean_query:
        raise HTTPException(status_code=422, detail="Query cannot be empty.")

    return parse_raw_store_payload(
        store=payload.store,
        query=clean_query,
        body=payload.body,
        source=payload.source,
        limit=payload.limit,
        cache_result=False,
    )


@app.post("/api/compare", response_model=CompareResponse)
async def compare_basket(request: Request, payload: CompareRequest) -> CompareResponse:
    _enforce_rate_limit(request, "api", app_config.settings.rate_limit_api_per_min, 60)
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
                source="server",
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

    allow_images = app_config.settings.allow_external_product_images
    client_lookup: dict[str, dict[StoreId, StoreSearchResult]] = {}
    for raw_k, store_dict in payload.client_store_results.items():
        clean_k = sanitize_text(raw_k).lower()
        normalized_dict: dict[StoreId, StoreSearchResult] = {}
        for sid, sres in store_dict.items():
            products = sres.products
            if not allow_images:
                products = [p.model_copy(update={"image_url": None}) for p in products]
            products = cache.enrich_products(products, overwrite_price_from_db=False)
            normalized_dict[sid] = sres.model_copy(update={"products": products})
        client_lookup[clean_k] = normalized_dict

    unique_queries = list(
        dict.fromkeys(sanitize_text(item.query) for item in payload.items if sanitize_text(item.query))
    )
    query_to_store_results: dict[str, dict[StoreId, StoreSearchResult]] = {}

    backend_tasks: list[tuple[str, asyncio.Task[tuple[dict[StoreId, StoreSearchResult], list[Any]]]]] = []
    for q in unique_queries:
        supplied = client_lookup.get(q.lower(), {})
        query_to_store_results[q] = dict(supplied)
        missing_stores = [s for s in target_stores if s not in supplied]
        if missing_stores:
            task = asyncio.create_task(
                search_all_stores(
                    query=q,
                    stores=missing_stores,
                    limit=6,
                    db_only=payload.db_only,
                )
            )
            backend_tasks.append((q, task))

    if backend_tasks:
        results = await asyncio.gather(*(t for _, t in backend_tasks))
        for (q, _), (store_map, _) in zip(backend_tasks, results):
            query_to_store_results[q].update(store_map)

    compared_items: list[ComparedBasketItem] = []
    store_totals: dict[StoreId, float] = {s: 0.0 for s in target_stores}
    store_matched_counts: dict[StoreId, int] = {s: 0 for s in target_stores}
    store_statuses: dict[StoreId, ScrapeStatus] = {s: "live" for s in target_stores}
    store_sources: dict[StoreId, FetchSource] = {s: "server" for s in target_stores}
    split_total = 0.0
    split_matched = 0

    for basket_item in payload.items:
        clean_item_query = sanitize_text(basket_item.query)
        store_map = query_to_store_results.get(clean_item_query, {})
        offers: dict[StoreId, ComparedStoreOffer] = {}

        cheapest_store: StoreId | None = None
        cheapest_line_total: float | None = None
        cheapest_unit_store: StoreId | None = None
        cheapest_unit_price: float | None = None

        for store_id in target_stores:
            store_res = store_map.get(store_id) or StoreSearchResult(
                store=store_id,
                status="error",
                source="server",
                message="No store result available.",
                products=[],
            )
            if store_res.status in ("blocked", "error"):
                store_statuses[store_id] = store_res.status
            elif store_res.status == "cached" and store_statuses[store_id] == "live":
                store_statuses[store_id] = "cached"

            if store_res.source in ("browser_extension", "browser_direct"):
                store_sources[store_id] = store_res.source
            elif store_res.source == "cache" and store_sources[store_id] == "server":
                store_sources[store_id] = "cache"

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
            previous_line_total: float | None = None
            offer_price_change: float | None = None
            price_changed_at: str | None = None
            if matched is not None:
                unit_eff = matched.effective_price(payload.use_loyalty_prices)
                line_total = round(unit_eff * basket_item.quantity, 2)
                if matched.previous_price is not None:
                    previous_line_total = round(matched.previous_price * basket_item.quantity, 2)
                if matched.price_change is not None:
                    offer_price_change = round(matched.price_change * basket_item.quantity, 2)
                price_changed_at = matched.price_changed_at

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
                source=store_res.source,
                message=store_res.message,
                matched_product=matched,
                alternatives=products[:6],
                line_total=line_total,
                previous_line_total=previous_line_total,
                price_change=offer_price_change,
                price_changed_at=price_changed_at,
                is_cheapest=False,
            )

        if cheapest_store is not None:
            offers[cheapest_store].is_cheapest = True
            split_total = round(split_total + (cheapest_line_total or 0.0), 2)
            split_matched += 1

        compared_items.append(
            ComparedBasketItem(
                id=basket_item.id,
                query=clean_item_query or basket_item.query,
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
            source=store_sources[store_id],
        )

    stores_with_matches = [s for s in target_stores if summaries[s].matched_items > 0]
    best_single_store: StoreId | None = None
    if stores_with_matches:
        best_single_store = min(
            stores_with_matches,
            key=lambda s: (-summaries[s].matched_items, summaries[s].total),
        )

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
async def clear_cache(request: Request) -> dict[str, int]:
    _require_admin(request)
    deleted = cache.clear()
    return {"cleared_entries": deleted}


@app.post("/api/contact", response_model=ContactSubmissionResponse)
async def submit_contact(
    request: Request,
    payload: ContactSubmissionRequest,
) -> ContactSubmissionResponse:
    _enforce_rate_limit(request, "forms", app_config.settings.rate_limit_forms_per_hour, 3600)

    if not payload.consent_given:
        raise HTTPException(
            status_code=422,
            detail="Explicit consent is required so TerreneTech can process and reply to your enquiry.",
        )
    if not payload.is_13_or_older and not payload.guardian_confirmed:
        raise HTTPException(
            status_code=422,
            detail="Parent or guardian confirmation is required if you are under 13.",
        )

    name = sanitize_text(payload.name)
    reply_email = sanitize_text(payload.reply_email).lower()
    message = sanitize_text(payload.message)

    if not name:
        raise HTTPException(status_code=422, detail="Please enter your name.")
    if not is_valid_email(reply_email):
        raise HTTPException(status_code=422, detail="Please enter a valid reply email address.")
    if len(message) < 10:
        raise HTTPException(status_code=422, detail="Message must be at least 10 characters.")

    reference_id, created_at = cache.save_contact_message(
        name=name,
        reply_email=reply_email,
        category=payload.category,
        message=message,
        is_13_or_older=payload.is_13_or_older,
        guardian_confirmed=payload.guardian_confirmed,
        consent_given=payload.consent_given,
    )

    webhook_url = app_config.settings.contact_forward_webhook
    if webhook_url:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                await client.post(
                    webhook_url,
                    json={
                        "reference_id": reference_id,
                        "category": payload.category,
                        "created_at": created_at,
                    },
                )
        except Exception as exc:
            logger.warning("Contact webhook forward failed: %s", type(exc).__name__)

    return ContactSubmissionResponse(
        reference_id=reference_id,
        status="received",
        created_at=created_at,
    )


@app.post("/api/privacy-request", response_model=PrivacyRequestResponse)
async def submit_privacy_request(
    request: Request,
    payload: PrivacyRequestCreate,
) -> PrivacyRequestResponse:
    _enforce_rate_limit(request, "forms", app_config.settings.rate_limit_forms_per_hour, 3600)

    if not payload.consent_given:
        raise HTTPException(
            status_code=422,
            detail="Explicit consent is required to log and process your privacy request.",
        )
    if not payload.is_13_or_older and not payload.guardian_confirmed:
        raise HTTPException(
            status_code=422,
            detail="Parent or guardian confirmation is required if you are under 13.",
        )

    reply_email = sanitize_text(payload.reply_email).lower()
    details = sanitize_text(payload.details)
    if not is_valid_email(reply_email):
        raise HTTPException(status_code=422, detail="Please enter a valid reply email address.")

    reference_id, created_at = cache.save_privacy_request(
        request_type=payload.request_type,
        reply_email=reply_email,
        details=details,
        is_13_or_older=payload.is_13_or_older,
        guardian_confirmed=payload.guardian_confirmed,
        consent_given=payload.consent_given,
    )

    return PrivacyRequestResponse(
        reference_id=reference_id,
        request_type=payload.request_type,
        status="received",
        created_at=created_at,
        message=(
            "Your UK GDPR request has been logged. We respond within 1 calendar month, "
            "or you can use Self-Service Export/Delete with your reference ID and email."
        ),
    )


@app.post("/api/privacy-request/self-service", response_model=SelfServicePrivacyResponse)
async def self_service_privacy_action(
    request: Request,
    payload: SelfServicePrivacyRequest,
) -> SelfServicePrivacyResponse:
    _enforce_rate_limit(request, "privacy_self_service", 10, 3600)

    reference_id = sanitize_text(payload.reference_id)
    reply_email = sanitize_text(payload.reply_email).lower()
    if not is_valid_email(reply_email):
        raise HTTPException(status_code=422, detail="Please enter a valid email address.")

    if payload.action == "export":
        exported = cache.self_service_export(reference_id, reply_email)
        if exported is None:
            raise HTTPException(
                status_code=404,
                detail="No matching record found for that reference ID and email.",
            )
        return SelfServicePrivacyResponse(
            action="export",
            reference_id=reference_id,
            records_deleted=0,
            exported_data=exported,
        )

    deleted = cache.self_service_delete(reference_id, reply_email)
    if deleted == 0:
        raise HTTPException(
            status_code=404,
            detail="No matching record found for that reference ID and email.",
        )
    return SelfServicePrivacyResponse(
        action="delete",
        reference_id=reference_id,
        records_deleted=deleted,
        exported_data=None,
    )


@app.get("/api/admin/inbox")
async def get_admin_inbox(
    request: Request,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> dict[str, list[dict[str, Any]]]:
    _require_admin(request)
    return cache.list_inbox(limit=limit)


@app.get("/api/votes", response_model=FeatureVotesResponse)
async def get_feature_votes() -> FeatureVotesResponse:
    return FeatureVotesResponse(items=cache.list_feature_votes())


@app.post("/api/votes/{feature_id}", response_model=CastVoteResponse)
async def cast_feature_vote(request: Request, feature_id: str) -> CastVoteResponse:
    _enforce_rate_limit(
        request,
        "votes",
        app_config.settings.rate_limit_votes_per_hour,
        3600,
    )
    clean_id = sanitize_text(feature_id)
    updated_votes = cache.increment_feature_vote(clean_id)
    if updated_votes is None:
        raise HTTPException(status_code=404, detail="Unknown roadmap feature.")
    return CastVoteResponse(id=clean_id, votes=updated_votes, status="ok")


# --- Serve the built frontend (single-port deployment) ---
_DIST = Path(__file__).resolve().parent.parent.parent / "dist"


if _DIST.is_dir():

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404)
        candidate = (_DIST / full_path).resolve()
        if full_path and candidate.is_file() and _DIST in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(_DIST / "index.html")
