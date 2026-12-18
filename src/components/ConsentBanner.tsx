import { useEffect, useRef } from "react";
import { Cookie, X } from "lucide-react";
import { Link } from "react-router-dom";
import { AnimatePresence, m } from "motion/react";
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

  return (
    <AnimatePresence>
      {isBannerOpen && (
        <m.aside
          key="consent-banner"
          role="region"
          aria-label="Cookie and browser storage preferences"
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-4 sm:max-w-lg z-50 bg-card text-card-foreground border border-border rounded-2xl shadow-xl p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Cookie className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2
                ref={headingRef}
                tabIndex={-1}
                className="font-ui text-sm font-bold text-foreground focus:outline-none"
              >
                Cookie &amp; Browser Storage Preferences
              </h2>
            </div>

            {consent.decided && (
              <button
                type="button"
                onClick={closeConsentSettings}
                aria-label="Close storage preferences"
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-linen transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="mt-3 space-y-2 text-xs text-muted-foreground leading-relaxed">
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
              <Link
                to="/cookies"
                className="underline text-foreground hover:text-primary font-medium underline-offset-4"
              >
                Cookie &amp; Storage Policy
              </Link>
              .
            </p>
          </div>

          {/* UK PECR compliance: equal visual prominence for Reject and Accept */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Button
              id="consent-reject-button"
              type="button"
              variant="outline"
              onClick={rejectOptional}
              className="w-full h-10 text-xs font-semibold border-foreground/30 bg-cream text-foreground hover:bg-linen"
            >
              Reject optional
            </Button>
            <Button
              id="consent-accept-button"
              type="button"
              variant="outline"
              onClick={acceptOptional}
              className="w-full h-10 text-xs font-semibold border-foreground/30 bg-cream text-foreground hover:bg-linen"
            >
              Accept optional
            </Button>
          </div>
        </m.aside>
      )}
    </AnimatePresence>
  );
};

export default ConsentBanner;
