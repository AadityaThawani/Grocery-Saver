from __future__ import annotations

from typing import Any
from urllib.parse import quote

from app.models import ScrapedProduct, StoreId
from app.scrapers.base import BaseScraper, safe_float


class SainsburysScraper(BaseScraper):
    store_id: StoreId = "sainsburys"
    SEARCH_URL = "https://www.sainsburys.co.uk/groceries-api/gol-services/product/v1/product"

    @classmethod
    def parse_response(cls, payload: dict[str, Any]) -> list[ScrapedProduct]:
        products: list[ScrapedProduct] = []
        for item in payload.get("products", []):
            name = (item.get("name") or "").strip()
            if not name:
                continue

            retail = item.get("retail_price") or {}
            price = safe_float(retail.get("price"))
            if price is None or price <= 0:
                continue

            # Extract Nectar loyalty price if present in promotions
            loyalty_price: float | None = None
            loyalty_label: str | None = None
            for promo in item.get("promotions", []) or []:
                strapline = str(promo.get("strap_line") or "")
                nectar = promo.get("nectar_price") or promo.get("price")
                if "nectar" in strapline.lower():
                    lp = safe_float(nectar)
                    if lp is not None and 0 < lp < price:
                        loyalty_price = lp
                        loyalty_label = "Nectar"
                        break

            unit_obj = item.get("unit_price") or {}
            unit_price = safe_float(unit_obj.get("price"))
            unit_measure = unit_obj.get("measure")
            unit_price_display = (
                f"£{unit_price:.2f}/{unit_measure}"
                if unit_price is not None and unit_measure
                else None
            )

            eans = item.get("eans") or []
            ean = str(eans[0]) if isinstance(eans, list) and eans else None

            product_url = item.get("full_url") or ""
            if product_url and not product_url.startswith("http"):
                product_url = f"https://www.sainsburys.co.uk{product_url}"
            if not product_url:
                product_url = f"https://www.sainsburys.co.uk/gol-ui/SearchResults/{quote(name)}"

            image_url = item.get("image") or item.get("image_zoom")
            product_id = str(item.get("product_uid") or item.get("sku") or name)

            products.append(
                ScrapedProduct(
                    store="sainsburys",
                    store_product_id=product_id,
                    ean=ean,
                    name=name,
                    brand=item.get("brand"),
                    price=round(price, 2),
                    loyalty_price=round(loyalty_price, 2) if loyalty_price is not None else None,
                    loyalty_label=loyalty_label,
                    unit_price=round(unit_price, 2) if unit_price is not None else None,
                    unit_measure=unit_measure,
                    unit_price_display=unit_price_display,
                    image_url=image_url,
                    product_url=product_url,
                    in_stock=bool(item.get("is_available", True)),
                )
            )
        return products

    async def fetch_products(self, query: str, limit: int = 10) -> list[ScrapedProduct]:
        params = {
            "filter[keyword]": query,
            "page_number": "1",
            "page_size": str(max(limit, 10)),
            "sort_order": "FAVOURITES_FIRST",
        }
        headers = {
            "Accept": "application/json",
            "Referer": f"https://www.sainsburys.co.uk/gol-ui/SearchResults/{quote(query)}",
        }
        async with self.build_client(headers) as client:
            response = await client.get(self.SEARCH_URL, params=params)
            self.check_response_status(response, "Sainsbury's")
            return self.parse_response(response.json())[:limit]
