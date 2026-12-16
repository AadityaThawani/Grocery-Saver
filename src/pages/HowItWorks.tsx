import { ArrowLeft, Database, Layers, Scale, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const HowItWorks = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-4xl space-y-8 focus:outline-none"
      >
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors mb-4"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Price Comparison
          </Link>

          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
            How Grocery Saver Works
          </h1>
          <p className="text-base text-muted-foreground mt-2">
            Transparent architecture behind TerreneTech&apos;s UK supermarket price comparison.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center mb-2">
                <Database className="h-5 w-5 text-primary" aria-hidden="true" />
              </div>
              <CardTitle className="text-lg">1. Shared Price Database &amp; History</CardTitle>
              <CardDescription>
                One search updates prices for everyone while avoiding scraper overload.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground leading-relaxed">
              Results are saved in our shared SQLite price database with a safe 6-hour
              refresh cooldown (5-minute hard minimum) and single-flight deduplication.
              Existing carts sync against the database (<code className="text-xs bg-secondary px-1 py-0.5 rounded">db_only</code>)
              with zero extra supermarket calls and highlight price drops or rises.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center mb-2">
                <Layers className="h-5 w-5 text-primary" aria-hidden="true" />
              </div>
              <CardTitle className="text-lg">2. FastAPI Multi-Store Connectors</CardTitle>
              <CardDescription>
                Concurrent queries across six UK supermarkets with daily safety caps.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground leading-relaxed">
              Our Python FastAPI backend checks Sainsbury&apos;s, Waitrose, Tesco, Lidl,
              Aldi, and Ocado under strict daily call limits and a kill switch. We never
              fabricate or randomize missing prices.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center mb-2">
                <Scale className="h-5 w-5 text-primary" aria-hidden="true" />
              </div>
              <CardTitle className="text-lg">3. Unit &amp; Loyalty Normalization</CardTitle>
              <CardDescription>
                Fair comparisons even when pack sizes differ.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground leading-relaxed">
              We strip store branding before matching across stores, compute normalized unit
              prices (£/kg, £/L), and support Clubcard, Nectar, Lidl Plus, and MyWaitrose
              pricing. You can manually swap any store match at any time.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center mb-2">
                <ShieldAlert className="h-5 w-5 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              </div>
              <CardTitle className="text-lg">4. Opt-In User-IP Mode &amp; WAF Transparency</CardTitle>
              <CardDescription>
                Zero third-party requests before consent or explicit opt-in.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground leading-relaxed">
              Many UK supermarkets block cloud server IPs with HTTP 403/202/401, which we
              report honestly as <strong>WAF Blocked</strong>. Only if you toggle{" "}
              <strong>Use My IP</strong> on (opt-in) does your browser fetch CORS-open Lidl
              directly—or all 6 stores via the optional companion extension without sending
              personal supermarket cookies.
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default HowItWorks;
