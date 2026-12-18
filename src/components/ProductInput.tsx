import { useState, useEffect, useRef, useMemo } from "react";
import {
  Search,
  Plus,
  Tag,
  History,
  ReceiptText,
  Sparkles,
  Info,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchDropdownSkeleton } from "@/components/ui/skeleton";
import {
  ScrapedProduct,
  STORE_META,
  StoreId,
  searchProducts,
} from "@/lib/api";
import { fetchStoresFromUserIp } from "@/lib/clientFetcher";
import { ProductCategoryIcon } from "@/lib/categoryIcon";
import { UkCatalogItem, searchUkCatalog } from "@/data/ukGroceryCatalog";

interface ProductInputProps {
  activeStores: StoreId[];
  useUserIp: boolean;
  hasExtension: boolean;
  frequentItems?: string[];
  onAddProduct: (query: string, initialProduct?: ScrapedProduct) => void;
  onOpenReceiptScanner: () => void;
}

const QUICK_STAPLES = [
  "Semi Skimmed Milk",
  "White Sliced Bread",
  "Free Range Eggs",
  "Chicken Breast Fillets",
  "Bananas",
  "Mature Cheddar Cheese",
  "Extra Virgin Olive Oil",
  "Penne Pasta",
];

type DropdownOption =
  | { kind: "live"; id: string; product: ScrapedProduct }
  | { kind: "catalog"; id: string; item: UkCatalogItem };

const ProductInput = ({
  activeStores,
  useUserIp,
  hasExtension,
  frequentItems = [],
  onAddProduct,
  onOpenReceiptScanner,
}: ProductInputProps) => {
  const [query, setQuery] = useState("");
  const [liveSuggestions, setLiveSuggestions] = useState<ScrapedProduct[]>([]);
  const [blockedCount, setBlockedCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loadingLive, setLoadingLive] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  // 0ms instant catalog suggestions
  const catalogSuggestions = useMemo(() => {
    const trimmed = query.trim();
    if (trimmed.length < 1) return [];
    return searchUkCatalog(trimmed, 6);
  }, [query]);

  // Combined flat options list for unified keyboard navigation
  const allOptions = useMemo<DropdownOption[]>(() => {
    const liveOpts: DropdownOption[] = liveSuggestions.map((product) => ({
      kind: "live",
      id: `live-${product.store}-${product.store_product_id}`,
      product,
    }));
    const catalogOpts: DropdownOption[] = catalogSuggestions.map((item) => ({
      kind: "catalog",
      id: `cat-${item.id}`,
      item,
    }));
    return [...liveOpts, ...catalogOpts];
  }, [liveSuggestions, catalogSuggestions]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [query, liveSuggestions.length]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || activeStores.length === 0) {
      setLiveSuggestions([]);
      setBlockedCount(0);
      setLoadingLive(false);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoadingLive(true);
      setSearchError(null);
      try {
        const mergedSuggestions: ScrapedProduct[] = [];
        let blocked = 0;
        let remainingStores = activeStores;

        if (useUserIp) {
          const clientResults = await fetchStoresFromUserIp(trimmed, activeStores, {
            hasExtension,
            limit: 5,
            signal: controller.signal,
          });
          const handled = new Set<StoreId>(Object.keys(clientResults) as StoreId[]);
          for (const storeId of activeStores) {
            const res = clientResults[storeId];
            if (res?.status === "blocked") blocked += 1;
            if (res?.products?.length) {
              mergedSuggestions.push(...res.products.slice(0, 3));
            }
          }
          remainingStores = activeStores.filter((s) => !handled.has(s));
        }

        if (remainingStores.length > 0) {
          const data = await searchProducts(trimmed, remainingStores, {
            limit: 5,
            signal: controller.signal,
          });
          for (const storeRes of Object.values(data.stores)) {
            if (storeRes?.status === "blocked") blocked += 1;
          }
          mergedSuggestions.push(...data.suggestions);
        }

        setBlockedCount(blocked);
        setLiveSuggestions(mergedSuggestions.slice(0, 8));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setLiveSuggestions([]);
        setSearchError("Live store lookup is unavailable — instant UK staples still work.");
      } finally {
        if (!controller.signal.aborted) {
          setLoadingLive(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, activeStores, useUserIp, hasExtension]);

  const selectOption = (opt: DropdownOption) => {
    if (opt.kind === "live") {
      onAddProduct(opt.product.name, opt.product);
    } else {
      const label = opt.item.typicalSize
        ? `${opt.item.name} ${opt.item.typicalSize}`
        : opt.item.name;
      onAddProduct(label);
    }
    setQuery("");
    setLiveSuggestions([]);
    setShowDropdown(false);
    setActiveIndex(-1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showDropdown && activeIndex >= 0 && activeIndex < allOptions.length) {
      selectOption(allOptions[activeIndex]);
      return;
    }
    const trimmed = query.trim();
    if (!trimmed) return;
    onAddProduct(trimmed);
    setQuery("");
    setLiveSuggestions([]);
    setShowDropdown(false);
    setActiveIndex(-1);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setShowDropdown(false);
      setActiveIndex(-1);
      return;
    }
    if (!dropdownVisible || allOptions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % allOptions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? allOptions.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeIndex >= 0 && activeIndex < allOptions.length) {
      e.preventDefault();
      selectOption(allOptions[activeIndex]);
    }
  };

  const trimmed = query.trim();
  const dropdownVisible = showDropdown && trimmed.length >= 1;
  const activeOptionId =
    dropdownVisible && activeIndex >= 0 && activeIndex < allOptions.length
      ? allOptions[activeIndex].id
      : undefined;

  return (
    <div ref={containerRef} className="space-y-3.5">
      <form
        onSubmit={handleSubmit}
        className="relative flex flex-col sm:flex-row items-stretch gap-2.5"
      >
        <div className="relative flex-1 group">
          <label htmlFor="grocery-search-input" className="sr-only">
            Search UK groceries
          </label>
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors pointer-events-none z-10"
            aria-hidden="true"
          />
          <Input
            id="grocery-search-input"
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={dropdownVisible}
            aria-controls="grocery-search-suggestions"
            aria-activedescendant={activeOptionId}
            placeholder="Search groceries (e.g. bread, semi skimmed milk, cheddar)..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (e.target.value.trim().length >= 1) {
                setShowDropdown(true);
              }
            }}
            onFocus={() => {
              if (query.trim().length >= 1) setShowDropdown(true);
            }}
            onKeyDown={handleInputKeyDown}
            className="pl-11 pr-36 h-[52px] py-3.5 text-base bg-card border-border rounded-2xl shadow-sm focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary transition-all"
            autoComplete="off"
          />

          {/* Integrated Warm Terracotta Scan Receipt pill inside search bar */}
          <m.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onOpenReceiptScanner}
            className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-terracotta-soft text-terracotta-deep border border-terracotta/25 hover:bg-terracotta hover:text-white transition-colors"
          >
            <ReceiptText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Scan Receipt</span>
          </m.button>

          <AnimatePresence>
            {dropdownVisible && (
              <m.div
                key="search-dropdown"
                id="grocery-search-suggestions"
                role="listbox"
                aria-label="Product suggestions"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="absolute top-full left-0 right-0 mt-2 bg-popover border border-border rounded-2xl shadow-xl z-50 overflow-hidden"
              >
                <div className="max-h-96 overflow-y-auto">
                  {/* Live Supermarket Matches Section */}
                  {trimmed.length >= 2 && (
                    <div>
                      <div className="px-3.5 py-2 bg-linen/70 border-b border-border/60 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <span>Live Supermarket Matches</span>
                        {loadingLive && (
                          <span className="text-primary normal-case font-medium">
                            Checking stores...
                          </span>
                        )}
                      </div>

                      {loadingLive && liveSuggestions.length === 0 ? (
                        <SearchDropdownSkeleton rows={3} />
                      ) : liveSuggestions.length > 0 ? (
                        <div className="divide-y divide-border/50">
                          {liveSuggestions.map((item, idx) => {
                            const meta = STORE_META[item.store];
                            const optionId = `live-${item.store}-${item.store_product_id}`;
                            const isActive = activeIndex === idx;
                            return (
                              <button
                                key={optionId}
                                id={optionId}
                                type="button"
                                role="option"
                                aria-selected={isActive}
                                onMouseEnter={() => setActiveIndex(idx)}
                                onClick={() =>
                                  selectOption({
                                    kind: "live",
                                    id: optionId,
                                    product: item,
                                  })
                                }
                                className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 ${
                                  isActive ? "bg-primary-soft/80" : "hover:bg-linen/60"
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-9 h-9 rounded-lg bg-linen flex items-center justify-center shrink-0 text-primary">
                                    <ProductCategoryIcon
                                      name={item.name}
                                      className="h-4 w-4"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-foreground truncate">
                                      {item.name}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-xs text-muted-foreground">
                                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                        <span
                                          className="w-2 h-2 rounded-full"
                                          style={{ backgroundColor: meta.color }}
                                          aria-hidden="true"
                                        />
                                        {meta.name}
                                      </span>
                                      {item.size_text && <span>· {item.size_text}</span>}
                                      {item.unit_price_display && (
                                        <span>· {item.unit_price_display}</span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <div className="font-price text-sm font-bold text-foreground">
                                    £{item.price.toFixed(2)}
                                  </div>
                                  {item.loyalty_price !== null && (
                                    <div className="inline-flex items-center gap-1 text-[11px] font-medium text-terracotta-deep">
                                      <Tag className="h-3 w-3" aria-hidden="true" />
                                      £{item.loyalty_price.toFixed(2)} {item.loyalty_label}
                                    </div>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : searchError ? (
                        <div className="px-3.5 py-2.5 text-xs text-muted-foreground">
                          {searchError}
                        </div>
                      ) : null}
                    </div>
                  )}

                  {/* Instant 0ms Curated UK Groceries Section */}
                  {catalogSuggestions.length > 0 && (
                    <div>
                      <div className="px-3.5 py-2 bg-cream border-y border-border/60 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <Sparkles className="h-3 w-3 text-terracotta" aria-hidden="true" />
                        <span>Popular UK Groceries</span>
                      </div>
                      <div className="divide-y divide-border/50">
                        {catalogSuggestions.map((item, idx) => {
                          const flatIndex = liveSuggestions.length + idx;
                          const optionId = `cat-${item.id}`;
                          const isActive = activeIndex === flatIndex;
                          return (
                            <button
                              key={optionId}
                              id={optionId}
                              type="button"
                              role="option"
                              aria-selected={isActive}
                              onMouseEnter={() => setActiveIndex(flatIndex)}
                              onClick={() =>
                                selectOption({
                                  kind: "catalog",
                                  id: optionId,
                                  item,
                                })
                              }
                              className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 ${
                                isActive ? "bg-primary-soft/80" : "hover:bg-linen/60"
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-primary-soft/70 flex items-center justify-center shrink-0 text-primary">
                                  <ProductCategoryIcon
                                    name={item.name}
                                    className="h-4 w-4"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-foreground truncate">
                                    {item.name}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {item.category}
                                    {item.typicalSize ? ` · ${item.typicalSize}` : ""}
                                  </p>
                                </div>
                              </div>
                              <span className="text-xs font-medium text-primary shrink-0">
                                + Compare
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Empty state if neither live nor catalog matched */}
                  {!loadingLive && allOptions.length === 0 && (
                    <div className="px-4 py-3.5 text-sm text-muted-foreground flex items-center justify-between gap-3">
                      <span>Add &ldquo;{trimmed}&rdquo; directly to compare.</span>
                      <Button type="submit" size="sm" variant="secondary">
                        Add item
                      </Button>
                    </div>
                  )}

                  {/* Transparent WAF hint when cloud blocks apply */}
                  {blockedCount > 0 && !hasExtension && (
                    <div className="px-3.5 py-2.5 bg-terracotta-soft/70 border-t border-terracotta/20 flex items-center gap-2 text-[11px] text-terracotta-deep">
                      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {blockedCount} UK{" "}
                        {blockedCount === 1 ? "supermarket is" : "supermarkets are"}{" "}
                        blocking cloud server IPs. On desktop, enable the free Companion
                        Extension in Options to fetch all 6 stores from your own IP.
                      </span>
                    </div>
                  )}
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </div>

        <Button
          id="add-product-button"
          type="submit"
          disabled={!trimmed}
          className="h-[52px] px-6 rounded-2xl shrink-0 font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
        >
          <Plus className="h-4 w-4 mr-1.5" aria-hidden="true" />
          Add
        </Button>
      </form>

      {frequentItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary mr-1">
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Frequent:
          </span>
          {frequentItems.slice(0, 6).map((item) => (
            <m.button
              key={`freq-${item}`}
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onAddProduct(item)}
              className="text-xs px-3 py-1 rounded-full bg-primary-soft hover:bg-primary/15 text-primary transition-colors border border-primary/20 font-medium"
            >
              + {item}
            </m.button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium text-muted-foreground mr-1">
          Quick add:
        </span>
        {QUICK_STAPLES.map((staple) => (
          <m.button
            key={staple}
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onAddProduct(staple)}
            className="text-xs px-3 py-1 rounded-full bg-card hover:bg-linen text-foreground transition-colors border border-border shadow-sm"
          >
            + {staple}
          </m.button>
        ))}
      </div>
    </div>
  );
};

export default ProductInput;
