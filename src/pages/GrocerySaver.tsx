import { useState, useEffect, useCallback } from "react";
import Header from "@/components/Header";
import ProductInput from "@/components/ProductInput";
import StoreControlsBar from "@/components/StoreControlsBar";
import PriceComparisonTable from "@/components/PriceComparisonTable";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  ALL_STORE_IDS,
  BasketItem,
  CompareResponse,
  ScrapedProduct,
  ScrapeStatus,
  StoreId,
  StoreSearchResult,
  clearServerCache,
  compareBasket,
  fetchHealth,
} from "@/lib/api";
import {
  clearClientCache,
  detectCompanionExtension,
  fetchStoresFromUserIp,
} from "@/lib/clientFetcher";

const STORAGE_KEY_BASKET = "grocery_saver_basket_v2";
const STORAGE_KEY_STORES = "grocery_saver_stores_v2";
const STORAGE_KEY_USER_IP = "grocery_saver_use_user_ip_v1";

function loadSavedBasket(): BasketItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BASKET);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedStores(): StoreId[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STORES);
    if (!raw) return ALL_STORE_IDS;
    const parsed = JSON.parse(raw) as StoreId[];
    const valid = parsed.filter((s) => ALL_STORE_IDS.includes(s));
    return valid.length > 0 ? valid : ALL_STORE_IDS;
  } catch {
    return ALL_STORE_IDS;
  }
}

function loadSavedUseUserIp(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USER_IP);
    if (raw === null) return true;
    return raw === "true";
  } catch {
    return true;
  }
}

const GrocerySaver = () => {
  const [basket, setBasket] = useState<BasketItem[]>(loadSavedBasket);
  const [activeStores, setActiveStores] = useState<StoreId[]>(loadSavedStores);
  const [useLoyaltyPrices, setUseLoyaltyPrices] = useState(true);
  const [showUnitPrices, setShowUnitPrices] = useState(true);
  const [useUserIp, setUseUserIp] = useState<boolean>(loadSavedUseUserIp);
  const [extensionVersion, setExtensionVersion] = useState<string | null>(null);
  const [comparison, setComparison] = useState<CompareResponse | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [refreshCounter, setRefreshCounter] = useState(0);
  const { toast } = useToast();

  const checkExtension = useCallback(async (notify = false) => {
    const version = await detectCompanionExtension();
    setExtensionVersion(version);
    if (notify) {
      toast({
        title: version ? "Extension connected" : "Extension not detected",
        description: version
          ? `Grocery Saver Local IP Fetcher v${version} is active for all 6 stores.`
          : "Load the extension/ folder in chrome://extensions, then refresh or recheck.",
      });
    }
  }, [toast]);

  // Detect companion extension on mount and when bridge announces itself
  useEffect(() => {
    void checkExtension(false);
    const onReady = (event: Event) => {
      const detail = (event as CustomEvent<{ version?: string }>).detail;
      setExtensionVersion(detail?.version ?? "detected");
    };
    window.addEventListener("grocery-saver-extension-ready", onReady);
    return () => window.removeEventListener("grocery-saver-extension-ready", onReady);
  }, [checkExtension]);

  // Persist user preferences and basket
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BASKET, JSON.stringify(basket));
    } catch {
      // ignore storage quota errors
    }
  }, [basket]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_STORES, JSON.stringify(activeStores));
    } catch {
      // ignore
    }
  }, [activeStores]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_USER_IP, String(useUserIp));
    } catch {
      // ignore
    }
  }, [useUserIp]);

  // Check FastAPI backend health on mount
  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then(() => {
        setApiOnline(true);
        setApiError(null);
      })
      .catch((err) => {
        if ((err as Error).name === "AbortError") return;
        setApiOnline(false);
      });
    return () => controller.abort();
  }, []);

  // Re-run comparison whenever basket, stores, loyalty toggle, User-IP mode, extension status, or manual refresh changes
  useEffect(() => {
    if (basket.length === 0 || activeStores.length === 0) {
      setComparison(null);
      setIsComparing(false);
      return;
    }

    const controller = new AbortController();
    setIsComparing(true);
    setApiError(null);

    const runCompare = async () => {
      try {
        const clientStoreResults: Record<
          string,
          Partial<Record<StoreId, StoreSearchResult>>
        > = {};

        if (useUserIp) {
          const uniqueQueries = Array.from(
            new Set(basket.map((item) => item.query.trim()))
          );
          const fetchedPairs = await Promise.all(
            uniqueQueries.map(async (q) => {
              const res = await fetchStoresFromUserIp(q, activeStores, {
                hasExtension: Boolean(extensionVersion),
                limit: 6,
                signal: controller.signal,
              });
              return [q, res] as const;
            })
          );
          for (const [q, res] of fetchedPairs) {
            if (Object.keys(res).length > 0) {
              clientStoreResults[q] = res;
            }
          }
        }

        const res = await compareBasket(basket, activeStores, useLoyaltyPrices, {
          clientStoreResults,
          signal: controller.signal,
        });
        setComparison(res);
        setApiOnline(true);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setApiOnline(false);
        setApiError(
          "Could not reach the FastAPI scraper backend. Start it with `uvicorn app.main:app --reload` inside `backend/`."
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsComparing(false);
        }
      }
    };

    void runCompare();

    return () => controller.abort();
  }, [basket, activeStores, useLoyaltyPrices, useUserIp, extensionVersion, refreshCounter]);

  const handleAddProduct = useCallback(
    (rawQuery: string, initialProduct?: ScrapedProduct) => {
      const normalized = rawQuery.trim();
      if (!normalized) return;

      setBasket((prev) => {
        const existingIndex = prev.findIndex(
          (item) => item.query.toLowerCase() === normalized.toLowerCase()
        );
        if (existingIndex !== -1) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: Math.min(updated[existingIndex].quantity + 1, 99),
          };
          toast({
            title: "Quantity updated",
            description: `Increased ${normalized} to ${updated[existingIndex].quantity}.`,
          });
          return updated;
        }

        const newItem: BasketItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          query: normalized,
          quantity: 1,
          selected_product_ids: initialProduct
            ? { [initialProduct.store]: initialProduct.store_product_id }
            : {},
        };

        toast({
          title: "Added to basket",
          description: normalized,
        });

        return [...prev, newItem];
      });
    },
    [toast]
  );

  const handleUpdateQuantity = useCallback((itemId: string, delta: number) => {
    setBasket((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, quantity: Math.max(1, Math.min(99, item.quantity + delta)) }
          : item
      )
    );
  }, []);

  const handleRemoveItem = useCallback((itemId: string) => {
    setBasket((prev) => prev.filter((item) => item.id !== itemId));
  }, []);

  const handleSwapProduct = useCallback(
    (itemId: string, store: StoreId, productId: string) => {
      setBasket((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                selected_product_ids: {
                  ...item.selected_product_ids,
                  [store]: productId,
                },
              }
            : item
        )
      );
    },
    []
  );

  const handleClearBasket = useCallback(() => {
    setBasket([]);
    setComparison(null);
  }, []);

  const handleToggleStore = useCallback(
    (store: StoreId) => {
      setActiveStores((prev) => {
        if (prev.includes(store)) {
          if (prev.length === 1) {
            toast({
              title: "At least one store required",
              description: "Keep at least one supermarket selected to compare.",
            });
            return prev;
          }
          return prev.filter((s) => s !== store);
        }
        return ALL_STORE_IDS.filter((s) => s === store || prev.includes(s));
      });
    },
    [toast]
  );

  const handleRefreshCache = useCallback(async () => {
    setIsRefreshing(true);
    try {
      clearClientCache();
      await clearServerCache();
      setRefreshCounter((c) => c + 1);
      toast({
        title: "Cache cleared",
        description: "Fetching fresh prices from selected supermarkets.",
      });
    } catch {
      toast({
        title: "Refresh failed",
        description: "Could not reach the scraper API to clear cache.",
        variant: "destructive",
      });
    } finally {
      setIsRefreshing(false);
    }
  }, [toast]);

  const storeStatuses: Partial<Record<StoreId, ScrapeStatus>> = {};
  if (comparison) {
    for (const storeId of activeStores) {
      const summary = comparison.store_summaries[storeId];
      if (summary) {
        storeStatuses[storeId] = summary.status;
      }
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header apiOnline={apiOnline} />

      <main className="flex-1 container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-7xl space-y-6">
        {/* Compact Hero */}
        <section className="space-y-2 max-w-3xl">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Compare UK grocery prices in real time.
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed">
            Build your weekly basket and compare live prices, loyalty discounts, and unit
            costs across Sainsbury&apos;s, Waitrose, Tesco, Lidl, Aldi, and Ocado.
          </p>
        </section>

        {apiError && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{apiError}</AlertDescription>
          </Alert>
        )}

        {/* Search & Quick Add */}
        <section aria-label="Add products to basket">
          <ProductInput
            activeStores={activeStores}
            useUserIp={useUserIp}
            hasExtension={Boolean(extensionVersion)}
            onAddProduct={handleAddProduct}
          />
        </section>

        {/* Store Filters & Pricing Toggles */}
        <section aria-label="Supermarket filters and options">
          <StoreControlsBar
            activeStores={activeStores}
            storeStatuses={storeStatuses}
            useLoyaltyPrices={useLoyaltyPrices}
            showUnitPrices={showUnitPrices}
            useUserIp={useUserIp}
            extensionVersion={extensionVersion}
            isRefreshing={isRefreshing}
            onToggleStore={handleToggleStore}
            onToggleLoyalty={setUseLoyaltyPrices}
            onToggleUnitPrices={setShowUnitPrices}
            onToggleUserIp={setUseUserIp}
            onRecheckExtension={() => void checkExtension(true)}
            onRefreshCache={handleRefreshCache}
          />
        </section>

        {/* Comparison Table & Totals */}
        <section aria-label="Price comparison results">
          <PriceComparisonTable
            basket={basket}
            activeStores={activeStores}
            comparison={comparison}
            isLoading={isComparing}
            useLoyaltyPrices={useLoyaltyPrices}
            showUnitPrices={showUnitPrices}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onSwapProduct={handleSwapProduct}
            onClearBasket={handleClearBasket}
          />
        </section>
      </main>

      <footer className="border-t border-border bg-card/60 py-6 mt-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <p>Grocery Saver — Independent UK Supermarket Price Comparison</p>
          <p>
            Prices are fetched from retailer endpoints (via your browser IP when enabled,
            or cached on the server). Always verify final checkout prices on the
            retailer&apos;s site.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default GrocerySaver;