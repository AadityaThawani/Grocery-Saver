import test from "node:test";
import assert from "node:assert/strict";
import { UK_GROCERY_CATALOG, searchUkCatalog } from "../../data/ukGroceryCatalog.ts";
import { parseUkReceiptText } from "../receiptParser.ts";
import {
  RETAILER_CHECKOUT_META,
  getRetailerSearchUrl,
  getSafeRetailerItemUrl,
} from "../retailerLinks.ts";

test("UK grocery catalog has comprehensive staples and fast instant search", () => {
  assert.ok(
    UK_GROCERY_CATALOG.length >= 350,
    `Expected at least 350 catalog items, got ${UK_GROCERY_CATALOG.length}`
  );

  const breadResults = searchUkCatalog("bread", 8);
  assert.ok(breadResults.length >= 5, "Expected multiple bread matches");
  assert.ok(
    breadResults.some((item) => item.name.toLowerCase().includes("bread")),
    "Expected bread item in top results"
  );

  const milkResults = searchUkCatalog("semi skimmed milk", 5);
  assert.ok(milkResults.length > 0, "Expected semi skimmed milk match");
  assert.equal(milkResults[0].name, "Semi Skimmed Milk");

  const synonymResults = searchUkCatalog("loo roll", 5);
  assert.ok(
    synonymResults.some((item) => item.name.toLowerCase().includes("toilet")),
    "Expected synonym 'loo roll' to match toilet roll"
  );

  assert.deepEqual(searchUkCatalog("   ", 5), []);
});

test("parseUkReceiptText strips headers/totals/savings and expands UK abbreviations", () => {
  const sampleReceipt = `
    SAINSBURY'S SUPERMARKETS LTD
    STORE #4122  14/03/2026 17:42
    JS S/SKM MLK 2PT                 1.45
    2 x HOVIS WHT BRD 800G           2.80
    TSCO F/R EGGS 12 PK              3.10
    CHKN BRST FILLETS 650G           4.50
    MAT CHED CHEESE 350G             2.95
    NECTAR SAVING                   -0.75
    CLUBCARD POINTS EARNED 12
    SUBTOTAL                        14.05
    TOTAL                           14.05
    VISA CONTACTLESS                14.05
    THANK YOU FOR SHOPPING WITH US
  `;

  const parsed = parseUkReceiptText(sampleReceipt);
  const names = parsed.map((i) => i.name.toLowerCase());

  assert.equal(parsed.length, 5, `Expected 5 grocery items, got ${parsed.length}: ${names.join(", ")}`);

  const milk = parsed.find((i) => i.name.toLowerCase().includes("semi skimmed milk"));
  assert.ok(milk, "Expected JS S/SKM MLK 2PT to expand to Semi Skimmed Milk");
  assert.ok(milk.name.toLowerCase().includes("2 pint"), "Expected 2PT to expand to 2 pint");
  assert.equal(milk.quantity, 1);

  const bread = parsed.find((i) => i.name.toLowerCase().includes("hovis white bread"));
  assert.ok(bread, "Expected 2 x HOVIS WHT BRD 800G to expand to Hovis White Bread");
  assert.equal(bread.quantity, 2);

  const eggs = parsed.find((i) => i.name.toLowerCase().includes("free range"));
  assert.ok(eggs, "Expected F/R EGGS to expand to Free Range Eggs");

  const chicken = parsed.find((i) => i.name.toLowerCase().includes("chicken breast"));
  assert.ok(chicken, "Expected CHKN BRST to expand to Chicken Breast");

  const cheddar = parsed.find((i) => i.name.toLowerCase().includes("mature cheddar"));
  assert.ok(cheddar, "Expected MAT CHED to expand to Mature Cheddar");

  assert.ok(
    !names.some((n) => n.includes("subtotal") || n.includes("total") || n.includes("visa") || n.includes("nectar")),
    "Expected receipt footers, totals, and savings to be stripped"
  );
});

test("parseUkReceiptText handles empty input and deduplicates repeated lines", () => {
  assert.deepEqual(parseUkReceiptText(""), []);

  const repeated = `
    BANANAS 5PK   0.95
    BANANAS 5PK   0.95
  `;
  const parsed = parseUkReceiptText(repeated);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].quantity, 2);
});

test("parseUkReceiptText parses own-brand store lines and filters messy UK footers, discounts, and loose weights", () => {
  const messyReceipt = [
    "TESCO STORES LTD",
    "TESCO BRITISH SEMI SKIMMED MILK 2.272L    1.55",
    "SAINSBURY'S WHITE BREAD 800G              0.75",
    "WAITROSE ESSENTIAL BANANAS                0.90",
    "ALDI MATURE CHEDDAR 400G                  2.49 A",
    "LIDL DELUXE OLIVE OIL 500ML               3.99 B",
    "HEINZ REDUCED SUGAR BEANS 415G            1.40",
    "IN STORE BAKERY TIGER LOAF                1.60",
    "1.350 kgs @ £1.20/kg                      1.62",
    "PRICE CUT                                 0.50-",
    "2 FOR £3.00                               1.50-",
    "BUY 2 SAVE £1                            - £1.00",
    "DISCOUNT                                 - 1.50",
    "AID: A0000000031010",
    "PAN: **** **** **** 4242",
    "TEL: 0800 505 555",
    "PHONE: 0345 677 9545",
    "MON - SAT 8AM-10PM",
  ].join("\n");

  const items = parseUkReceiptText(messyReceipt);
  const lowerNames = items.map((item) => item.name.toLowerCase());

  assert.equal(
    items.length,
    7,
    `Expected exactly 7 items, got ${items.length}: ${lowerNames.join(", ")}`
  );
  assert.ok(
    lowerNames.some((n) => n.includes("british semi skimmed milk")),
    "Expected TESCO own-brand milk to be parsed with store prefix stripped"
  );
  assert.ok(
    lowerNames.some((n) => n === "white bread 800g"),
    "Expected SAINSBURY'S WHITE BREAD 800G to strip store prefix"
  );
  assert.ok(
    lowerNames.some((n) => n === "bananas"),
    "Expected WAITROSE ESSENTIAL BANANAS to strip both store and tier prefixes"
  );
  assert.ok(
    lowerNames.some((n) => n === "mature cheddar 400g"),
    "Expected ALDI MATURE CHEDDAR 400G 2.49 A to be parsed"
  );
  assert.ok(
    lowerNames.some((n) => n === "olive oil 500ml"),
    "Expected LIDL DELUXE OLIVE OIL 500ML 3.99 B to strip store and tier prefixes"
  );
  assert.ok(
    lowerNames.some((n) => n.includes("heinz reduced sugar beans")),
    "Expected HEINZ REDUCED SUGAR BEANS not to be dropped"
  );
  assert.ok(
    lowerNames.some((n) => n.includes("in store bakery tiger loaf")),
    "Expected IN STORE BAKERY TIGER LOAF not to be dropped"
  );
});

test("parseUkReceiptText narrows pot/pots abbreviation expansion to avoid stock pots and pot noodle false positives", () => {
  const receipt = [
    "KNORR CHICKEN STOCK POTS 4PK    2.00",
    "POT NOODLE CHICKEN 90G          1.20",
    "BABY POTS 750G                  1.10",
    "MARIS PIPER POT 2KG             1.95",
  ].join("\n");

  const items = parseUkReceiptText(receipt);
  const lowerNames = items.map((item) => item.name.toLowerCase());

  assert.equal(items.length, 4);
  assert.ok(
    lowerNames.includes("knorr chicken stock pots 4pk"),
    `Expected stock pots to stay 'pots', got: ${lowerNames.join(", ")}`
  );
  assert.ok(
    lowerNames.includes("pot noodle chicken 90g"),
    `Expected pot noodle to stay 'pot', got: ${lowerNames.join(", ")}`
  );
  assert.ok(
    lowerNames.includes("baby potatoes 750g"),
    `Expected BABY POTS to expand to potatoes, got: ${lowerNames.join(", ")}`
  );
  assert.ok(
    lowerNames.includes("maris piper potatoes 2kg"),
    `Expected MARIS PIPER POT to expand to potatoes, got: ${lowerNames.join(", ")}`
  );
});

test("retailerLinks builds valid search URLs and marks Aldi/Lidl as in-store only", () => {
  assert.equal(RETAILER_CHECKOUT_META.sainsburys.supportsOnlineCheckout, true);
  assert.equal(RETAILER_CHECKOUT_META.tesco.supportsOnlineCheckout, true);
  assert.equal(RETAILER_CHECKOUT_META.waitrose.supportsOnlineCheckout, true);
  assert.equal(RETAILER_CHECKOUT_META.ocado.supportsOnlineCheckout, true);
  assert.equal(RETAILER_CHECKOUT_META.aldi.supportsOnlineCheckout, false);
  assert.equal(RETAILER_CHECKOUT_META.lidl.supportsOnlineCheckout, false);

  assert.equal(
    getRetailerSearchUrl("tesco", "semi skimmed milk"),
    "https://www.tesco.com/groceries/en-GB/search?query=semi%20skimmed%20milk"
  );
  assert.equal(
    getRetailerSearchUrl("waitrose", "hovis bread"),
    "https://www.waitrose.com/ecom/shop/search?searchTerm=hovis%20bread"
  );
  assert.equal(
    getSafeRetailerItemUrl("sainsburys", "https://www.sainsburys.co.uk/gol-ui/product/milk", "milk"),
    "https://www.sainsburys.co.uk/gol-ui/product/milk"
  );
  assert.equal(
    getSafeRetailerItemUrl("sainsburys", null, "milk"),
    "https://www.sainsburys.co.uk/gol-ui/SearchResults/milk"
  );
  // Reject javascript: URLs and fall back safely
  assert.equal(
    getSafeRetailerItemUrl("ocado", "javascript:alert(1)", "milk"),
    "https://www.ocado.com/search?entry=milk"
  );
});
