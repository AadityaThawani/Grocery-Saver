-- Reference PostgreSQL / Supabase Migration with Row-Level Security (Rule 17)
-- Every table enables RLS with least-privilege policies.
-- Never expose SUPABASE_SERVICE_ROLE_KEY in frontend code.

CREATE TABLE IF NOT EXISTS public.product_prices (
    store TEXT NOT NULL,
    store_product_id TEXT NOT NULL,
    name TEXT NOT NULL,
    brand TEXT,
    price NUMERIC(10, 2) NOT NULL,
    previous_price NUMERIC(10, 2),
    price_change NUMERIC(10, 2),
    loyalty_price NUMERIC(10, 2),
    loyalty_label TEXT,
    unit_price NUMERIC(10, 2),
    unit_measure TEXT,
    unit_price_display TEXT,
    size_text TEXT,
    product_url TEXT NOT NULL,
    in_stock BOOLEAN NOT NULL DEFAULT TRUE,
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    price_changed_at TIMESTAMPTZ,
    PRIMARY KEY (store, store_product_id)
);

CREATE TABLE IF NOT EXISTS public.price_history (
    id BIGSERIAL PRIMARY KEY,
    store TEXT NOT NULL,
    store_product_id TEXT NOT NULL,
    price NUMERIC(10, 2) NOT NULL,
    loyalty_price NUMERIC(10, 2),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_price_history_lookup
    ON public.price_history (store, store_product_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS public.search_cache (
    store TEXT NOT NULL,
    query_norm TEXT NOT NULL,
    payload_json JSONB NOT NULL,
    fetched_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (store, query_norm)
);

CREATE TABLE IF NOT EXISTS public.upstream_usage (
    day_utc DATE PRIMARY KEY,
    call_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
    reference_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    reply_email TEXT NOT NULL,
    email_hash TEXT NOT NULL,
    category TEXT NOT NULL,
    message TEXT NOT NULL,
    is_13_or_older BOOLEAN NOT NULL,
    guardian_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    consent_given BOOLEAN NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.privacy_requests (
    reference_id TEXT PRIMARY KEY,
    request_type TEXT NOT NULL,
    reply_email TEXT NOT NULL,
    email_hash TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    is_13_or_older BOOLEAN NOT NULL,
    guardian_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    consent_given BOOLEAN NOT NULL,
    status TEXT NOT NULL DEFAULT 'received',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- Enable Row-Level Security on EVERY table
ALTER TABLE public.product_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upstream_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;

-- Public read-only access ONLY on shared price catalogue & price history
DROP POLICY IF EXISTS "Public read product prices" ON public.product_prices;
CREATE POLICY "Public read product prices"
    ON public.product_prices FOR SELECT
    TO anon, authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "Public read price history" ON public.price_history;
CREATE POLICY "Public read price history"
    ON public.price_history FOR SELECT
    TO anon, authenticated
    USING (TRUE);

-- Service-role-only access for cache, usage quotas, contact messages, and privacy requests.
-- (With RLS enabled and no policies for anon/authenticated, those roles cannot read or write them.)
DROP POLICY IF EXISTS "Service role full access search_cache" ON public.search_cache;
CREATE POLICY "Service role full access search_cache"
    ON public.search_cache FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Service role full access upstream_usage" ON public.upstream_usage;
CREATE POLICY "Service role full access upstream_usage"
    ON public.upstream_usage FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Service role full access contact_messages" ON public.contact_messages;
CREATE POLICY "Service role full access contact_messages"
    ON public.contact_messages FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Service role full access privacy_requests" ON public.privacy_requests;
CREATE POLICY "Service role full access privacy_requests"
    ON public.privacy_requests FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);
