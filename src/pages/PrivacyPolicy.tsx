import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info } from "lucide-react";

const PrivacyPolicy = () => {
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
            UK GDPR &amp; PECR Notice
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
            Privacy Policy
          </h1>
          <p className="text-sm text-muted-foreground">
            Effective date: 16 December 2026 · Data Controller: <strong>TerreneTech</strong> (United Kingdom)
          </p>
        </div>

        <Alert>
          <Info className="h-4 w-4" aria-hidden="true" />
          <AlertDescription className="text-xs leading-relaxed">
            <strong>Solicitor review notice:</strong> This Privacy Policy accurately
            reflects what Grocery Saver collects and stores in code today. It is not
            formal legal advice — have a qualified UK solicitor review it (and add your
            registered domain contact email/postal address once purchased) before public
            commercial launch.
          </AlertDescription>
        </Alert>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">1. Who We Are &amp; How to Contact Us</h2>
          <p>
            Grocery Saver is operated under the trading name <strong>TerreneTech</strong>{" "}
            (United Kingdom). We do not publish personal email addresses in client code.
            You can contact us or submit data rights requests at any time through our{" "}
            <Link to="/contact" className="underline text-foreground hover:text-primary font-medium">
              Contact Form
            </Link>{" "}
            or our{" "}
            <Link to="/privacy-request" className="underline text-foreground hover:text-primary font-medium">
              Your Data / Subject Access Request (SAR) Portal
            </Link>
            .
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">2. What Data We Collect, Lawful Basis &amp; Retention</h2>
          <p>
            We follow strict UK GDPR data minimisation. You do not need an account,
            password, or payment card to use Grocery Saver, and we run zero analytics,
            advertising trackers, or marketing mailing lists.
          </p>

          <div className="overflow-x-auto border border-border rounded-xl bg-card">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-secondary/60 border-b border-border text-foreground">
                  <th className="p-3 font-semibold">Data &amp; Purpose</th>
                  <th className="p-3 font-semibold">Where Stored</th>
                  <th className="p-3 font-semibold">UK GDPR Lawful Basis</th>
                  <th className="p-3 font-semibold">Retention</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="p-3 text-foreground font-medium">
                    Current basket items, selected stores &amp; consent choice
                  </td>
                  <td className="p-3">Your browser (<code className="font-price">localStorage</code>) only</td>
                  <td className="p-3">Strictly necessary for service you requested (PECR Reg. 6(4))</td>
                  <td className="p-3">Until you clear browser data or click Delete All</td>
                </tr>
                <tr>
                  <td className="p-3 text-foreground font-medium">
                    Optional QoL preferences: UK outcode (2–4 chars), frequently bought items, &amp; &ldquo;Use My IP&rdquo; toggle
                  </td>
                  <td className="p-3">Your browser (<code className="font-price">localStorage</code>) only — blocked until consent</td>
                  <td className="p-3">Consent (UK GDPR Art. 6(1)(a) &amp; PECR)</td>
                  <td className="p-3">Deleted immediately if you reject or withdraw consent</td>
                </tr>
                <tr>
                  <td className="p-3 text-foreground font-medium">
                    Contact Form &amp; Privacy Request submissions (name, reply email, message/details, consent &amp; age flags)
                  </td>
                  <td className="p-3">Server SQLite database (with SHA-256 email verification hash)</td>
                  <td className="p-3">Consent (Art. 6(1)(a)) &amp; Legal obligation for UK GDPR requests (Art. 6(1)(c))</td>
                  <td className="p-3">Until resolved or deleted instantly via self-service portal</td>
                </tr>
                <tr>
                  <td className="p-3 text-foreground font-medium">
                    Anti-abuse rate-limiting counters (per-process salted SHA-256 hash of request IP)
                  </td>
                  <td className="p-3">Ephemeral server RAM only (never logged or written to disk)</td>
                  <td className="p-3">Legitimate interests (Art. 6(1)(f) — DDoS &amp; spam protection)</td>
                  <td className="p-3">60 seconds (API) or 60 minutes (forms)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">3. Processors &amp; Third-Party Services</h2>
          <ul className="list-disc list-inside space-y-1.5">
            <li>
              <strong>Hosting / CDN / WAF:</strong> Static frontend and API traffic may pass
              through Vercel, Render, and/or Cloudflare for TLS encryption, caching, and DDoS
              mitigation.
            </li>
            <li>
              <strong>Self-hosted assets:</strong> All fonts and icons are bundled locally. We
              do not load Google Fonts, Google Analytics, Meta Pixel, or third-party ad SDKs.
            </li>
            <li>
              <strong>Optional &ldquo;Use My IP&rdquo; direct requests:</strong> Only if you
              explicitly switch on &ldquo;Use My IP&rdquo; (or install the optional companion
              extension), your browser connects directly to the selected UK supermarket search
              endpoint using <code className="font-price">credentials: &quot;omit&quot;</code>{" "}
              (no supermarket login cookies sent).
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">4. Children &amp; Under-18 Users</h2>
          <p>
            You can browse price comparisons without submitting any personal data. In line
            with UK data protection law (UK GDPR Art. 8, digital consent age 13), our
            Contact and Privacy Request forms require confirmation that you are aged 13 or
            over—or confirmation from a parent or guardian—before personal details can be
            submitted. Please ask a parent or guardian before enabling optional browser
            storage preferences if you are under 13.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-xl font-bold text-foreground">5. Your UK GDPR Rights &amp; Complaints</h2>
          <p>
            Under UK GDPR you have the right to access, rectify, erase, restrict, or port
            your personal data, withdraw consent at any time, and object to legitimate
            interest processing. Visit our{" "}
            <Link to="/privacy-request" className="underline text-foreground hover:text-primary font-medium">
              Your Data / SAR Portal
            </Link>{" "}
            to export or permanently delete your browser and server records immediately, or
            submit a formal request (we respond within 1 calendar month).
          </p>
          <p>
            You also have the right to lodge a complaint with the UK Information
            Commissioner&apos;s Office (ICO) at{" "}
            <a
              href="https://ico.org.uk/make-a-complaint/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-foreground hover:text-primary font-medium"
            >
              ico.org.uk/make-a-complaint
            </a>
            .
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default PrivacyPolicy;
