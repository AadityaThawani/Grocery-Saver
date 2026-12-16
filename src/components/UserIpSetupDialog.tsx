import { CheckCircle2, Globe, Puzzle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface UserIpSetupDialogProps {
  extensionVersion: string | null;
  onRecheck: () => void;
}

const UserIpSetupDialog = ({
  extensionVersion,
  onRecheck,
}: UserIpSetupDialogProps) => {
  const isConnected = Boolean(extensionVersion);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
            isConnected
              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100/70"
              : "bg-secondary/70 text-foreground border-border hover:bg-secondary"
          }`}
        >
          {isConnected ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <span>Your IP: All 6 Stores</span>
            </>
          ) : (
            <>
              <Puzzle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Your IP: Lidl only · Enable All 6</span>
            </>
          )}
        </button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" aria-hidden="true" />
            Fetch Prices From Your Own IP
          </DialogTitle>
          <DialogDescription>
            Distribute requests across each user&apos;s own browser IP so no central
            server IP gets rate-limited or blocked by supermarket WAFs.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div
            className={`rounded-xl p-3.5 border ${
              isConnected
                ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800"
                : "bg-secondary/50 border-border"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">
                Companion Extension Status
              </span>
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  isConnected
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
                }`}
              >
                {isConnected ? `Connected (v${extensionVersion})` : "Not Installed"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              {isConnected
                ? "All 6 stores (Sainsbury's, Waitrose, Tesco, Lidl, Aldi, Ocado) are fetched directly from your browser IP and parsed by the backend."
                : "Lidl allows CORS so it already fetches directly from your browser IP. Standard browsers block cross-origin reads from Sainsbury's, Waitrose, Tesco, Aldi, and Ocado unless the companion extension is loaded."}
            </p>
          </div>

          {!isConnected && (
            <div className="space-y-2">
              <h3 className="font-semibold text-foreground">
                Install in 30 seconds (Chrome, Edge, Brave, Arc)
              </h3>
              <ol className="list-decimal list-inside space-y-1.5 text-xs text-muted-foreground leading-relaxed">
                <li>
                  Open{" "}
                  <code className="px-1.5 py-0.5 rounded bg-secondary text-foreground">
                    chrome://extensions
                  </code>{" "}
                  in a new tab.
                </li>
                <li>
                  Toggle <strong>Developer mode</strong> ON (top-right corner).
                </li>
                <li>
                  Click <strong>Load unpacked</strong> and choose the{" "}
                  <code className="px-1.5 py-0.5 rounded bg-secondary text-foreground">
                    extension/
                  </code>{" "}
                  folder inside this repository.
                </li>
                <li>Return here and click Recheck below (or refresh the page).</li>
              </ol>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl bg-secondary/40 border border-border/70 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Privacy-first:</strong> The extension only declares permissions for
              the 6 supermarket domains and sends{" "}
              <code className="px-1 py-0.5 rounded bg-background text-foreground">
                credentials: &quot;omit&quot;
              </code>{" "}
              so your personal supermarket cookies are never included.
            </span>
          </div>

          <div className="flex justify-end">
            <Button type="button" size="sm" variant="outline" onClick={onRecheck}>
              Recheck Extension
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default UserIpSetupDialog;
