import { useEffect, useState } from "react";
import {
  RefreshCw,
  Tag,
  Scale,
  Globe,
  MapPin,
  SlidersHorizontal,
  Check,
} from "lucide-react";
import { m } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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

const STATUS_DOT: Record<ScrapeStatus, { dot: string; label: string }> = {
  live: { dot: "bg-primary", label: "Live" },
  cached: { dot: "bg-sky-600", label: "Shared DB Cache" },
  blocked: { dot: "bg-terracotta", label: "Cloud WAF Blocked" },
  error: { dot: "bg-destructive", label: "Unavailable" },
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
    <div className="flex flex-wrap items-center justify-between gap-3 py-2">
      {/* Left: Minimalist 6-store filter pills */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Supermarket filters">
        {ALL_STORE_IDS.map((storeId) => {
          const meta = STORE_META[storeId];
          const isActive = activeStores.includes(storeId);
          const status = storeStatuses[storeId];
          const statusInfo = status ? STATUS_DOT[status] : null;

          return (
            <m.button
              key={storeId}
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onToggleStore(storeId)}
              aria-pressed={isActive}
              aria-label={
                statusInfo
                  ? `${meta.name} — ${statusInfo.label}`
                  : `Toggle ${meta.name}`
              }
              title={statusInfo ? `${meta.name}: ${statusInfo.label}` : meta.name}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                isActive
                  ? "bg-card text-foreground border-primary/35 shadow-sm"
                  : "bg-transparent text-muted-foreground border-border/70 opacity-65 hover:opacity-100 hover:bg-linen/60"
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: meta.color }}
                aria-hidden="true"
              />
              <span>{meta.name}</span>
              {isActive && statusInfo && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`}
                  aria-hidden="true"
                />
              )}
            </m.button>
          );
        })}
      </div>

      {/* Right: Compact Extension badge + Options Popover */}
      <div className="flex items-center gap-2">
        {extensionVersion && (
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-primary-soft text-primary border border-primary/20">
            <Check className="h-3 w-3" aria-hidden="true" />
            All 6 Stores (Your IP)
          </span>
        )}

        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-full px-3.5 text-xs font-medium bg-card border-border hover:bg-linen text-foreground"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 mr-1.5 text-primary" aria-hidden="true" />
              Options
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-80 p-4 bg-card border-border rounded-2xl shadow-xl space-y-4"
          >
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pricing Display
              </p>

              <label className="flex items-center justify-between gap-3 text-xs font-medium text-foreground cursor-pointer select-none">
                <span className="inline-flex items-center gap-2">
                  <Tag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Loyalty card prices
                </span>
                <Switch
                  checked={useLoyaltyPrices}
                  onCheckedChange={onToggleLoyalty}
                  aria-label="Use loyalty card prices"
                />
              </label>

              <label className="flex items-center justify-between gap-3 text-xs font-medium text-foreground cursor-pointer select-none">
                <span className="inline-flex items-center gap-2">
                  <Scale className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                  Show unit prices
                </span>
                <Switch
                  checked={showUnitPrices}
                  onCheckedChange={onToggleUnitPrices}
                  aria-label="Show unit prices"
                />
              </label>
            </div>

            <div className="pt-3 border-t border-border/80 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Live Store Fetching
              </p>

              <label className="flex items-center justify-between gap-3 text-xs font-medium text-foreground cursor-pointer select-none">
                <span className="inline-flex items-center gap-2">
                  <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Use My IP (Extension)
                </span>
                <Switch
                  checked={useUserIp}
                  onCheckedChange={onToggleUserIp}
                  aria-label="Fetch eligible stores via your browser IP"
                />
              </label>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <UserIpSetupDialog
                  extensionVersion={extensionVersion}
                  onRecheck={onRecheckExtension}
                />
                <Button
                  id="sync-db-prices-button"
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onSyncDbPrices}
                  disabled={isSyncing}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RefreshCw
                    className={`h-3 w-3 mr-1 ${isSyncing ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  Sync DB
                </Button>
              </div>
            </div>

            <div className="pt-3 border-t border-border/80 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                UK Area (Optional)
              </p>

              {preferencesConsented ? (
                <form onSubmit={handleOutcodeSubmit} className="space-y-2" noValidate>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <MapPin
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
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
                        aria-label="UK outcode"
                        aria-invalid={Boolean(outcodeError)}
                        className="h-8 pl-8 text-xs uppercase font-mono-tag bg-cream"
                      />
                    </div>
                    <Button type="submit" size="sm" variant="secondary" className="h-8 text-xs">
                      Save
                    </Button>
                    {savedOutcode && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-8 px-2 text-xs text-muted-foreground"
                        onClick={() => {
                          setOutcodeInput("");
                          setOutcodeError(null);
                          onSaveOutcode("");
                        }}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  {outcodeError && (
                    <p role="alert" className="text-[11px] text-destructive">
                      {outcodeError}
                    </p>
                  )}
                </form>
              ) : (
                <div className="text-xs text-muted-foreground space-y-1.5">
                  <p>Optional preferences are currently off.</p>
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
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
};

export default StoreControlsBar;
