import { test } from "node:test";
import assert from "node:assert/strict";
import { LENS_HREF, LENSES, lensOf } from "./lens.ts";

test("a kept lens reads back; anything else opens Hire, where the site always opened", () => {
  assert.equal(lensOf("studio"), "studio");
  assert.equal(lensOf("hire"), "hire");
  for (const odd of [undefined, null, "", "Studio", 1]) assert.equal(lensOf(odd), "hire");
});

test("each lens opens its own page, and Hire is the Commissions page it always was", () => {
  assert.deepEqual(LENSES, ["hire", "studio"]);
  assert.equal(LENS_HREF.hire, "/commissions");
  assert.equal(LENS_HREF.studio, "/studio");
});
