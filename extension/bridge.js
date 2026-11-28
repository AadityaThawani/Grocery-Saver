// Content script bridge between the Grocery Saver web app and the extension service worker.

const EXTENSION_VERSION = "2.1.0";
const ALLOWED_STORES = new Set([
  "sainsburys",
  "waitrose",
  "tesco",
  "lidl",
  "aldi",
  "ocado",
]);

function announceReady() {
  try {
    document.documentElement.dataset.grocerySaverExtension = EXTENSION_VERSION;
    window.dispatchEvent(
      new CustomEvent("grocery-saver-extension-ready", {
        detail: { version: EXTENSION_VERSION },
      })
    );
  } catch {
    // ignore
  }
}

announceReady();
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", announceReady, { once: true });
}

window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "GROCERY_SAVER_PING") {
    window.postMessage(
      {
        type: "GROCERY_SAVER_PONG",
        version: EXTENSION_VERSION,
      },
      "*"
    );
    return;
  }

  if (data.type !== "GROCERY_SAVER_FETCH_REQUEST") return;

  const { requestId, store, query, limit } = data;
  if (
    typeof requestId !== "string" ||
    !ALLOWED_STORES.has(store) ||
    typeof query !== "string" ||
    query.trim().length === 0 ||
    query.length > 120
  ) {
    window.postMessage(
      {
        type: "GROCERY_SAVER_FETCH_RESPONSE",
        requestId,
        ok: false,
        error: "Invalid fetch request parameters.",
      },
      "*"
    );
    return;
  }

  chrome.runtime.sendMessage(
    {
      type: "GROCERY_SAVER_BG_FETCH",
      store,
      query: query.trim(),
      limit: Number(limit) || 10,
    },
    (response) => {
      if (chrome.runtime.lastError) {
        window.postMessage(
          {
            type: "GROCERY_SAVER_FETCH_RESPONSE",
            requestId,
            ok: false,
            error: chrome.runtime.lastError.message,
          },
          "*"
        );
        return;
      }

      window.postMessage(
        {
          type: "GROCERY_SAVER_FETCH_RESPONSE",
          requestId,
          ...(response || { ok: false, error: "Empty response from extension" }),
        },
        "*"
      );
    }
  );
});
