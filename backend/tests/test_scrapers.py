from app.scrapers.aldi import AldiScraper
from app.scrapers.lidl import LidlScraper
from app.scrapers.ocado import OcadoScraper
from app.scrapers.sainsburys import SainsburysScraper
from app.scrapers.tesco import TescoScraper
from app.scrapers.waitrose import WaitroseScraper


def test_lidl_parser():
    fixture = {
        "items": [
            {
                "code": "10055452",
                "gridbox": {
                    "data": {
                        "productId": 10055452,
                        "fullTitle": "BELBAKE Milk Chocolate Chips",
                        "brand": {"name": "BELBAKE"},
                        "price": {
                            "price": 1.19,
                            "basePrice": {"text": "£11.90/kg"},
                        },
                        "lidlPlus": [{"price": {"price": 0.99}}],
                        "canonicalPath": "/p/belbake-milk-chocolate-chips/p10055452",
                        "image": "https://img.example.com/lidl.jpg",
                        "keyfacts": {"supplementalDescription": "100g"},
                    }
                },
            }
        ]
    }
    products = LidlScraper.parse_response(fixture)
    assert len(products) == 1
    p = products[0]
    assert p.store == "lidl"
    assert p.price == 1.19
    assert p.loyalty_price == 0.99
    assert p.loyalty_label == "Lidl Plus"
    assert p.size_text == "100g"
    assert p.product_url == "https://www.lidl.co.uk/p/belbake-milk-chocolate-chips/p10055452"


def test_sainsburys_parser():
    fixture = {
        "products": [
            {
                "product_uid": "789012",
                "name": "Sainsbury's British Semi Skimmed Milk 2.27L",
                "brand": "Sainsbury's",
                "eans": ["0000000123456"],
                "retail_price": {"price": 1.45},
                "unit_price": {"price": 0.64, "measure": "ltr"},
                "promotions": [{"strap_line": "£1.25 with Nectar", "nectar_price": 1.25}],
                "full_url": "https://www.sainsburys.co.uk/gol-ui/product/milk-227l",
                "image": "https://assets.sainsburys.co.uk/milk.jpg",
                "is_available": True,
            }
        ]
    }
    products = SainsburysScraper.parse_response(fixture)
    assert len(products) == 1
    p = products[0]
    assert p.store == "sainsburys"
    assert p.ean == "0000000123456"
    assert p.price == 1.45
    assert p.loyalty_price == 1.25
    assert p.loyalty_label == "Nectar"


def test_waitrose_parser():
    fixture = {
        "componentsAndProducts": [
            {
                "searchProduct": {
                    "id": "052988",
                    "name": "Essential British Free Range Semi Skimmed Milk",
                    "displayPrice": "£1.55",
                    "pricePerUnit": "68.3p/litre",
                    "size": "2.272L",
                    "thumbnail": "//ecom-su-static-prod.wtrecom.com/images/milk.jpg",
                    "slug": "essential-milk/052988",
                }
            }
        ]
    }
    products = WaitroseScraper.parse_response(fixture)
    assert len(products) == 1
    p = products[0]
    assert p.store == "waitrose"
    assert p.price == 1.55
    assert p.image_url == "https://ecom-su-static-prod.wtrecom.com/images/milk.jpg"


def test_tesco_parser():
    html = """
    <html><body>
      <script id="__NEXT_DATA__" type="application/json">
      {
        "props": {
          "pageProps": {
            "__APOLLO_STATE__": {
              "ProductType:123": {
                "__typename": "ProductType",
                "id": "123",
                "title": "Tesco British Semi Skimmed Milk 2.272L",
                "gtin": "5000119000123",
                "price": {"actual": 1.45, "unitPrice": 0.64, "unitOfMeasure": "litre"},
                "promotions": [{"offerText": "£1.30 Clubcard Price"}]
              }
            }
          }
        }
      }
      </script>
    </body></html>
    """
    products = TescoScraper.parse_html(html)
    assert len(products) == 1
    p = products[0]
    assert p.store == "tesco"
    assert p.price == 1.45
    assert p.loyalty_price == 1.30
    assert p.loyalty_label == "Clubcard"


def test_aldi_parser():
    fixture = {
        "data": [
            {
                "sku": "4088600123456",
                "name": "Cowbelle British Semi Skimmed Milk",
                "brandName": "Cowbelle",
                "sellingSize": "2.27L",
                "urlSlugText": "cowbelle-semi-skimmed-milk",
                "price": {"amount": 145, "comparisonDisplay": "£0.64/L"},
                "assets": [{"url": "https://dm.cms.aldi.cx/image/{width}/{slug}.jpg"}],
            }
        ]
    }
    products = AldiScraper.parse_response(fixture)
    assert len(products) == 1
    p = products[0]
    assert p.store == "aldi"
    assert p.price == 1.45
    assert p.size_text == "2.27L"
    assert "400" in (p.image_url or "")


def test_ocado_parser():
    html = """
    <html><body>
      <div data-test="fop-body">
        <a href="/products/ocado-milk-123"><span data-test="fop-title">Ocado British Semi-Skimmed Milk 2.27L</span></a>
        <span data-test="fop-price">£1.50</span>
        <img src="/productImages/milk.jpg" />
      </div>
    </body></html>
    """
    products = OcadoScraper.parse_html(html)
    assert len(products) == 1
    p = products[0]
    assert p.store == "ocado"
    assert p.price == 1.50
    assert p.product_url == "https://www.ocado.com/products/ocado-milk-123"


def test_default_headers_exclude_brotli():
    from app.scrapers.base import DEFAULT_HEADERS

    encodings = [e.strip().lower() for e in DEFAULT_HEADERS["Accept-Encoding"].split(",")]
    assert "br" not in encodings
    assert "gzip" in encodings


def test_waitrose_scraper_uses_http1_and_bearer_unauthenticated():
    import asyncio
    from unittest.mock import AsyncMock, MagicMock, patch
    import httpx

    scraper = WaitroseScraper()
    assert scraper.use_http2 is False

    captured_init_kwargs: dict = {}
    fake_payload = {
        "componentsAndProducts": [
            {
                "searchProduct": {
                    "id": "052988",
                    "name": "Waitrose Super Soft White Medium Sliced Bread",
                    "displayPrice": "£0.85",
                    "size": "800g",
                    "slug": "waitrose-white-bread/052988",
                }
            }
        ]
    }
    fake_response = httpx.Response(
        200,
        json=fake_payload,
        request=httpx.Request("POST", WaitroseScraper.SEARCH_URL),
    )

    class DummyClient:
        def __init__(self, **kwargs):
            captured_init_kwargs.update(kwargs)

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, *args, **kwargs):
            return fake_response

    with patch("app.scrapers.base.httpx.AsyncClient", DummyClient):
        result = asyncio.run(scraper.search("bread", limit=5))

    assert captured_init_kwargs["http2"] is False
    assert captured_init_kwargs["headers"]["Authorization"] == "Bearer unauthenticated"
    assert result.status == "live"
    assert len(result.products) == 1
    assert result.products[0].price == 0.85


def test_lidl_scraper_handles_301_redirect_and_html_without_crashing():
    import asyncio
    from unittest.mock import patch
    import httpx

    scraper = LidlScraper()

    def make_client(fake_response: httpx.Response, captured: dict):
        class DummyClient:
            def __init__(self, **kwargs):
                captured.update(kwargs)

            async def __aenter__(self):
                return self

            async def __aexit__(self, *args):
                return False

            async def get(self, *args, **kwargs):
                return fake_response

        return DummyClient

    # Case 1: 301 redirect to /c/bakery/...
    captured_301: dict = {}
    resp_301 = httpx.Response(
        301,
        headers={"location": "https://www.lidl.co.uk/c/bakery/a10023378"},
        request=httpx.Request("GET", LidlScraper.SEARCH_URL),
    )
    with patch("app.scrapers.base.httpx.AsyncClient", make_client(resp_301, captured_301)):
        res_301 = asyncio.run(scraper.search("bread", limit=5))
    assert captured_301["follow_redirects"] is False
    assert res_301.status == "live"
    assert res_301.products == []
    assert res_301.message is None

    # Case 2: 200 text/html non-JSON response
    captured_html: dict = {}
    resp_html = httpx.Response(
        200,
        headers={"content-type": "text/html; charset=utf-8"},
        text="<html><body>Bakery Category</body></html>",
        request=httpx.Request("GET", LidlScraper.SEARCH_URL),
    )
    with patch("app.scrapers.base.httpx.AsyncClient", make_client(resp_html, captured_html)):
        res_html = asyncio.run(scraper.search("bread", limit=5))
    assert res_html.status == "live"
    assert res_html.products == []
    assert res_html.message is None


def test_waitrose_parser_ignores_boolean_display_price_estimated():
    fixture = {
        "componentsAndProducts": [
            {
                "searchProduct": {
                    "id": "088903",
                    "name": "Waitrose Fairtrade Loose Bananas",
                    "displayPrice": "20p",
                    "displayPriceEstimated": True,
                    "pricePerUnit": None,
                    "size": "per kg",
                    "brand": "Waitrose Ltd",
                    "thumbnail": "https://ecom-su-static-prod.wtrecom.com/images/bananas.jpg",
                    "slug": None,
                    "currentSaleUnitPrice": {
                        "quantity": {"amount": 0.17834, "uom": "KGM"},
                        "price": {"amount": 0.2, "currencyCode": "GBP"},
                    },
                }
            },
            {
                "searchProduct": {
                    "id": "088904",
                    "name": "Waitrose Loose Maris Piper Potatoes",
                    "displayPrice": "£1.15",
                    "displayPriceEstimated": True,
                    "pricePerUnit": None,
                    "displayPriceScaled": "£1.15/kg",
                    "size": "per kg",
                }
            },
        ]
    }
    products = WaitroseScraper.parse_response(fixture)
    assert len(products) == 2
    assert products[0].name == "Waitrose Fairtrade Loose Bananas"
    assert products[0].price == 0.20
    assert products[0].unit_price_display is None
    assert products[1].unit_price_display == "£1.15/kg"


def test_lidl_parser_handles_null_and_non_dict_items():
    assert LidlScraper.parse_response({"items": None}) == []
    assert LidlScraper.parse_response({"items": "unexpected"}) == []
    assert LidlScraper.parse_response({"items": ["bad", 123, None]}) == []


def test_registry_stale_fallback_avoids_none_in_message(tmp_path):
    import asyncio
    from unittest.mock import AsyncMock, patch
    from app.cache import SQLiteCache
    from app.models import ScrapedProduct, StoreSearchResult
    from app.scrapers.registry import search_store

    cache = SQLiteCache(tmp_path / "stale_test.db")
    stale_product = ScrapedProduct(
        store="lidl",
        store_product_id="p1",
        name="Lidl Bakery White Bread 800g",
        price=0.75,
        product_url="https://www.lidl.co.uk/p/p1",
    )
    stale_result = StoreSearchResult(
        store="lidl",
        status="live",
        source="server",
        products=[stale_product],
    )
    cache.set("lidl", "bread", stale_result)

    empty_live = StoreSearchResult(
        store="lidl",
        status="live",
        source="server",
        message=None,
        products=[],
    )
    with patch("app.scrapers.lidl.LidlScraper.search", new=AsyncMock(return_value=empty_live)):
        res = asyncio.run(
            search_store("lidl", "bread", limit=5, bypass_cache=True, cache_backend=cache)
        )

    assert len(res.products) == 1
    assert res.message is not None
    assert "None" not in res.message
    assert "no live matches" in res.message


