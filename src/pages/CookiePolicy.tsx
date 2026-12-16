import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useConsent } from "@/components/ConsentContext";
import {
  BASKET_STORAGE_KEY,
  CONSENT_STORAGE_KEY,
  FREQUENT_STORAGE_KEY,
  LOCATION_STORAGE_KEY,
  STORES_STORAGE_KEY,
  USER_IP_STORAGE_KEY,
} from "@/lib/consent";

const CookiePolicy = () => {
  const { consent, openConsentSettings } = useConsent();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-4xl space-y-8 focus:outline-none"
      >
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            UK PECR Storage Disclosure
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
            Cookie &amp; Browser Storage Policy
          </h1>
          <p className="text-sm text-muted-foreground">
            Last updated: 16 December 2026 · Operated by <strong>TerreneTech</strong> (UK)
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-muted-foreground space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Your current storage preference:{" "}
              {!consent.decided
                ? "Not yet selected (optional storage blocked)"
                : consent.preferences
                  ? "Optional preferences accepted"
                  : "Strictly necessary only (optional rejected)"}
            </p>
            <p>
              We set <strong>zero HTTP tracking cookies</strong>, zero analytics scripts,
              and zero advertising cookies.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={openConsentSettings}>
            Change Storage Settings
          </Button>
        </div>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">Exact Browser Storage Inventory</h2>
          <p>
            Under the UK Privacy and Electronic Communications Regulations (PECR), we list
            every single browser storage key used by Grocery Saver below:
          </p>

          <div className="overflow-x-auto border border-border rounded-xl bg-card">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-secondary/60 border-b border-border text-foreground">
                  <th className="p-3 font-semibold">Storage Key</th>
                  <th className="p-3 font-semibold">Category</th>
                  <th className="p-3 font-semibold">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="p-3 font-price text-foreground">{CONSENT_STORAGE_KEY}</td>
                  <td className="p-3 font-medium text-foreground">Strictly Necessary</td>
                  <td className="p-3">Remembers whether you accepted or rejected optional preferences.</td>
                </tr>
                <tr>
                  <td className="p-3 font-price text-foreground">{BASKET_STORAGE_KEY}</td>
                  <td className="p-3 font-medium text-foreground">Strictly Necessary</td>
                  <td className="p-3">Preserves the grocery basket items you explicitly add.</td>
                </tr>
                <tr>
                  <td className="p-3 font-price text-foreground">{STORES_STORAGE_KEY}</td>
                  <td className="p-3 font-medium text-foreground">Strictly Necessary</td>
                  <td className="p-3">Remembers which supermarkets you toggled in the comparison table.</td>
                </tr>
                <tr>
                  <td className="p-3 font-price text-foreground">{LOCATION_STORAGE_KEY}</td>
                  <td className="p-3 font-medium text-primary">Optional (Consent Required)</td>
                  <td className="p-3">Saves your 2–4 character UK outcode (e.g. SW1A) locally for convenience.</td>
                </tr>
                <tr>
                  <td className="p-3 font-price text-foreground">{FREQUENT_STORAGE_KEY}</td>
                  <td className="p-3 font-medium text-primary">Optional (Consent Required)</td>
                  <td className="p-3">Remembers up to 20 frequently added grocery items locally for quick re-adding.</td>
                </tr>
                <tr>
                  <td className="p-3 font-price text-foreground">{USER_IP_STORAGE_KEY}</td>
                  <td className="p-3 font-medium text-primary">Optional (Consent Required)</td>
                  <td className="p-3">Remembers your &ldquo;Use My IP&rdquo; switch state across page reloads.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default CookiePolicy;
