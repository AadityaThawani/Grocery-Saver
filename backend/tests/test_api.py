from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.main import app
from app.models import ScrapedProduct, StoreSearchResult

client = TestClient(app)


def test_health_and_stores():
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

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
        # Sainsbury's Nectar price £1.20 * 2 = £2.40 < Tesco £1.45 * 2 = £2.90
        assert body["items"][0]["cheapest_store"] == "sainsburys"
        assert body["items"][0]["offers"]["sainsburys"]["line_total"] == 2.40
        # Waitrose was blocked -> matched_items = 0, should NOT win best_single_store
        assert body["store_summaries"]["waitrose"]["matched_items"] == 0
        assert body["best_single_store"] == "sainsburys"
        assert body["potential_savings"] == 0.50
