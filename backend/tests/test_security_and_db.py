import asyncio
import contextlib
import json
from dataclasses import replace
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

import app.config as app_config
from app.cache import cache
from app.main import app
from app.models import ScrapedProduct, StoreSearchResult
from app.scrapers.lidl import LidlScraper
from app.scrapers.registry import SCRAPERS, search_store

client = TestClient(app)


def test_shared_db_tracks_price_changes_and_db_only_compare():
    first = StoreSearchResult(
        store="lidl",
        status="live",
        source="server",
        products=[
            ScrapedProduct(
                store="lidl",
                store_product_id="lidl-milk-1",
                name="Lidl British Whole Milk 2.27L",
                price=1.50,
                product_url="https://www.lidl.co.uk/p/lidl-milk-1",
            )
        ],
    )
    cache.set("lidl", "whole milk", first)
    assert cache.stats()["price_changes_recorded"] == 0

    second = StoreSearchResult(
        store="lidl",
        status="live",
        source="server",
        products=[
            ScrapedProduct(
                store="lidl",
                store_product_id="lidl-milk-1",
                name="Lidl British Whole Milk 2.27L",
                price=1.20,
                product_url="https://www.lidl.co.uk/p/lidl-milk-1",
            )
        ],
    )
    cache.set("lidl", "whole milk", second)
    assert cache.stats()["price_changes_recorded"] == 1

    stored = cache.get("lidl", "whole milk")
    assert stored is not None
    assert stored.products[0].price == 1.20
    assert stored.products[0].previous_price == 1.50
    assert stored.products[0].price_change == -0.30
    assert stored.products[0].price_changed_at is not None

    # db_only=True must make ZERO upstream calls while surfacing DB price changes
    with patch.object(
        SCRAPERS["lidl"],
        "search",
        new=AsyncMock(side_effect=AssertionError("Upstream scraper should not be called")),
    ):
        resp = client.post(
            "/api/compare",
            json={
                "items": [{"id": "item-1", "query": "whole milk", "quantity": 2}],
                "stores": ["lidl"],
                "use_loyalty_prices": True,
                "db_only": True,
            },
        )
        assert resp.status_code == 200
        offer = resp.json()["items"][0]["offers"]["lidl"]
        assert offer["line_total"] == 2.40
        assert offer["previous_line_total"] == 3.00
        assert offer["price_change"] == -0.60
        assert offer["price_changed_at"] is not None


@pytest.mark.asyncio
async def test_single_flight_deduplication_calls_scraper_once():
    call_count = 0

    async def slow_search(query: str, limit: int = 10) -> StoreSearchResult:
        nonlocal call_count
        call_count += 1
        await asyncio.sleep(0.05)
        return StoreSearchResult(
            store="lidl",
            status="live",
            source="server",
            products=[
                ScrapedProduct(
                    store="lidl",
                    store_product_id="l-1",
                    name=f"Lidl {query}",
                    price=1.40,
                    product_url="https://www.lidl.co.uk/p/l-1",
                )
            ],
        )

    with patch.object(SCRAPERS["lidl"], "search", side_effect=slow_search):
        results = await asyncio.gather(
            *[search_store("lidl", "cheddar", cache_backend=cache) for _ in range(5)]
        )
        assert call_count == 1
        assert all(len(r.products) == 1 for r in results)


@pytest.mark.asyncio
async def test_kill_switch_and_daily_quota_with_stale_fallback(
    monkeypatch: pytest.MonkeyPatch,
):
    # Seed DB then expire search_cache manually so stale fallback exists
    seeded = StoreSearchResult(
        store="lidl",
        status="live",
        source="server",
        products=[
            ScrapedProduct(
                store="lidl",
                store_product_id="l-eggs",
                name="Free Range Eggs 12 Pack",
                price=2.40,
                product_url="https://www.lidl.co.uk/p/l-eggs",
            )
        ],
    )
    cache.set("lidl", "eggs", seeded)
    with contextlib.closing(cache._connect()) as conn:
        with conn:
            conn.execute("UPDATE search_cache SET expires_at = 0 WHERE store = 'lidl'")

    # 1) Kill switch disabled: must not call scraper; returns stale DB item for "eggs"
    monkeypatch.setattr(
        app_config,
        "settings",
        replace(app_config.settings, scraping_enabled=False),
    )
    mock_search = AsyncMock(side_effect=AssertionError("Kill switch should block upstream"))
    with patch.object(SCRAPERS["lidl"], "search", new=mock_search):
        stale_res = await search_store("lidl", "eggs", cache_backend=cache)
        assert stale_res.status == "cached"
        assert len(stale_res.products) == 1
        assert stale_res.products[0].price == 2.40

        blocked_res = await search_store("lidl", "uncached-item", cache_backend=cache)
        assert blocked_res.status == "blocked"
        assert blocked_res.products == []

    # 2) Daily cap = 1: first uncached call allowed, second blocked
    monkeypatch.setattr(
        app_config,
        "settings",
        replace(app_config.settings, scraping_enabled=True, max_upstream_calls_per_day=1),
    )
    live_mock = AsyncMock(
        return_value=StoreSearchResult(
            store="lidl",
            status="live",
            products=[
                ScrapedProduct(
                    store="lidl",
                    store_product_id="l-bread",
                    name="Soft White Bread",
                    price=0.95,
                    product_url="https://www.lidl.co.uk/p/l-bread",
                )
            ],
        )
    )
    with patch.object(SCRAPERS["lidl"], "search", new=live_mock):
        first_uncached = await search_store("lidl", "bread", cache_backend=cache)
        assert first_uncached.status == "live"
        assert live_mock.await_count == 1

        second_uncached = await search_store("lidl", "pasta", cache_backend=cache)
        assert second_uncached.status == "blocked"
        assert live_mock.await_count == 1


@pytest.mark.asyncio
async def test_rule11_strips_external_product_images():
    scraper = LidlScraper()
    fake_prod = ScrapedProduct(
        store="lidl",
        store_product_id="img-1",
        name="Lidl Butter 250g",
        price=1.79,
        image_url="https://imgproxy-retcat.assets.schwarz/butter.jpg",
        product_url="https://www.lidl.co.uk/p/img-1",
    )
    with patch.object(scraper, "fetch_products", new=AsyncMock(return_value=[fake_prod])):
        res = await scraper.search("butter")
        assert res.status == "live"
        assert res.products[0].image_url is None

    raw_lidl = json.dumps(
        {
            "items": [
                {
                    "code": "1001",
                    "gridbox": {
                        "data": {
                            "productId": 1001,
                            "fullTitle": "Lidl Butter 250g",
                            "price": {"price": 1.79},
                            "canonicalPath": "/p/butter/p1001",
                            "image": "https://imgproxy-retcat.assets.schwarz/butter.jpg",
                        }
                    },
                }
            ]
        }
    )
    resp = client.post(
        "/api/parse-raw",
        json={
            "store": "lidl",
            "query": "butter",
            "body": raw_lidl,
            "source": "browser_direct",
        },
    )
    assert resp.status_code == 200
    assert resp.json()["products"][0]["image_url"] is None


def test_admin_guards_on_cache_delete_and_refresh_bypass():
    cache.set(
        "lidl",
        "milk",
        StoreSearchResult(
            store="lidl",
            status="live",
            products=[
                ScrapedProduct(
                    store="lidl",
                    store_product_id="m1",
                    name="British Milk 2L",
                    price=1.45,
                    product_url="https://www.lidl.co.uk/p/m1",
                )
            ],
        ),
    )

    # Unauthenticated DELETE /api/cache -> 403
    assert client.delete("/api/cache").status_code == 403
    assert client.delete("/api/cache", headers={"X-Admin-Token": "wrong"}).status_code == 403

    # Unauthenticated ?refresh=true must NOT bypass cache
    mock_lidl = AsyncMock(
        return_value=StoreSearchResult(
            store="lidl",
            status="live",
            products=[
                ScrapedProduct(
                    store="lidl",
                    store_product_id="m1",
                    name="British Milk 2L",
                    price=1.99,
                    product_url="https://www.lidl.co.uk/p/m1",
                )
            ],
        )
    )
    with patch.object(SCRAPERS["lidl"], "search", new=mock_lidl):
        unauth_resp = client.get("/api/search?q=milk&stores=lidl&refresh=true")
        assert unauth_resp.status_code == 200
        assert unauth_resp.json()["stores"]["lidl"]["status"] == "cached"
        mock_lidl.assert_not_awaited()

        # Authenticated ?refresh=true DOES refresh
        auth_resp = client.get(
            "/api/search?q=milk&stores=lidl&refresh=true",
            headers={"X-Admin-Token": "test-admin-token-123"},
        )
        assert auth_resp.status_code == 200
        assert auth_resp.json()["stores"]["lidl"]["status"] == "live"
        mock_lidl.assert_awaited_once()

    # Authenticated DELETE /api/cache -> 200
    del_resp = client.delete(
        "/api/cache",
        headers={"X-Admin-Token": "test-admin-token-123"},
    )
    assert del_resp.status_code == 200
    assert del_resp.json()["cleared_entries"] >= 1


def test_compare_rejects_more_than_30_items():
    items = [
        {"id": f"id-{i}", "query": f"item {i}", "quantity": 1}
        for i in range(31)
    ]
    resp = client.post("/api/compare", json={"items": items, "stores": ["lidl"]})
    assert resp.status_code == 422


def test_rate_limiter_enforces_429_and_retry_after(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(
        app_config,
        "settings",
        replace(app_config.settings, rate_limit_api_per_min=2),
    )
    r1 = client.post("/api/compare", json={"items": [], "stores": ["lidl"]})
    r2 = client.post("/api/compare", json={"items": [], "stores": ["lidl"]})
    r3 = client.post("/api/compare", json={"items": [], "stores": ["lidl"]})
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r3.status_code == 429
    assert int(r3.headers["Retry-After"]) >= 1


def test_security_headers_present_on_health():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    headers = {k.lower(): v for k, v in resp.headers.items()}
    assert headers["x-content-type-options"] == "nosniff"
    assert headers["x-frame-options"] == "DENY"
    assert headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "max-age=31536000" in headers["strict-transport-security"]
    csp = headers["content-security-policy"]
    assert "default-src 'self'" in csp
    assert "script-src 'self' 'wasm-unsafe-eval'" in csp
    assert "worker-src 'self' blob:" in csp
    assert "img-src 'self' data: blob:" in csp
    assert "https://generativelanguage.googleapis.com" in csp
    assert "camera=(self)" in headers["permissions-policy"]


def test_contact_and_uk_gdpr_sar_self_service_flow():
    # Rejects missing consent
    no_consent = client.post(
        "/api/contact",
        json={
            "name": "Alex Smith",
            "reply_email": "alex@example.co.uk",
            "category": "general",
            "message": "Question about Lidl prices shown today.",
            "consent_given": False,
            "is_13_or_older": True,
        },
    )
    assert no_consent.status_code == 422

    # Rejects under-13 without guardian confirmation
    under_13 = client.post(
        "/api/contact",
        json={
            "name": "Young Shopper",
            "reply_email": "parent@example.co.uk",
            "category": "general",
            "message": "Question about saving grocery baskets.",
            "consent_given": True,
            "is_13_or_older": False,
            "guardian_confirmed": False,
        },
    )
    assert under_13.status_code == 422

    # Accepts valid contact message
    ok_contact = client.post(
        "/api/contact",
        json={
            "name": "Alex Smith",
            "reply_email": "alex@example.co.uk",
            "category": "price_issue",
            "message": "Lidl milk price looks outdated for my area.",
            "consent_given": True,
            "is_13_or_older": True,
        },
    )
    assert ok_contact.status_code == 200
    contact_ref = ok_contact.json()["reference_id"]
    assert contact_ref.startswith("TT-")

    # Accepts valid privacy request
    ok_privacy = client.post(
        "/api/privacy-request",
        json={
            "request_type": "access",
            "reply_email": "alex@example.co.uk",
            "details": "Please send any records associated with my email.",
            "consent_given": True,
            "is_13_or_older": True,
        },
    )
    assert ok_privacy.status_code == 200
    privacy_ref = ok_privacy.json()["reference_id"]
    assert privacy_ref.startswith("PR-")

    # Admin inbox requires token and hides email_hash
    assert client.get("/api/admin/inbox").status_code == 403
    inbox = client.get(
        "/api/admin/inbox",
        headers={"X-Admin-Token": "test-admin-token-123"},
    )
    assert inbox.status_code == 200
    assert len(inbox.json()["contact_messages"]) == 1
    assert "email_hash" not in inbox.json()["contact_messages"][0]

    # Self-service export rejects mismatched email (prevents IDOR)
    wrong_email = client.post(
        "/api/privacy-request/self-service",
        json={
            "action": "export",
            "reference_id": contact_ref,
            "reply_email": "attacker@example.co.uk",
        },
    )
    assert wrong_email.status_code == 404

    # Self-service export succeeds with matching reference_id + email
    exported = client.post(
        "/api/privacy-request/self-service",
        json={
            "action": "export",
            "reference_id": contact_ref,
            "reply_email": "ALEX@example.co.uk",
        },
    )
    assert exported.status_code == 200
    assert exported.json()["exported_data"]["record_type"] == "contact_message"
    assert exported.json()["exported_data"]["name"] == "Alex Smith"

    # Self-service delete permanently removes record
    deleted = client.post(
        "/api/privacy-request/self-service",
        json={
            "action": "delete",
            "reference_id": contact_ref,
            "reply_email": "alex@example.co.uk",
        },
    )
    assert deleted.status_code == 200
    assert deleted.json()["records_deleted"] == 1

    # Subsequent export returns 404
    after_del = client.post(
        "/api/privacy-request/self-service",
        json={
            "action": "export",
            "reference_id": contact_ref,
            "reply_email": "alex@example.co.uk",
        },
    )
    assert after_del.status_code == 404
