from __future__ import annotations

import contextlib
import hmac
import json
import secrets
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import app.config as app_config
from app.models import FeatureVoteItem, ScrapedProduct, StoreId, StoreSearchResult
from app.security import hash_identifier

ROADMAP_FEATURES: tuple[dict[str, str], ...] = (
    {
        "id": "tier2-auto-trolley",
        "title": "Auto-Fill Supermarket Trolley (Companion Extension)",
        "description": "Automatically add your matched basket items directly into Sainsbury's, Tesco, Waitrose, or Ocado trolleys while logged in.",
        "category": "Shopping",
        "status": "planned",
    },
    {
        "id": "more-supermarkets",
        "title": "More UK Supermarkets (Asda, Morrisons, M&S, Co-op)",
        "description": "Expand comparison coverage beyond the current 6 retailers.",
        "category": "Coverage",
        "status": "planned",
    },
    {
        "id": "price-drop-alerts",
        "title": "Price-Drop Alerts & Historical Price Charts",
        "description": "Track item prices over time and get notified when staples drop in price.",
        "category": "Insights",
        "status": "planned",
    },
    {
        "id": "barcode-scanner",
        "title": "Barcode Scanner for In-Store Price Checks",
        "description": "Scan product barcodes on your phone while shopping to compare instantly.",
        "category": "Mobile",
        "status": "planned",
    },
    {
        "id": "meal-plan-basket",
        "title": "Weekly Meal Planner to Cheapest Basket",
        "description": "Pick recipes for the week and auto-build the cheapest combined supermarket list.",
        "category": "Planning",
        "status": "planned",
    },
    {
        "id": "loyalty-deals-tracker",
        "title": "Clubcard & Nectar Weekly Multi-Buy Optimiser",
        "description": "Factor in 3-for-2, meal deals, and personalised loyalty offers automatically.",
        "category": "Savings",
        "status": "planned",
    },
    {
        "id": "shared-household-lists",
        "title": "Shared Household Shopping Lists",
        "description": "Sync and collaborate on a live comparison basket with family or housemates.",
        "category": "Collaboration",
        "status": "planned",
    },
)

_ROADMAP_FEATURE_IDS: frozenset[str] = frozenset(f["id"] for f in ROADMAP_FEATURES)


class SQLiteCache:
    """Shared SQLite price database, TTL cache, quota tracker, and compliance store."""

    def __init__(self, db_path: Path | None = None, ttl_seconds: int | None = None) -> None:
        self._custom_db_path: Path | None = db_path
        self._custom_ttl_seconds: int | None = ttl_seconds
        self._initialized_paths: set[Path] = set()
        self._ensure_schema(self.db_path)

    @property
    def db_path(self) -> Path:
        if self._custom_db_path is not None:
            return self._custom_db_path
        return app_config.settings.cache_db_path

    @db_path.setter
    def db_path(self, value: Path) -> None:
        self._custom_db_path = value
        self._ensure_schema(value)

    @property
    def ttl_seconds(self) -> int:
        if self._custom_ttl_seconds is not None:
            return self._custom_ttl_seconds
        return app_config.settings.cache_ttl_seconds

    @ttl_seconds.setter
    def ttl_seconds(self, value: int) -> None:
        self._custom_ttl_seconds = value

    def _raw_connect(self, path: Path) -> sqlite3.Connection:
        path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(path), timeout=5.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA busy_timeout=5000;")
        return conn

    def _ensure_schema(self, path: Path) -> None:
        if path in self._initialized_paths and path.exists():
            return
        with contextlib.closing(self._raw_connect(path)) as conn:
            with conn:
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS search_cache (
                        store TEXT NOT NULL,
                        query_norm TEXT NOT NULL,
                        payload_json TEXT NOT NULL,
                        fetched_at TEXT NOT NULL,
                        expires_at REAL NOT NULL,
                        PRIMARY KEY (store, query_norm)
                    )
                    """
                )
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_search_cache_expires ON search_cache(expires_at)"
                )
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS product_prices (
                        store TEXT NOT NULL,
                        store_product_id TEXT NOT NULL,
                        name TEXT NOT NULL,
                        brand TEXT,
                        price REAL NOT NULL,
                        previous_price REAL,
                        price_change REAL,
                        loyalty_price REAL,
                        loyalty_label TEXT,
                        unit_price REAL,
                        unit_measure TEXT,
                        unit_price_display TEXT,
                        size_text TEXT,
                        product_url TEXT NOT NULL,
                        in_stock INTEGER NOT NULL DEFAULT 1,
                        first_seen_at TEXT NOT NULL,
                        last_seen_at TEXT NOT NULL,
                        price_changed_at TEXT,
                        PRIMARY KEY (store, store_product_id)
                    )
                    """
                )
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS price_history (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        store TEXT NOT NULL,
                        store_product_id TEXT NOT NULL,
                        price REAL NOT NULL,
                        loyalty_price REAL,
                        recorded_at TEXT NOT NULL
                    )
                    """
                )
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_price_history_lookup "
                    "ON price_history(store, store_product_id, recorded_at)"
                )
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS upstream_usage (
                        day_utc TEXT PRIMARY KEY,
                        call_count INTEGER NOT NULL
                    )
                    """
                )
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS contact_messages (
                        reference_id TEXT PRIMARY KEY,
                        name TEXT NOT NULL,
                        reply_email TEXT NOT NULL,
                        email_hash TEXT NOT NULL,
                        category TEXT NOT NULL,
                        message TEXT NOT NULL,
                        is_13_or_older INTEGER NOT NULL,
                        guardian_confirmed INTEGER NOT NULL,
                        consent_given INTEGER NOT NULL,
                        created_at TEXT NOT NULL
                    )
                    """
                )
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS privacy_requests (
                        reference_id TEXT PRIMARY KEY,
                        request_type TEXT NOT NULL,
                        reply_email TEXT NOT NULL,
                        email_hash TEXT NOT NULL,
                        details TEXT NOT NULL,
                        is_13_or_older INTEGER NOT NULL,
                        guardian_confirmed INTEGER NOT NULL,
                        consent_given INTEGER NOT NULL,
                        status TEXT NOT NULL,
                        created_at TEXT NOT NULL,
                        completed_at TEXT
                    )
                    """
                )
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS feature_votes (
                        feature_id TEXT PRIMARY KEY,
                        votes INTEGER NOT NULL DEFAULT 0,
                        updated_at TEXT NOT NULL
                    )
                    """
                )
                now_iso = datetime.now(timezone.utc).isoformat()
                for feat in ROADMAP_FEATURES:
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO feature_votes (feature_id, votes, updated_at)
                        VALUES (?, 0, ?)
                        """,
                        (feat["id"], now_iso),
                    )
        self._initialized_paths.add(path)

    def _connect(self) -> sqlite3.Connection:
        path = self.db_path
        self._ensure_schema(path)
        return self._raw_connect(path)

    @staticmethod
    def _normalize_query(query: str) -> str:
        return " ".join(query.strip().lower().split())

    @staticmethod
    def _enrich_products_with_conn(
        conn: sqlite3.Connection,
        products: list[ScrapedProduct],
        overwrite_price_from_db: bool = True,
    ) -> list[ScrapedProduct]:
        allow_images = app_config.settings.allow_external_product_images
        enriched: list[ScrapedProduct] = []
        for prod in products:
            img = prod.image_url if allow_images else None
            row = conn.execute(
                """
                SELECT price, previous_price, price_change, price_changed_at,
                       loyalty_price, loyalty_label, unit_price, unit_measure, unit_price_display
                FROM product_prices
                WHERE store = ? AND store_product_id = ?
                """,
                (prod.store, prod.store_product_id),
            ).fetchone()
            if row is not None:
                updates: dict[str, Any] = {
                    "previous_price": row["previous_price"],
                    "price_change": row["price_change"],
                    "price_changed_at": row["price_changed_at"],
                    "image_url": img,
                }
                if overwrite_price_from_db:
                    updates.update(
                        {
                            "price": float(row["price"]),
                            "loyalty_price": row["loyalty_price"],
                            "loyalty_label": row["loyalty_label"],
                            "unit_price": row["unit_price"],
                            "unit_measure": row["unit_measure"],
                            "unit_price_display": row["unit_price_display"],
                        }
                    )
                enriched.append(prod.model_copy(update=updates))
            else:
                enriched.append(prod.model_copy(update={"image_url": img}))
        return enriched

    def enrich_products(
        self,
        products: list[ScrapedProduct],
        overwrite_price_from_db: bool = False,
    ) -> list[ScrapedProduct]:
        if not products:
            return []
        with contextlib.closing(self._connect()) as conn:
            return self._enrich_products_with_conn(
                conn, products, overwrite_price_from_db=overwrite_price_from_db
            )

    def get(
        self,
        store: StoreId,
        query: str,
        allow_stale: bool = False,
    ) -> StoreSearchResult | None:
        key = self._normalize_query(query)
        now = time.time()
        with contextlib.closing(self._connect()) as conn:
            row = conn.execute(
                """
                SELECT payload_json, fetched_at, expires_at
                FROM search_cache
                WHERE store = ? AND query_norm = ?
                """,
                (store, key),
            ).fetchone()

            if row is None:
                return None

            if not allow_stale and float(row["expires_at"]) < now:
                return None

            products_raw: list[dict[str, Any]] = json.loads(row["payload_json"])
            products = [ScrapedProduct.model_validate(item) for item in products_raw]
            enriched = self._enrich_products_with_conn(
                conn, products, overwrite_price_from_db=True
            )
            return StoreSearchResult(
                store=store,
                status="cached",
                source="cache",
                products=enriched,
                fetched_at=row["fetched_at"],
            )

    def set(self, store: StoreId, query: str, result: StoreSearchResult) -> None:
        # Only cache successful live scrapes that returned products
        if result.status != "live" or not result.products:
            return

        key = self._normalize_query(query)
        expires_at = time.time() + self.ttl_seconds
        now_iso = result.fetched_at or datetime.now(timezone.utc).isoformat()
        allow_images = app_config.settings.allow_external_product_images

        with contextlib.closing(self._connect()) as conn:
            with conn:
                enriched_products: list[ScrapedProduct] = []
                for prod in result.products:
                    img = prod.image_url if allow_images else None
                    existing = conn.execute(
                        """
                        SELECT price, previous_price, price_change, price_changed_at
                        FROM product_prices
                        WHERE store = ? AND store_product_id = ?
                        """,
                        (prod.store, prod.store_product_id),
                    ).fetchone()

                    if existing is not None:
                        existing_price = float(existing["price"])
                        if abs(existing_price - prod.price) >= 0.005:
                            prev_price: float | None = round(existing_price, 2)
                            price_change: float | None = round(prod.price - existing_price, 2)
                            price_changed_at: str | None = now_iso
                            conn.execute(
                                """
                                INSERT INTO price_history
                                (store, store_product_id, price, loyalty_price, recorded_at)
                                VALUES (?, ?, ?, ?, ?)
                                """,
                                (
                                    prod.store,
                                    prod.store_product_id,
                                    prod.price,
                                    prod.loyalty_price,
                                    now_iso,
                                ),
                            )
                        else:
                            prev_price = existing["previous_price"]
                            price_change = existing["price_change"]
                            price_changed_at = existing["price_changed_at"]

                        conn.execute(
                            """
                            UPDATE product_prices
                            SET name = ?, brand = ?, price = ?, previous_price = ?, price_change = ?,
                                loyalty_price = ?, loyalty_label = ?, unit_price = ?, unit_measure = ?,
                                unit_price_display = ?, size_text = ?, product_url = ?, in_stock = ?,
                                last_seen_at = ?, price_changed_at = ?
                            WHERE store = ? AND store_product_id = ?
                            """,
                            (
                                prod.name,
                                prod.brand,
                                prod.price,
                                prev_price,
                                price_change,
                                prod.loyalty_price,
                                prod.loyalty_label,
                                prod.unit_price,
                                prod.unit_measure,
                                prod.unit_price_display,
                                prod.size_text,
                                prod.product_url,
                                1 if prod.in_stock else 0,
                                now_iso,
                                price_changed_at,
                                prod.store,
                                prod.store_product_id,
                            ),
                        )
                    else:
                        prev_price = prod.previous_price
                        price_change = prod.price_change
                        price_changed_at = prod.price_changed_at
                        conn.execute(
                            """
                            INSERT INTO product_prices (
                                store, store_product_id, name, brand, price,
                                previous_price, price_change, loyalty_price, loyalty_label,
                                unit_price, unit_measure, unit_price_display, size_text,
                                product_url, in_stock, first_seen_at, last_seen_at, price_changed_at
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            """,
                            (
                                prod.store,
                                prod.store_product_id,
                                prod.name,
                                prod.brand,
                                prod.price,
                                prev_price,
                                price_change,
                                prod.loyalty_price,
                                prod.loyalty_label,
                                prod.unit_price,
                                prod.unit_measure,
                                prod.unit_price_display,
                                prod.size_text,
                                prod.product_url,
                                1 if prod.in_stock else 0,
                                now_iso,
                                now_iso,
                                price_changed_at,
                            ),
                        )
                        conn.execute(
                            """
                            INSERT INTO price_history
                            (store, store_product_id, price, loyalty_price, recorded_at)
                            VALUES (?, ?, ?, ?, ?)
                            """,
                            (
                                prod.store,
                                prod.store_product_id,
                                prod.price,
                                prod.loyalty_price,
                                now_iso,
                            ),
                        )

                    enriched_products.append(
                        prod.model_copy(
                            update={
                                "previous_price": prev_price,
                                "price_change": price_change,
                                "price_changed_at": price_changed_at,
                                "image_url": img,
                            }
                        )
                    )

                payload = json.dumps([p.model_dump() for p in enriched_products])
                conn.execute(
                    """
                    INSERT INTO search_cache (store, query_norm, payload_json, fetched_at, expires_at)
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT(store, query_norm) DO UPDATE SET
                        payload_json = excluded.payload_json,
                        fetched_at = excluded.fetched_at,
                        expires_at = excluded.expires_at
                    """,
                    (store, key, payload, now_iso, expires_at),
                )

    def consume_upstream_quota(self, max_per_day: int) -> bool:
        """Atomically check and increment today's UTC upstream scrape counter."""
        if max_per_day <= 0:
            return False
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        with contextlib.closing(self._connect()) as conn:
            conn.isolation_level = None
            conn.execute("BEGIN IMMEDIATE")
            try:
                row = conn.execute(
                    "SELECT call_count FROM upstream_usage WHERE day_utc = ?",
                    (today,),
                ).fetchone()
                if row is None:
                    conn.execute(
                        "INSERT INTO upstream_usage (day_utc, call_count) VALUES (?, 1)",
                        (today,),
                    )
                    conn.execute("COMMIT")
                    return True
                if int(row["call_count"]) >= max_per_day:
                    conn.execute("ROLLBACK")
                    return False
                conn.execute(
                    "UPDATE upstream_usage SET call_count = call_count + 1 WHERE day_utc = ?",
                    (today,),
                )
                conn.execute("COMMIT")
                return True
            except Exception:
                conn.execute("ROLLBACK")
                raise

    def get_upstream_calls_today(self) -> int:
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        with contextlib.closing(self._connect()) as conn:
            row = conn.execute(
                "SELECT call_count FROM upstream_usage WHERE day_utc = ?",
                (today,),
            ).fetchone()
            return int(row["call_count"]) if row is not None else 0

    def save_contact_message(
        self,
        *,
        name: str,
        reply_email: str,
        category: str,
        message: str,
        is_13_or_older: bool,
        guardian_confirmed: bool,
        consent_given: bool,
    ) -> tuple[str, str]:
        reference_id = "TT-" + secrets.token_urlsafe(12)
        created_at = datetime.now(timezone.utc).isoformat()
        email_hash = hash_identifier(reply_email)
        with contextlib.closing(self._connect()) as conn:
            with conn:
                conn.execute(
                    """
                    INSERT INTO contact_messages (
                        reference_id, name, reply_email, email_hash, category,
                        message, is_13_or_older, guardian_confirmed, consent_given, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        reference_id,
                        name,
                        reply_email,
                        email_hash,
                        category,
                        message,
                        1 if is_13_or_older else 0,
                        1 if guardian_confirmed else 0,
                        1 if consent_given else 0,
                        created_at,
                    ),
                )
        return reference_id, created_at

    def save_privacy_request(
        self,
        *,
        request_type: str,
        reply_email: str,
        details: str,
        is_13_or_older: bool,
        guardian_confirmed: bool,
        consent_given: bool,
    ) -> tuple[str, str]:
        reference_id = "PR-" + secrets.token_urlsafe(12)
        created_at = datetime.now(timezone.utc).isoformat()
        email_hash = hash_identifier(reply_email)
        with contextlib.closing(self._connect()) as conn:
            with conn:
                conn.execute(
                    """
                    INSERT INTO privacy_requests (
                        reference_id, request_type, reply_email, email_hash, details,
                        is_13_or_older, guardian_confirmed, consent_given, status, created_at, completed_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'received', ?, NULL)
                    """,
                    (
                        reference_id,
                        request_type,
                        reply_email,
                        email_hash,
                        details,
                        1 if is_13_or_older else 0,
                        1 if guardian_confirmed else 0,
                        1 if consent_given else 0,
                        created_at,
                    ),
                )
        return reference_id, created_at

    def self_service_export(
        self,
        reference_id: str,
        reply_email: str,
    ) -> dict[str, object] | None:
        expected_hash = hash_identifier(reply_email)
        with contextlib.closing(self._connect()) as conn:
            contact_row = conn.execute(
                """
                SELECT reference_id, name, reply_email, email_hash, category, message,
                       is_13_or_older, guardian_confirmed, consent_given, created_at
                FROM contact_messages
                WHERE reference_id = ?
                """,
                (reference_id,),
            ).fetchone()
            if contact_row is not None and hmac.compare_digest(
                str(contact_row["email_hash"]), expected_hash
            ):
                return {
                    "record_type": "contact_message",
                    "reference_id": contact_row["reference_id"],
                    "name": contact_row["name"],
                    "reply_email": contact_row["reply_email"],
                    "category": contact_row["category"],
                    "message": contact_row["message"],
                    "is_13_or_older": bool(contact_row["is_13_or_older"]),
                    "guardian_confirmed": bool(contact_row["guardian_confirmed"]),
                    "consent_given": bool(contact_row["consent_given"]),
                    "created_at": contact_row["created_at"],
                }

            privacy_row = conn.execute(
                """
                SELECT reference_id, request_type, reply_email, email_hash, details,
                       is_13_or_older, guardian_confirmed, consent_given, status, created_at, completed_at
                FROM privacy_requests
                WHERE reference_id = ?
                """,
                (reference_id,),
            ).fetchone()
            if privacy_row is not None and hmac.compare_digest(
                str(privacy_row["email_hash"]), expected_hash
            ):
                return {
                    "record_type": "privacy_request",
                    "reference_id": privacy_row["reference_id"],
                    "request_type": privacy_row["request_type"],
                    "reply_email": privacy_row["reply_email"],
                    "details": privacy_row["details"],
                    "is_13_or_older": bool(privacy_row["is_13_or_older"]),
                    "guardian_confirmed": bool(privacy_row["guardian_confirmed"]),
                    "consent_given": bool(privacy_row["consent_given"]),
                    "status": privacy_row["status"],
                    "created_at": privacy_row["created_at"],
                    "completed_at": privacy_row["completed_at"],
                }
        return None

    def self_service_delete(self, reference_id: str, reply_email: str) -> int:
        expected_hash = hash_identifier(reply_email)
        deleted = 0
        with contextlib.closing(self._connect()) as conn:
            with conn:
                contact_row = conn.execute(
                    "SELECT email_hash FROM contact_messages WHERE reference_id = ?",
                    (reference_id,),
                ).fetchone()
                if contact_row is not None and hmac.compare_digest(
                    str(contact_row["email_hash"]), expected_hash
                ):
                    cur = conn.execute(
                        "DELETE FROM contact_messages WHERE reference_id = ?",
                        (reference_id,),
                    )
                    deleted += cur.rowcount

                privacy_row = conn.execute(
                    "SELECT email_hash FROM privacy_requests WHERE reference_id = ?",
                    (reference_id,),
                ).fetchone()
                if privacy_row is not None and hmac.compare_digest(
                    str(privacy_row["email_hash"]), expected_hash
                ):
                    cur = conn.execute(
                        "DELETE FROM privacy_requests WHERE reference_id = ?",
                        (reference_id,),
                    )
                    deleted += cur.rowcount
        return deleted

    def list_inbox(self, limit: int = 50) -> dict[str, list[dict[str, Any]]]:
        safe_limit = max(1, min(200, limit))
        with contextlib.closing(self._connect()) as conn:
            contacts = [
                dict(row)
                for row in conn.execute(
                    """
                    SELECT reference_id, name, reply_email, category, message,
                           is_13_or_older, guardian_confirmed, consent_given, created_at
                    FROM contact_messages
                    ORDER BY created_at DESC
                    LIMIT ?
                    """,
                    (safe_limit,),
                ).fetchall()
            ]
            privacy = [
                dict(row)
                for row in conn.execute(
                    """
                    SELECT reference_id, request_type, reply_email, details,
                           is_13_or_older, guardian_confirmed, consent_given,
                           status, created_at, completed_at
                    FROM privacy_requests
                    ORDER BY created_at DESC
                    LIMIT ?
                    """,
                    (safe_limit,),
                ).fetchall()
            ]
        return {"contact_messages": contacts, "privacy_requests": privacy}

    def clear(self) -> int:
        with contextlib.closing(self._connect()) as conn:
            with conn:
                cur = conn.execute("DELETE FROM search_cache")
                return cur.rowcount

    def stats(self) -> dict[str, Any]:
        now = time.time()
        with contextlib.closing(self._connect()) as conn:
            active_entries = conn.execute(
                "SELECT COUNT(*) AS cnt FROM search_cache WHERE expires_at >= ?", (now,)
            ).fetchone()["cnt"]
            tracked_products = conn.execute(
                "SELECT COUNT(*) AS cnt FROM product_prices"
            ).fetchone()["cnt"]
            history_count = conn.execute(
                "SELECT COUNT(*) AS cnt FROM price_history"
            ).fetchone()["cnt"]
            by_store_rows = conn.execute(
                """
                SELECT store, COUNT(*) AS cnt
                FROM search_cache
                WHERE expires_at >= ?
                GROUP BY store
                """,
                (now,),
            ).fetchall()
        return {
            "active_entries": active_entries,
            "tracked_products": tracked_products,
            "price_changes_recorded": max(0, int(history_count) - int(tracked_products)),
            "upstream_calls_today": self.get_upstream_calls_today(),
            "max_upstream_calls_per_day": app_config.settings.max_upstream_calls_per_day,
            "by_store": {row["store"]: row["cnt"] for row in by_store_rows},
            "ttl_seconds": self.ttl_seconds,
            "scraping_enabled": app_config.settings.scraping_enabled,
        }

    def list_feature_votes(self) -> list[FeatureVoteItem]:
        with contextlib.closing(self._connect()) as conn:
            rows = conn.execute(
                "SELECT feature_id, votes FROM feature_votes"
            ).fetchall()
        counts = {str(row["feature_id"]): int(row["votes"]) for row in rows}
        items = [
            FeatureVoteItem(
                id=feat["id"],
                title=feat["title"],
                description=feat["description"],
                category=feat["category"],
                status=feat["status"],  # type: ignore[arg-type]
                votes=counts.get(feat["id"], 0),
            )
            for feat in ROADMAP_FEATURES
        ]
        # Sort by votes descending while preserving curated seed order on ties
        items.sort(key=lambda item: item.votes, reverse=True)
        return items

    def increment_feature_vote(self, feature_id: str) -> int | None:
        if feature_id not in _ROADMAP_FEATURE_IDS:
            return None
        now_iso = datetime.now(timezone.utc).isoformat()
        with contextlib.closing(self._connect()) as conn:
            with conn:
                conn.execute(
                    """
                    INSERT INTO feature_votes (feature_id, votes, updated_at)
                    VALUES (?, 1, ?)
                    ON CONFLICT(feature_id) DO UPDATE SET
                        votes = votes + 1,
                        updated_at = excluded.updated_at
                    """,
                    (feature_id, now_iso),
                )
                row = conn.execute(
                    "SELECT votes FROM feature_votes WHERE feature_id = ?",
                    (feature_id,),
                ).fetchone()
                return int(row["votes"]) if row is not None else 1


cache = SQLiteCache()

