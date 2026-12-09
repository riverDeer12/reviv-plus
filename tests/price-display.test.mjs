// Price handling on the shop page (index.html): prices come from the API as
// Croatian formatted text such as "48,80 €" and are shown with the base price
// and the lowest price in the last 30 days.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { loadFunctions, plain } from "./helpers.mjs";

const { parseEuroPrice, formatEUR, cleanProductName, anchorPriceText, lowestPriceText } =
  loadFunctions("index.html", [
    "parseEuroPrice",
    "formatEUR",
    "cleanProductName",
    "anchorPriceText",
    "lowestPriceText",
  ]);

describe("parseEuroPrice", () => {
  test("reads a price with a decimal comma and the euro sign", () => {
    assert.equal(parseEuroPrice("48,80 €"), 48.8);
  });

  test("reads thousands separated with a dot", () => {
    assert.equal(parseEuroPrice("1.234,56 €"), 1234.56);
  });

  test("ignores a no-break space before the euro sign", () => {
    assert.equal(parseEuroPrice("32,15 €"), 32.15);
  });

  test("treats a dot as a thousands separator, so the API must send a decimal comma", () => {
    assert.equal(parseEuroPrice("33.15 €"), 3315);
  });

  test("returns 0 for text that is not a price", () => {
    assert.equal(parseEuroPrice("cijena"), 0);
  });

  test("returns 0 when there is no price at all", () => {
    assert.equal(parseEuroPrice(undefined), 0);
    assert.equal(parseEuroPrice(null), 0);
    assert.equal(parseEuroPrice(48.8), 0);
  });
});

describe("formatEUR", () => {
  test("shows euros with two decimals and a decimal comma", () => {
    assert.equal(plain(formatEUR(48.8)), "48,80 €");
  });

  test("shows a total of two products", () => {
    assert.equal(plain(formatEUR(48.8 + 32.15)), "80,95 €");
  });
});

describe("cleanProductName", () => {
  test("removes a price that older carts saved in the product name", () => {
    assert.equal(cleanProductName("ReViv PLUS 60 kapsula (33,15 €)"), "ReViv PLUS 60 kapsula");
  });

  test("keeps a name without a price unchanged", () => {
    assert.equal(cleanProductName("ReViv PLUS 30 tableta"), "ReViv PLUS 30 tableta");
  });

  test("keeps brackets that do not hold a price", () => {
    assert.equal(cleanProductName("ReViv PLUS (novo)"), "ReViv PLUS (novo)");
  });

  test("returns an empty name for a missing name", () => {
    assert.equal(cleanProductName(undefined), "");
    assert.equal(cleanProductName(null), "");
  });
});

describe("base price and lowest price labels", () => {
  test("base price label shows the date and the price as required by the regulation", () => {
    assert.equal(plain(anchorPriceText("48,80 €", "2.5.2025.")), "Bazna cijena (2.5.2025.): 48,80 €");
  });

  test("lowest price label shows the lowest price in the last 30 days", () => {
    assert.equal(plain(lowestPriceText("32,15 €")), "Najniža cijena u zadnjih 30 dana: 32,15 €");
  });
});
