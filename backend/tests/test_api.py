import json
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.main import app
from app.models import ScrapedProduct, StoreSearchResult

client = TestClient(app)


def test_health_and_stores():
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["scraping_enabled"] is True
    assert body["refresh_cooldown_seconds"] >= 300

    stores = client.get("/api/stores")
    assert stores.status_code == 200
    ids = [s["id"] for s in stores.json()]
    assert ids == ["sainsburys", "waitrose", "tesco", "lidl", "aldi", "ocado"]


def test_compare_basket_handles_missing_and_loyalty_prices():
    fake_results = {
        "sainsburys": StoreSearchResult(
            store="sainsburys",
            status="live",
            products=[
                ScrapedProduct(
                    store="sainsburys",
                    store_product_id="s1",
                    name="Sainsbury's Milk 2L",
                    price=1.50,
                    loyalty_price=1.20,
                    loyalty_label="Nectar",
                    product_url="https://www.sainsburys.co.uk/p/s1",
                )
            ],
        ),
        "waitrose": StoreSearchResult(
            store="waitrose",
            status="blocked",
            message="Blocked by WAF",
            products=[],
        ),
        "tesco": StoreSearchResult(
            store="tesco",
            status="live",
            products=[
                ScrapedProduct(
                    store="tesco",
                    store_product_id="t1",
                    name="Tesco Milk 2L",
                    price=1.45,
                    product_url="https://www.tesco.com/p/t1",
                )
            ],
        ),
    }

    with patch(
        "app.main.search_all_stores",
        new=AsyncMock(return_value=(fake_results, [])),
    ):
        resp = client.post(
            "/api/compare",
            json={
                "items": [{"id": "item-1", "query": "milk", "quantity": 2}],
                "stores": ["sainsburys", "waitrose", "tesco"],
                "use_loyalty_prices": True,
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["items"][0]["cheapest_store"] == "sainsburys"
        assert body["items"][0]["offers"]["sainsburys"]["line_total"] == 2.40
        assert body["store_summaries"]["waitrose"]["matched_items"] == 0
        assert body["best_single_store"] == "sainsburys"
        assert body["potential_savings"] == 0.50


def test_parse_raw_endpoint_for_user_ip_payload():
    raw_aldi = json.dumps(
        {
            "data": [
                {
                    "sku": "4088600999",
                    "name": "Cowbelle Semi Skimmed Milk",
                    "brandName": "Cowbelle",
                    "sellingSize": "2.27L",
                    "urlSlugText": "cowbelle-milk",
                    "price": {"amount": 145, "comparisonDisplay": "£0.64/L"},
                    "assets": [{"url": "https://cdn.aldi.example/img.jpg"}],
                }
            ]
        }
    )
    resp = client.post(
        "/api/parse-raw",
        json={
            "store": "aldi",
            "query": "semi skimmed milk",
            "body": raw_aldi,
            "source": "browser_extension",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "live"
    assert body["source"] == "browser_extension"
    assert len(body["products"]) == 1
    assert body["products"][0]["price"] == 1.45
    assert body["products"][0]["unit_price"] == 0.64
    assert body["products"][0]["image_url"] is None


def test_parse_raw_handles_interstitial_html_gracefully():
    resp = client.post(
        "/api/parse-raw",
        json={
            "store": "sainsburys",
            "query": "milk",
            "body": "<html><title>Access Denied</title></html>",
            "source": "browser_extension",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "blocked"
    assert body["products"] == []


def test_compare_uses_client_store_results_without_hitting_backend():
    client_result = {
        "milk": {
            "sainsburys": {
                "store": "sainsburys",
                "status": "live",
                "source": "browser_extension",
                "products": [
                    {
                        "store": "sainsburys",
                        "store_product_id": "s-user-ip",
                        "name": "Sainsbury's Semi Skimmed Milk 2L",
                        "price": 1.35,
                        "product_url": "https://www.sainsburys.co.uk/p/s-user-ip",
                    }
                ],
            },
            "lidl": {
                "store": "lidl",
                "status": "live",
                "source": "browser_direct",
                "products": [
                    {
                        "store": "lidl",
                        "store_product_id": "l-user-ip",
                        "name": "Lidl Semi Skimmed Milk 2L",
                        "price": 1.30,
                        "product_url": "https://www.lidl.co.uk/p/l-user-ip",
                    }
                ],
            },
        }
    }

    mock_backend = AsyncMock()
    with patch("app.main.search_all_stores", new=mock_backend):
        resp = client.post(
            "/api/compare",
            json={
                "items": [{"id": "1", "query": "milk", "quantity": 1}],
                "stores": ["sainsburys", "lidl"],
                "use_loyalty_prices": True,
                "client_store_results": client_result,
            },
        )
        assert resp.status_code == 200
        mock_backend.assert_not_awaited()
        body = resp.json()
        assert body["best_single_store"] == "lidl"
        assert body["store_summaries"]["lidl"]["source"] == "browser_direct"
        assert body["store_summaries"]["sainsburys"]["source"] == "browser_extension"


def test_votes_list_increment_sorting_and_404():
    initial = client.get("/api/votes")
    assert initial.status_code == 200
    items = initial.json()["items"]
    assert len(items) == 7
    assert items[0]["id"] == "tier2-auto-trolley"
    assert all(item["votes"] == 0 for item in items)

    # Cast votes on two features
    v1 = client.post("/api/votes/price-drop-alerts")
    assert v1.status_code == 200
    assert v1.json() == {"id": "price-drop-alerts", "votes": 1, "status": "ok"}

    v2 = client.post("/api/votes/price-drop-alerts")
    assert v2.status_code == 200
    assert v2.json() == {"id": "price-drop-alerts", "votes": 2, "status": "ok"}

    v3 = client.post("/api/votes/tier2-auto-trolley")
    assert v3.status_code == 200
    assert v3.json() == {"id": "tier2-auto-trolley", "votes": 1, "status": "ok"}

    # Verify persisted counts and descending sort with stable tie order
    after = client.get("/api/votes")
    assert after.status_code == 200
    after_items = after.json()["items"]
    assert after_items[0]["id"] == "price-drop-alerts"
    assert after_items[0]["votes"] == 2
    assert after_items[1]["id"] == "tier2-auto-trolley"
    assert after_items[1]["votes"] == 1
    assert after_items[2]["id"] == "more-supermarkets"
    assert after_items[2]["votes"] == 0

    # Unknown feature returns 404 without echoing arbitrary path input
    missing = client.post("/api/votes/nonexistent-feature")
    assert missing.status_code == 404
    assert missing.json()["detail"] == "Unknown roadmap feature."


def test_votes_rate_limit_enforced(monkeypatch):
    from dataclasses import replace
    import app.config as app_config

    monkeypatch.setattr(
        app_config,
        "settings",
        replace(app_config.settings, rate_limit_votes_per_hour=2),
    )
    assert client.post("/api/votes/tier2-auto-trolley").status_code == 200
    assert client.post("/api/votes/more-supermarkets").status_code == 200
    limited = client.post("/api/votes/barcode-scanner")
    assert limited.status_code == 429
    assert int(limited.headers["Retry-After"]) >= 1

