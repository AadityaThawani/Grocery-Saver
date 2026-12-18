from __future__ import annotations

from typing import Any

from app.models import ScrapedProduct, StoreId
from app.scrapers.base import BaseScraper, safe_float


class LidlScraper(BaseScraper):
    store_id: StoreId = "lidl"
    SEARCH_URL = "https://www.lidl.co.uk/q/api/search"

    @classmethod
    def parse_response(cls, payload: dict[str, Any]) -> list[ScrapedProduct]:
        products: list[ScrapedProduct] = []
        raw_items = payload.get("items")
        if not isinstance(raw_items, list):
            return products
        for item in raw_items:
            if not isinstance(item, dict):
                continue
            gridbox = item.get("gridbox") or {}
            data = gridbox.get("data") or {}
            price_obj = data.get("price") or {}
            price = safe_float(price_obj.get("price"))
            if price is None or price <= 0:
                continue

            name = (data.get("fullTitle") or data.get("title") or "").strip()
            if not name:
                continue

            brand_obj = data.get("brand")
            brand = brand_obj.get("name") if isinstance(brand_obj, dict) else None

            # Lidl Plus loyalty discount if present
            loyalty_price: float | None = None
            loyalty_label: str | None = None
            lidl_plus = data.get("lidlPlus") or []
            if isinstance(lidl_plus, list) and lidl_plus:
                lp_first = lidl_plus[0] if isinstance(lidl_plus[0], dict) else {}
                lp_price = safe_float((lp_first.get("price") or {}).get("price"))
                if lp_price is not None and 0 < lp_price < price:
                    loyalty_price = lp_price
                    loyalty_label = "Lidl Plus"

            base_price_obj = price_obj.get("basePrice") or {}
            unit_price_display = base_price_obj.get("text") or None

            keyfacts = data.get("keyfacts") or {}
            size_text = keyfacts.get("supplementalDescription") or None

            canonical_path = data.get("canonicalPath") or data.get("canonicalUrl") or item.get("url") or ""
            if canonical_path.startswith("http"):
                product_url = canonical_path
            elif canonical_path:
                product_url = f"https://www.lidl.co.uk{canonical_path}"
            else:
                product_url = "https://www.lidl.co.uk"

            product_id = str(data.get("productId") or item.get("code") or name)
            image_url = data.get("image") or data.get("image_V1")

            products.append(
                ScrapedProduct(
                    store="lidl",
                    store_product_id=product_id,
                    name=name,
                    brand=brand,
                    price=round(price, 2),
                    loyalty_price=round(loyalty_price, 2) if loyalty_price is not None else None,
                    loyalty_label=loyalty_label,
                    unit_price_display=unit_price_display,
                    size_text=size_text,
                    image_url=image_url,
                    product_url=product_url,
                    in_stock=not bool(data.get("preventSelling", False)),
                )
            )
        return products

    async def fetch_products(self, query: str, limit: int = 10) -> list[ScrapedProduct]:
        params = {
            "q": query,
            "assortment": "GB",
            "locale": "en_GB",
            "version": "v2.0.0",
            "fetchsize": str(max(limit, 10)),
        }
        headers = {
            "Accept": "application/json, text/plain, */*",
            "Referer": "https://www.lidl.co.uk/",
        }
        async with self.build_client(headers, follow_redirects=False) as client:
            response = await client.get(self.SEARCH_URL, params=params)
            if 300 <= response.status_code < 400:
                return []
            self.check_response_status(response, "Lidl")
            content_type = (response.headers.get("content-type") or "").lower()
            if "json" not in content_type:
                return []
            try:
                payload = response.json()
            except (ValueError, UnicodeDecodeError):
                return []
            if not isinstance(payload, dict):
                return []
            return self.parse_response(payload)[:limit]
