import { test } from "node:test";
import assert from "node:assert/strict";
import { paymentsOf, type Payable } from "./payments.ts";

const rubric = { grades: [{ name: "Superb", sats: 100_000, criteria: "" }, { name: "Fine", sats: 60_000, criteria: "" }], appeal: "" };
const job = (over: Partial<Payable>): Payable => ({
  rubric, performer: null, standing: "posted", deposit_pct: 0, milestones: [], assessment: null, ...over,
} as Payable);

test("before a claim, the deposit and milestones read as shares of the top grade and none is open", () => {
  const rows = paymentsOf(job({ deposit_pct: 20, milestones: [{ name: "Sketch", due_at: 500, pct: 30 }] }));
  assert.deepEqual(rows, [
    { payment: { kind: "deposit" }, sats: 20_000, dueAt: 0, paidAt: null, open: false },
    { payment: { kind: "milestone", index: 0 }, sats: 30_000, dueAt: 500, paidAt: null, open: false,
      kept: { name: "Sketch", due_at: 500, pct: 30 } },
  ]);
});

test("once claimed, Task Booth's fixed sats are used and the deposit and milestones open while the work is under way or done", () => {
  const deposit = { pct: 20, sats: 19_999, paid_at: 700 };
  const milestone = { name: "Sketch", due_at: 500, pct: 30, sats: 29_999 };
  for (const standing of ["claimed", "done"] as const) {
    const rows = paymentsOf(job({ performer: "npub1painter", standing, deposit_pct: 20, deposit, milestones: [milestone] }));
    assert.deepEqual(rows.map((r) => [r.sats, r.paidAt, r.open]), [[19_999, 700, true], [29_999, null, true]]);
    assert.equal(rows[0].kept, deposit);
  }
  const graded = paymentsOf(job({ performer: "npub1painter", standing: "assessed", deposit_pct: 20, deposit, milestones: [milestone] }));
  assert.deepEqual(graded.map((r) => r.open), [false, false]);
});

test("a grade adds the award: what is still owed, open while owed, paid when the commission is", () => {
  const assessment = { grade: "Fine", sats: 40_000, assessor: "npub1client", reasons: "", at: 900, earned_sats: 60_000, paid_ahead_sats: 20_000 };
  const owed = paymentsOf(job({ performer: "npub1painter", standing: "owed", assessment }));
  assert.deepEqual(owed, [{ payment: { kind: "award" }, sats: 40_000, dueAt: 0, paidAt: null, open: true }]);
  const paid = paymentsOf(job({ performer: "npub1painter", standing: "paid", assessment, paid_at: 1_000 }));
  assert.deepEqual(paid.map((r) => [r.paidAt, r.open]), [[1_000, false]]);
});
