from __future__ import annotations

from typing import Any
from urllib.parse import quote

from app.models import ScrapedProduct, StoreId
from app.scrapers.base import BaseScraper, safe_float


class AldiScraper(BaseScraper):
    store_id: StoreId = "aldi"
    SEARCH_URL = "https://api.aldi.co.uk/v3/product-search"

    @classmethod
    def parse_response(cls, payload: dict[str, Any]) -> list[ScrapedProduct]:
        products: list[ScrapedProduct] = []
        for item in payload.get("data", []):
            name = (item.get("name") or "").strip()
            if not name:
                continue

            price_obj = item.get("price") or {}
            # Aldi v3 returns amount in minor units (pence) OR amountRelevantDisplay
            amount_minor = price_obj.get("amount")
            if isinstance(amount_minor, (int, float)) and amount_minor > 0:
                price = round(float(amount_minor) / 100.0, 2)
            else:
                price = safe_float(price_obj.get("amountRelevantDisplay"))

            if price is None or price <= 0:
                continue

            unit_price_display = price_obj.get("comparisonDisplay") or None
            size_text = item.get("sellingSize") or None

            assets = item.get("assets") or []
            image_url: str | None = None
            if isinstance(assets, list) and assets:
                raw_url = assets[0].get("url")
                if isinstance(raw_url, str):
                    image_url = raw_url.replace("{width}", "400").replace("{slug}", item.get("urlSlugText", "product"))

            sku = str(item.get("sku") or name)
            slug = item.get("urlSlugText") or ""
            product_url = (
                f"https://www.aldi.co.uk/product/{slug}-{sku}"
                if slug
                else f"https://www.aldi.co.uk/results?q={quote(name)}"
            )

            products.append(
                ScrapedProduct(
                    store="aldi",
                    store_product_id=sku,
                    name=name,
                    brand=item.get("brandName"),
                    price=price,
                    unit_price_display=unit_price_display,
                    size_text=size_text,
                    image_url=image_url,
                    product_url=product_url,
                    in_stock=not bool(item.get("notForSale", False)),
                )
            )
        return products

    async def fetch_products(self, query: str, limit: int = 10) -> list[ScrapedProduct]:
        params = {
            "currency": "GBP",
            "serviceType": "walk-in",
            "q": query,
            "limit": str(max(limit, 10)),
            "offset": "0",
            "sort": "relevance",
        }
        headers = {
            "Accept": "application/json",
            "Origin": "https://www.aldi.co.uk",
            "Referer": "https://www.aldi.co.uk/",
        }
        async with self.build_client(headers) as client:
            response = await client.get(self.SEARCH_URL, params=params)
            self.check_response_status(response, "Aldi")
            return self.parse_response(response.json())[:limit]
