# Deployment, Hard Spend Caps & Cost Worst-Case Protection (TerreneTech)

This guide covers switching from Netlify to **Vercel** (frontend) + **Render** (persistent FastAPI backend + SQLite price database) behind **Cloudflare** (Free CDN, WAF, and DDoS mitigation), plus exact settings to prevent runaway bills.

---

## 1. GitHub Auto-Deploy Architecture

1. **Merge branch to `main`:** Review and merge `revamp/fastapi-scrapers` into `main` on GitHub (`AadityaThawani/Grocery-Saver`).
2. **Backend (Render via [`render.yaml`](render.yaml)):**
   - In Render Dashboard → **New +** → **Blueprint** → select `AadityaThawani/Grocery-Saver`.
   - Set environment variables:
     - `ADMIN_API_TOKEN`: generate a long random token (e.g. `openssl rand -hex 32`).
     - `CORS_ORIGINS`: set to your exact frontend domain (e.g. `https://grocerysaver.co.uk,https://grocery-saver.vercel.app`).
     - `CONTACT_FORWARD_WEBHOOK` *(optional)*: private webhook endpoint for enquiry notifications.
   - Note: SQLite persists on `/var/data/cache.db` (1 GB disk). If you later switch to **Supabase / PostgreSQL**, apply [`backend/migrations/postgres_rls.sql`](backend/migrations/postgres_rls.sql) first so **Row-Level Security (RLS)** is enabled on every table.
3. **Frontend (Vercel via [`vercel.json`](vercel.json)):**
   - In Vercel Dashboard → **Add New Project** → import `AadityaThawani/Grocery-Saver` (Framework: Vite).
   - Set **Build Env Var**: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`.
   - Once you purchase a custom domain, tighten `connect-src` in `vercel.json` from `https://*.onrender.com https://*.fly.dev` to your exact backend domain.
   - Disconnect the old Netlify site once Vercel is live so there are no duplicate deployments.
4. **CDN / WAF / DDoS Layer (Cloudflare Free Plan):**
   - Point your custom domain's DNS to **Cloudflare** (orange-cloud **Proxied** ON for both `@`/`www` frontend and `api.` backend subdomain).

---

## 2. Exact Hard Caps & Settings to Turn On (Not Just Alerts!)

Budget alerts alone do **not** stop an unexpected bill. Enable these exact hard controls:

### A. Cloudflare (Free Plan — Front Door)
- **SSL/TLS → Overview:** Set mode to **Full (strict)**.
- **Security → Bots:** Turn ON **Bot Fight Mode**.
- **Security → WAF → Rate limiting rules (Free tier includes 1 rule):**
  - Rule name: `Protect API endpoints`
  - Match: `URI Path starts with /api/`
  - Threshold: `30 requests per 10 seconds` per IP (or `60 per minute`) → Action: **Block** for `60 seconds`.
- **Caching → Configuration:** Set **Browser Cache TTL** to `Respect Existing Headers` (honours `vercel.json`'s 1-year `immutable` header on `/assets/*`).
- **Speed → Optimization:** Enable **Auto Minify / Brotli compression**.

### B. Vercel (Frontend)
- **Team Settings → Billing → Spend Management:**
  - Set a monthly **Spend Limit** to **$0** (or your strict max, e.g. **$5**) and enable **Pause Projects when Spend Limit is Reached** (hard pause — not notification-only!).
- **Stay on Hobby / Free serverless budget:** Frontend is static Vite output (`dist/`), so zero expensive Vercel Edge/Serverless compute runs per page view.

### C. Render (FastAPI Backend)
- **Service Settings → Scaling:** Keep **Autoscaling OFF** and **Instances fixed at `1`** (Starter/Free instance; prevents horizontal instance multiplication under attack).
- **Billing → Spending Limits:** Disable overages / keep fixed monthly plan rather than pay-as-you-go scaling.
- **App-Level Hard Caps (already enforced in [`backend/app/config.py`](backend/app/config.py)):**
  - `SCRAPING_ENABLED=true` (instant kill switch — set to `false` to freeze all upstream calls immediately while still serving cached DB data).
  - `MAX_UPSTREAM_CALLS_PER_DAY=500` (atomic SQLite UTC daily counter; cannot be exceeded).
  - `GROCERY_REFRESH_COOLDOWN=21600` (6h default, **5-minute hard minimum** enforced in code).
  - `RATE_LIMIT_API_PER_MIN=30`, `RATE_LIMIT_FORMS_PER_HOUR=5`, basket cap `30` items.

---

## 3. Cost Worst-Case Table (Rule 22)

| Scenario | What Could Happen Without Limits | What Stops It in This Codebase & Host Setup | Maximum Exposure |
|---|---|---|---|
| **DDoS (10,000x traffic spike)** | Bandwidth overages on Vercel + CPU saturation on FastAPI + database lockups. | **1)** Cloudflare proxies DNS, absorbs volumetric L3/L4/L7 DDoS, caches static assets, and blocks >30 req/10s at edge WAF.<br>**2)** Vercel **Spend Limit + Hard Pause** halts serving if exceeded.<br>**3)** Render autoscaling is OFF (fixed 1 instance).<br>**4)** FastAPI `SlidingWindowRateLimiter` returns HTTP `429` before scraping or DB writes occur. | **$0/mo extra** (fixed single-instance Render tier + Vercel hard pause; Cloudflare absorbs static/edge flood). |
| **Viral traffic spike** | Thousands of concurrent users search `"milk"`, hammering supermarket endpoints and causing proxy/compute bills or IP bans. | **1)** Single-flight lock (`_INFLIGHT_LOCKS`) collapses N concurrent searches for the same item into **1** upstream fetch.<br>**2)** Shared SQLite `search_cache` serves all subsequent users for 6 hours.<br>**3)** `MAX_UPSTREAM_CALLS_PER_DAY=500` hard-caps daily upstream fetches, gracefully falling back to saved DB prices. | Max **500 upstream requests/day** total across all users; fixed hosting cost only. |
| **Recursive or polling bug** | A client hook or webhook loops infinitely, multiplying API/DB calls or downstream webhook traffic. | **1)** Backend enforces 300s minimum refresh cooldown; unauthenticated `?refresh=true` is ignored.<br>**2)** Frontend background DB sync uses `db_only: true` (0 upstream scrapes), pauses when tab hidden, and hard-stops after `MAX_BG_SYNCS_PER_SESSION = 30`.<br>**3)** Contact webhook fires once with `timeout=5.0s` and zero retries.<br>**4)** No route calls itself or queues jobs recursively. | Max **30 `db_only` reads per tab session**; **0** recursive upstream loops. |
| **Leaked `ADMIN_API_TOKEN` or `CONTACT_FORWARD_WEBHOOK`** | Attacker repeatedly calls `DELETE /api/cache` + `?refresh=true` to force upstream scraping, or spams webhook. | **1)** `MAX_UPSTREAM_CALLS_PER_DAY=500` still caps daily upstream scraping even with a leaked admin token.<br>**2)** Rate limiter (`30/min` API, `5/hr` forms) still restricts burst speed.<br>**3)** Instant recovery: rotate `ADMIN_API_TOKEN` / `CONTACT_FORWARD_WEBHOOK` in Render env vars or flip `SCRAPING_ENABLED=false` (kill switch).<br>**4)** Zero secrets exist in `src/` or `index.html`. | Capped at `500` upstream scrapes/day & `5` form webhooks/hr/IP until token rotated. |
