// Helpers on the order confirmation page (successful-payment.html) that turn
// the order from the API into numbers for Meta Pixel and Google Analytics.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { loadFunctions } from "./helpers.mjs";

const { parseEuroStringToNumber, displayAmount, slugify } = loadFunctions("successful-payment.html", [
  "parseEuroStringToNumber",
  "displayAmount",
  "slugify",
]);

describe("parseEuroStringToNumber", () => {
  test("reads the order total sent to analytics", () => {
    assert.equal(parseEuroStringToNumber("80,95 €"), 80.95);
  });

  test("reads thousands separated with a dot", () => {
    assert.equal(parseEuroStringToNumber("1.234,56 €"), 1234.56);
  });

  test("returns 0 when the amount is missing or not text", () => {
    assert.equal(parseEuroStringToNumber(undefined), 0);
    assert.equal(parseEuroStringToNumber(80.95), 0);
    assert.equal(parseEuroStringToNumber("—"), 0);
  });
});

describe("displayAmount", () => {
  test("shows the amount exactly as the API formatted it", () => {
    assert.equal(displayAmount("48,80 €"), "48,80 €");
  });

  test("shows a dash when there is no amount", () => {
    assert.equal(displayAmount(undefined), "—");
    assert.equal(displayAmount(""), "—");
  });
});

describe("slugify", () => {
  test("makes an item id from the product name", () => {
    assert.equal(slugify("WeHealth ReViv Plus 60 tableta"), "wehealth-reviv-plus-60-tableta");
  });

  test("falls back to reviv-plus when there is no name", () => {
    assert.equal(slugify(undefined), "reviv-plus");
    assert.equal(slugify(""), "reviv-plus");
  });

  test("falls back to reviv-plus when the name has only characters it drops", () => {
    assert.equal(slugify("Čćž"), "reviv-plus");
  });
});
