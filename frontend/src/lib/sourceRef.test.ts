import { test } from "node:test";
import assert from "node:assert/strict";
import { newCommissionHref } from "./cover.ts";
import { refsForPost, sourceFrom, sourceRefOf, sourceTitleOf } from "./sourceRef.ts";

const REF = "folio://office/of1/asset/as1";

test("a source ref and title are read from the query, trimmed", () => {
  assert.equal(sourceRefOf(`  ${REF} `), REF);
  assert.equal(sourceRefOf(null), "");
  assert.equal(sourceTitleOf(" Work on Land Rover "), "Work on Land Rover");
  assert.equal(sourceTitleOf(undefined), "");
  assert.equal(sourceTitleOf("x".repeat(250)).length, 190);
});

test("a folio:// ref reads as from FolioSteward; any other ref as a plain source", () => {
  assert.equal(sourceFrom(REF), "foliosteward");
  assert.equal(sourceFrom("https://example.com/thing/1"), "other");
});

test("the Project picker keeps the source ref and title when it links on to a Project", () => {
  const href = newCommissionHref("p1", { ref: REF, title: "Work on Land Rover & trailer" });
  assert.equal(href, "/commissions/new?project=p1&ref=folio%3A%2F%2Foffice%2Fof1%2Fasset%2Fas1&title=Work%20on%20Land%20Rover%20%26%20trailer");
  const url = new URL(href, "https://commissionmarket.tollbooth-dpyc.com");
  assert.equal(url.searchParams.get("ref"), REF);
  assert.equal(url.searchParams.get("title"), "Work on Land Rover & trailer");
  assert.equal(newCommissionHref("p1"), "/commissions/new?project=p1");
});

test("posting forwards the source ref as refs: [ref], and sends no refs without one", () => {
  assert.deepEqual(refsForPost(REF), { refs: [REF] });
  assert.deepEqual(refsForPost(` ${REF} `), { refs: [REF] });
  assert.deepEqual(refsForPost(""), {});
  assert.deepEqual(refsForPost(undefined), {});
  assert.equal("refs" in refsForPost("   "), false);
});
