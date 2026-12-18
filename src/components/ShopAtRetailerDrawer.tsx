import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Copy,
  ExternalLink,
  Info,
  ShoppingBag,
  Sparkles,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  BasketItem,
  CompareResponse,
  STORE_META,
  StoreId,
} from "@/lib/api";
import {
  RETAILER_CHECKOUT_META,
  getSafeRetailerItemUrl,
} from "@/lib/retailerLinks";

interface ShopAtRetailerDrawerProps {
  store: StoreId | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  basket: BasketItem[];
  comparison: CompareResponse | null;
}

const MAX_BATCH_OPEN = 5;

const ShopAtRetailerDrawer = ({
  store,
  open,
  onOpenChange,
  basket,
  comparison,
}: ShopAtRetailerDrawerProps) => {
  const { toast } = useToast();
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCheckedIds({});
    setCopied(false);
  }, [store, open]);

  if (!store) return null;

  const meta = STORE_META[store];
  const checkoutMeta = RETAILER_CHECKOUT_META[store];
  const summary = comparison?.store_summaries[store];
  const comparedById = new Map(
    (comparison?.items ?? []).map((item) => [item.id, item])
  );

  const rows = basket.map((item) => {
    const compared = comparedById.get(item.id);
    const offer = compared?.offers[store];
    const product = offer?.matched_product ?? null;
    const url = getSafeRetailerItemUrl(store, product?.product_url, item.query);
    return {
      id: item.id,
      query: item.query,
      quantity: item.quantity,
      productName: product?.name ?? item.query,
      matched: Boolean(product),
      lineTotal: offer?.line_total ?? null,
      url,
    };
  });

  const matchedRows = rows.filter((r) => r.matched);
  const checkedCount = Object.values(checkedIds).filter(Boolean).length;

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleOpenBatchLinks = () => {
    const targets = (matchedRows.length > 0 ? matchedRows : rows)
      .filter((row) => !checkedIds[row.id])
      .slice(0, MAX_BATCH_OPEN);

    if (targets.length === 0) {
      toast({
        title: "All items checked off",
        description: "Uncheck an item to reopen its link.",
      });
      return;
    }

    let blocked = false;
    for (const row of targets) {
      const win = window.open(row.url, "_blank", "noopener,noreferrer");
      if (!win) {
        blocked = true;
      }
    }

    toast({
      title: blocked
        ? "Pop-up blocker detected"
        : `Opened ${targets.length} ${meta.name} ${targets.length === 1 ? "link" : "links"}`,
      description: blocked
        ? "Allow pop-ups for this site or click individual item links below."
        : `Opened up to ${MAX_BATCH_OPEN} items at once so your browser stays responsive.`,
    });
  };

  const handleCopyShoppingList = async () => {
    const lines = [
      `${meta.name} Shopping List (${rows.length} items)`,
      ...rows.map((r) => {
        const pricePart = r.lineTotal !== null ? ` — £${r.lineTotal.toFixed(2)}` : "";
        const mark = checkedIds[r.id] ? "[x]" : "[ ]";
        return `${mark} ${r.quantity}× ${r.productName}${pricePart}`;
      }),
    ];
    if (summary && summary.matched_items > 0) {
      lines.push(`Estimated total: £${summary.total.toFixed(2)}`);
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      toast({
        title: "Shopping list copied",
        description: `Ready to paste into Notes or WhatsApp for your ${meta.name} shop.`,
      });
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast({
        title: "Could not copy automatically",
        description: "Clipboard access was blocked by your browser.",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[88vh] flex flex-col p-0 overflow-hidden bg-card border-border rounded-2xl">
        <div className="p-6 pb-4 border-b border-border/70 bg-cream/70">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: meta.color }}
                aria-hidden="true"
              />
              <DialogTitle className="font-display text-xl text-foreground">
                Shop at {meta.name}
              </DialogTitle>
              <Badge
                variant="secondary"
                className={
                  checkoutMeta.supportsOnlineCheckout
                    ? "bg-primary-soft text-primary border-0 text-[11px]"
                    : "bg-terracotta-soft text-terracotta-deep border border-terracotta/20 text-[11px]"
                }
              >
                {checkoutMeta.checkoutLabel}
              </Badge>
            </div>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              {checkoutMeta.helperNote}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-muted-foreground">
              <strong className="font-price text-base text-foreground mr-1.5">
                {summary && summary.matched_items > 0
                  ? `£${summary.total.toFixed(2)}`
                  : "—"}
              </strong>
              <span>
                ({matchedRows.length}/{rows.length} matched · {checkedCount} ticked off)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleCopyShoppingList()}
                className="h-8 text-xs bg-card"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 mr-1.5 text-primary" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                )}
                {copied ? "Copied!" : "Copy Shopping List"}
              </Button>

              {checkoutMeta.supportsOnlineCheckout && (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleOpenBatchLinks}
                  className="h-8 text-xs bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  <ShoppingBag className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                  Open Matched Links (max {MAX_BATCH_OPEN})
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {rows.map((row) => {
            const isChecked = Boolean(checkedIds[row.id]);
            return (
              <div
                key={row.id}
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                  isChecked
                    ? "bg-linen/50 border-border/60 opacity-65"
                    : "bg-card border-border hover:border-primary/30"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isChecked}
                    aria-label={`Tick off ${row.productName}`}
                    onClick={() => toggleChecked(row.id)}
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      isChecked
                        ? "bg-primary border-primary text-primary-foreground"
                        : "bg-card border-input hover:border-primary"
                    }`}
                  >
                    {isChecked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </button>

                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium leading-snug ${
                        isChecked ? "line-through text-muted-foreground" : "text-foreground"
                      }`}
                    >
                      <span className="font-price font-semibold text-primary mr-1.5">
                        {row.quantity}×
                      </span>
                      {row.productName}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {row.matched ? (
                        row.lineTotal !== null ? (
                          <span className="font-price font-medium text-foreground">
                            £{row.lineTotal.toFixed(2)}
                          </span>
                        ) : (
                          "Matched"
                        )
                      ) : (
                        <span>Not matched directly — opens {meta.name} search</span>
                      )}
                    </p>
                  </div>
                </div>

                <a
                  href={row.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (!checkedIds[row.id]) toggleChecked(row.id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-linen hover:bg-primary-soft hover:text-primary text-foreground transition-colors shrink-0"
                >
                  <span>{row.matched ? "View" : "Search"}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            );
          })}
        </div>

        <div className="px-6 py-3.5 border-t border-border/70 bg-cream/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-start gap-2">
            {checkoutMeta.supportsOnlineCheckout ? (
              <Sparkles className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Store className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>
              {checkoutMeta.supportsOnlineCheckout
                ? "Want 1-click Auto-Fill Trolley via our Companion Extension?"
                : "Want in-store barcode scanning or more UK supermarkets?"}
            </span>
          </div>

          <Link
            to="/roadmap"
            onClick={() => onOpenChange(false)}
            className="inline-flex items-center gap-1 font-semibold text-terracotta-deep hover:underline underline-offset-4 shrink-0"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            Vote on Roadmap →
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ShopAtRetailerDrawer;
