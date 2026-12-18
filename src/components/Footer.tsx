import { Link } from "react-router-dom";
import { useConsent } from "@/components/ConsentContext";

const Footer = () => {
  const { openConsentSettings } = useConsent();

  return (
    <footer className="border-t border-border bg-linen/50 py-10 mt-14">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-1.5 max-w-md">
            <p className="font-display text-base font-semibold text-foreground">
              Grocery Saver — TerreneTech
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Trading name: <strong className="text-foreground">TerreneTech</strong> (United Kingdom). Enquiries and
              data requests are received securely via our{" "}
              <Link to="/contact" className="underline text-foreground hover:text-primary underline-offset-4">
                Contact Form
              </Link>{" "}
              and{" "}
              <Link
                to="/privacy-request"
                className="underline text-foreground hover:text-primary underline-offset-4"
              >
                Your Data / SAR Portal
              </Link>{" "}
              so operator personal email addresses are not exposed publicly.
            </p>
          </div>

          <nav
            aria-label="Legal and support navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs font-medium"
          >
            <Link
              to="/roadmap"
              className="text-terracotta-deep font-semibold hover:underline underline-offset-4"
            >
              Roadmap &amp; Vote
            </Link>
            <Link to="/how-it-works" className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline">
              How It Works
            </Link>
            <Link to="/privacy" className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline">
              Privacy Policy
            </Link>
            <Link to="/terms" className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline">
              Terms of Service
            </Link>
            <Link to="/cookies" className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline">
              Cookie &amp; Storage Policy
            </Link>
            <Link to="/privacy-request" className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline">
              Delete / Export Data (SAR)
            </Link>
            <Link to="/contact" className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline">
              Contact Us
            </Link>
            <Link to="/licences" className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline">
              Licences
            </Link>
            <button
              type="button"
              onClick={openConsentSettings}
              className="text-primary font-semibold hover:underline underline-offset-4"
            >
              Cookie &amp; Storage Settings
            </button>
          </nav>
        </div>

        <div className="pt-5 border-t border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground">
          <p>
            100% free UK grocery price comparison service. No hidden fees, no marketing
            emails, no third-party tracking.
          </p>
          <p>
            Independent service not affiliated with Sainsbury&apos;s, Waitrose, Tesco,
            Lidl, Aldi, or Ocado. Always check checkout prices on the retailer&apos;s site.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
