from pathlib import Path

import pytest

import app.config as app_config
from app.cache import cache
from app.config import Settings
from app.main import rate_limiter
from app.scrapers.registry import _INFLIGHT_LOCKS


@pytest.fixture(autouse=True)
def isolated_backend_state(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Isolate SQLite DB, config settings, rate limiter, and single-flight locks per test."""
    test_db = tmp_path / "test_cache.db"
    test_settings = Settings(
        cache_db_path=test_db,
        refresh_cooldown_seconds=21600,
        cache_ttl_seconds=21600,
        max_upstream_calls_per_day=500,
        scraping_enabled=True,
        allow_external_product_images=False,
        admin_api_token="test-admin-token-123",
        contact_forward_webhook=None,
        rate_limit_api_per_min=30,
        rate_limit_forms_per_hour=5,
    )
    monkeypatch.setattr(app_config, "settings", test_settings)
    cache._custom_db_path = None
    cache._custom_ttl_seconds = None
    cache._initialized_paths.clear()
    cache._ensure_schema(test_db)
    rate_limiter.reset()
    _INFLIGHT_LOCKS.clear()
    yield
    rate_limiter.reset()
    _INFLIGHT_LOCKS.clear()
