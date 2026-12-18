import { useState } from "react";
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
  ShoppingBag,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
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
  BasketSummarySkeleton,
  ComparisonTableSkeleton,
} from "@/components/ui/skeleton";
import ShopAtRetailerDrawer from "@/components/ShopAtRetailerDrawer";
import { getSafeRetailerItemUrl } from "@/lib/retailerLinks";
import {
  BasketItem,
  CompareResponse,
  ComparedBasketItem,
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
        className="text-xs text-terracotta-deep"
        title={offer.message ?? "Blocked by retailer WAF"}
      >
        <div className="flex items-center gap-1 font-semibold">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-terracotta" aria-hidden="true" />
          <span>WAF Blocked</span>
        </div>
        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
          {offer.source === "browser_extension" || offer.source === "browser_direct"
            ? "Blocked on your network"
            : "Enable Extension in Options"}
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
    <div className="space-y-1.5">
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
          href={getSafeRetailerItemUrl(offer.store, product.product_url, product.name)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`View ${product.name} on ${STORE_META[offer.store].name} (opens in new tab)`}
          className="text-muted-foreground hover:text-primary transition-colors p-0.5 rounded"
          title={`View on ${STORE_META[offer.store].name}`}
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-1">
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
            className="text-[10px] px-1.5 py-0 bg-terracotta-soft text-terracotta-deep border-0"
          >
            {product.loyalty_label}
          </Badge>
        )}

        {hasPriceChange && priceDelta !== null && priceDelta < 0 && (
          <Badge
            variant="secondary"
            className="text-[10px] px-1.5 py-0 bg-primary-soft text-primary border-0 inline-flex items-center gap-0.5"
          >
            <TrendingDown className="h-2.5 w-2.5" aria-hidden="true" />
            Down £{Math.abs(priceDelta).toFixed(2)}
          </Badge>
        )}

        {hasPriceChange && priceDelta !== null && priceDelta > 0 && (
          <Badge
            variant="secondary"
            className="text-[10px] px-1.5 py-0 bg-terracotta-soft text-terracotta-deep border-0 inline-flex items-center gap-0.5"
          >
            <TrendingUp className="h-2.5 w-2.5" aria-hidden="true" />
            Up £{priceDelta.toFixed(2)}
          </Badge>
        )}
      </div>

      {showUnitPrices && product.unit_price_display && (
        <p className="font-mono-tag text-[11px] text-muted-foreground">
          {product.unit_price_display}
        </p>
      )}

      <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
        {product.name}
      </p>

      {offer.alternatives.length > 1 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-primary transition-colors"
            >
              <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
              Swap ({offer.alternatives.length})
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-2 bg-card border-border rounded-xl" align="start">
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
                        ? "bg-primary-soft text-primary font-medium"
                        : "hover:bg-linen"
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

const MobileItemCard = ({
  item,
  compared,
  activeStores,
  useLoyaltyPrices,
  showUnitPrices,
  onUpdateQuantity,
  onRemoveItem,
  onSwapProduct,
}: {
  item: BasketItem;
  compared: ComparedBasketItem | undefined;
  activeStores: StoreId[];
  useLoyaltyPrices: boolean;
  showUnitPrices: boolean;
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onSwapProduct: (itemId: string, store: StoreId, productId: string) => void;
}) => {
  const [expanded, setExpanded] = useState(false);

  const cheapestStore = compared?.cheapest_store ?? null;
  const cheapestOffer = cheapestStore ? compared?.offers[cheapestStore] : undefined;

  return (
    <m.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className="bg-card border border-border rounded-2xl p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-linen flex items-center justify-center shrink-0 text-primary">
            <ProductCategoryIcon name={item.query} className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-sm text-foreground leading-snug">
              {item.query}
            </p>
            {cheapestStore && cheapestOffer?.line_total !== null && cheapestOffer?.line_total !== undefined ? (
              <p className="text-xs text-primary font-medium mt-0.5">
                Lowest: <span className="font-price font-bold">£{cheapestOffer.line_total.toFixed(2)}</span> at{" "}
                {STORE_META[cheapestStore].name}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground mt-0.5">
                Tap to view store results
              </p>
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onRemoveItem(item.id)}
          aria-label={`Remove ${item.query}`}
          className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-cream p-0.5">
          <m.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => onUpdateQuantity(item.id, -1)}
            disabled={item.quantity <= 1}
            aria-label={`Decrease quantity for ${item.query}`}
            className="p-1.5 rounded-lg hover:bg-card disabled:opacity-40 transition-colors"
          >
            <Minus className="h-3 w-3" aria-hidden="true" />
          </m.button>
          <m.span
            key={item.quantity}
            initial={{ y: -3, opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            className="font-price text-xs font-semibold px-2.5"
          >
            {item.quantity}
          </m.span>
          <m.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => onUpdateQuantity(item.id, 1)}
            aria-label={`Increase quantity for ${item.query}`}
            className="p-1.5 rounded-lg hover:bg-card transition-colors"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
          </m.button>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline underline-offset-4"
        >
          <span>{expanded ? "Hide stores" : `Compare ${activeStores.length} stores`}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <m.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-border/70 pt-3 space-y-2.5"
          >
            {activeStores.map((storeId) => {
              const meta = STORE_META[storeId];
              const offer = compared?.offers[storeId];
              return (
                <div
                  key={storeId}
                  className={`p-3 rounded-xl ${
                    offer?.is_cheapest ? "bg-primary-soft/75" : "bg-cream"
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-foreground">
                      {meta.name}
                    </span>
                  </div>
                  <OfferCell
                    itemId={item.id}
                    offer={offer}
                    quantity={item.quantity}
                    useLoyaltyPrices={useLoyaltyPrices}
                    showUnitPrices={showUnitPrices}
                    onSwapProduct={onSwapProduct}
                  />
                </div>
              );
            })}
          </m.div>
        )}
      </AnimatePresence>
    </m.div>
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
  const [drawerStore, setDrawerStore] = useState<StoreId | null>(null);

  if (basket.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl py-16 px-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-primary-soft text-primary flex items-center justify-center mx-auto mb-4">
          <ShoppingBasket className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="font-display text-xl font-semibold text-foreground">
          Your comparison basket is empty
        </h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto mt-2 leading-relaxed">
          Search for groceries above, scan a supermarket receipt, or tap a quick-add
          staple to compare prices across Sainsbury&apos;s, Waitrose, Tesco, Lidl, Aldi, and Ocado.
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
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-border/80">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              Basket Comparison ({basket.length}{" "}
              {basket.length === 1 ? "item" : "items"})
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isLoading
                ? "Comparing prices across your selected UK supermarkets..."
                : "Lowest available price per item is highlighted in deep forest green."}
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

        {/* Loading skeleton when no comparison yet */}
        {isLoading && !comparison ? (
          <ComparisonTableSkeleton
            storeCount={activeStores.length}
            rowCount={Math.min(basket.length, 4)}
          />
        ) : (
          <>
            {/* Mobile stacked-card view (< lg) */}
            <div className="lg:hidden p-4 space-y-3 bg-cream/40">
              <AnimatePresence initial={false}>
                {basket.map((item) => (
                  <MobileItemCard
                    key={item.id}
                    item={item}
                    compared={comparedById.get(item.id)}
                    activeStores={activeStores}
                    useLoyaltyPrices={useLoyaltyPrices}
                    showUnitPrices={showUnitPrices}
                    onUpdateQuantity={onUpdateQuantity}
                    onRemoveItem={onRemoveItem}
                    onSwapProduct={onSwapProduct}
                  />
                ))}
              </AnimatePresence>
            </div>

            {/* Desktop flat comparison matrix (>= lg) */}
            <div className="hidden lg:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-linen/60 hover:bg-linen/60 border-b border-border">
                    <TableHead className="min-w-[200px] font-semibold text-foreground">
                      Item
                    </TableHead>
                    {activeStores.map((storeId) => {
                      const meta = STORE_META[storeId];
                      return (
                        <TableHead key={storeId} className="min-w-[155px]">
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
                    <TableHead className="w-[44px]">
                      <span className="sr-only">Remove item</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {basket.map((item) => {
                    const compared = comparedById.get(item.id);
                    return (
                      <TableRow
                        key={item.id}
                        className="align-top border-b border-border/70 hover:bg-cream/40"
                      >
                        <TableCell className="py-4">
                          <div className="space-y-2.5">
                            <p className="font-medium text-sm text-foreground leading-snug">
                              {item.query}
                            </p>
                            <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-cream p-0.5">
                              <m.button
                                type="button"
                                whileTap={{ scale: 0.9 }}
                                onClick={() => onUpdateQuantity(item.id, -1)}
                                disabled={item.quantity <= 1}
                                aria-label={`Decrease quantity for ${item.query}`}
                                className="p-1 rounded-lg hover:bg-card disabled:opacity-40 transition-colors"
                              >
                                <Minus className="h-3 w-3" aria-hidden="true" />
                              </m.button>
                              <m.span
                                key={item.quantity}
                                initial={{ y: -3, opacity: 0.6 }}
                                animate={{ y: 0, opacity: 1 }}
                                className="font-price text-xs font-semibold px-2"
                              >
                                {item.quantity}
                              </m.span>
                              <m.button
                                type="button"
                                whileTap={{ scale: 0.9 }}
                                onClick={() => onUpdateQuantity(item.id, 1)}
                                aria-label={`Increase quantity for ${item.query}`}
                                className="p-1 rounded-lg hover:bg-card transition-colors"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </m.button>
                            </div>
                          </div>
                        </TableCell>

                        {activeStores.map((storeId) => {
                          const offer = compared?.offers[storeId];
                          const isCheapest = Boolean(offer?.is_cheapest);
                          return (
                            <TableCell
                              key={storeId}
                              className={`py-4 transition-colors ${
                                isCheapest ? "bg-primary-soft/65" : ""
                              }`}
                            >
                              <OfferCell
                                itemId={item.id}
                                offer={offer}
                                quantity={item.quantity}
                                useLoyaltyPrices={useLoyaltyPrices}
                                showUnitPrices={showUnitPrices}
                                onSwapProduct={onSwapProduct}
                              />
                            </TableCell>
                          );
                        })}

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
          </>
        )}
      </div>

      {/* Summary & Store Totals */}
      {isLoading && !comparison ? (
        <BasketSummarySkeleton storeCount={activeStores.length} />
      ) : comparison ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-card border border-border rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div>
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
                      <span className="font-display text-xl font-semibold text-foreground">
                        {STORE_META[comparison.best_single_store].name}
                      </span>
                    </div>
                    <p className="font-price text-3xl font-bold text-primary mt-1">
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

              {comparison.best_single_store && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setDrawerStore(comparison.best_single_store)}
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl"
                >
                  <ShoppingBag className="h-4 w-4 mr-1.5" aria-hidden="true" />
                  Shop at {STORE_META[comparison.best_single_store].name}
                </Button>
              )}
            </div>

            <div className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
                <span>Optimal Split Basket</span>
              </div>
              <p className="font-price text-3xl font-bold text-foreground mt-2">
                £{comparison.split_basket_total.toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                Picking the cheapest store per item (
                {comparison.split_basket_matched_items}/{basket.length} matched)
              </p>
            </div>

            <div className="bg-card border border-border rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Potential Savings
              </p>
              <p className="font-price text-3xl font-bold text-terracotta-deep mt-2">
                £{comparison.potential_savings.toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                Difference between highest &amp; lowest store with equal item coverage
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
                  className={`rounded-2xl p-3.5 border flex flex-col justify-between gap-2.5 transition-all hover:-translate-y-0.5 ${
                    isWinner
                      ? "bg-primary-soft/75 border-primary/35 shadow-sm"
                      : "bg-card border-border"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold text-foreground truncate">
                          {meta.name}
                        </span>
                      </div>
                      {isWinner && (
                        <Badge
                          variant="secondary"
                          className="text-[10px] px-1.5 py-0 bg-primary text-primary-foreground border-0 shrink-0"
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
                  </div>

                  <button
                    type="button"
                    onClick={() => setDrawerStore(storeId)}
                    className="w-full py-1.5 px-2 rounded-lg text-[11px] font-semibold text-center bg-linen/80 hover:bg-primary hover:text-primary-foreground text-foreground transition-colors"
                  >
                    Shop at {meta.name}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <ShopAtRetailerDrawer
        store={drawerStore}
        open={Boolean(drawerStore)}
        onOpenChange={(open) => {
          if (!open) setDrawerStore(null);
        }}
        basket={basket}
        comparison={comparison}
      />
    </div>
  );
};

export default PriceComparisonTable;
