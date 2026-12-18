from __future__ import annotations

from typing import Any
from urllib.parse import quote

from app.models import ScrapedProduct, StoreId
from app.scrapers.base import BaseScraper, safe_float


class WaitroseScraper(BaseScraper):
    store_id: StoreId = "waitrose"
    use_http2: bool = False
    SEARCH_URL = (
        "https://www.waitrose.com/api/content-prod/v2/cms/publish/productcontent/search/-1"
    )

    @classmethod
    def parse_response(cls, payload: dict[str, Any]) -> list[ScrapedProduct]:
        products: list[ScrapedProduct] = []
        raw_items = payload.get("componentsAndProducts") or payload.get("products") or []

        for entry in raw_items:
            prod = entry.get("searchProduct") if isinstance(entry, dict) and "searchProduct" in entry else entry
            if not isinstance(prod, dict):
                continue

            name = (prod.get("name") or "").strip()
            if not name:
                continue

            display_price = prod.get("displayPrice")
            price = safe_float(display_price)
            if price is None:
                current_sale = prod.get("currentSaleUnitPrice") or {}
                price = safe_float(current_sale.get("price", {}).get("amount"))
            if price is None or price <= 0:
                continue

            loyalty_price: float | None = None
            loyalty_label: str | None = None
            promo_text = str(prod.get("promotion", {}).get("promotionDescription") or "")
            if "mywaitrose" in promo_text.lower():
                promo_price = safe_float(prod.get("promotion", {}).get("promotionPrice"))
                if promo_price is not None and 0 < promo_price < price:
                    loyalty_price = promo_price
                    loyalty_label = "MyWaitrose"

            raw_unit_price = prod.get("pricePerUnit")
            if not (isinstance(raw_unit_price, str) and raw_unit_price.strip()):
                raw_unit_price = prod.get("displayPriceScaled")
            unit_price_display = (
                raw_unit_price.strip()
                if isinstance(raw_unit_price, str) and raw_unit_price.strip()
                else None
            )
            size_text = prod.get("size") or None
            product_id = str(prod.get("id") or prod.get("lineNumber") or name)
            thumbnail = prod.get("thumbnail")
            if thumbnail and thumbnail.startswith("//"):
                thumbnail = f"https:{thumbnail}"

            slug = prod.get("slug") or prod.get("url") or ""
            if slug.startswith("http"):
                product_url = slug
            elif slug:
                product_url = f"https://www.waitrose.com/ecom/products/{slug.lstrip('/')}"
            else:
                product_url = f"https://www.waitrose.com/ecom/shop/search?searchTerm={quote(name)}"

            products.append(
                ScrapedProduct(
                    store="waitrose",
                    store_product_id=product_id,
                    name=name,
                    brand=prod.get("brand"),
                    price=round(price, 2),
                    loyalty_price=round(loyalty_price, 2) if loyalty_price is not None else None,
                    loyalty_label=loyalty_label,
                    unit_price_display=unit_price_display,
                    size_text=size_text,
                    image_url=thumbnail,
                    product_url=product_url,
                    in_stock=bool(prod.get("markedForDelete") is not True),
                )
            )
        return products

    async def fetch_products(self, query: str, limit: int = 10) -> list[ScrapedProduct]:
        body = {
            "customerSearchRequest": {
                "queryParams": {
                    "size": max(limit, 10),
                    "searchTerm": query,
                    "sortBy": "RELEVANCE",
                }
            }
        }
        headers = {
            "Accept": "application/json",
            "Authorization": "Bearer unauthenticated",
            "Content-Type": "application/json",
            "Origin": "https://www.waitrose.com",
            "Referer": f"https://www.waitrose.com/ecom/shop/search?searchTerm={quote(query)}",
        }
        async with self.build_client(headers) as client:
            response = await client.post(
                self.SEARCH_URL,
                params={"clientType": "WEB_APP"},
                json=body,
            )
            self.check_response_status(response, "Waitrose")
            return self.parse_response(response.json())[:limit]
