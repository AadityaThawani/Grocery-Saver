import {
  StoreId,
  StoreSearchResult,
  parseRawStorePayload,
} from "@/lib/api";

// Stores that send Access-Control-Allow-Origin: * on simple GET requests
// and can be fetched directly from the user's browser IP with no extension.
export const DIRECT_CORS_STORES: ReadonlySet<StoreId> = new Set<StoreId>(["lidl"]);

const CLIENT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const EXTENSION_TIMEOUT_MS = 14000;

interface CacheEntry {
  result: StoreSearchResult;
  expiresAt: number;
}

const clientCache = new Map<string, CacheEntry>();

function cacheKey(store: StoreId, query: string): string {
  return `${store}::${query.trim().toLowerCase()}`;
}

export function clearClientCache(): void {
  clientCache.clear();
}

function getCached(store: StoreId, query: string): StoreSearchResult | null {
  const entry = clientCache.get(cacheKey(store, query));
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    clientCache.delete(cacheKey(store, query));
    return null;
  }
  return entry.result;
}

function setCached(store: StoreId, query: string, result: StoreSearchResult): void {
  if (result.status !== "live") return;
  clientCache.set(cacheKey(store, query), {
    result,
    expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
  });
}

export function isExtensionDetectedSync(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(document.documentElement.dataset.grocerySaverExtension);
}

export function detectCompanionExtension(timeoutMs = 350): Promise<string | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const existing = document.documentElement.dataset.grocerySaverExtension;
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (version: string | null) => {
      if (settled) return;
      settled = true;
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
      resolve(version);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (event.data?.type === "GROCERY_SAVER_PONG") {
        finish(String(event.data.version || "detected"));
      }
    };

    window.addEventListener("message", onMessage);
    window.postMessage({ type: "GROCERY_SAVER_PING" }, "*");

    const timer = window.setTimeout(() => {
      const late = document.documentElement.dataset.grocerySaverExtension;
      finish(late ?? null);
    }, timeoutMs);
  });
}

interface ExtensionFetchReply {
  ok: boolean;
  blocked?: boolean;
  status?: number;
  contentType?: string;
  body?: string;
  error?: string;
}

function fetchViaExtension(
  store: StoreId,
  query: string,
  limit: number,
  signal?: AbortSignal
): Promise<ExtensionFetchReply> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }

    const requestId = `gs-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };

    const onAbort = () => {
      cleanup();
      reject(new DOMException("Aborted", "AbortError"));
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window) return;
      const data = event.data;
      if (
        !data ||
        data.type !== "GROCERY_SAVER_FETCH_RESPONSE" ||
        data.requestId !== requestId
      ) {
        return;
      }
      cleanup();
      resolve({
        ok: Boolean(data.ok),
        blocked: Boolean(data.blocked),
        status: data.status,
        contentType: data.contentType,
        body: data.body,
        error: data.error,
      });
    };

    const timer = window.setTimeout(() => {
      cleanup();
      resolve({
        ok: false,
        error: `Extension timed out fetching ${store}.`,
      });
    }, EXTENSION_TIMEOUT_MS);

    signal?.addEventListener("abort", onAbort, { once: true });
    window.addEventListener("message", onMessage);

    window.postMessage(
      {
        type: "GROCERY_SAVER_FETCH_REQUEST",
        requestId,
        store,
        query,
        limit,
      },
      "*"
    );
  });
}

async function fetchLidlDirectly(
  query: string,
  limit: number,
  signal?: AbortSignal
): Promise<StoreSearchResult> {
  const params = new URLSearchParams({
    q: query.trim(),
    assortment: "GB",
    locale: "en_GB",
    version: "v2.0.0",
    fetchsize: String(Math.max(limit, 8)),
  });

  // Simple GET with no custom headers avoids CORS preflight and uses the user's browser IP
  const response = await fetch(
    `https://www.lidl.co.uk/q/api/search?${params.toString()}`,
    {
      method: "GET",
      credentials: "omit",
      signal,
    }
  );

  if (response.status === 403 || response.status === 429 || response.status === 202) {
    return {
      store: "lidl",
      status: "blocked",
      source: "browser_direct",
      message: `Lidl returned HTTP ${response.status} from your browser IP.`,
      products: [],
      fetched_at: new Date().toISOString(),
    };
  }

  if (!response.ok) {
    throw new Error(`Lidl returned HTTP ${response.status}`);
  }

  const body = await response.text();
  return parseRawStorePayload(
    {
      store: "lidl",
      query,
      body,
      source: "browser_direct",
      limit,
    },
    signal
  );
}

async function fetchStoreFromUserIp(
  store: StoreId,
  query: string,
  options: {
    hasExtension: boolean;
    limit: number;
    bypassCache?: boolean;
    signal?: AbortSignal;
  }
): Promise<StoreSearchResult | null> {
  if (!options.bypassCache) {
    const cached = getCached(store, query);
    if (cached) return cached;
  }

  // Path 1: Companion extension handles all 6 stores from the user's IP without CORS blocks
  if (options.hasExtension) {
    const reply = await fetchViaExtension(store, query, options.limit, options.signal);
    if (!reply.ok || !reply.body) {
      return {
        store,
        status: reply.blocked ? "blocked" : "error",
        source: "browser_extension",
        message: reply.error ?? `Failed to fetch ${store} from your browser IP.`,
        products: [],
        fetched_at: new Date().toISOString(),
      };
    }

    const parsed = await parseRawStorePayload(
      {
        store,
        query,
        body: reply.body,
        source: "browser_extension",
        limit: options.limit,
      },
      options.signal
    );
    setCached(store, query, parsed);
    return parsed;
  }

  // Path 2: Without the extension, directly fetch stores that allow CORS (Lidl)
  if (DIRECT_CORS_STORES.has(store)) {
    try {
      const parsed = await fetchLidlDirectly(query, options.limit, options.signal);
      setCached(store, query, parsed);
      return parsed;
    } catch (err) {
      if ((err as Error).name === "AbortError") throw err;
      // Fall back silently to backend if direct browser fetch fails
      return null;
    }
  }

  // Non-CORS store without extension -> let backend handle it
  return null;
}

export async function fetchStoresFromUserIp(
  query: string,
  stores: StoreId[],
  options: {
    hasExtension: boolean;
    limit?: number;
    bypassCache?: boolean;
    signal?: AbortSignal;
  }
): Promise<Partial<Record<StoreId, StoreSearchResult>>> {
  const limit = options.limit ?? 8;
  const entries = await Promise.all(
    stores.map(async (store) => {
      const res = await fetchStoreFromUserIp(store, query, {
        hasExtension: options.hasExtension,
        limit,
        bypassCache: options.bypassCache,
        signal: options.signal,
      });
      return [store, res] as const;
    })
  );

  const out: Partial<Record<StoreId, StoreSearchResult>> = {};
  for (const [store, res] of entries) {
    if (res) {
      out[store] = res;
    }
  }
  return out;
}
