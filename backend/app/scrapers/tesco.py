from __future__ import annotations

import json
import re
from typing import Any
from urllib.parse import quote

from bs4 import BeautifulSoup

from app.models import ScrapedProduct, StoreId
from app.scrapers.base import BaseScraper, safe_float

CLUBCARD_PRICE_RE = re.compile(r"£(\d+(?:\.\d+)?)\s*Clubcard", re.IGNORECASE)


class TescoScraper(BaseScraper):
    store_id: StoreId = "tesco"
    SEARCH_URL = "https://www.tesco.com/groceries/en-GB/search"

    @classmethod
    def parse_json_products(cls, items: list[dict[str, Any]]) -> list[ScrapedProduct]:
        products: list[ScrapedProduct] = []
        for item in items:
            node = item.get("node") if isinstance(item, dict) and "node" in item else item
            if not isinstance(node, dict):
                continue

            name = (node.get("title") or node.get("name") or "").strip()
            if not name:
                continue

            price_obj = node.get("price") or {}
            if isinstance(price_obj, dict):
                price = safe_float(price_obj.get("actual") or price_obj.get("price"))
                unit_price = safe_float(price_obj.get("unitPrice"))
                unit_measure = price_obj.get("unitOfMeasure")
            else:
                price = safe_float(price_obj)
                unit_price = None
                unit_measure = None

            if price is None or price <= 0:
                continue

            loyalty_price: float | None = None
            loyalty_label: str | None = None
            for promo in node.get("promotions", []) or []:
                offer_text = str(promo.get("offerText") or promo.get("description") or "")
                promo_price = safe_float(promo.get("price", {}).get("afterDiscount"))
                if promo_price is None:
                    match = CLUBCARD_PRICE_RE.search(offer_text)
                    if match:
                        promo_price = safe_float(match.group(1))
                if promo_price is not None and 0 < promo_price < price:
                    loyalty_price = promo_price
                    loyalty_label = "Clubcard"
                    break

            product_id = str(node.get("id") or node.get("tpnc") or name)
            product_url = node.get("url") or f"https://www.tesco.com/groceries/en-GB/products/{product_id}"
            if product_url and not product_url.startswith("http"):
                product_url = f"https://www.tesco.com{product_url}"

            image_url = node.get("defaultImageUrl") or node.get("image")
            unit_display = (
                f"£{unit_price:.2f}/{unit_measure}"
                if unit_price is not None and unit_measure
                else None
            )

            products.append(
                ScrapedProduct(
                    store="tesco",
                    store_product_id=product_id,
                    ean=str(node.get("gtin")) if node.get("gtin") else None,
                    name=name,
                    brand=node.get("brandName"),
                    price=round(price, 2),
                    loyalty_price=round(loyalty_price, 2) if loyalty_price is not None else None,
                    loyalty_label=loyalty_label,
                    unit_price=round(unit_price, 2) if unit_price is not None else None,
                    unit_measure=unit_measure,
                    unit_price_display=unit_display,
                    image_url=image_url,
                    product_url=product_url,
                    in_stock=bool(node.get("isForSale", True)),
                )
            )
        return products

    @classmethod
    def parse_html(cls, html: str) -> list[ScrapedProduct]:
        soup = BeautifulSoup(html, "html.parser")

        # 1. Try embedded Next.js / Apollo JSON payload
        next_data_tag = soup.find("script", id="__NEXT_DATA__")
        if next_data_tag and next_data_tag.string:
            try:
                data = json.loads(next_data_tag.string)
                apollo = (
                    data.get("props", {})
                    .get("pageProps", {})
                    .get("__APOLLO_STATE__", {})
                )
                candidates = [
                    v
                    for v in apollo.values()
                    if isinstance(v, dict) and v.get("__typename") in ("ProductType", "MPProduct")
                ]
                parsed = cls.parse_json_products(candidates)
                if parsed:
                    return parsed
            except json.JSONDecodeError:
                pass

        # 2. Fallback to HTML product tiles
        products: list[ScrapedProduct] = []
        for tile in soup.select("[data-auto='product-tile'], li.product-list--list-item"):
            title_el = tile.select_one("a[data-auto='product-tile--title'], h3 a")
            price_el = tile.select_one("[data-auto='price-value'], .beans-price__text")
            if not title_el or not price_el:
                continue
            price = safe_float(price_el.get_text(strip=True))
            if price is None or price <= 0:
                continue
            name = title_el.get_text(strip=True)
            href = title_el.get("href") or ""
            product_url = href if href.startswith("http") else f"https://www.tesco.com{href}"
            img_el = tile.select_one("img")
            image_url = img_el.get("src") if img_el else None

            products.append(
                ScrapedProduct(
                    store="tesco",
                    store_product_id=href.rstrip("/").split("/")[-1] or name,
                    name=name,
                    price=round(price, 2),
                    image_url=str(image_url) if image_url else None,
                    product_url=product_url,
                )
            )
        return products

    async def fetch_products(self, query: str, limit: int = 10) -> list[ScrapedProduct]:
        headers = {
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Referer": "https://www.tesco.com/groceries/en-GB/",
        }
        async with self.build_client(headers) as client:
            response = await client.get(
                self.SEARCH_URL,
                params={"query": query, "count": str(max(limit, 10))},
            )
            self.check_response_status(response, "Tesco")
            return self.parse_html(response.text)[:limit]
