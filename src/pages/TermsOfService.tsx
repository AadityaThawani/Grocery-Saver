import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info } from "lucide-react";

const TermsOfService = () => {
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
            Consumer Terms (England &amp; Wales)
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
            Terms of Service
          </h1>
          <p className="text-sm text-muted-foreground">
            Effective date: 16 December 2026 · Operator: <strong>TerreneTech</strong> (United Kingdom)
          </p>
        </div>

        <Alert>
          <Info className="h-4 w-4" aria-hidden="true" />
          <AlertDescription className="text-xs leading-relaxed">
            <strong>Solicitor review notice:</strong> These terms are framed for UK
            consumer law (Consumer Rights Act 2015) and are not formal legal advice. Have a
            qualified UK solicitor review them alongside retailer data-sourcing permissions
            before public commercial launch.
          </AlertDescription>
        </Alert>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">1. Free Service &amp; Independence</h2>
          <p>
            Grocery Saver is provided 100% free of charge by <strong>TerreneTech</strong>.
            There are no subscriptions, paid tiers, or hidden fees. TerreneTech is
            independent and is not endorsed by or affiliated with Sainsbury&apos;s,
            Waitrose, Tesco, Lidl, Aldi, or Ocado.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">2. Price Accuracy &amp; Availability</h2>
          <p>
            Displayed prices, loyalty promotions, unit prices, and stock indicators come
            from our shared price database (cached up to 6 hours) or direct browser
            lookups where available. Supermarkets frequently change prices, restrict
            automated access, or vary stock by local store. Always verify final product
            sizes, dietary/allergen details, and checkout prices directly on the
            supermarket&apos;s website before purchasing.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">3. Acceptable Use</h2>
          <ul className="list-disc list-inside space-y-1.5">
            <li>Use Grocery Saver for lawful personal or household price comparisons.</li>
            <li>
              Do not attempt to overload, scrape in bulk, bypass rate limits, or attack
              TerreneTech servers or API endpoints.
            </li>
            <li>
              Do not submit false, unlawful, or abusive messages through our{" "}
              <Link to="/contact" className="underline text-foreground hover:text-primary font-medium">
                Contact Form
              </Link>
              .
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">4. Intellectual Property</h2>
          <p>
            Supermarket names and loyalty scheme names belong to their respective owners
            and are used strictly for descriptive comparison. Our self-hosted fonts, icons,
            and open-source code attributions are detailed on our{" "}
            <Link to="/licences" className="underline text-foreground hover:text-primary font-medium">
              Licences
            </Link>{" "}
            page.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">5. Liability &amp; Statutory Consumer Rights</h2>
          <p>
            Nothing in these terms limits or excludes our liability for death or personal
            injury caused by negligence, fraud or fraudulent misrepresentation, or any other
            liability that cannot lawfully be excluded under the law of England and Wales
            or your statutory rights under the Consumer Rights Act 2015. Subject to the
            above, because Grocery Saver is provided free for informational comparison,
            TerreneTech is not liable for purchasing decisions made on third-party
            supermarket websites or temporary retailer outages.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">6. Governing Law</h2>
          <p>
            These terms are governed by the laws of England and Wales, and you may bring
            legal proceedings in the courts of England and Wales (or Scotland/Northern
            Ireland where UK consumer protection law entitles you to do so).
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default TermsOfService;
