export const CONSENT_STORAGE_KEY = "grocery_saver_consent_v1";
export const BASKET_STORAGE_KEY = "grocery_saver_basket_v2";
export const STORES_STORAGE_KEY = "grocery_saver_stores_v2";
export const LOCATION_STORAGE_KEY = "grocery_saver_location_v1";
export const FREQUENT_STORAGE_KEY = "grocery_saver_frequent_v1";
export const USER_IP_STORAGE_KEY = "grocery_saver_use_user_ip_v1";

export const CONSENT_CHANGED_EVENT = "grocery-saver-consent-changed";
export const DATA_CLEARED_EVENT = "grocery-saver-data-cleared";

export interface ConsentState {
  decided: boolean;
  necessary: true;
  preferences: boolean;
  updatedAt: string | null;
}

const DEFAULT_CONSENT: ConsentState = {
  decided: false,
  necessary: true,
  preferences: false,
  updatedAt: null,
};

export function loadConsent(): ConsentState {
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return DEFAULT_CONSENT;
    const parsed = JSON.parse(raw) as Partial<ConsentState>;
    return {
      decided: Boolean(parsed.decided),
      necessary: true,
      preferences: Boolean(parsed.preferences),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return DEFAULT_CONSENT;
  }
}

export function clearOptionalBrowserData(): void {
  try {
    localStorage.removeItem(LOCATION_STORAGE_KEY);
    localStorage.removeItem(FREQUENT_STORAGE_KEY);
    localStorage.removeItem(USER_IP_STORAGE_KEY);
  } catch {
    // ignore storage access errors
  }
}

export function saveConsent(preferences: boolean): ConsentState {
  const next: ConsentState = {
    decided: true,
    necessary: true,
    preferences,
    updatedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }

  if (!preferences) {
    clearOptionalBrowserData();
  }

  window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: next }));
  return next;
}

export function clearAllBrowserData(): void {
  try {
    localStorage.removeItem(CONSENT_STORAGE_KEY);
    localStorage.removeItem(BASKET_STORAGE_KEY);
    localStorage.removeItem(STORES_STORAGE_KEY);
    clearOptionalBrowserData();
  } catch {
    // ignore
  }
  window.dispatchEvent(
    new CustomEvent(CONSENT_CHANGED_EVENT, { detail: DEFAULT_CONSENT })
  );
  window.dispatchEvent(new CustomEvent(DATA_CLEARED_EVENT));
}

function readJsonOrString(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  } catch {
    return null;
  }
}

export function exportAllBrowserData(): Record<string, unknown> {
  return {
    exported_at: new Date().toISOString(),
    controller: "TerreneTech (UK)",
    strictly_necessary_storage: {
      [CONSENT_STORAGE_KEY]: readJsonOrString(CONSENT_STORAGE_KEY),
      [BASKET_STORAGE_KEY]: readJsonOrString(BASKET_STORAGE_KEY),
      [STORES_STORAGE_KEY]: readJsonOrString(STORES_STORAGE_KEY),
    },
    optional_preference_storage: {
      [LOCATION_STORAGE_KEY]: readJsonOrString(LOCATION_STORAGE_KEY),
      [FREQUENT_STORAGE_KEY]: readJsonOrString(FREQUENT_STORAGE_KEY),
      [USER_IP_STORAGE_KEY]: readJsonOrString(USER_IP_STORAGE_KEY),
    },
  };
}
