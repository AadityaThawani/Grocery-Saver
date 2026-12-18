export type StoreId =
  | "sainsburys"
  | "waitrose"
  | "tesco"
  | "lidl"
  | "aldi"
  | "ocado";

export type ScrapeStatus = "live" | "cached" | "blocked" | "error";

export type FetchSource =
  | "server"
  | "cache"
  | "browser_direct"
  | "browser_extension";

export interface StoreMeta {
  id: StoreId;
  name: string;
  color: string;
  loyalty_program: string | null;
  website: string;
}

export const STORE_META: Record<StoreId, StoreMeta> = {
  sainsburys: {
    id: "sainsburys",
    name: "Sainsbury's",
    color: "#F06C00",
    loyalty_program: "Nectar",
    website: "https://www.sainsburys.co.uk",
  },
  waitrose: {
    id: "waitrose",
    name: "Waitrose",
    color: "#5C8018",
    loyalty_program: "MyWaitrose",
    website: "https://www.waitrose.com",
  },
  tesco: {
    id: "tesco",
    name: "Tesco",
    color: "#00539F",
    loyalty_program: "Clubcard",
    website: "https://www.tesco.com/groceries",
  },
  lidl: {
    id: "lidl",
    name: "Lidl",
    color: "#0050AA",
    loyalty_program: "Lidl Plus",
    website: "https://www.lidl.co.uk",
  },
  aldi: {
    id: "aldi",
    name: "Aldi",
    color: "#001E79",
    loyalty_program: null,
    website: "https://www.aldi.co.uk",
  },
  ocado: {
    id: "ocado",
    name: "Ocado",
    color: "#4E2A84",
    loyalty_program: "Smart Pass",
    website: "https://www.ocado.com",
  },
};

export const ALL_STORE_IDS: StoreId[] = [
  "sainsburys",
  "waitrose",
  "tesco",
  "lidl",
  "aldi",
  "ocado",
];

export interface ScrapedProduct {
  store: StoreId;
  store_product_id: string;
  ean: string | null;
  name: string;
  brand: string | null;
  price: number;
  previous_price: number | null;
  price_change: number | null;
  price_changed_at: string | null;
  loyalty_price: number | null;
  loyalty_label: string | null;
  unit_price: number | null;
  unit_measure: string | null;
  unit_price_display: string | null;
  size_text: string | null;
  image_url: string | null;
  product_url: string;
  in_stock: boolean;
  scraped_at: string;
}

export interface StoreSearchResult {
  store: StoreId;
  status: ScrapeStatus;
  source?: FetchSource;
  message: string | null;
  products: ScrapedProduct[];
  fetched_at: string;
}

export interface SearchResponse {
  query: string;
  stores: Record<StoreId, StoreSearchResult>;
  suggestions: ScrapedProduct[];
}

export interface BasketItem {
  id: string;
  query: string;
  quantity: number;
  selected_product_ids: Partial<Record<StoreId, string>>;
}

export interface ComparedStoreOffer {
  store: StoreId;
  status: ScrapeStatus;
  source?: FetchSource;
  message: string | null;
  matched_product: ScrapedProduct | null;
  alternatives: ScrapedProduct[];
  line_total: number | null;
  previous_line_total: number | null;
  price_change: number | null;
  price_changed_at: string | null;
  is_cheapest: boolean;
}

export interface ComparedBasketItem {
  id: string;
  query: string;
  quantity: number;
  offers: Record<StoreId, ComparedStoreOffer>;
  cheapest_store: StoreId | null;
  cheapest_unit_price_store: StoreId | null;
}

export interface StoreBasketSummary {
  store: StoreId;
  total: number;
  matched_items: number;
  total_items: number;
  complete: boolean;
  status: ScrapeStatus;
  source?: FetchSource;
}

export interface CompareResponse {
  items: ComparedBasketItem[];
  store_summaries: Record<StoreId, StoreBasketSummary>;
  best_single_store: StoreId | null;
  split_basket_total: number;
  split_basket_matched_items: number;
  potential_savings: number;
}

export interface HealthResponse {
  status: string;
  stores: StoreId[];
  scraping_enabled: boolean;
  refresh_cooldown_seconds: number;
  cache: {
    active_entries: number;
    tracked_products: number;
    price_changes_recorded: number;
    upstream_calls_today: number;
    max_upstream_calls_per_day: number;
    by_store: Record<string, number>;
    ttl_seconds: number;
    scraping_enabled: boolean;
  };
}

export interface ContactSubmissionPayload {
  name: string;
  reply_email: string;
  category: "general" | "price_issue" | "bug" | "privacy" | "legal";
  message: string;
  consent_given: boolean;
  is_13_or_older: boolean;
  guardian_confirmed: boolean;
}

export interface ContactSubmissionResponse {
  reference_id: string;
  status: "received";
  created_at: string;
}

export interface PrivacyRequestPayload {
  request_type: "access" | "erasure" | "rectification";
  reply_email: string;
  details: string;
  consent_given: boolean;
  is_13_or_older: boolean;
  guardian_confirmed: boolean;
}

export interface PrivacyRequestResponse {
  reference_id: string;
  request_type: "access" | "erasure" | "rectification";
  status: "received" | "completed";
  created_at: string;
  message: string;
}

export interface SelfServicePrivacyPayload {
  action: "export" | "delete";
  reference_id: string;
  reply_email: string;
}

export interface SelfServicePrivacyResponse {
  action: "export" | "delete";
  reference_id: string;
  records_deleted: number;
  exported_data: Record<string, unknown> | null;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `API request failed (${response.status})`;
    try {
      const text = await response.text();
      if (text) {
        const parsed = JSON.parse(text) as { detail?: unknown };
        if (typeof parsed.detail === "string") {
          message = parsed.detail;
        } else if (Array.isArray(parsed.detail) && parsed.detail.length > 0) {
          const first = parsed.detail[0] as { msg?: string };
          message = first?.msg || text;
        } else {
          message = text;
        }
      }
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/api/health", { signal });
}

export function searchProducts(
  query: string,
  stores: StoreId[],
  options?: { limit?: number; refresh?: boolean; signal?: AbortSignal }
): Promise<SearchResponse> {
  const params = new URLSearchParams({
    q: query,
    stores: stores.join(","),
    limit: String(options?.limit ?? 6),
  });
  if (options?.refresh) {
    params.set("refresh", "true");
  }
  return requestJson<SearchResponse>(`/api/search?${params.toString()}`, {
    signal: options?.signal,
  });
}

export function parseRawStorePayload(
  params: {
    store: StoreId;
    query: string;
    body: string;
    source: "browser_direct" | "browser_extension";
    limit?: number;
  },
  signal?: AbortSignal
): Promise<StoreSearchResult> {
  return requestJson<StoreSearchResult>("/api/parse-raw", {
    method: "POST",
    body: JSON.stringify({
      store: params.store,
      query: params.query,
      body: params.body,
      source: params.source,
      limit: params.limit ?? 8,
      cache_result: false,
    }),
    signal,
  });
}

export function compareBasket(
  items: BasketItem[],
  stores: StoreId[],
  useLoyaltyPrices: boolean,
  options?: {
    dbOnly?: boolean;
    clientStoreResults?: Record<string, Partial<Record<StoreId, StoreSearchResult>>>;
    signal?: AbortSignal;
  }
): Promise<CompareResponse> {
  return requestJson<CompareResponse>("/api/compare", {
    method: "POST",
    body: JSON.stringify({
      items,
      stores,
      use_loyalty_prices: useLoyaltyPrices,
      db_only: options?.dbOnly ?? false,
      client_store_results: options?.clientStoreResults ?? {},
    }),
    signal: options?.signal,
  });
}

export function submitContactForm(
  payload: ContactSubmissionPayload
): Promise<ContactSubmissionResponse> {
  return requestJson<ContactSubmissionResponse>("/api/contact", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function submitPrivacyRequest(
  payload: PrivacyRequestPayload
): Promise<PrivacyRequestResponse> {
  return requestJson<PrivacyRequestResponse>("/api/privacy-request", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function submitSelfServicePrivacy(
  payload: SelfServicePrivacyPayload
): Promise<SelfServicePrivacyResponse> {
  return requestJson<SelfServicePrivacyResponse>(
    "/api/privacy-request/self-service",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export interface FeatureVoteItem {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  votes: number;
}

export interface FeatureVotesResponse {
  items: FeatureVoteItem[];
}

export interface CastVoteResponse {
  id: string;
  votes: number;
  status: string;
}

export function fetchFeatureVotes(
  signal?: AbortSignal
): Promise<FeatureVotesResponse> {
  return requestJson<FeatureVotesResponse>("/api/votes", { signal });
}

export function castFeatureVote(featureId: string): Promise<CastVoteResponse> {
  return requestJson<CastVoteResponse>(
    `/api/votes/${encodeURIComponent(featureId)}`,
    {
      method: "POST",
    }
  );
}

