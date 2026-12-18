import type { StoreId } from "@/lib/api";

export interface RetailerCheckoutMeta {
  store: StoreId;
  supportsOnlineCheckout: boolean;
  checkoutLabel: string;
  helperNote: string;
  buildSearchUrl: (query: string) => string;
}

export const RETAILER_CHECKOUT_META: Record<StoreId, RetailerCheckoutMeta> = {
  sainsburys: {
    store: "sainsburys",
    supportsOnlineCheckout: true,
    checkoutLabel: "Online grocery",
    helperNote: "Open each matched Sainsbury's product page to add it to your online trolley.",
    buildSearchUrl: (query: string) =>
      `https://www.sainsburys.co.uk/gol-ui/SearchResults/${encodeURIComponent(query.trim())}`,
  },
  waitrose: {
    store: "waitrose",
    supportsOnlineCheckout: true,
    checkoutLabel: "Online grocery",
    helperNote: "Open each matched Waitrose product page to add it to your online trolley.",
    buildSearchUrl: (query: string) =>
      `https://www.waitrose.com/ecom/shop/search?searchTerm=${encodeURIComponent(query.trim())}`,
  },
  tesco: {
    store: "tesco",
    supportsOnlineCheckout: true,
    checkoutLabel: "Online grocery",
    helperNote: "Open each matched Tesco product page to add it to your online trolley.",
    buildSearchUrl: (query: string) =>
      `https://www.tesco.com/groceries/en-GB/search?query=${encodeURIComponent(query.trim())}`,
  },
  ocado: {
    store: "ocado",
    supportsOnlineCheckout: true,
    checkoutLabel: "Online grocery",
    helperNote: "Open each matched Ocado product page to add it to your online trolley.",
    buildSearchUrl: (query: string) =>
      `https://www.ocado.com/search?entry=${encodeURIComponent(query.trim())}`,
  },
  aldi: {
    store: "aldi",
    supportsOnlineCheckout: false,
    checkoutLabel: "In-store only (no online checkout)",
    helperNote:
      "Aldi UK discontinued online Click & Collect in August 2024. Copy this checklist for your in-store shop or view product pages below.",
    buildSearchUrl: (query: string) =>
      `https://www.aldi.co.uk/results?q=${encodeURIComponent(query.trim())}`,
  },
  lidl: {
    store: "lidl",
    supportsOnlineCheckout: false,
    checkoutLabel: "In-store only (no online checkout)",
    helperNote:
      "Lidl UK does not offer online grocery delivery or checkout. Copy this checklist for your in-store shop or check available catalogue items.",
    buildSearchUrl: (query: string) =>
      `https://www.lidl.co.uk/q/search?q=${encodeURIComponent(query.trim())}`,
  },
};

export function getRetailerSearchUrl(store: StoreId, query: string): string {
  return RETAILER_CHECKOUT_META[store].buildSearchUrl(query);
}

export function getSafeRetailerItemUrl(
  store: StoreId,
  productUrl: string | null | undefined,
  fallbackQuery: string
): string {
  if (productUrl && /^https?:\/\//i.test(productUrl)) {
    return productUrl;
  }
  return getRetailerSearchUrl(store, fallbackQuery);
}
