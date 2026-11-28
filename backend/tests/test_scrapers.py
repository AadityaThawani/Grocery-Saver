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
