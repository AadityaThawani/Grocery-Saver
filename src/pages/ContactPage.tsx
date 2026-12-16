import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Mail } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ContactSubmissionResponse, submitContactForm } from "@/lib/api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ContactPage = () => {
  const [name, setName] = useState("");
  const [replyEmail, setReplyEmail] = useState("");
  const [category, setCategory] = useState<"general" | "price_issue" | "bug" | "privacy" | "legal">("general");
  const [message, setMessage] = useState("");
  const [consentGiven, setConsentGiven] = useState(false);
  const [is13OrOlder, setIs13OrOlder] = useState(false);
  const [guardianConfirmed, setGuardianConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ContactSubmissionResponse | null>(null);

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = "Please enter your name.";
    if (!EMAIL_RE.test(replyEmail.trim())) {
      nextErrors.replyEmail = "Please enter a valid reply email address.";
    }
    if (message.trim().length < 10) {
      nextErrors.message = "Please enter at least 10 characters.";
    }
    if (!consentGiven) {
      nextErrors.consentGiven =
        "Please tick the consent box so TerreneTech can process and reply to your message.";
    }
    if (!is13OrOlder && !guardianConfirmed) {
      nextErrors.age =
        "Please confirm you are aged 13 or over, or confirm parent/guardian approval.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await submitContactForm({
        name: name.trim(),
        reply_email: replyEmail.trim(),
        category,
        message: message.trim(),
        consent_given: consentGiven,
        is_13_or_older: is13OrOlder,
        guardian_confirmed: guardianConfirmed,
      });
      setReceipt(res);
      setName("");
      setReplyEmail("");
      setMessage("");
      setConsentGiven(false);
      setIs13OrOlder(false);
      setGuardianConfirmed(false);
      setErrors({});
    } catch (err) {
      setSubmitError((err as Error).message || "Could not submit your message.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-2xl space-y-6 focus:outline-none"
      >
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            TerreneTech Support &amp; Enquiries
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
            Contact TerreneTech
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Questions, price corrections, bug reports, or legal notices sent here are
            forwarded securely to TerreneTech without exposing operator personal email
            addresses publicly.
          </p>
        </div>

        {receipt && (
          <Alert className="border-primary/40 bg-accent/60">
            <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <AlertDescription className="text-xs space-y-1.5 leading-relaxed">
              <p className="font-semibold text-foreground">
                Message received — Reference ID:{" "}
                <code className="font-price bg-background px-1.5 py-0.5 rounded border border-border">
                  {receipt.reference_id}
                </code>
              </p>
              <p>
                Keep your reference ID if you later want to export or permanently delete
                this enquiry from our{" "}
                <Link to="/privacy-request" className="underline font-medium text-foreground">
                  Your Data / SAR Portal
                </Link>
                .
              </p>
            </AlertDescription>
          </Alert>
        )}

        {submitError && (
          <Alert variant="destructive">
            <AlertDescription role="alert">{submitError}</AlertDescription>
          </Alert>
        )}

        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-card border border-border rounded-2xl p-6 space-y-5 shadow-sm"
        >
          <div className="space-y-1.5">
            <label htmlFor="contact-name" className="text-sm font-medium text-foreground block">
              Your name
            </label>
            <Input
              id="contact-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "contact-name-error" : undefined}
              placeholder="e.g. Alex Taylor"
            />
            {errors.name && (
              <p id="contact-name-error" role="alert" className="text-xs text-destructive">
                {errors.name}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-email" className="text-sm font-medium text-foreground block">
              Reply email address
            </label>
            <Input
              id="contact-email"
              type="email"
              value={replyEmail}
              onChange={(e) => setReplyEmail(e.target.value)}
              maxLength={254}
              required
              aria-invalid={Boolean(errors.replyEmail)}
              aria-describedby={errors.replyEmail ? "contact-email-error" : "contact-email-help"}
              placeholder="you@example.co.uk"
            />
            <p id="contact-email-help" className="text-xs text-muted-foreground">
              Used solely to reply to your enquiry — never used for marketing.
            </p>
            {errors.replyEmail && (
              <p id="contact-email-error" role="alert" className="text-xs text-destructive">
                {errors.replyEmail}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-category" className="text-sm font-medium text-foreground block">
              Topic
            </label>
            <select
              id="contact-category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as "general" | "price_issue" | "bug" | "privacy" | "legal")
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value="general">General enquiry</option>
              <option value="price_issue">Incorrect price / store match</option>
              <option value="bug">Website bug report</option>
              <option value="privacy">Privacy / data enquiry</option>
              <option value="legal">Legal / retailer notice</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-message" className="text-sm font-medium text-foreground block">
              Message
            </label>
            <textarea
              id="contact-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              maxLength={2000}
              required
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? "contact-message-error" : undefined}
              placeholder="Tell us how we can help..."
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground min-h-[110px]"
            />
            {errors.message && (
              <p id="contact-message-error" role="alert" className="text-xs text-destructive">
                {errors.message}
              </p>
            )}
          </div>

          <div className="space-y-3 pt-2 border-t border-border">
            <div className="flex items-start gap-2.5">
              <input
                id="contact-consent"
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                aria-invalid={Boolean(errors.consentGiven)}
                aria-describedby={errors.consentGiven ? "contact-consent-error" : undefined}
                className="mt-1 h-4 w-4 accent-primary"
              />
              <label htmlFor="contact-consent" className="text-xs text-foreground leading-relaxed">
                I consent to TerreneTech storing and processing my name, reply email, and
                message solely to respond to this enquiry (see{" "}
                <Link to="/privacy" className="underline hover:text-primary">
                  Privacy Policy
                </Link>
                ). No marketing emails will be sent.
              </label>
            </div>
            {errors.consentGiven && (
              <p id="contact-consent-error" role="alert" className="text-xs text-destructive">
                {errors.consentGiven}
              </p>
            )}

            <div className="flex items-start gap-2.5">
              <input
                id="contact-age-13"
                type="checkbox"
                checked={is13OrOlder}
                onChange={(e) => setIs13OrOlder(e.target.checked)}
                aria-invalid={Boolean(errors.age)}
                aria-describedby={errors.age ? "contact-age-error" : undefined}
                className="mt-1 h-4 w-4 accent-primary"
              />
              <label htmlFor="contact-age-13" className="text-xs text-foreground leading-relaxed">
                I confirm I am aged 13 or over.
              </label>
            </div>

            {!is13OrOlder && (
              <div className="flex items-start gap-2.5 pl-6">
                <input
                  id="contact-guardian"
                  type="checkbox"
                  checked={guardianConfirmed}
                  onChange={(e) => setGuardianConfirmed(e.target.checked)}
                  aria-invalid={Boolean(errors.age)}
                  aria-describedby={errors.age ? "contact-age-error" : undefined}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <label htmlFor="contact-guardian" className="text-xs text-muted-foreground leading-relaxed">
                  I am a parent or guardian submitting or approving this enquiry for a
                  child under 13.
                </label>
              </div>
            )}
            {errors.age && (
              <p id="contact-age-error" role="alert" className="text-xs text-destructive">
                {errors.age}
              </p>
            )}
          </div>

          <Button type="submit" disabled={submitting} className="w-full h-11">
            <Mail className="h-4 w-4 mr-2" aria-hidden="true" />
            {submitting ? "Sending..." : "Send Message to TerreneTech"}
          </Button>
        </form>
      </main>

      <Footer />
    </div>
  );
};

export default ContactPage;
