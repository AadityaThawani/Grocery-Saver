import {
  Trash2,
  ShoppingBasket,
  ExternalLink,
  Minus,
  Plus,
  AlertCircle,
  CheckCircle2,
  ArrowLeftRight,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BasketItem,
  CompareResponse,
  ComparedStoreOffer,
  STORE_META,
  StoreId,
} from "@/lib/api";
import { ProductCategoryIcon } from "@/lib/categoryIcon";

interface PriceComparisonTableProps {
  basket: BasketItem[];
  activeStores: StoreId[];
  comparison: CompareResponse | null;
  isLoading: boolean;
  useLoyaltyPrices: boolean;
  showUnitPrices: boolean;
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onSwapProduct: (itemId: string, store: StoreId, productId: string) => void;
  onClearBasket: () => void;
}

const OfferCell = ({
  itemId,
  offer,
  quantity,
  useLoyaltyPrices,
  showUnitPrices,
  onSwapProduct,
}: {
  itemId: string;
  offer: ComparedStoreOffer | undefined;
  quantity: number;
  useLoyaltyPrices: boolean;
  showUnitPrices: boolean;
  onSwapProduct: (itemId: string, store: StoreId, productId: string) => void;
}) => {
  if (!offer) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  if (offer.status === "blocked") {
    return (
      <div
        className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800/60 rounded-lg px-2.5 py-2"
        title={offer.message ?? "Blocked by retailer WAF"}
      >
        <div className="flex items-center gap-1 font-semibold">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>WAF Blocked</span>
        </div>
        <p className="text-[11px] opacity-90 mt-0.5 line-clamp-2">
          {offer.source === "browser_extension" || offer.source === "browser_direct"
            ? "Blocked on your network"
            : "Try Use My IP extension"}
        </p>
      </div>
    );
  }

  if (offer.status === "error") {
    return (
      <div
        className="text-xs text-muted-foreground"
        title={offer.message ?? "Scraper error"}
      >
        Unavailable
      </div>
    );
  }

  const product = offer.matched_product;
  if (!product || offer.line_total === null) {
    return <span className="text-xs text-muted-foreground">No match</span>;
  }

  const hasLoyaltyDiscount =
    useLoyaltyPrices &&
    product.loyalty_price !== null &&
    product.loyalty_price < product.price;

  const priceDelta = offer.price_change;
  const hasPriceChange =
    priceDelta !== null && priceDelta !== undefined && Math.abs(priceDelta) >= 0.005;

  return (
    <div
      className={`rounded-xl p-2.5 transition-colors border ${
        offer.is_cheapest
          ? "bg-accent/70 border-primary/40"
          : "bg-background/60 border-border/70"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span
              className={`font-price text-base font-bold ${
                offer.is_cheapest ? "text-primary" : "text-foreground"
              }`}
            >
              £{offer.line_total.toFixed(2)}
            </span>
            {hasLoyaltyDiscount && (
              <span className="font-price text-[11px] line-through text-muted-foreground">
                £{(product.price * quantity).toFixed(2)}
              </span>
            )}
          </div>

          {quantity > 1 && (
            <p className="font-price text-[11px] text-muted-foreground">
              £{(offer.line_total / quantity).toFixed(2)} each
            </p>
          )}
        </div>

        <a
          href={product.product_url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`View ${product.name} on ${STORE_META[offer.store].name} (opens in new tab)`}
          className="text-muted-foreground hover:text-primary transition-colors p-0.5 rounded"
          title={`View on ${STORE_META[offer.store].name}`}
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-1 mt-1">
        {offer.is_cheapest && (
          <Badge
            variant="secondary"
            className="text-[10px] px-1.5 py-0 bg-primary text-primary-foreground border-0 inline-flex items-center gap-1"
          >
            <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
            Lowest
          </Badge>
        )}

        {hasLoyaltyDiscount && product.loyalty_label && (
          <Badge
            variant="secondary"
            className="text-[10px] px-1.5 py-0 bg-primary/15 text-primary border-0"
          >
            {product.loyalty_label}
          </Badge>
        )}

        {hasPriceChange && priceDelta !== null && priceDelta < 0 && (
          <Badge
            variant="secondary"
            className="text-[10px] px-1.5 py-0 bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200 border-0 inline-flex items-center gap-0.5"
          >
            <TrendingDown className="h-2.5 w-2.5" aria-hidden="true" />
            Down £{Math.abs(priceDelta).toFixed(2)}
          </Badge>
        )}

        {hasPriceChange && priceDelta !== null && priceDelta > 0 && (
          <Badge
            variant="secondary"
            className="text-[10px] px-1.5 py-0 bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border-0 inline-flex items-center gap-0.5"
          >
            <TrendingUp className="h-2.5 w-2.5" aria-hidden="true" />
            Up £{priceDelta.toFixed(2)}
          </Badge>
        )}
      </div>

      {showUnitPrices && product.unit_price_display && (
        <p className="font-price text-[11px] text-muted-foreground mt-1">
          {product.unit_price_display}
        </p>
      )}

      <div className="flex items-center gap-2 mt-2">
        <div className="w-7 h-7 rounded bg-secondary flex items-center justify-center shrink-0 text-primary">
          <ProductCategoryIcon name={product.name} className="h-4 w-4" />
        </div>
        <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
          {product.name}
        </p>
      </div>

      {offer.alternatives.length > 1 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-primary transition-colors"
            >
              <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
              Swap match ({offer.alternatives.length})
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-2" align="start">
            <p className="text-xs font-semibold px-2 py-1.5 text-muted-foreground border-b border-border mb-1">
              Choose {STORE_META[offer.store].name} product
            </p>
            <div className="max-h-60 overflow-y-auto space-y-1">
              {offer.alternatives.map((alt) => {
                const isSelected = alt.store_product_id === product.store_product_id;
                return (
                  <button
                    key={alt.store_product_id}
                    type="button"
                    onClick={() =>
                      onSwapProduct(itemId, offer.store, alt.store_product_id)
                    }
                    className={`w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? "bg-accent text-accent-foreground font-medium"
                        : "hover:bg-secondary"
                    }`}
                  >
                    <span className="line-clamp-2">{alt.name}</span>
                    <span className="font-price font-semibold shrink-0">
                      £{alt.price.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
};

const PriceComparisonTable = ({
  basket,
  activeStores,
  comparison,
  isLoading,
  useLoyaltyPrices,
  showUnitPrices,
  onUpdateQuantity,
  onRemoveItem,
  onSwapProduct,
  onClearBasket,
}: PriceComparisonTableProps) => {
  if (basket.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl py-16 px-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-4">
          <ShoppingBasket className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">
          Your comparison basket is empty
        </h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto mt-1.5">
          Search for groceries above or click a quick-add staple to compare shared
          database and available store prices across Sainsbury&apos;s, Waitrose, Tesco,
          Lidl, Aldi, and Ocado.
        </p>
      </div>
    );
  }

  const comparedById = new Map(
    (comparison?.items ?? []).map((item) => [item.id, item])
  );

  return (
    <div className="space-y-6">
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-border">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Basket Comparison ({basket.length}{" "}
              {basket.length === 1 ? "item" : "items"})
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isLoading
                ? "Checking shared database and available store endpoints..."
                : "Lowest available price per item is badged Lowest."}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClearBasket}
            className="text-xs text-muted-foreground hover:text-destructive"
          >
            Clear Basket
          </Button>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/40 hover:bg-secondary/40">
                <TableHead className="min-w-[210px] font-semibold">Item</TableHead>
                {activeStores.map((storeId) => {
                  const meta = STORE_META[storeId];
                  return (
                    <TableHead key={storeId} className="min-w-[165px]">
                      <div className="flex items-center gap-2 font-semibold text-foreground">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                          aria-hidden="true"
                        />
                        <span>{meta.name}</span>
                      </div>
                    </TableHead>
                  );
                })}
                <TableHead className="w-[48px]">
                  <span className="sr-only">Remove item</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {basket.map((item) => {
                const compared = comparedById.get(item.id);
                return (
                  <TableRow key={item.id} className="align-top">
                    <TableCell className="py-4">
                      <div className="space-y-2">
                        <p className="font-medium text-sm text-foreground leading-snug">
                          {item.query}
                        </p>
                        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/40 p-0.5">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, -1)}
                            disabled={item.quantity <= 1}
                            aria-label={`Decrease quantity for ${item.query}`}
                            className="p-1 rounded hover:bg-background disabled:opacity-40 transition-colors"
                          >
                            <Minus className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <span className="font-price text-xs font-semibold px-2">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, 1)}
                            aria-label={`Increase quantity for ${item.query}`}
                            className="p-1 rounded hover:bg-background transition-colors"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </TableCell>

                    {activeStores.map((storeId) => (
                      <TableCell key={storeId} className="py-3">
                        {isLoading && !compared ? (
                          <div className="h-20 rounded-xl bg-secondary/60 animate-pulse" />
                        ) : (
                          <OfferCell
                            itemId={item.id}
                            offer={compared?.offers[storeId]}
                            quantity={item.quantity}
                            useLoyaltyPrices={useLoyaltyPrices}
                            showUnitPrices={showUnitPrices}
                            onSwapProduct={onSwapProduct}
                          />
                        )}
                      </TableCell>
                    ))}

                    <TableCell className="py-4">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.query}`}
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      {comparison && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-card border border-border rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Best Single Store
              </p>
              {comparison.best_single_store ? (
                <>
                  <div className="flex items-center gap-2 mt-2">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{
                        backgroundColor:
                          STORE_META[comparison.best_single_store].color,
                      }}
                      aria-hidden="true"
                    />
                    <span className="text-xl font-bold text-foreground">
                      {STORE_META[comparison.best_single_store].name}
                    </span>
                  </div>
                  <p className="font-price text-2xl font-bold text-primary mt-1">
                    £
                    {comparison.store_summaries[
                      comparison.best_single_store
                    ].total.toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {
                      comparison.store_summaries[comparison.best_single_store]
                        .matched_items
                    }{" "}
                    of {basket.length} items matched
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground mt-2">
                  No store matched your items yet.
                </p>
              )}
            </div>

            <div className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Optimal Split Basket</span>
              </div>
              <p className="font-price text-2xl font-bold text-foreground mt-2">
                £{comparison.split_basket_total.toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Picking the cheapest store per item ({comparison.split_basket_matched_items}/
                {basket.length} matched)
              </p>
            </div>

            <div className="bg-card border border-border rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Potential Savings
              </p>
              <p className="font-price text-2xl font-bold text-primary mt-2">
                £{comparison.potential_savings.toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Between highest &amp; lowest store with equal item coverage
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {activeStores.map((storeId) => {
              const summary = comparison.store_summaries[storeId];
              const meta = STORE_META[storeId];
              const isWinner = comparison.best_single_store === storeId;

              return (
                <div
                  key={storeId}
                  className={`rounded-xl p-3.5 border transition-colors ${
                    isWinner
                      ? "bg-accent/70 border-primary/40"
                      : "bg-card border-border"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: meta.color }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-foreground">
                        {meta.name}
                      </span>
                    </div>
                    {isWinner && (
                      <Badge
                        variant="secondary"
                        className="text-[10px] px-1.5 py-0 bg-primary text-primary-foreground border-0"
                      >
                        Best
                      </Badge>
                    )}
                  </div>
                  <p className="font-price text-lg font-bold text-foreground mt-2">
                    {summary && summary.matched_items > 0
                      ? `£${summary.total.toFixed(2)}`
                      : "—"}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {summary
                      ? summary.status === "blocked"
                        ? "Blocked by WAF"
                        : `${summary.matched_items}/${summary.total_items} matched`
                      : "Pending"}
                  </p>
                  {summary && summary.status !== "blocked" && (
                    <p className="text-[10px] font-medium text-primary/90 mt-0.5">
                      {summary.source === "browser_extension"
                        ? "via Your IP (Extension)"
                        : summary.source === "browser_direct"
                          ? "via Your IP (Direct)"
                          : summary.source === "cache"
                            ? "via Shared DB"
                            : "via Server"}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default PriceComparisonTable;
