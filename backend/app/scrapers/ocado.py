from __future__ import annotations

import json
import re
from typing import Any
from urllib.parse import quote

from bs4 import BeautifulSoup

from app.models import ScrapedProduct, StoreId
from app.scrapers.base import BaseScraper, safe_float

INITIAL_STATE_RE = re.compile(r"window\.__INITIAL_STATE__\s*=\s*(\{.*?\});", re.DOTALL)


class OcadoScraper(BaseScraper):
    store_id: StoreId = "ocado"
    SEARCH_URL = "https://www.ocado.com/search"

    @classmethod
    def parse_json_products(cls, items: list[dict[str, Any]]) -> list[ScrapedProduct]:
        products: list[ScrapedProduct] = []
        for item in items:
            if not isinstance(item, dict):
                continue
            name = (item.get("name") or "").strip()
            if not name:
                continue

            price_obj = item.get("price") or {}
            if isinstance(price_obj, dict):
                price = safe_float(price_obj.get("current") or price_obj.get("amount"))
            else:
                price = safe_float(price_obj)

            if price is None or price <= 0:
                continue

            unit_obj = item.get("unitPrice") or {}
            unit_price_display = None
            if isinstance(unit_obj, dict) and unit_obj.get("price") and unit_obj.get("unit"):
                unit_price_display = f"{unit_obj['price']}/{unit_obj['unit']}"
            elif isinstance(unit_obj, str):
                unit_price_display = unit_obj

            sku = str(item.get("sku") or item.get("productId") or name)
            href = item.get("url") or item.get("productUrl") or ""
            if href and not href.startswith("http"):
                product_url = f"https://www.ocado.com{href}"
            elif href:
                product_url = href
            else:
                product_url = f"https://www.ocado.com/search?entry={quote(name)}"

            image_url = item.get("image") or item.get("imageUrl")
            if image_url and image_url.startswith("/"):
                image_url = f"https://www.ocado.com{image_url}"

            products.append(
                ScrapedProduct(
                    store="ocado",
                    store_product_id=sku,
                    name=name,
                    brand=item.get("brand"),
                    price=round(price, 2),
                    unit_price_display=unit_price_display,
                    size_text=item.get("packSize") or item.get("size"),
                    image_url=image_url,
                    product_url=product_url,
                    in_stock=bool(item.get("available", True)),
                )
            )
        return products

    @classmethod
    def parse_html(cls, html: str) -> list[ScrapedProduct]:
        # 1. Try embedded window.__INITIAL_STATE__
        match = INITIAL_STATE_RE.search(html)
        if match:
            try:
                state = json.loads(match.group(1))
                entities = state.get("entities", {}).get("products", {})
                if isinstance(entities, dict) and entities:
                    parsed = cls.parse_json_products(list(entities.values()))
                    if parsed:
                        return parsed
            except json.JSONDecodeError:
                pass

        # 2. Fallback to HTML product cards
        soup = BeautifulSoup(html, "html.parser")
        products: list[ScrapedProduct] = []
        for card in soup.select("[data-test='fop-body'], .fop-item"):
            title_el = card.select_one("[data-test='fop-title'], .fop-title")
            price_el = card.select_one("[data-test='fop-price'], .fop-price")
            if not title_el or not price_el:
                continue
            price = safe_float(price_el.get_text(strip=True))
            if price is None or price <= 0:
                continue
            name = title_el.get_text(strip=True)
            link_el = card.select_one("a[href]")
            href = str(link_el.get("href")) if link_el else ""
            product_url = (
                href if href.startswith("http") else f"https://www.ocado.com{href}"
            ) if href else f"https://www.ocado.com/search?entry={quote(name)}"
            img_el = card.select_one("img")
            image_url = str(img_el.get("src")) if img_el and img_el.get("src") else None
            if image_url and image_url.startswith("/"):
                image_url = f"https://www.ocado.com{image_url}"

            products.append(
                ScrapedProduct(
                    store="ocado",
                    store_product_id=href.rstrip("/").split("/")[-1] or name,
                    name=name,
                    price=round(price, 2),
                    image_url=image_url,
                    product_url=product_url,
                )
            )
        return products

    async def fetch_products(self, query: str, limit: int = 10) -> list[ScrapedProduct]:
        headers = {
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Referer": "https://www.ocado.com/",
        }
        async with self.build_client(headers) as client:
            response = await client.get(self.SEARCH_URL, params={"entry": query})
            self.check_response_status(response, "Ocado")
            return self.parse_html(response.text)[:limit]
