import { useState, useEffect, useRef } from "react";
import { Search, Plus, Loader2, Tag, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ScrapedProduct,
  STORE_META,
  StoreId,
  searchProducts,
} from "@/lib/api";
import { fetchStoresFromUserIp } from "@/lib/clientFetcher";
import { ProductCategoryIcon } from "@/lib/categoryIcon";

interface ProductInputProps {
  activeStores: StoreId[];
  useUserIp: boolean;
  hasExtension: boolean;
  frequentItems?: string[];
  onAddProduct: (query: string, initialProduct?: ScrapedProduct) => void;
}

const QUICK_STAPLES = [
  "Semi Skimmed Milk",
  "White Bread 800g",
  "Free Range Eggs",
  "Chicken Breast",
  "Bananas",
  "Cheddar Cheese",
  "Olive Oil",
  "Pasta 500g",
];

const ProductInput = ({
  activeStores,
  useUserIp,
  hasExtension,
  frequentItems = [],
  onAddProduct,
}: ProductInputProps) => {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<ScrapedProduct[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || activeStores.length === 0) {
      setSuggestions([]);
      setLoading(false);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setSearchError(null);
      setShowDropdown(true);
      try {
        const mergedSuggestions: ScrapedProduct[] = [];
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
          mergedSuggestions.push(...data.suggestions);
        }

        setSuggestions(mergedSuggestions.slice(0, 12));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setSuggestions([]);
        setSearchError("Could not reach price API. You can still add the item directly.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, activeStores, useUserIp, hasExtension]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onAddProduct(trimmed);
    setQuery("");
    setSuggestions([]);
    setShowDropdown(false);
  };

  const handleSelectSuggestion = (product: ScrapedProduct) => {
    onAddProduct(product.name, product);
    setQuery("");
    setSuggestions([]);
    setShowDropdown(false);
  };

  const dropdownVisible = showDropdown && query.trim().length >= 2;

  return (
    <div ref={containerRef} className="space-y-3">
      <form onSubmit={handleSubmit} className="relative flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <label htmlFor="grocery-search-input" className="sr-only">
            Search UK groceries
          </label>
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
            aria-hidden="true"
          />
          <Input
            id="grocery-search-input"
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={dropdownVisible}
            aria-controls="grocery-search-suggestions"
            placeholder="Search groceries (e.g. semi skimmed milk, Hovis bread, olive oil)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => {
              if (query.trim().length >= 2) setShowDropdown(true);
            }}
            className="pl-10 h-12 text-base bg-card border-border shadow-sm focus-visible:ring-primary"
            autoComplete="off"
          />

          {dropdownVisible && (
            <div
              id="grocery-search-suggestions"
              role="listbox"
              aria-label="Product suggestions"
              className="absolute top-full left-0 right-0 mt-1.5 bg-popover border border-border rounded-xl shadow-xl z-50 overflow-hidden"
            >
              {loading ? (
                <div className="flex items-center gap-2.5 px-4 py-4 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                  <span>Searching {activeStores.length} UK supermarkets...</span>
                </div>
              ) : searchError ? (
                <div className="px-4 py-3 text-sm text-muted-foreground" role="alert">
                  {searchError}
                </div>
              ) : suggestions.length === 0 ? (
                <div className="px-4 py-3 text-sm text-muted-foreground flex items-center justify-between gap-3">
                  <span>No matches found for &ldquo;{query.trim()}&rdquo;.</span>
                  <Button type="submit" size="sm" variant="secondary">
                    Add anyway
                  </Button>
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
                  {suggestions.map((item) => {
                    const meta = STORE_META[item.store];
                    return (
                      <button
                        key={`${item.store}-${item.store_product_id}`}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onClick={() => handleSelectSuggestion(item)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-secondary/70 transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0 text-primary">
                            <ProductCategoryIcon name={item.name} className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {item.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-muted-foreground">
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
                          <div className="font-price text-sm font-semibold text-foreground">
                            £{item.price.toFixed(2)}
                          </div>
                          {item.loyalty_price !== null && (
                            <div className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                              <Tag className="h-3 w-3" aria-hidden="true" />
                              £{item.loyalty_price.toFixed(2)} {item.loyalty_label}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <Button
          id="add-product-button"
          type="submit"
          disabled={!query.trim()}
          className="h-12 px-5 shrink-0 font-medium"
        >
          <Plus className="h-4 w-4 mr-1.5" aria-hidden="true" />
          Add to Basket
        </Button>
      </form>

      {frequentItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary mr-1">
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Frequently bought:
          </span>
          {frequentItems.slice(0, 6).map((item) => (
            <button
              key={`freq-${item}`}
              type="button"
              onClick={() => onAddProduct(item)}
              className="text-xs px-2.5 py-1 rounded-full bg-accent/80 hover:bg-accent text-accent-foreground transition-colors border border-primary/20 font-medium"
            >
              + {item}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium text-muted-foreground mr-1">
          Quick add:
        </span>
        {QUICK_STAPLES.map((staple) => (
          <button
            key={staple}
            type="button"
            onClick={() => onAddProduct(staple)}
            className="text-xs px-2.5 py-1 rounded-full bg-secondary hover:bg-accent hover:text-accent-foreground text-secondary-foreground transition-colors border border-border"
          >
            + {staple}
          </button>
        ))}
      </div>
    </div>
  );
};

export default ProductInput;
