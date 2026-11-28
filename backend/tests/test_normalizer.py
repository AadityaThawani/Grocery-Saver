from app.models import ScrapedProduct
from app.normalizer import (
    enrich_product_unit_price,
    extract_size_info,
    parse_unit_price_text,
    rank_products_for_query,
    strip_store_branding,
)


def test_strip_store_branding():
    assert strip_store_branding("Tesco British Whole Milk 2.27L") == "British Whole Milk 2.27L"
    assert strip_store_branding("Sainsbury's Taste the Difference Sourdough 400g") == "Sourdough 400g"
    assert strip_store_branding("Essential Waitrose Semi Skimmed Milk 2L") == "Semi Skimmed Milk 2L"
    assert strip_store_branding("Hovis Soft White 800g") == "Hovis Soft White 800g"


def test_extract_size_info():
    assert extract_size_info("Hovis Medium White Bread 800g") == ("800g", 0.8, "kg")
    assert extract_size_info("Coca-Cola 6x330ml") == ("6x330ml", 1.98, "l")
    assert extract_size_info("British Whole Milk 2.27L") == ("2.27L", 2.27, "l")
    assert extract_size_info("Free Range Eggs 12 pack") == ("12 pack", 12.0, "each")


def test_parse_unit_price_text():
    assert parse_unit_price_text("£11.90/kg") == (11.9, "kg")
    assert parse_unit_price_text("65p / 100g") == (6.5, "kg")
    assert parse_unit_price_text("£1.45/litre") == (1.45, "l")
    assert parse_unit_price_text("25p/each") == (0.25, "each")


def test_enrich_product_computes_unit_price_from_size():
    prod = ScrapedProduct(
        store="tesco",
        store_product_id="1",
        name="Hovis Medium White Loaf 800g",
        price=1.40,
        product_url="https://www.tesco.com/groceries/en-GB/products/1",
    )
    enriched = enrich_product_unit_price(prod)
    assert enriched.size_text == "800g"
    assert enriched.unit_price == 1.75
    assert enriched.unit_measure == "kg"
    assert enriched.unit_price_display == "£1.75/kg"


def test_rank_products_prefers_relevant_in_stock():
    p1 = ScrapedProduct(
        store="lidl",
        store_product_id="1",
        name="BELBAKE Milk Chocolate Chips 100g",
        price=1.19,
        product_url="https://www.lidl.co.uk/p/1",
    )
    p2 = ScrapedProduct(
        store="lidl",
        store_product_id="2",
        name="British Semi Skimmed Milk 2L",
        price=1.45,
        product_url="https://www.lidl.co.uk/p/2",
    )
    ranked = rank_products_for_query("semi skimmed milk", [p1, p2])
    assert ranked[0].store_product_id == "2"
