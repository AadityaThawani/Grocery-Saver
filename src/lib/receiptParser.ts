export interface ParsedReceiptItem {
  id: string;
  rawLine: string;
  name: string;
  quantity: number;
  confidence: "high" | "medium" | "low";
  included: boolean;
}

const IGNORED_LINE_PATTERNS: RegExp[] = [
  /^\s*(subtotal|sub-total|sub total|total|balance|to pay|amount due|change|cash|card|visa|mastercard|maestro|amex|contactless|apple pay|google pay|debit|credit)\b/i,
  /\b(vat|tax|receipt|thank you|thanks for shopping|welcome to|store\s*#?\d+|till\s*#?\d+|cashier|operator|auth\s*code|merchant|terminal|transaction|approved|verified|pin\s+verified)\b/i,
  /\b(clubcard|nectar|lidl plus|mywaitrose|points earned|points balance|savings?|you saved|total savings|multibuy|meal deal|voucher|coupon|discount|promo|reduced\s+to\s+clear|reduced\s+price|offer)\b/i,
  /\b(https?:\/\/|postcode|open\s+\d|customer\s+service|return\s+policy|keep\s+your\s+receipt)\b/i,
  /\bwww\./i,
  /\b(?:aid|pan|tel|phone)\s*:/i,
  /\b(?:mon|tue|wed|thu|fri|sat|sun)\s*-/i,
  /^\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/,
  /^\s*\d{1,2}:\d{2}(:\d{2})?\b/,
  /^\s*[-=*_#.~+]{3,}\s*$/,
  /^\s*(?:£|\$)?\s*-?\d+\.\d{2}\s*[a-z*]?\s*$/i,
  /^\s*\d+\s*items?\b/i,
  /^\s*bag\s+charge\b/i,
  /^\s*carrier\s+bag\b/i,
  /^\s*\d+(?:\.\d+)?\s*kgs?\s*@/i,
];

const STORE_HEADER_PATTERN =
  /^(?:sainsbury'?s|tesco|tesco\s+express|tesco\s+extra|tesco\s+metro|waitrose|waitrose\s*&\s*partners|lidl|lidl\s+gb|aldi|aldi\s+stores|ocado|asda|morrisons)\b/i;

const STORE_PREFIX_PATTERN =
  /^(?:js|sains|sainsbury'?s|tsco|tesco|wt|waitrose|aldi|lidl|ocado|ttd|finest|ess|essential|so\s+organic|taste\s+the\s+diff(?:erence)?|by\s+sainsbury'?s|deluxe|specially\s+selected)\b[\s.-]*/i;

const ABBREVIATION_MAP: Array<[RegExp, string]> = [
  [/\bs\/skm\b|\bsemi[\s/-]?skm\b|\bs\.?skm\b/gi, "semi skimmed"],
  [/\bskm\b/gi, "skimmed"],
  [/\bwhl\b/gi, "whole"],
  [/\bmlk\b/gi, "milk"],
  [/\bbrd\b/gi, "bread"],
  [/\bwht\b/gi, "white"],
  [/\bwhml\b|\bwhm\b/gi, "wholemeal"],
  [/\bchkn\b|\bchk\b/gi, "chicken"],
  [/\bbrst\b/gi, "breast"],
  [/\bf\/r\b|\bfr\s+eggs\b/gi, "free range"],
  [/\bched\b/gi, "cheddar"],
  [/\bmat\b/gi, "mature"],
  [/\btom\b|\btoms\b/gi, "tomatoes"],
  [/\bbns\b/gi, "bananas"],
  [/\bban\b/gi, "bananas"],
  [
    /(?<!\b(?:stock|yogurt|yoghurt|fruit|dessert|tea|coffee|honey|jam|jelly|mousse|custard|porridge|snack|pasta|noodle|rice|dip|sauce)\s)\bpots?\b(?!\s+(?:noodle|noodles|pie|pies|roast|mix))/gi,
    "potatoes",
  ],
  [/\borg\b/gi, "organic"],
  [/\bmed\b/gi, "medium"],
  [/\blrg\b|\blge\b/gi, "large"],
  [/\bsml\b/gi, "small"],
  [/\bpk\b/gi, "pack"],
  [/\b(\d+)\s*pt\b/gi, "$1 pint"],
  [/\byog\b/gi, "yogurt"],
  [/\bchoc\b/gi, "chocolate"],
  [/\bbisc\b/gi, "biscuits"],
  [/\bsaus\b/gi, "sausages"],
  [/\bbac\b/gi, "bacon"],
  [/\bmush\b/gi, "mushrooms"],
  [/\bveg\b/gi, "vegetables"],
  [/\bstrw\b/gi, "strawberries"],
  [/\bsprk\b/gi, "sparkling"],
  [/\bnat\b/gi, "natural"],
  [/\bunsalt\b/gi, "unsalted"],
  [/\bsaltd\b/gi, "salted"],
  [/\bslcd\b/gi, "sliced"],
];

function toTitleCase(input: string): string {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (/^\d+(?:g|kg|ml|l|pk|pack|pint|pints|%)$/i.test(word)) {
        return word.toLowerCase();
      }
      if (word.length <= 2 && /^(of|in|at|to|&)$/i.test(word)) {
        return word.toLowerCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

function normalizeProductName(raw: string): string {
  let cleaned = raw
    .replace(/\s+/g, " ")
    .replace(/^[^a-z0-9]+/i, "")
    .replace(/[^a-z0-9%]+$/i, "")
    .trim();

  // Strip store brand prefixes up to twice (e.g. "JS TTD ...")
  for (let i = 0; i < 2; i += 1) {
    cleaned = cleaned.replace(STORE_PREFIX_PATTERN, "").trim();
  }

  for (const [pattern, replacement] of ABBREVIATION_MAP) {
    cleaned = cleaned.replace(pattern, replacement);
  }

  // Fix "free range" when matched against "fr eggs"
  cleaned = cleaned.replace(/\bfree range\s+eggs?\b/gi, "free range eggs");
  if (/\bfr\s+eggs\b/i.test(raw) && !/\beggs?\b/i.test(cleaned)) {
    cleaned = `${cleaned} eggs`;
  }

  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return toTitleCase(cleaned);
}

/**
 * Deterministic UK supermarket receipt line-item parser.
 * Strips headers, totals, VAT/card/loyalty lines, extracts quantities,
 * and expands common UK grocery receipt abbreviations.
 */
export function parseUkReceiptText(rawText: string): ParsedReceiptItem[] {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\t+/g, " ").replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 3);

  const results: ParsedReceiptItem[] = [];
  const seenNames = new Map<string, ParsedReceiptItem>();

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    // Skip negative discount lines (e.g. "-0.75", "-£1.00", "- £1.00", "0.50-")
    if (
      /(?:^|\s)(?:-\s*£?|£\s*-)\d+\.\d{2}\s*[a-z*]?\s*$/i.test(line) ||
      /(?:^|\s)(?:£|\$)?\s*\d+\.\d{2}-\s*[a-z*]?\s*$/i.test(line)
    ) {
      continue;
    }

    if (IGNORED_LINE_PATTERNS.some((pattern) => pattern.test(line))) {
      continue;
    }

    // Check if there is a trailing price (strong signal of a real receipt line item)
    const priceMatch = line.match(/(?:\s+|^)(?:£|\$)?\s*(\d{1,3}\.\d{2})\s*(?:[a-z*]{1,2})?\s*$/i);
    const hasTrailingPrice = Boolean(priceMatch);

    // Only ignore lines starting with a store name when they do NOT have a trailing price
    if (!hasTrailingPrice && STORE_HEADER_PATTERN.test(line)) {
      continue;
    }

    let working = line;
    if (priceMatch && priceMatch.index !== undefined) {
      working = working.slice(0, priceMatch.index).trim();
    }

    // Strip leading SKU/barcode numbers (e.g. "00548291 HOVIS WHITE")
    working = working.replace(/^\d{5,14}\s+/, "").trim();

    // Extract quantity patterns: "2 x ...", "2x ...", "... x2", "... x 2", "2 @ £1.50"
    let quantity = 1;

    const leadingQty = working.match(/^(\d{1,2})\s*[xX×@]\s+(.+)$/);
    if (leadingQty) {
      const parsedQty = parseInt(leadingQty[1], 10);
      if (parsedQty >= 1 && parsedQty <= 20) {
        quantity = parsedQty;
        working = leadingQty[2].trim();
      }
    } else {
      const trailingQty = working.match(/^(.+?)\s+[xX×]\s*(\d{1,2})$/);
      if (trailingQty) {
        const parsedQty = parseInt(trailingQty[2], 10);
        if (parsedQty >= 1 && parsedQty <= 20) {
          quantity = parsedQty;
          working = trailingQty[1].trim();
        }
      }
    }

    // Remove inline unit-price annotations like "@ £1.25"
    working = working.replace(/\s*@\s*£?\d+\.\d{2}.*$/i, "").trim();

    // Must contain at least 3 alphabetic characters to be a product name
    const alphaCount = (working.match(/[a-z]/gi) ?? []).length;
    if (alphaCount < 3) {
      continue;
    }

    // Filter out obvious non-item lines after stripping prices
    if (IGNORED_LINE_PATTERNS.some((pattern) => pattern.test(working))) {
      continue;
    }

    const normalizedName = normalizeProductName(working);
    if (normalizedName.length < 3) {
      continue;
    }

    const alphaRatio = alphaCount / Math.max(working.length, 1);
    let confidence: "high" | "medium" | "low" = "medium";
    if (hasTrailingPrice && alphaRatio >= 0.55 && normalizedName.length >= 4) {
      confidence = "high";
    } else if (!hasTrailingPrice && alphaRatio < 0.5) {
      confidence = "low";
    } else if (!hasTrailingPrice) {
      confidence = "medium";
    }

    const key = normalizedName.toLowerCase();
    const existing = seenNames.get(key);
    if (existing) {
      existing.quantity = Math.min(99, existing.quantity + quantity);
      continue;
    }

    const item: ParsedReceiptItem = {
      id: `rcpt-${i}-${Math.random().toString(36).slice(2, 7)}`,
      rawLine: line,
      name: normalizedName,
      quantity,
      confidence,
      included: confidence !== "low",
    };

    seenNames.set(key, item);
    results.push(item);
  }

  return results;
}

/**
 * Preprocess a receipt image on an offscreen <canvas>:
 * upscale small receipts / downscale huge photos, convert to grayscale,
 * and apply gentle contrast stretching for clearer thermal receipt OCR.
 */
export async function preprocessReceiptImage(file: File): Promise<Blob> {
  if (typeof document === "undefined" || typeof createImageBitmap === "undefined") {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const maxDimension = 1800;
    const minWidth = 900;

    let targetWidth = bitmap.width;
    let targetHeight = bitmap.height;

    if (targetWidth < minWidth) {
      const scale = Math.min(2, minWidth / targetWidth);
      targetWidth = Math.round(targetWidth * scale);
      targetHeight = Math.round(targetHeight * scale);
    }
    if (Math.max(targetWidth, targetHeight) > maxDimension) {
      const scale = maxDimension / Math.max(targetWidth, targetHeight);
      targetWidth = Math.round(targetWidth * scale);
      targetHeight = Math.round(targetHeight * scale);
    }

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();

    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    const data = imageData.data;

    // Grayscale + contrast stretch (1.35x around midpoint)
    const contrast = 1.35;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const stretched = Math.max(0, Math.min(255, (lum - 128) * contrast + 128));
      data[i] = stretched;
      data[i + 1] = stretched;
      data[i + 2] = stretched;
    }
    ctx.putImageData(imageData, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png", 0.92)
    );
    return blob ?? file;
  } catch {
    return file;
  }
}
