import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Download, Trash2, ShieldCheck } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  PrivacyRequestResponse,
  submitPrivacyRequest,
  submitSelfServicePrivacy,
} from "@/lib/api";
import {
  clearAllBrowserData,
  exportAllBrowserData,
} from "@/lib/consent";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function triggerJsonDownload(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const PrivacyRequestPage = () => {
  // Section A: Browser storage state
  const [browserMessage, setBrowserMessage] = useState<string | null>(null);
  const [browserSnapshot, setBrowserSnapshot] = useState<Record<string, unknown>>(() =>
    exportAllBrowserData()
  );

  // Section B: Server self-service state
  const [selfRefId, setSelfRefId] = useState("");
  const [selfEmail, setSelfEmail] = useState("");
  const [selfError, setSelfError] = useState<string | null>(null);
  const [selfSuccess, setSelfSuccess] = useState<string | null>(null);
  const [selfExported, setSelfExported] = useState<Record<string, unknown> | null>(null);
  const [selfBusy, setSelfBusy] = useState(false);

  // Section C: Formal UK GDPR request state
  const [reqType, setReqType] = useState<"access" | "erasure" | "rectification">("access");
  const [reqEmail, setReqEmail] = useState("");
  const [reqDetails, setReqDetails] = useState("");
  const [reqConsent, setReqConsent] = useState(false);
  const [reqIs13OrOlder, setReqIs13OrOlder] = useState(false);
  const [reqGuardian, setReqGuardian] = useState(false);
  const [reqErrors, setReqErrors] = useState<Record<string, string>>({});
  const [reqSubmitError, setReqSubmitError] = useState<string | null>(null);
  const [reqReceipt, setReqReceipt] = useState<PrivacyRequestResponse | null>(null);
  const [reqBusy, setReqBusy] = useState(false);

  const handleBrowserExport = () => {
    const exported = exportAllBrowserData();
    setBrowserSnapshot(exported);
    triggerJsonDownload("grocery-saver-browser-data.json", exported);
    setBrowserMessage("Downloaded a JSON export of all data stored in this browser.");
  };

  const handleBrowserDelete = () => {
    clearAllBrowserData();
    setBrowserSnapshot(exportAllBrowserData());
    setBrowserMessage(
      "Deleted all Grocery Saver basket, store, consent, and preference data from this browser."
    );
  };

  const handleSelfService = async (action: "export" | "delete") => {
    setSelfError(null);
    setSelfSuccess(null);
    setSelfExported(null);

    const ref = selfRefId.trim();
    const email = selfEmail.trim();
    if (ref.length < 6) {
      setSelfError("Please enter your Reference ID (e.g. TT-... or PR-...).");
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setSelfError("Please enter the reply email address used on the original submission.");
      return;
    }

    setSelfBusy(true);
    try {
      const res = await submitSelfServicePrivacy({
        action,
        reference_id: ref,
        reply_email: email,
      });

      if (action === "export" && res.exported_data) {
        setSelfExported(res.exported_data);
        triggerJsonDownload(`terrenetech-${ref}.json`, res.exported_data);
        setSelfSuccess(`Exported server record ${ref} as JSON.`);
      } else if (action === "delete") {
        setSelfSuccess(
          `Permanently deleted ${res.records_deleted} record(s) matching ${ref} from our database.`
        );
        setSelfRefId("");
      }
    } catch (err) {
      setSelfError((err as Error).message || "Self-service lookup failed.");
    } finally {
      setSelfBusy(false);
    }
  };

  const handleFormalRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqSubmitError(null);
    const nextErrors: Record<string, string> = {};
    if (!EMAIL_RE.test(reqEmail.trim())) {
      nextErrors.email = "Please enter a valid email address.";
    }
    if (!reqConsent) {
      nextErrors.consent = "Explicit consent is required to log your UK GDPR request.";
    }
    if (!reqIs13OrOlder && !reqGuardian) {
      nextErrors.age =
        "Please confirm you are aged 13 or over, or confirm parent/guardian approval.";
    }
    setReqErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setReqBusy(true);
    try {
      const res = await submitPrivacyRequest({
        request_type: reqType,
        reply_email: reqEmail.trim(),
        details: reqDetails.trim(),
        consent_given: reqConsent,
        is_13_or_older: reqIs13OrOlder,
        guardian_confirmed: reqGuardian,
      });
      setReqReceipt(res);
      setReqEmail("");
      setReqDetails("");
      setReqConsent(false);
      setReqIs13OrOlder(false);
      setReqGuardian(false);
      setReqErrors({});
    } catch (err) {
      setReqSubmitError((err as Error).message || "Could not submit privacy request.");
    } finally {
      setReqBusy(false);
    }
  };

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
            UK GDPR Data Rights (SAR &amp; Erasure)
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
            Your Data — Export or Delete
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Grocery Saver stores your basket and optional preferences locally in your
            browser, and only stores server records if you voluntarily submit the Contact
            or Privacy Request forms. Export or permanently delete both below.
          </p>
        </div>

        {/* Section A: Browser Storage */}
        <section
          aria-labelledby="browser-data-heading"
          className="bg-card border border-border rounded-2xl p-6 space-y-4 shadow-sm"
        >
          <h2 id="browser-data-heading" className="text-lg font-bold text-foreground">
            1. Data Stored in This Browser
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Download a machine-readable JSON copy of everything stored in{" "}
            <code className="font-price">localStorage</code>, or wipe all browser data
            immediately.
          </p>

          {browserMessage && (
            <Alert className="border-primary/40 bg-accent/60">
              <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
              <AlertDescription className="text-xs text-foreground">
                {browserMessage}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex flex-wrap gap-3">
            <Button
              id="export-browser-data-btn"
              type="button"
              variant="outline"
              onClick={handleBrowserExport}
            >
              <Download className="h-4 w-4 mr-2" aria-hidden="true" />
              Download My Browser Data (JSON)
            </Button>
            <Button
              id="delete-browser-data-btn"
              type="button"
              variant="destructive"
              onClick={handleBrowserDelete}
            >
              <Trash2 className="h-4 w-4 mr-2" aria-hidden="true" />
              Delete All Browser Data Now
            </Button>
          </div>

          <details className="text-xs">
            <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
              Preview current browser storage JSON
            </summary>
            <pre className="mt-2 p-3 rounded-lg bg-secondary/70 border border-border overflow-x-auto font-price text-[11px] text-foreground">
              {JSON.stringify(browserSnapshot, null, 2)}
            </pre>
          </details>
        </section>

        {/* Section B: Server Self-Service Export / Delete */}
        <section
          aria-labelledby="self-service-heading"
          className="bg-card border border-border rounded-2xl p-6 space-y-4 shadow-sm"
        >
          <h2 id="self-service-heading" className="text-lg font-bold text-foreground">
            2. Instant Server Record Export or Permanent Deletion
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            If you previously submitted a message or privacy request and have your{" "}
            <code className="font-price">TT-...</code> or{" "}
            <code className="font-price">PR-...</code> Reference ID, enter it with your
            matching reply email to immediately export or permanently erase the record
            from our SQLite database.
          </p>

          {selfError && (
            <Alert variant="destructive">
              <AlertDescription role="alert" className="text-xs">
                {selfError}
              </AlertDescription>
            </Alert>
          )}
          {selfSuccess && (
            <Alert className="border-primary/40 bg-accent/60">
              <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
              <AlertDescription className="text-xs text-foreground">
                {selfSuccess}
              </AlertDescription>
            </Alert>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="self-ref-id" className="text-sm font-medium text-foreground block">
                Reference ID
              </label>
              <Input
                id="self-ref-id"
                type="text"
                value={selfRefId}
                onChange={(e) => setSelfRefId(e.target.value)}
                placeholder="e.g. TT-abc123... or PR-abc123..."
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="self-email" className="text-sm font-medium text-foreground block">
                Matching reply email
              </label>
              <Input
                id="self-email"
                type="email"
                value={selfEmail}
                onChange={(e) => setSelfEmail(e.target.value)}
                placeholder="you@example.co.uk"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              id="self-export-btn"
              type="button"
              variant="outline"
              disabled={selfBusy}
              onClick={() => void handleSelfService("export")}
            >
              <Download className="h-4 w-4 mr-2" aria-hidden="true" />
              Export Server Record
            </Button>
            <Button
              id="self-delete-btn"
              type="button"
              variant="destructive"
              disabled={selfBusy}
              onClick={() => void handleSelfService("delete")}
            >
              <Trash2 className="h-4 w-4 mr-2" aria-hidden="true" />
              Delete Server Record Permanently
            </Button>
          </div>

          {selfExported && (
            <pre className="p-3 rounded-lg bg-secondary/70 border border-border overflow-x-auto font-price text-[11px] text-foreground">
              {JSON.stringify(selfExported, null, 2)}
            </pre>
          )}
        </section>

        {/* Section C: Formal UK GDPR SAR / Erasure Request */}
        <section
          aria-labelledby="formal-sar-heading"
          className="bg-card border border-border rounded-2xl p-6 space-y-4 shadow-sm"
        >
          <h2 id="formal-sar-heading" className="text-lg font-bold text-foreground">
            3. Submit a Formal UK GDPR Request
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Lost your Reference ID or need a full manual Subject Access Request (SAR),
            erasure, or rectification review? Submit a request below. Under UK GDPR we
            respond within 1 calendar month.
          </p>

          {reqReceipt && (
            <Alert className="border-primary/40 bg-accent/60">
              <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
              <AlertDescription className="text-xs space-y-1 text-foreground">
                <p className="font-semibold">
                  Request logged — Reference ID:{" "}
                  <code className="font-price bg-background px-1.5 py-0.5 rounded border border-border">
                    {reqReceipt.reference_id}
                  </code>
                </p>
                <p>{reqReceipt.message}</p>
              </AlertDescription>
            </Alert>
          )}

          {reqSubmitError && (
            <Alert variant="destructive">
              <AlertDescription role="alert" className="text-xs">
                {reqSubmitError}
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleFormalRequest} noValidate className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="sar-type" className="text-sm font-medium text-foreground block">
                  Request type
                </label>
                <select
                  id="sar-type"
                  value={reqType}
                  onChange={(e) =>
                    setReqType(e.target.value as "access" | "erasure" | "rectification")
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="access">Subject Access Request (Export my data)</option>
                  <option value="erasure">Right to Erasure (Delete my data)</option>
                  <option value="rectification">Right to Rectification (Correct my data)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sar-email" className="text-sm font-medium text-foreground block">
                  Reply email address
                </label>
                <Input
                  id="sar-email"
                  type="email"
                  value={reqEmail}
                  onChange={(e) => setReqEmail(e.target.value)}
                  required
                  aria-invalid={Boolean(reqErrors.email)}
                  aria-describedby={reqErrors.email ? "sar-email-error" : undefined}
                  placeholder="you@example.co.uk"
                />
                {reqErrors.email && (
                  <p id="sar-email-error" role="alert" className="text-xs text-destructive">
                    {reqErrors.email}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sar-details" className="text-sm font-medium text-foreground block">
                Additional details (optional)
              </label>
              <textarea
                id="sar-details"
                value={reqDetails}
                onChange={(e) => setReqDetails(e.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="Any helpful context (e.g. approximate date of prior enquiry)..."
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div className="space-y-3 pt-2 border-t border-border">
              <div className="flex items-start gap-2.5">
                <input
                  id="sar-consent"
                  type="checkbox"
                  checked={reqConsent}
                  onChange={(e) => setReqConsent(e.target.checked)}
                  aria-invalid={Boolean(reqErrors.consent)}
                  aria-describedby={reqErrors.consent ? "sar-consent-error" : undefined}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <label htmlFor="sar-consent" className="text-xs text-foreground leading-relaxed">
                  I consent to TerreneTech logging and processing this request solely to
                  fulfil my UK GDPR rights (see{" "}
                  <Link to="/privacy" className="underline hover:text-primary">
                    Privacy Policy
                  </Link>
                  ).
                </label>
              </div>
              {reqErrors.consent && (
                <p id="sar-consent-error" role="alert" className="text-xs text-destructive">
                  {reqErrors.consent}
                </p>
              )}

              <div className="flex items-start gap-2.5">
                <input
                  id="sar-age-13"
                  type="checkbox"
                  checked={reqIs13OrOlder}
                  onChange={(e) => setReqIs13OrOlder(e.target.checked)}
                  aria-invalid={Boolean(reqErrors.age)}
                  aria-describedby={reqErrors.age ? "sar-age-error" : undefined}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <label htmlFor="sar-age-13" className="text-xs text-foreground leading-relaxed">
                  I confirm I am aged 13 or over.
                </label>
              </div>

              {!reqIs13OrOlder && (
                <div className="flex items-start gap-2.5 pl-6">
                  <input
                    id="sar-guardian"
                    type="checkbox"
                    checked={reqGuardian}
                    onChange={(e) => setReqGuardian(e.target.checked)}
                    aria-invalid={Boolean(reqErrors.age)}
                    aria-describedby={reqErrors.age ? "sar-age-error" : undefined}
                    className="mt-1 h-4 w-4 accent-primary"
                  />
                  <label htmlFor="sar-guardian" className="text-xs text-muted-foreground leading-relaxed">
                    I am a parent or guardian submitting this request on behalf of a child
                    under 13.
                  </label>
                </div>
              )}
              {reqErrors.age && (
                <p id="sar-age-error" role="alert" className="text-xs text-destructive">
                  {reqErrors.age}
                </p>
              )}
            </div>

            <Button type="submit" disabled={reqBusy} className="w-full sm:w-auto">
              <ShieldCheck className="h-4 w-4 mr-2" aria-hidden="true" />
              {reqBusy ? "Submitting..." : "Submit UK GDPR Request"}
            </Button>
          </form>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default PrivacyRequestPage;
