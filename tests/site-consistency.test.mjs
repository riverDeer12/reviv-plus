// Checks across all pages that catch mistakes made when editing the site by hand:
// broken local links, a stylesheet version left behind, legal links missing from
// a footer, or the product ids on the page not matching the ones asked from the API.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { PAGES, readPage, fileExists } from "./helpers.mjs";

const pages = Object.fromEntries(PAGES.map((p) => [p, readPage(p)]));

function localReferences(html) {
  return [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((u) => !/^(https?:|mailto:|tel:|#|\/\/|data:|javascript:)/.test(u) && !u.includes("${"))
    .map((u) => u.split(/[?#]/)[0])
    .filter(Boolean);
}

describe("every page", () => {
  for (const [name, html] of Object.entries(pages)) {
    test(`${name}: every local file it links to exists`, () => {
      const missing = localReferences(html).filter((path) => !fileExists(path));
      assert.deepEqual(missing, []);
    });

    test(`${name}: has no empty links and phone links dial a number`, () => {
      assert.doesNotMatch(html, /href=""/);
      for (const [, number] of html.matchAll(/href="tel:([^"]*)"/g)) {
        assert.match(number, /^\+?[0-9 ]+$/, `tel:${number} is not a phone number`);
      }
    });

    test(`${name}: shows messages on the page instead of browser alerts`, () => {
      assert.doesNotMatch(html, /\balert\(/);
    });

    test(`${name}: has a title and a mobile viewport`, () => {
      assert.match(html, /<title>[^<]+<\/title>/);
      assert.match(html, /name="viewport"/);
    });

    test(`${name}: links to the price lists and all legal pages`, () => {
      for (const target of ["cjenici.html", "terms-and-conditions.html", "gdpr.html", "cookies-policy.html"]) {
        if (target === name) continue;
        assert.ok(html.includes(`href="${target}"`) || html.includes(`href="https://reviv-plus.com/${target}"`),
          `${name} has no link to ${target}`);
      }
    });
  }

  test("all pages load the same version of css/style.css, so browsers refresh it together", () => {
    const versions = new Set(Object.values(pages).map((html) => {
      const match = html.match(/css\/style\.css\?ver=([^"]+)"/);
      return match ? match[1] : "(no version)";
    }));
    assert.equal(versions.size, 1, `different versions: ${[...versions].join(", ")}`);
  });

  test("pages that call the API all use the same API address", () => {
    const bases = new Set(Object.values(pages).flatMap((html) =>
      [...html.matchAll(/const API_BASE = '([^']+)'/g)].map((m) => m[1])));
    assert.equal(bases.size, 1, `different API addresses: ${[...bases].join(", ")}`);
  });
});

describe("shop page", () => {
  const html = pages["index.html"];
  const buttonIds = [...html.matchAll(/data-product-id="(prod_[A-Za-z0-9]+)"/g)].map((m) => m[1]);
  const requestedIds = [...html.matchAll(/"(prod_[A-Za-z0-9]+)"/g)].map((m) => m[1]);

  test("has an add to cart button for each product", () => {
    assert.equal(new Set(buttonIds).size, 2);
  });

  test("asks the API for the price of every product it shows", () => {
    assert.deepEqual([...new Set(requestedIds)].sort(), [...new Set(buttonIds)].sort());
  });

  test("every product row has places for the price, base price and lowest price", () => {
    const rows = html.split('class="product-row"').slice(1);
    assert.equal(rows.length, 2);
    for (const row of rows) {
      assert.match(row, /class="product-price"/);
      assert.match(row, /class="product-anchor-price"/);
      assert.match(row, /class="product-lowest-price"/);
    }
  });

  test("pay button can be clicked again after checkout fails to start", () => {
    const handler = html.slice(html.indexOf("document.getElementById('buy')"));
    assert.match(handler, /function resetBuyButton\(\)/);
    const catchStart = handler.indexOf("} catch (err) {");
    const catchBlock = handler.slice(catchStart, handler.indexOf("});", catchStart));
    assert.match(catchBlock, /resetBuyButton\(\)/);
  });

  test("has the BoxNow map and the pay button the checkout script uses", () => {
    assert.match(html, /id="boxnowmap"/);
    assert.match(html, /id="buy"/);
    assert.match(html, /parentElement: '#boxnowmap'/);
  });
});

describe("price lists page", () => {
  const html = pages["cjenici.html"];

  test("loads the price lists from the price list endpoint", () => {
    assert.match(html, /\/api\/price-lists\/reviv-plus/);
  });

  test("links to the JSON list for automatic download", () => {
    assert.match(html, /id="price-lists-json" href="https:\/\/apex-performance\.fit\/api\/price-lists\/reviv-plus"/);
  });
});
