# Grocery Saver (by TerreneTech)

Standalone UK supermarket price comparison web app powered by a **Python FastAPI** shared-database backend and a **React + TypeScript + Vite** frontend.

## Supported Supermarkets

- **Sainsbury's** (including Nectar pricing)
- **Waitrose** (including MyWaitrose offers)
- **Tesco** (including Clubcard pricing)
- **Lidl** (including Lidl Plus offers)
- **Aldi**
- **Ocado**

## Key Features & Safeguards

- **Shared SQLite Price Database & History (`backend/app/cache.py`):** Stores scraped prices, tracks `previous_price` / `price_change` / `price_changed_at`, and allows existing carts to sync against the shared DB (`db_only: true`) with zero extra supermarket requests.
- **Runaway-Bill & Scraper Controls:** 6-hour refresh cooldown (5-minute hard minimum), single-flight request deduplication, `MAX_UPSTREAM_CALLS_PER_DAY=500` atomic quota, `SCRAPING_ENABLED` kill switch, 30-item basket cap, and salted-IP sliding-window rate limiting.
- **UK GDPR / PECR & Accessibility (WCAG 2.2 AA):**
  - Self-hosted fonts (`@fontsource/*` SIL OFL 1.1) and ISC `lucide-react` icons — zero Google Fonts CDN calls, zero analytics/ad SDKs, and external scraped product images stripped by default (`ALLOW_EXTERNAL_PRODUCT_IMAGES=false`).
  - Blocking cookie/storage consent banner (`Reject optional` and `Accept optional` with equal prominence) gating optional UK outcode and frequently bought items.
  - Legal & trust routes: `/privacy`, `/terms`, `/cookies`, `/contact` (proxied to TerreneTech without exposing operator email), `/privacy-request` (instant JSON export & permanent deletion), and `/licences`.
- **Opt-In User-IP Mode & Companion Extension (`extension/`):** Off by default until switched on by the user; fetches Lidl directly (CORS-open) or all 6 stores via the optional Manifest V3 extension using `credentials: "omit"`.

## Running Locally

### 1. Start the Python FastAPI Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Start the Frontend

```bash
npm install
npm run dev
```

Vite proxies `/api/*` requests to `http://127.0.0.1:8000` automatically.

## Running Tests & Builds

```bash
cd backend && PYTHONPATH=. pytest -v
npm run lint && npx tsc -p tsconfig.app.json --noEmit && npm run build
```

## Deployment & Hard Spend Caps

See [`DEPLOYMENT_AND_COSTS.md`](DEPLOYMENT_AND_COSTS.md) for Vercel + Render + Cloudflare setup, exact hard spend-cap settings, and the cost worst-case matrix.
