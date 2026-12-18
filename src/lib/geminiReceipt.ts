import type { ParsedReceiptItem } from "@/lib/receiptParser";

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

const RECEIPT_PROMPT = `You are a UK supermarket receipt parser. Extract ONLY purchased grocery food and household items from this receipt image.
Ignore store headers, dates, VAT, card numbers, loyalty points, Clubcard/Nectar savings, subtotals, totals, change, and carrier bags.
Expand common UK supermarket abbreviations into clear searchable UK grocery names (e.g. "JS S/SKM MLK 2PT" -> "Semi Skimmed Milk 2 Pints", "TSCO F/R EGGS 12" -> "Free Range Eggs 12 Pack").
Return ONLY a valid JSON array of objects with this exact schema:
[{"name": "string", "quantity": 1, "confidence": "high" | "medium" | "low"}]
Do not wrap in markdown or add any explanation.`;

async function fileToBase64(file: File): Promise<{ mimeType: string; data: string }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return {
    mimeType: file.type || "image/jpeg",
    data: btoa(binary),
  };
}

/**
 * Experimental Opt-In BYOK Gemini Vision receipt parser.
 * Sends the image directly from the browser to Google's Gemini API using the user's own key.
 * The API key is never logged, hardcoded, or sent to Grocery Saver's backend.
 */
export async function parseReceiptWithGemini(
  imageFile: File,
  apiKey: string
): Promise<ParsedReceiptItem[]> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error("Please enter your Gemini API key first.");
  }

  const { mimeType, data } = await fileToBase64(imageFile);

  const response = await fetch(GEMINI_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": cleanKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: RECEIPT_PROMPT },
            {
              inline_data: {
                mime_type: mimeType,
                data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error(
        "Gemini rejected the request. Check that your API key is valid and has Gemini 2.5 Flash access enabled."
      );
    }
    if (response.status === 429) {
      throw new Error("Gemini rate limit reached for your API key. Try again shortly or use Free On-Device OCR.");
    }
    throw new Error(`Gemini API request failed (HTTP ${response.status}).`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  } | null;

  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
  if (!rawText) {
    throw new Error("Gemini returned an empty response for this image.");
  }

  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  const jsonText = jsonMatch ? jsonMatch[0] : rawText;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Could not parse structured grocery items from Gemini's response.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("Unexpected response format from Gemini.");
  }

  const items: ParsedReceiptItem[] = [];
  for (let i = 0; i < parsed.length; i += 1) {
    const entry = parsed[i] as {
      name?: unknown;
      quantity?: unknown;
      confidence?: unknown;
    };
    const name = typeof entry?.name === "string" ? entry.name.trim() : "";
    if (!name || name.length < 2) continue;

    const rawQty = typeof entry?.quantity === "number" ? Math.round(entry.quantity) : 1;
    const quantity = Math.max(1, Math.min(99, Number.isFinite(rawQty) ? rawQty : 1));
    const confidence =
      entry?.confidence === "high" || entry?.confidence === "medium" || entry?.confidence === "low"
        ? entry.confidence
        : "high";

    items.push({
      id: `gem-${i}-${Math.random().toString(36).slice(2, 7)}`,
      rawLine: name,
      name,
      quantity,
      confidence,
      included: true,
    });
  }

  return items;
}
