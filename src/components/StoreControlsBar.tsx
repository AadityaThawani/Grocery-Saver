import { useEffect, useState } from "react";
import { RefreshCw, Tag, Scale, Globe, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  isSyncing: boolean;
  preferencesConsented: boolean;
  savedOutcode: string;
  onToggleStore: (store: StoreId) => void;
  onToggleLoyalty: (value: boolean) => void;
  onToggleUnitPrices: (value: boolean) => void;
  onToggleUserIp: (value: boolean) => void;
  onRecheckExtension: () => void;
  onSyncDbPrices: () => void;
  onSaveOutcode: (rawOutcode: string) => boolean;
  onOpenConsentSettings: () => void;
}

const STATUS_INFO: Record<ScrapeStatus, { dot: string; short: string; label: string }> = {
  live: { dot: "bg-emerald-600", short: "Live", label: "Live" },
  cached: { dot: "bg-sky-600", short: "DB", label: "Shared DB Cache" },
  blocked: { dot: "bg-amber-600", short: "Blocked", label: "WAF Blocked" },
  error: { dot: "bg-destructive", short: "Err", label: "Unavailable" },
};

const StoreControlsBar = ({
  activeStores,
  storeStatuses,
  useLoyaltyPrices,
  showUnitPrices,
  useUserIp,
  extensionVersion,
  isSyncing,
  preferencesConsented,
  savedOutcode,
  onToggleStore,
  onToggleLoyalty,
  onToggleUnitPrices,
  onToggleUserIp,
  onRecheckExtension,
  onSyncDbPrices,
  onSaveOutcode,
  onOpenConsentSettings,
}: StoreControlsBarProps) => {
  const [outcodeInput, setOutcodeInput] = useState(savedOutcode);
  const [outcodeError, setOutcodeError] = useState<string | null>(null);

  useEffect(() => {
    setOutcodeInput(savedOutcode);
    setOutcodeError(null);
  }, [savedOutcode]);

  const handleOutcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onSaveOutcode(outcodeInput);
    if (!ok) {
      setOutcodeError("Enter a valid 2–4 character UK outcode (e.g. SW1A or M1).");
      return;
    }
    setOutcodeError(null);
  };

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
          const statusInfo = status ? STATUS_INFO[status] : null;

          return (
            <button
              key={storeId}
              type="button"
              onClick={() => onToggleStore(storeId)}
              aria-pressed={isActive}
              aria-label={
                statusInfo
                  ? `${meta.name} — ${statusInfo.label}`
                  : `Toggle ${meta.name}`
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                isActive
                  ? "bg-background text-foreground border-foreground/25 shadow-xs"
                  : "bg-secondary/40 text-muted-foreground border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: meta.color }}
                aria-hidden="true"
              />
              <span>{meta.name}</span>
              {isActive && statusInfo && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground border-l border-border pl-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`}
                    aria-hidden="true"
                  />
                  <span>{statusInfo.short}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Row 2: Pricing Options, User-IP Mode & DB Sync */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-border">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
            <Switch
              checked={useUserIp}
              onCheckedChange={onToggleUserIp}
              aria-label="Fetch eligible stores via your browser IP"
            />
            <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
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
            <Tag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Loyalty Prices</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
            <Switch
              checked={showUnitPrices}
              onCheckedChange={onToggleUnitPrices}
              aria-label="Show unit prices"
            />
            <Scale className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Unit Prices</span>
          </label>

          <Button
            id="sync-db-prices-button"
            type="button"
            variant="outline"
            size="sm"
            onClick={onSyncDbPrices}
            disabled={isSyncing}
            className="h-8 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 mr-1.5 ${isSyncing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Sync DB Prices
          </Button>
        </div>
      </div>

      {/* Row 3: Optional UK Area (Outcode) gated behind PECR Preferences Consent */}
      <div className="pt-2.5 border-t border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        {preferencesConsented ? (
          <form
            onSubmit={handleOutcodeSubmit}
            className="flex flex-wrap items-center gap-2 w-full"
            noValidate
          >
            <label
              htmlFor="uk-outcode-input"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground"
            >
              <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Saved UK area (outcode):</span>
            </label>
            <Input
              id="uk-outcode-input"
              type="text"
              value={outcodeInput}
              onChange={(e) => {
                setOutcodeInput(e.target.value);
                if (outcodeError) setOutcodeError(null);
              }}
              placeholder="e.g. SW1A"
              maxLength={6}
              aria-invalid={Boolean(outcodeError)}
              aria-describedby={outcodeError ? "uk-outcode-error" : "uk-outcode-help"}
              className="h-8 w-28 text-xs uppercase font-price"
            />
            <Button type="submit" size="sm" variant="secondary" className="h-8 text-xs">
              Save area
            </Button>
            {savedOutcode && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 text-xs text-muted-foreground"
                onClick={() => {
                  setOutcodeInput("");
                  setOutcodeError(null);
                  onSaveOutcode("");
                }}
              >
                Clear
              </Button>
            )}
            <span id="uk-outcode-help" className="text-[11px] text-muted-foreground">
              Optional 2–4 char area only (never full address), saved locally.
            </span>
            {outcodeError && (
              <p id="uk-outcode-error" role="alert" className="text-xs text-destructive w-full">
                {outcodeError}
              </p>
            )}
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full text-xs text-muted-foreground">
            <span>
              Optional preferences (save UK area &amp; frequently bought items) are currently off.
            </span>
            <button
              type="button"
              onClick={onOpenConsentSettings}
              className="text-primary font-semibold hover:underline underline-offset-4"
            >
              Enable optional preferences
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default StoreControlsBar;
