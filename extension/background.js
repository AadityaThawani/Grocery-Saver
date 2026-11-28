// Background service worker for Grocery Saver — Local IP Fetcher
// Fetches only from the 6 allowlisted UK supermarket search endpoints using the user's IP.
// Always sends credentials: "omit" so personal store cookies are never included.

const REQUEST_TIMEOUT_MS = 12000;

function buildStoreRequest(store, rawQuery, limit = 10) {
  const query = String(rawQuery || "").trim().slice(0, 120);
  const count = Math.max(1, Math.min(20, Number(limit) || 10));

  switch (store) {
    case "lidl": {
      const params = new URLSearchParams({
        q: query,
        assortment: "GB",
        locale: "en_GB",
        version: "v2.0.0",
        fetchsize: String(count),
      });
      return {
        url: `https://www.lidl.co.uk/q/api/search?${params.toString()}`,
        init: {
          method: "GET",
          credentials: "omit",
          headers: {
            Accept: "application/json, text/plain, */*",
          },
        },
      };
    }

    case "sainsburys": {
      const params = new URLSearchParams({
        "filter[keyword]": query,
        page_number: "1",
        page_size: String(count),
        sort_order: "FAVOURITES_FIRST",
      });
      return {
        url: `https://www.sainsburys.co.uk/groceries-api/gol-services/product/v1/product?${params.toString()}`,
        init: {
          method: "GET",
          credentials: "omit",
          headers: {
            Accept: "application/json",
          },
        },
      };
    }

    case "waitrose": {
      return {
        url: "https://www.waitrose.com/api/content-prod/v2/cms/publish/productcontent/search/-1?clientType=WEB_APP",
        init: {
          method: "POST",
          credentials: "omit",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            customerSearchRequest: {
              queryParams: {
                size: count,
                searchTerm: query,
                sortBy: "RELEVANCE",
              },
            },
          }),
        },
      };
    }

    case "tesco": {
      const params = new URLSearchParams({
        query,
        count: String(count),
      });
      return {
        url: `https://www.tesco.com/groceries/en-GB/search?${params.toString()}`,
        init: {
          method: "GET",
          credentials: "omit",
          headers: {
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          },
        },
      };
    }

    case "aldi": {
      const params = new URLSearchParams({
        currency: "GBP",
        serviceType: "walk-in",
        q: query,
        limit: String(count),
        offset: "0",
        sort: "relevance",
      });
      return {
        url: `https://api.aldi.co.uk/v3/product-search?${params.toString()}`,
        init: {
          method: "GET",
          credentials: "omit",
          headers: {
            Accept: "application/json",
          },
        },
      };
    }

    case "ocado": {
      const params = new URLSearchParams({ entry: query });
      return {
        url: `https://www.ocado.com/search?${params.toString()}`,
        init: {
          method: "GET",
          credentials: "omit",
          headers: {
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          },
        },
      };
    }

    default:
      return null;
  }
}

async function handleStoreFetch(message) {
  const req = buildStoreRequest(message.store, message.query, message.limit);
  if (!req) {
    return { ok: false, status: 400, error: `Unsupported store: ${message.store}` };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(req.url, {
      ...req.init,
      signal: controller.signal,
    });
    const body = await response.text();
    const contentType = response.headers.get("content-type") || "";

    if (response.status === 403 || response.status === 429 || response.status === 202) {
      return {
        ok: false,
        blocked: true,
        status: response.status,
        contentType,
        error: `${message.store} returned HTTP ${response.status} from your network.`,
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        contentType,
        error: `${message.store} returned HTTP ${response.status}.`,
      };
    }

    return {
      ok: true,
      status: response.status,
      contentType,
      body,
    };
  } catch (err) {
    const isTimeout = err && err.name === "AbortError";
    return {
      ok: false,
      status: 0,
      error: isTimeout
        ? `${message.store} timed out after ${REQUEST_TIMEOUT_MS / 1000}s.`
        : `Network error fetching ${message.store}: ${err?.message || String(err)}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== "GROCERY_SAVER_BG_FETCH") {
    return false;
  }
  handleStoreFetch(message).then(sendResponse);
  return true; // keep message channel open for async response
});
