import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  CONSENT_CHANGED_EVENT,
  ConsentState,
  loadConsent,
  saveConsent,
} from "@/lib/consent";

interface ConsentContextValue {
  consent: ConsentState;
  isBannerOpen: boolean;
  openConsentSettings: () => void;
  closeConsentSettings: () => void;
  acceptOptional: () => void;
  rejectOptional: () => void;
  returnFocusToOpener: () => void;
}

const ConsentContext = createContext<ConsentContextValue | null>(null);

export function ConsentProvider({ children }: { children: ReactNode }) {
  const [consent, setConsent] = useState<ConsentState>(() => loadConsent());
  const [manualOpen, setManualOpen] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onConsentChange = () => {
      setConsent(loadConsent());
    };
    window.addEventListener(CONSENT_CHANGED_EVENT, onConsentChange);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onConsentChange);
  }, []);

  const openConsentSettings = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      openerRef.current = document.activeElement;
    }
    setManualOpen(true);
  }, []);

  const returnFocusToOpener = useCallback(() => {
    if (openerRef.current && typeof openerRef.current.focus === "function") {
      openerRef.current.focus();
      openerRef.current = null;
    }
  }, []);

  const closeConsentSettings = useCallback(() => {
    setManualOpen(false);
    returnFocusToOpener();
  }, [returnFocusToOpener]);

  const acceptOptional = useCallback(() => {
    const next = saveConsent(true);
    setConsent(next);
    setManualOpen(false);
    returnFocusToOpener();
  }, [returnFocusToOpener]);

  const rejectOptional = useCallback(() => {
    const next = saveConsent(false);
    setConsent(next);
    setManualOpen(false);
    returnFocusToOpener();
  }, [returnFocusToOpener]);

  const isBannerOpen = !consent.decided || manualOpen;

  return (
    <ConsentContext.Provider
      value={{
        consent,
        isBannerOpen,
        openConsentSettings,
        closeConsentSettings,
        acceptOptional,
        rejectOptional,
        returnFocusToOpener,
      }}
    >
      {children}
    </ConsentContext.Provider>
  );
}

export function useConsent(): ConsentContextValue {
  const ctx = useContext(ConsentContext);
  if (!ctx) {
    throw new Error("useConsent must be used inside ConsentProvider");
  }
  return ctx;
}
