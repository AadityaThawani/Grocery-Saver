from __future__ import annotations

import re
from typing import Iterable

from app.models import ScrapedProduct

STORE_PREFIX_RE = re.compile(
    r"\b(tesco|sainsbury'?s|waitrose|waitrose\s*&\s*partners|lidl|aldi|ocado|essential\s+waitrose|stamford\s+street|hubbard'?s|by\s+sainsbury'?s|taste\s+the\s+difference|tesco\s+finest|ms\s+food)\b",
    re.IGNORECASE,
)

SIZE_RE = re.compile(
    r"(?:(?P<multi>\d+)\s*[x×]\s*)?(?P<qty>\d+(?:\.\d+)?)\s*(?P<unit>kg|g|ml|cl|l|ltr|litre|litres|pint|pints|pack|pk|rolls?|sheets?)\b",
    re.IGNORECASE,
)

UNIT_PRICE_TEXT_RE = re.compile(
    r"(?:£(?P<pounds>\d+(?:\.\d+)?)|(?P<pence>\d+(?:\.\d+)?)p)\s*(?:/|per)\s*(?P<divisor>\d+)?\s*(?P<unit>kg|g|ml|cl|l|ltr|litre|each|ea|item|unit|100g|100ml|roll|wash)",
    re.IGNORECASE,
)

STOP_WORDS = frozenset({"the", "and", "of", "in", "with", "for", "british", "uk", "fresh"})


def strip_store_branding(query: str) -> str:
    """Remove supermarket own-brand prefixes so cross-store searches work cleanly."""
    cleaned = STORE_PREFIX_RE.sub(" ", query)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" -–,")
    return cleaned or query.strip()


def extract_size_info(text: str) -> tuple[str | None, float | None, str | None]:
    """
    Extract pack size text and normalized base quantity/unit.

    Returns (size_text, base_qty, base_unit) where base_unit is 'kg', 'l', or 'each'.
    """
    match = SIZE_RE.search(text)
    if not match:
        return None, None, None

    multi = int(match.group("multi")) if match.group("multi") else 1
    qty = float(match.group("qty")) * multi
    unit = match.group("unit").lower()
    raw = match.group(0).strip()

    if unit == "g":
        return raw, qty / 1000.0, "kg"
    if unit == "kg":
        return raw, qty, "kg"
    if unit == "ml":
        return raw, qty / 1000.0, "l"
    if unit == "cl":
        return raw, qty / 100.0, "l"
    if unit in ("l", "ltr", "litre", "litres"):
        return raw, qty, "l"
    if unit in ("pint", "pints"):
        return raw, qty * 0.568261, "l"
    if unit in ("pack", "pk", "roll", "rolls", "sheet", "sheets"):
        return raw, qty, "each"

    return raw, None, None


def parse_unit_price_text(text: str | None) -> tuple[float | None, str | None]:
    """Parse retailer unit price text like '£11.90/kg' or '65p / 100g' into normalized (£/kg or £/l or £/each)."""
    if not text:
        return None, None

    match = UNIT_PRICE_TEXT_RE.search(text.replace(",", ""))
    if not match:
        return None, None

    if match.group("pounds") is not None:
        amount = float(match.group("pounds"))
    else:
        amount = float(match.group("pence")) / 100.0

    divisor = float(match.group("divisor")) if match.group("divisor") else 1.0
    unit = match.group("unit").lower()

    if unit == "100g":
        return round(amount * 10.0, 2), "kg"
    if unit == "100ml":
        return round(amount * 10.0, 2), "l"
    if unit == "g":
        # e.g. 65p / 100g where divisor=100
        per_kg = amount * (1000.0 / divisor)
        return round(per_kg, 2), "kg"
    if unit == "kg":
        return round(amount / divisor, 2), "kg"
    if unit == "ml":
        per_l = amount * (1000.0 / divisor)
        return round(per_l, 2), "l"
    if unit == "cl":
        per_l = amount * (100.0 / divisor)
        return round(per_l, 2), "l"
    if unit in ("l", "ltr", "litre"):
        return round(amount / divisor, 2), "l"
    if unit in ("each", "ea", "item", "unit", "roll", "wash"):
        return round(amount / divisor, 2), "each"

    return round(amount, 2), unit


def enrich_product_unit_price(product: ScrapedProduct) -> ScrapedProduct:
    """Populate missing size_text / unit_price / unit_measure / unit_price_display."""
    size_text = product.size_text
    base_qty: float | None = None
    base_unit: str | None = None

    # Try extracting size from size_text or product name
    for candidate in (product.size_text or "", product.name):
        extracted_raw, qty, unit = extract_size_info(candidate)
        if extracted_raw:
            size_text = size_text or extracted_raw
            base_qty, base_unit = qty, unit
            break

    unit_price = product.unit_price
    unit_measure = product.unit_measure

    if unit_price is None and product.unit_price_display:
        unit_price, unit_measure = parse_unit_price_text(product.unit_price_display)

    if unit_price is None and base_qty and base_qty > 0 and base_unit:
        unit_price = round(product.price / base_qty, 2)
        unit_measure = base_unit

    unit_price_display = product.unit_price_display
    if not unit_price_display and unit_price is not None and unit_measure:
        unit_price_display = f"£{unit_price:.2f}/{unit_measure}"

    return product.model_copy(
        update={
            "size_text": size_text,
            "unit_price": unit_price,
            "unit_measure": unit_measure,
            "unit_price_display": unit_price_display,
        }
    )


def _normalize_token(token: str) -> str:
    if not token.isalpha():
        return token
    if len(token) > 4 and token.endswith("ies"):
        return f"{token[:-3]}y"
    if len(token) > 4 and token.endswith("oes"):
        return token[:-2]
    if len(token) > 4 and token.endswith(("shes", "ches", "xes", "zes", "sses")):
        return token[:-2]
    if len(token) > 3 and token.endswith("s") and not token.endswith(("ss", "us", "is")):
        return token[:-1]
    return token


def _tokenize(text: str) -> set[str]:
    cleaned = strip_store_branding(text).lower()
    tokens = re.findall(r"[a-z0-9]+", cleaned)
    return {_normalize_token(t) for t in tokens if len(t) > 1 and t not in STOP_WORDS}


def rank_products_for_query(query: str, products: Iterable[ScrapedProduct]) -> list[ScrapedProduct]:
    """Rank scraped products by token overlap with the normalized query, preferring in-stock items."""
    q_tokens = _tokenize(query)
    if not q_tokens:
        return list(products)

    scored: list[tuple[tuple[int, float, float], ScrapedProduct]] = []
    for prod in products:
        p_tokens = _tokenize(prod.name)
        if not p_tokens:
            continue
        intersection = len(q_tokens & p_tokens)
        if intersection == 0:
            continue
        # Recall of query tokens weighted higher than precision
        recall = intersection / len(q_tokens)
        precision = intersection / len(p_tokens)
        overlap = 0.75 * recall + 0.25 * precision
        # Prefer in-stock, higher overlap, lower price as tie-breaker
        key = (1 if prod.in_stock else 0, round(overlap, 4), -prod.price)
        scored.append((key, prod))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [prod for _, prod in scored]
