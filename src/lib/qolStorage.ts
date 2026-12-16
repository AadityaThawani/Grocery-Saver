import {
  FREQUENT_STORAGE_KEY,
  LOCATION_STORAGE_KEY,
  loadConsent,
} from "@/lib/consent";

export const UK_OUTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?$/;
const MAX_FREQUENT_ITEMS = 20;

export interface FrequentItem {
  query: string;
  count: number;
  lastAddedAt: string;
}

export function normalizeUkOutcode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}

export function isValidUkOutcode(input: string): boolean {
  const normalized = normalizeUkOutcode(input);
  return normalized.length >= 2 && normalized.length <= 4 && UK_OUTCODE_RE.test(normalized);
}

export function loadSavedOutcode(): string {
  if (!loadConsent().preferences) return "";
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return "";
    const normalized = normalizeUkOutcode(raw);
    return isValidUkOutcode(normalized) ? normalized : "";
  } catch {
    return "";
  }
}

export function saveOutcode(rawOutcode: string): boolean {
  if (!loadConsent().preferences) return false;
  const normalized = normalizeUkOutcode(rawOutcode);
  if (!normalized) {
    try {
      localStorage.removeItem(LOCATION_STORAGE_KEY);
    } catch {
      // ignore
    }
    return true;
  }
  if (!isValidUkOutcode(normalized)) return false;
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, normalized);
    return true;
  } catch {
    return false;
  }
}

export function loadFrequentItems(): FrequentItem[] {
  if (!loadConsent().preferences) return [];
  try {
    const raw = localStorage.getItem(FREQUENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is FrequentItem =>
          Boolean(item) &&
          typeof item.query === "string" &&
          typeof item.count === "number" &&
          typeof item.lastAddedAt === "string"
      )
      .slice(0, MAX_FREQUENT_ITEMS);
  } catch {
    return [];
  }
}

export function recordFrequentItem(query: string): FrequentItem[] {
  if (!loadConsent().preferences) return [];
  const clean = query.trim();
  if (!clean) return loadFrequentItems();

  const current = loadFrequentItems();
  const idx = current.findIndex(
    (item) => item.query.toLowerCase() === clean.toLowerCase()
  );
  const now = new Date().toISOString();

  let next: FrequentItem[];
  if (idx !== -1) {
    next = [...current];
    next[idx] = {
      query: current[idx].query,
      count: current[idx].count + 1,
      lastAddedAt: now,
    };
  } else {
    next = [...current, { query: clean, count: 1, lastAddedAt: now }];
  }

  next.sort((a, b) => b.count - a.count || b.lastAddedAt.localeCompare(a.lastAddedAt));
  const capped = next.slice(0, MAX_FREQUENT_ITEMS);

  try {
    localStorage.setItem(FREQUENT_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // ignore
  }
  return capped;
}
