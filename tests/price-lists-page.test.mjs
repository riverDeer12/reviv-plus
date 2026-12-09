// The price lists page (cjenici.html) shows when each price list was published,
// in Croatian time, whatever the visitor's own time zone is.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadFunctions } from "./helpers.mjs";

const { formatPublishedAt } = loadFunctions("cjenici.html", ["formatPublishedAt"]);

test("shows the 7:30 daily publish in Croatian winter time", () => {
  const shown = formatPublishedAt("2026-11-04T06:30:00Z");
  assert.match(shown, /04\. 11\. 2026\./);
  assert.match(shown, /07:30/);
});

test("shows a summer publish in Croatian summer time", () => {
  assert.match(formatPublishedAt("2026-07-01T05:30:00Z"), /07:30/);
});
