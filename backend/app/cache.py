from __future__ import annotations

import json
import sqlite3
import time
from pathlib import Path
from typing import Any

from app.config import settings
from app.models import ScrapedProduct, StoreId, StoreSearchResult


class SQLiteCache:
    """Lightweight SQLite TTL cache for scraped store search results."""

    def __init__(self, db_path: Path | None = None, ttl_seconds: int | None = None) -> None:
        self.db_path = db_path or settings.cache_db_path
        self.ttl_seconds = ttl_seconds if ttl_seconds is not None else settings.cache_ttl_seconds
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=5.0)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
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

    @staticmethod
    def _normalize_query(query: str) -> str:
        return " ".join(query.strip().lower().split())

    def get(self, store: StoreId, query: str) -> StoreSearchResult | None:
        key = self._normalize_query(query)
        now = time.time()
        with self._connect() as conn:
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

            if row["expires_at"] < now:
                conn.execute(
                    "DELETE FROM search_cache WHERE store = ? AND query_norm = ?",
                    (store, key),
                )
                return None

            products_raw: list[dict[str, Any]] = json.loads(row["payload_json"])
            products = [ScrapedProduct.model_validate(item) for item in products_raw]
            return StoreSearchResult(
                store=store,
                status="cached",
                source="cache",
                products=products,
                fetched_at=row["fetched_at"],
            )

    def set(self, store: StoreId, query: str, result: StoreSearchResult) -> None:
        # Only cache successful live scrapes that returned products
        if result.status != "live" or not result.products:
            return

        key = self._normalize_query(query)
        expires_at = time.time() + self.ttl_seconds
        payload = json.dumps([p.model_dump() for p in result.products])
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO search_cache (store, query_norm, payload_json, fetched_at, expires_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(store, query_norm) DO UPDATE SET
                    payload_json = excluded.payload_json,
                    fetched_at = excluded.fetched_at,
                    expires_at = excluded.expires_at
                """,
                (store, key, payload, result.fetched_at, expires_at),
            )

    def clear(self) -> int:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM search_cache")
            return cur.rowcount

    def stats(self) -> dict[str, Any]:
        now = time.time()
        with self._connect() as conn:
            total = conn.execute(
                "SELECT COUNT(*) AS cnt FROM search_cache WHERE expires_at >= ?", (now,)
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
            "active_entries": total,
            "by_store": {row["store"]: row["cnt"] for row in by_store_rows},
            "ttl_seconds": self.ttl_seconds,
        }


cache = SQLiteCache()
