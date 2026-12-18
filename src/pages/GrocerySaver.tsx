import { useState, useEffect, useCallback, useRef } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProductInput from "@/components/ProductInput";
import StoreControlsBar from "@/components/StoreControlsBar";
import PriceComparisonTable from "@/components/PriceComparisonTable";
import ReceiptScannerModal from "@/components/ReceiptScannerModal";
import { useConsent } from "@/components/ConsentContext";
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
  compareBasket,
  fetchHealth,
} from "@/lib/api";
import {
  BASKET_STORAGE_KEY,
  DATA_CLEARED_EVENT,
  STORES_STORAGE_KEY,
  USER_IP_STORAGE_KEY,
} from "@/lib/consent";
import {
  clearClientCache,
  detectCompanionExtension,
  fetchStoresFromUserIp,
} from "@/lib/clientFetcher";
import {
  loadFrequentItems,
  loadSavedOutcode,
  normalizeUkOutcode,
  recordFrequentItem,
  saveOutcode,
} from "@/lib/qolStorage";

const MAX_BASKET_ITEMS = 30;
const DB_SYNC_INTERVAL_MS = 60_000;
const MAX_BG_SYNCS_PER_SESSION = 30;

function loadSavedBasket(): BasketItem[] {
  try {
    const raw = localStorage.getItem(BASKET_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_BASKET_ITEMS) : [];
  } catch {
    return [];
  }
}

function loadSavedStores(): StoreId[] {
  try {
    const raw = localStorage.getItem(STORES_STORAGE_KEY);
    if (!raw) return ALL_STORE_IDS;
    const parsed = JSON.parse(raw) as StoreId[];
    const valid = parsed.filter((s) => ALL_STORE_IDS.includes(s));
    return valid.length > 0 ? valid : ALL_STORE_IDS;
  } catch {
    return ALL_STORE_IDS;
  }
}

function loadInitialUserIp(preferencesConsented: boolean): boolean {
  if (!preferencesConsented) return false;
  try {
    return localStorage.getItem(USER_IP_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function countPriceChanges(res: CompareResponse): number {
  let count = 0;
  for (const item of res.items) {
    for (const offer of Object.values(item.offers)) {
      if (offer.price_change !== null && Math.abs(offer.price_change) >= 0.005) {
        count += 1;
      }
    }
  }
  return count;
}

const GrocerySaver = () => {
  const { consent, openConsentSettings } = useConsent();
  const [basket, setBasket] = useState<BasketItem[]>(loadSavedBasket);
  const basketRef = useRef<BasketItem[]>(basket);
  basketRef.current = basket;
  const [activeStores, setActiveStores] = useState<StoreId[]>(loadSavedStores);
  const [useLoyaltyPrices, setUseLoyaltyPrices] = useState(true);
  const [showUnitPrices, setShowUnitPrices] = useState(true);
  const [useUserIp, setUseUserIp] = useState<boolean>(() =>
    loadInitialUserIp(consent.preferences)
  );
  const [savedOutcode, setSavedOutcode] = useState<string>(() => loadSavedOutcode());
  const [frequentItems, setFrequentItems] = useState<string[]>(() =>
    loadFrequentItems().map((f) => f.query)
  );
  const [extensionVersion, setExtensionVersion] = useState<string | null>(null);
  const [comparison, setComparison] = useState<CompareResponse | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const bgSyncCountRef = useRef(0);
  const userDisabledUserIpRef = useRef(false);
  const { toast } = useToast();

  const checkExtension = useCallback(
    async (notify = false) => {
      const version = await detectCompanionExtension();
      setExtensionVersion(version);
      if (version && !userDisabledUserIpRef.current) {
        setUseUserIp(true);
      }
      if (notify) {
        toast({
          title: version ? "Extension connected" : "Extension not detected",
          description: version
            ? `Grocery Saver Local IP Fetcher v${version} is active for all 6 stores.`
            : "Load the extension/ folder in chrome://extensions, then refresh or recheck.",
        });
      }
    },
    [toast]
  );

  useEffect(() => {
    void checkExtension(false);
    const onReady = (event: Event) => {
      const detail = (event as CustomEvent<{ version?: string }>).detail;
      const version = detail?.version ?? "detected";
      setExtensionVersion(version);
      if (!userDisabledUserIpRef.current) {
        setUseUserIp(true);
      }
    };
    window.addEventListener("grocery-saver-extension-ready", onReady);
    return () => window.removeEventListener("grocery-saver-extension-ready", onReady);
  }, [checkExtension]);

  // React to consent changes or full browser data deletion
  useEffect(() => {
    if (consent.preferences) {
      setSavedOutcode(loadSavedOutcode());
      setFrequentItems(loadFrequentItems().map((f) => f.query));
    } else {
      setSavedOutcode("");
      setFrequentItems([]);
      if (!extensionVersion) {
        setUseUserIp(false);
      }
    }
  }, [consent.preferences, extensionVersion]);

  useEffect(() => {
    const onCleared = () => {
      setBasket([]);
      setComparison(null);
      setSavedOutcode("");
      setFrequentItems([]);
      setUseUserIp(false);
      setActiveStores(ALL_STORE_IDS);
    };
    window.addEventListener(DATA_CLEARED_EVENT, onCleared);
    return () => window.removeEventListener(DATA_CLEARED_EVENT, onCleared);
  }, []);

  // Strictly necessary storage: current basket & selected stores
  useEffect(() => {
    try {
      localStorage.setItem(BASKET_STORAGE_KEY, JSON.stringify(basket));
    } catch {
      // ignore storage quota errors
    }
  }, [basket]);

  useEffect(() => {
    try {
      localStorage.setItem(STORES_STORAGE_KEY, JSON.stringify(activeStores));
    } catch {
      // ignore
    }
  }, [activeStores]);

  // Optional preference storage: only persist Use My IP when user consented
  const handleToggleUserIp = useCallback(
    (value: boolean) => {
      userDisabledUserIpRef.current = !value;
      setUseUserIp(value);
      if (consent.preferences) {
        try {
          localStorage.setItem(USER_IP_STORAGE_KEY, String(value));
        } catch {
          // ignore
        }
      }
    },
    [consent.preferences]
  );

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

  // Re-run comparison whenever basket, stores, loyalty toggle, or User-IP mode changes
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
          "Could not reach the FastAPI price database API. Start it with `uvicorn app.main:app --reload` inside `backend/`."
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsComparing(false);
        }
      }
    };

    void runCompare();

    return () => controller.abort();
  }, [basket, activeStores, useLoyaltyPrices, useUserIp, extensionVersion]);

  // Bounded DB-only background cart sync (max 30 iterations per session, 0 upstream scrapes)
  useEffect(() => {
    if (basket.length === 0 || activeStores.length === 0) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (bgSyncCountRef.current >= MAX_BG_SYNCS_PER_SESSION) {
        window.clearInterval(timer);
        return;
      }
      bgSyncCountRef.current += 1;

      void compareBasket(basket, activeStores, useLoyaltyPrices, {
        dbOnly: true,
      })
        .then((res) => {
          setComparison(res);
          setApiOnline(true);
        })
        .catch(() => {
          // silent on background DB check
        });
    }, DB_SYNC_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [basket, activeStores, useLoyaltyPrices]);

  const handleAddProduct = useCallback(
    (rawQuery: string, initialProduct?: ScrapedProduct) => {
      const normalized = rawQuery.trim();
      if (!normalized) return;

      if (consent.preferences) {
        const updatedFreq = recordFrequentItem(normalized);
        setFrequentItems(updatedFreq.map((f) => f.query));
      }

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

        if (prev.length >= MAX_BASKET_ITEMS) {
          toast({
            title: "Basket limit reached",
            description: `Baskets are capped at ${MAX_BASKET_ITEMS} items for reliable performance.`,
            variant: "destructive",
          });
          return prev;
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
    [consent.preferences, toast]
  );

  // Batch add helper for Receipt Scanner (deduplicates, enforces MAX_BASKET_ITEMS = 30, 1 toast, 1 compare cycle)
  const handleAddProducts = useCallback(
    (incoming: Array<{ query: string; quantity: number }>) => {
      const cleaned = incoming
        .map((item) => ({
          query: item.query.trim(),
          quantity: Math.max(1, Math.min(99, Math.round(item.quantity || 1))),
        }))
        .filter((item) => item.query.length > 0);

      if (cleaned.length === 0) return;

      const next = basketRef.current.map((item) => ({ ...item }));
      let addedCount = 0;
      let mergedCount = 0;
      let skippedCap = 0;

      for (const entry of cleaned) {
        const idx = next.findIndex(
          (existing) => existing.query.toLowerCase() === entry.query.toLowerCase()
        );
        if (idx !== -1) {
          next[idx] = {
            ...next[idx],
            quantity: Math.min(99, next[idx].quantity + entry.quantity),
          };
          mergedCount += 1;
        } else if (next.length < MAX_BASKET_ITEMS) {
          next.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            query: entry.query,
            quantity: entry.quantity,
            selected_product_ids: {},
          });
          addedCount += 1;
        } else {
          skippedCap += 1;
        }
      }

      basketRef.current = next;
      setBasket(next);

      if (consent.preferences) {
        let latestFreq = loadFrequentItems();
        for (const entry of cleaned.slice(0, 10)) {
          latestFreq = recordFrequentItem(entry.query);
        }
        setFrequentItems(latestFreq.map((f) => f.query));
      }

      const totalProcessed = addedCount + mergedCount;
      if (totalProcessed === 0 && skippedCap > 0) {
        toast({
          title: `Basket limit reached (${MAX_BASKET_ITEMS} items)`,
          description: `${skippedCap} receipt ${skippedCap === 1 ? "item was" : "items were"} skipped because your basket is full.`,
        });
      } else {
        const capNote =
          skippedCap > 0
            ? ` (${skippedCap} skipped — ${MAX_BASKET_ITEMS}-item basket limit)`
            : "";
        toast({
          title: `Added ${totalProcessed} receipt ${totalProcessed === 1 ? "item" : "items"}`,
          description: `Comparing your receipt items across ${activeStores.length} UK supermarkets.${capNote}`,
        });
      }
    },
    [activeStores.length, consent.preferences, toast]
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

  const handleSyncDbPrices = useCallback(async () => {
    clearClientCache();
    if (basket.length === 0) {
      toast({
        title: "Local cache cleared",
        description: "Add items to compare against the shared database.",
      });
      return;
    }

    setIsSyncing(true);
    try {
      const res = await compareBasket(basket, activeStores, useLoyaltyPrices, {
        dbOnly: true,
      });
      setComparison(res);
      setApiOnline(true);
      const changed = countPriceChanges(res);
      toast({
        title: "Synced with shared database",
        description:
          changed > 0
            ? `Updated cart with ${changed} recorded price ${changed === 1 ? "change" : "changes"}.`
            : "Your basket matches the latest shared database prices.",
      });
    } catch {
      toast({
        title: "Sync failed",
        description: "Could not reach the shared price database API.",
        variant: "destructive",
      });
    } finally {
      setIsSyncing(false);
    }
  }, [basket, activeStores, useLoyaltyPrices, toast]);

  const handleSaveOutcode = useCallback(
    (rawOutcode: string): boolean => {
      const ok = saveOutcode(rawOutcode);
      if (!ok) return false;
      const clean = normalizeUkOutcode(rawOutcode);
      setSavedOutcode(clean);
      toast({
        title: clean ? "UK area saved" : "UK area cleared",
        description: clean
          ? `Saved outcode ${clean} locally in your browser.`
          : "Removed your saved UK outcode.",
      });
      return true;
    },
    [toast]
  );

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

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 container mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 max-w-7xl space-y-6 focus:outline-none"
      >
        <section className="space-y-3 max-w-3xl">
          <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-foreground leading-[1.12]">
            Compare UK supermarket prices in one basket.
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed max-w-2xl">
            Search everyday staples or scan a supermarket receipt to compare prices,
            loyalty offers, and unit costs across Sainsbury&apos;s, Waitrose, Tesco,
            Lidl, Aldi, and Ocado.
            {savedOutcode && (
              <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-soft text-primary">
                Area: {savedOutcode}
              </span>
            )}
          </p>
        </section>

        {apiError && (
          <Alert variant="destructive" className="rounded-2xl">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertDescription>{apiError}</AlertDescription>
          </Alert>
        )}

        <section aria-label="Add products to basket" className="pt-1">
          <ProductInput
            activeStores={activeStores}
            useUserIp={useUserIp}
            hasExtension={Boolean(extensionVersion)}
            frequentItems={frequentItems}
            onAddProduct={handleAddProduct}
            onOpenReceiptScanner={() => setReceiptModalOpen(true)}
          />
        </section>

        <section aria-label="Supermarket filters and options">
          <StoreControlsBar
            activeStores={activeStores}
            storeStatuses={storeStatuses}
            useLoyaltyPrices={useLoyaltyPrices}
            showUnitPrices={showUnitPrices}
            useUserIp={useUserIp}
            extensionVersion={extensionVersion}
            isSyncing={isSyncing}
            preferencesConsented={consent.preferences}
            savedOutcode={savedOutcode}
            onToggleStore={handleToggleStore}
            onToggleLoyalty={setUseLoyaltyPrices}
            onToggleUnitPrices={setShowUnitPrices}
            onToggleUserIp={handleToggleUserIp}
            onRecheckExtension={() => void checkExtension(true)}
            onSyncDbPrices={() => void handleSyncDbPrices()}
            onSaveOutcode={handleSaveOutcode}
            onOpenConsentSettings={openConsentSettings}
          />
        </section>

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

      <ReceiptScannerModal
        open={receiptModalOpen}
        onOpenChange={setReceiptModalOpen}
        onAddProducts={handleAddProducts}
      />

      <Footer />
    </div>
  );
};

export default GrocerySaver;