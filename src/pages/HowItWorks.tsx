import { ArrowLeft, Database, Layers, Scale, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const HowItWorks = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1 container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-4xl space-y-8">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Price Comparison
          </Link>

          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
            How Grocery Saver Works
          </h1>
          <p className="text-base text-muted-foreground mt-2">
            Transparent architecture behind our real-time UK supermarket price comparison.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center mb-2">
                <Layers className="h-5 w-5 text-primary" />
              </div>
              <CardTitle className="text-lg">1. Dedicated FastAPI Scrapers</CardTitle>
              <CardDescription>
                Six independent supermarket connectors run concurrently on the server.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground leading-relaxed">
              Every search queries our Python FastAPI backend across Sainsbury&apos;s,
              Waitrose, Tesco, Lidl, Aldi, and Ocado in parallel—never faking or
              randomizing prices in the browser.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center mb-2">
                <Database className="h-5 w-5 text-primary" />
              </div>
              <CardTitle className="text-lg">2. SQLite TTL Caching</CardTitle>
              <CardDescription>
                Fast repeat lookups with respectful retailer traffic.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground leading-relaxed">
              Live results are cached in SQLite for 6 hours by default. You can force a
              fresh scrape at any time using the <strong>Refresh Prices</strong> button.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center mb-2">
                <Scale className="h-5 w-5 text-primary" />
              </div>
              <CardTitle className="text-lg">3. Unit &amp; Loyalty Normalization</CardTitle>
              <CardDescription>
                Fair comparisons even when pack sizes differ.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground leading-relaxed">
              We strip store branding before cross-store matching, compute normalized unit
              prices (£/kg, £/L), and support Clubcard, Nectar, Lidl Plus, and MyWaitrose
              pricing. You can also swap any matched product manually.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center mb-2">
                <ShieldAlert className="h-5 w-5 text-amber-700 dark:text-amber-400" />
              </div>
              <CardTitle className="text-lg">4. Honest WAF / Block Reporting</CardTitle>
              <CardDescription>
                No silent mock fallbacks when a retailer blocks cloud IPs.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground leading-relaxed">
              Several UK supermarkets enforce Akamai or Cloudflare WAF rules on cloud
              datacenter IPs. When a store returns HTTP 403/202, Grocery Saver reports{" "}
              <strong>WAF Blocked</strong> transparently rather than showing fake prices.
              Running the backend locally from a UK residential IP or configuring{" "}
              <code className="text-xs bg-secondary px-1 py-0.5 rounded">SCRAPER_PROXY_URL</code>{" "}
              enables full coverage.
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default HowItWorks;
