from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field

StoreId = Literal["sainsburys", "waitrose", "tesco", "lidl", "aldi", "ocado"]
ScrapeStatus = Literal["live", "cached", "blocked", "error"]
FetchSource = Literal["server", "cache", "browser_direct", "browser_extension"]

ALL_STORES: tuple[StoreId, ...] = (
    "sainsburys",
    "waitrose",
    "tesco",
    "lidl",
    "aldi",
    "ocado",
)


class StoreMeta(BaseModel):
    id: StoreId
    name: str
    color: str
    loyalty_program: str | None = None
    website: str


STORE_CATALOG: dict[StoreId, StoreMeta] = {
    "sainsburys": StoreMeta(
        id="sainsburys",
        name="Sainsbury's",
        color="#F06C00",
        loyalty_program="Nectar",
        website="https://www.sainsburys.co.uk",
    ),
    "waitrose": StoreMeta(
        id="waitrose",
        name="Waitrose",
        color="#5C8018",
        loyalty_program="MyWaitrose",
        website="https://www.waitrose.com",
    ),
    "tesco": StoreMeta(
        id="tesco",
        name="Tesco",
        color="#00539F",
        loyalty_program="Clubcard",
        website="https://www.tesco.com/groceries",
    ),
    "lidl": StoreMeta(
        id="lidl",
        name="Lidl",
        color="#0050AA",
        loyalty_program="Lidl Plus",
        website="https://www.lidl.co.uk",
    ),
    "aldi": StoreMeta(
        id="aldi",
        name="Aldi",
        color="#001E79",
        loyalty_program=None,
        website="https://www.aldi.co.uk",
    ),
    "ocado": StoreMeta(
        id="ocado",
        name="Ocado",
        color="#4E2A84",
        loyalty_program="Smart Pass",
        website="https://www.ocado.com",
    ),
}


class ScrapedProduct(BaseModel):
    store: StoreId
    store_product_id: str
    ean: str | None = None
    name: str
    brand: str | None = None
    price: float = Field(ge=0)
    previous_price: float | None = Field(default=None, ge=0)
    price_change: float | None = None
    price_changed_at: str | None = None
    loyalty_price: float | None = Field(default=None, ge=0)
    loyalty_label: str | None = None
    unit_price: float | None = Field(default=None, ge=0)
    unit_measure: str | None = None
    unit_price_display: str | None = None
    size_text: str | None = None
    image_url: str | None = None
    product_url: str
    in_stock: bool = True
    scraped_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    def effective_price(self, use_loyalty: bool = True) -> float:
        if use_loyalty and self.loyalty_price is not None and self.loyalty_price < self.price:
            return self.loyalty_price
        return self.price


class StoreSearchResult(BaseModel):
    store: StoreId
    status: ScrapeStatus
    source: FetchSource = "server"
    message: str | None = None
    products: list[ScrapedProduct] = Field(default_factory=list)
    fetched_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


class ParseRawRequest(BaseModel):
    store: StoreId
    query: str = Field(min_length=1, max_length=120)
    body: str = Field(max_length=5_000_000)
    source: Literal["browser_direct", "browser_extension"] = "browser_extension"
    limit: int = Field(default=8, ge=1, le=20)
    cache_result: bool = False


class SearchResponse(BaseModel):
    query: str
    stores: dict[StoreId, StoreSearchResult]
    suggestions: list[ScrapedProduct] = Field(default_factory=list)


class BasketItemRequest(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    query: str = Field(min_length=1, max_length=120)
    quantity: int = Field(default=1, ge=1, le=99)
    selected_product_ids: dict[StoreId, str] = Field(default_factory=dict)


class CompareRequest(BaseModel):
    items: list[BasketItemRequest] = Field(max_length=30)
    stores: list[StoreId] = Field(default_factory=lambda: list(ALL_STORES))
    use_loyalty_prices: bool = True
    db_only: bool = False
    client_store_results: dict[str, dict[StoreId, StoreSearchResult]] = Field(
        default_factory=dict
    )


class ComparedStoreOffer(BaseModel):
    store: StoreId
    status: ScrapeStatus
    source: FetchSource = "server"
    message: str | None = None
    matched_product: ScrapedProduct | None = None
    alternatives: list[ScrapedProduct] = Field(default_factory=list)
    line_total: float | None = None
    previous_line_total: float | None = None
    price_change: float | None = None
    price_changed_at: str | None = None
    is_cheapest: bool = False


class ComparedBasketItem(BaseModel):
    id: str
    query: str
    quantity: int
    offers: dict[StoreId, ComparedStoreOffer]
    cheapest_store: StoreId | None = None
    cheapest_unit_price_store: StoreId | None = None


class StoreBasketSummary(BaseModel):
    store: StoreId
    total: float
    matched_items: int
    total_items: int
    complete: bool
    status: ScrapeStatus
    source: FetchSource = "server"


class CompareResponse(BaseModel):
    items: list[ComparedBasketItem]
    store_summaries: dict[StoreId, StoreBasketSummary]
    best_single_store: StoreId | None = None
    split_basket_total: float
    split_basket_matched_items: int
    potential_savings: float


class ContactSubmissionRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    reply_email: str = Field(min_length=5, max_length=254)
    category: Literal["general", "price_issue", "bug", "privacy", "legal"]
    message: str = Field(min_length=10, max_length=2000)
    consent_given: bool
    is_13_or_older: bool
    guardian_confirmed: bool = False


class ContactSubmissionResponse(BaseModel):
    reference_id: str
    status: Literal["received"]
    created_at: str


class PrivacyRequestCreate(BaseModel):
    request_type: Literal["access", "erasure", "rectification"]
    reply_email: str = Field(min_length=5, max_length=254)
    details: str = Field(default="", max_length=2000)
    consent_given: bool
    is_13_or_older: bool
    guardian_confirmed: bool = False


class PrivacyRequestResponse(BaseModel):
    reference_id: str
    request_type: Literal["access", "erasure", "rectification"]
    status: Literal["received", "completed"]
    created_at: str
    message: str


class SelfServicePrivacyRequest(BaseModel):
    action: Literal["export", "delete"]
    reference_id: str = Field(min_length=6, max_length=64)
    reply_email: str = Field(min_length=5, max_length=254)


class SelfServicePrivacyResponse(BaseModel):
    action: Literal["export", "delete"]
    reference_id: str
    records_deleted: int = 0
    exported_data: dict[str, object] | None = None


class FeatureVoteItem(BaseModel):
    id: str
    title: str
    description: str
    category: str
    status: Literal["planned", "in_progress", "shipped"] = "planned"
    votes: int = Field(ge=0)


class FeatureVotesResponse(BaseModel):
    items: list[FeatureVoteItem]


class CastVoteResponse(BaseModel):
    id: str
    votes: int = Field(ge=0)
    status: Literal["ok"] = "ok"

