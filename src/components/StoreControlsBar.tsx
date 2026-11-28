import { RefreshCw, Tag, Scale, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import UserIpSetupDialog from "@/components/UserIpSetupDialog";
import {
  ALL_STORE_IDS,
  STORE_META,
  ScrapeStatus,
  StoreId,
} from "@/lib/api";

interface StoreControlsBarProps {
  activeStores: StoreId[];
  storeStatuses: Partial<Record<StoreId, ScrapeStatus>>;
  useLoyaltyPrices: boolean;
  showUnitPrices: boolean;
  useUserIp: boolean;
  extensionVersion: string | null;
  isRefreshing: boolean;
  onToggleStore: (store: StoreId) => void;
  onToggleLoyalty: (value: boolean) => void;
  onToggleUnitPrices: (value: boolean) => void;
  onToggleUserIp: (value: boolean) => void;
  onRecheckExtension: () => void;
  onRefreshCache: () => void;
}

const STATUS_DOT: Record<ScrapeStatus, { color: string; label: string }> = {
  live: { color: "bg-emerald-500", label: "Live" },
  cached: { color: "bg-sky-500", label: "Cached" },
  blocked: { color: "bg-amber-500", label: "WAF Blocked" },
  error: { color: "bg-destructive", label: "Error" },
};

const StoreControlsBar = ({
  activeStores,
  storeStatuses,
  useLoyaltyPrices,
  showUnitPrices,
  useUserIp,
  extensionVersion,
  isRefreshing,
  onToggleStore,
  onToggleLoyalty,
  onToggleUnitPrices,
  onToggleUserIp,
  onRecheckExtension,
  onRefreshCache,
}: StoreControlsBarProps) => {
  return (
    <div className="space-y-3 py-3.5 px-4 bg-card border border-border rounded-xl">
      {/* Row 1: Supermarket Toggles */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-1">
          Stores
        </span>
        {ALL_STORE_IDS.map((storeId) => {
          const meta = STORE_META[storeId];
          const isActive = activeStores.includes(storeId);
          const status = storeStatuses[storeId];
          const statusInfo = status ? STATUS_DOT[status] : null;

          return (
            <button
              key={storeId}
              type="button"
              onClick={() => onToggleStore(storeId)}
              aria-pressed={isActive}
              title={
                statusInfo
                  ? `${meta.name} — ${statusInfo.label}`
                  : `Toggle ${meta.name}`
              }
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                isActive
                  ? "bg-background text-foreground border-foreground/20 shadow-xs"
                  : "bg-secondary/40 text-muted-foreground border-transparent opacity-60 hover:opacity-90"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: meta.color }}
              />
              <span>{meta.name}</span>
              {isActive && statusInfo && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${statusInfo.color}`}
                  aria-label={statusInfo.label}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Row 2: Pricing Options, User-IP Mode & Cache Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-border">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
            <Switch
              checked={useUserIp}
              onCheckedChange={onToggleUserIp}
              aria-label="Fetch via your browser IP"
            />
            <Globe className="h-3.5 w-3.5 text-primary" />
            <span>Use My IP</span>
          </label>

          {useUserIp && (
            <UserIpSetupDialog
              extensionVersion={extensionVersion}
              onRecheck={onRecheckExtension}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
            <Switch
              checked={useLoyaltyPrices}
              onCheckedChange={onToggleLoyalty}
              aria-label="Use loyalty card prices"
            />
            <Tag className="h-3.5 w-3.5 text-primary" />
            <span>Loyalty Prices</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
            <Switch
              checked={showUnitPrices}
              onCheckedChange={onToggleUnitPrices}
              aria-label="Show unit prices"
            />
            <Scale className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Unit Prices</span>
          </label>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefreshCache}
            disabled={isRefreshing}
            className="h-8 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 mr-1.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Refresh Prices
          </Button>
        </div>
      </div>
    </div>
  );
};

export default StoreControlsBar;
