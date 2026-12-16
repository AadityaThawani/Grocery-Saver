import { useEffect, useRef } from "react";
import { Cookie, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useConsent } from "@/components/ConsentContext";

const ConsentBanner = () => {
  const {
    consent,
    isBannerOpen,
    acceptOptional,
    rejectOptional,
    closeConsentSettings,
  } = useConsent();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus to heading when reopened manually after a prior decision
  useEffect(() => {
    if (isBannerOpen && consent.decided) {
      headingRef.current?.focus();
    }
  }, [isBannerOpen, consent.decided]);

  if (!isBannerOpen) return null;

  return (
    <aside
      role="region"
      aria-label="Cookie and browser storage preferences"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-4 sm:max-w-lg z-50 bg-card text-card-foreground border-2 border-border rounded-2xl shadow-2xl p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cookie className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-base font-bold text-foreground focus:outline-none"
          >
            Cookie &amp; Browser Storage Preferences
          </h2>
        </div>

        {consent.decided && (
          <button
            type="button"
            onClick={closeConsentSettings}
            aria-label="Close storage preferences"
            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-2.5 space-y-2 text-xs text-muted-foreground leading-relaxed">
        <p>
          <strong className="text-foreground">Strictly necessary storage</strong> is
          always active to keep your current comparison basket and remember this choice.
          We use <strong>zero tracking cookies, analytics, or advertising SDKs</strong>.
        </p>
        <p>
          <strong className="text-foreground">Optional convenience preferences</strong>{" "}
          stay blocked until you accept: saving your UK postcode area (outcode),
          frequently bought items, and your &ldquo;Use My IP&rdquo; setting locally in
          your browser.
        </p>
        <p>
          If you are under 13 in the UK, please ask a parent or guardian before enabling
          optional preferences. Read our{" "}
          <Link to="/cookies" className="underline text-foreground hover:text-primary font-medium">
            Cookie &amp; Storage Policy
          </Link>
          .
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <Button
          id="consent-reject-button"
          type="button"
          variant="outline"
          onClick={rejectOptional}
          className="w-full h-10 text-xs font-semibold border-foreground/30 text-foreground hover:bg-secondary"
        >
          Reject optional
        </Button>
        <Button
          id="consent-accept-button"
          type="button"
          variant="outline"
          onClick={acceptOptional}
          className="w-full h-10 text-xs font-semibold border-foreground/30 text-foreground hover:bg-secondary"
        >
          Accept optional
        </Button>
      </div>
    </aside>
  );
};

export default ConsentBanner;
