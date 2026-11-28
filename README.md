# Grocery Saver

Standalone UK supermarket price comparison web app powered by a **Python FastAPI** scraping backend and a **React + TypeScript + Vite** frontend.

## Supported Supermarkets

- **Sainsbury's** (including Nectar loyalty pricing)
- **Waitrose** (including MyWaitrose offers)
- **Tesco** (including Clubcard pricing)
- **Lidl** (including Lidl Plus offers)
- **Aldi**
- **Ocado**

## Features

- **User-IP Fetching Mode**:
  - **Direct Browser IP**: Fetches CORS-open stores (Lidl) straight from the user's browser IP—zero backend rate-limiting.
  - **Companion Browser Extension (`extension/`)**: A lightweight Manifest V3 extension that lets the user's browser fetch all 6 supermarkets directly from their own residential IP (with `credentials: "omit"` so no personal store cookies are ever sent) and hands raw responses to `POST /api/parse-raw` for normalization.
- Real-time concurrent scraping fallback via FastAPI (`httpx` HTTP/2 + BeautifulSoup4) with SQLite TTL caching (6-hour default TTL)
- Honest per-store status reporting (`Live`, `Cached`, `WAF Blocked`, `Error`) — never falls back to fake/random prices
- Unit-price normalization (`£/kg`, `£/L`) and store-brand stripping for cross-store matching
- Loyalty price toggle, item quantity steppers, manual product swap per store, best single-store vs. split-basket savings, and `localStorage` basket persistence

## Enabling All 6 Stores via Your Own IP (Companion Extension)

1. Open `chrome://extensions` (Chrome, Edge, Brave, or Arc).
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `extension/` directory in this repo.
4. Refresh the Grocery Saver web app — the controls bar will show **Your IP: All 6 Stores**.

## Running Locally

### 1. Start the Python FastAPI Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs will be available at `http://localhost:8000/docs`.

#### Optional Environment Variables

| Variable | Default | Description |
|---|---|---|
| `GROCERY_CACHE_TTL` | `21600` (6h) | Cache duration in seconds |
| `GROCERY_CACHE_DB` | `backend/cache.db` | Path to SQLite cache database |
| `SCRAPER_TIMEOUT` | `12.0` | HTTP request timeout per store (seconds) |
| `SCRAPER_PROXY_URL` | *(none)* | Optional HTTP/HTTPS proxy URL for UK IP routing |

### 2. Start the Frontend

```bash
npm install
npm run dev
```

Vite proxies `/api/*` requests to `http://127.0.0.1:8000` automatically.

## Running Tests

```bash
cd backend
PYTHONPATH=. pytest -v
```
