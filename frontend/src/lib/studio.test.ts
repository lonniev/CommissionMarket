import { test } from "node:test";
import assert from "node:assert/strict";
import { booksOf, clientOf, deadlineOf, moneyOf, nextDueOf, nextMovesOf, studioTasks, totalOf } from "./studio.ts";
import type { Escrow, Task } from "./tasks.ts";

const ME = "npub1painter";
const NOW = 10_000;
const rubric = { grades: [{ name: "Superb", sats: 100_000, criteria: "" }, { name: "Fine", sats: 60_000, criteria: "" }], appeal: "" };
const signed = { purchaser_signed: true, performer_signed: true };

const job = (over: Partial<Task>): Task => ({
  task_id: "t", title: "A portrait", description: "", rubric, purchaser: "npub1one", performer: ME, audience: [ME], assessors: ["npub1one"],
  tie_breaker: "npub1one", standing: "claimed", final: false, your_roles: ["audience", "performer"], org_id: "o", project_id: "p",
  needed_by: NOW + 5_000, every_days: 0, created_at: 0, late: { kind: "full" }, days_late: 0, deposit_pct: 0, milestones: [],
  cover: {} as Task["cover"], agreement: signed, ...over,
});

test("the Studio counts only commissions you are the professional on", () => {
  const mine = job({ task_id: "mine" });
  const invited = job({ task_id: "invited", standing: "posted", performer: null, your_roles: ["audience"] });
  const posted = job({ task_id: "posted", purchaser: ME, performer: "npub1other", your_roles: ["purchaser", "assessor"] });
  const filed = job({ task_id: "filed", performer: "npub1other", your_roles: ["member"] });
  assert.deepEqual(studioTasks([mine, invited, posted, filed]).map((t) => t.task_id), ["mine"]);
  assert.deepEqual(booksOf([mine, invited, posted, filed], NOW).flatMap((b) => [...b.open, ...b.finished]).map((t) => t.task_id), ["mine"]);
});

test("each client's commissions stay in that client's own group, unlike browse.personOf", () => {
  const a = job({ task_id: "a", purchaser: "npub1one" });
  const b = job({ task_id: "b", purchaser: "npub1two" });
  const c = job({ task_id: "c", purchaser: "npub1one", needed_by: NOW + 1_000 });
  assert.equal(clientOf(a), "npub1one");
  const books = booksOf([a, b, c], NOW);
  assert.deepEqual(books.map((x) => [x.client, x.open.map((t) => t.task_id)]), [["npub1one", ["c", "a"]], ["npub1two", ["b"]]]);
});

test("money from the professional's side: received, due now and upcoming", () => {
  const t = job({
    deposit_pct: 10, deposit: { pct: 10, sats: 10_000, paid_at: 100 },
    milestones: [{ name: "Sketch", due_at: NOW - 1, pct: 20, sats: 20_000 }, { name: "Colour", due_at: NOW + 2_000, pct: 30, sats: 30_000 }],
  });
  // Top grade 100k less 60k asked ahead leaves 40k for the award.
  assert.deepEqual(moneyOf(t, NOW), { received: 10_000, dueNow: 20_000, upcoming: 30_000 + 40_000, held: 0 });
  assert.equal(nextDueOf(t, NOW), NOW + 2_000);
  assert.deepEqual(nextMovesOf(t, NOW), ["mark_done", "payment"]);
});

test("a graded award is due while owed and received once paid", () => {
  const assessment = { grade: "Fine", sats: 50_000, assessor: "npub1one", reasons: "", at: 9_000, earned_sats: 60_000, paid_ahead_sats: 10_000 };
  const base = { deposit_pct: 10, deposit: { pct: 10, sats: 10_000, paid_at: 100 }, assessment, final: true };
  const owed = job({ ...base, standing: "owed" });
  assert.deepEqual(moneyOf(owed, NOW), { received: 10_000, dueNow: 50_000, upcoming: 0, held: 0 });
  assert.deepEqual(nextMovesOf(owed, NOW), ["confirm_paid"]);
  const paid = job({ ...base, standing: "paid", paid_at: 9_500 });
  assert.deepEqual(moneyOf(paid, NOW), { received: 60_000, dueNow: 0, upcoming: 0, held: 0 });
  assert.deepEqual(nextMovesOf(paid, NOW), []);
});

// The escrow fields below are Task Booth's escrow_summary, as get_task and list_tasks return it:
// state, sats, held_sats once funded, to_collect by role once split, paid by role once melted out.
const escrow = (over: Partial<Escrow>): Escrow => ({
  state: "funded", mint: "https://mint.example", sats: 90_000, parties: { purchaser: "npub1one", performer: ME, arbiter: "npub1arb" },
  refund_at: NOW + 50_000, refund_open: false, funded_at: 500, held_sats: 90_000, ...over,
});

test("escrow: held while funded, owed award less what the escrow paid, then to collect, then received", () => {
  const assessment = { grade: "Superb", sats: 90_000, assessor: "npub1one", reasons: "", at: 9_000 };
  const funded = job({ escrow: escrow({}) });
  assert.deepEqual(moneyOf(funded, NOW), { received: 0, dueNow: 0, upcoming: 100_000, held: 90_000 });

  const owed = job({ standing: "owed", final: true, assessment, escrow: escrow({ state: "split", to_collect: { performer: 90_000 } }) });
  assert.deepEqual(moneyOf(owed, NOW), { received: 0, dueNow: 90_000, upcoming: 0, held: 0 });
  assert.deepEqual(nextMovesOf(owed, NOW), ["collect"]);

  const paidOut = job({ standing: "paid", final: true, assessment, paid_at: 9_800,
    escrow: escrow({ state: "settled", to_collect: {}, paid: { performer: 90_000 } }) });
  // Under escrow the Balance received is what the escrow paid out, never the award counted twice.
  assert.deepEqual(moneyOf(paidOut, NOW), { received: 90_000, dueNow: 0, upcoming: 0, held: 0 });

  const failedWithCause = job({ standing: "missed", escrow: escrow({ state: "split", to_collect: { performer: 30_000, purchaser: 60_000 } }) });
  assert.deepEqual(moneyOf(failedWithCause, NOW), { received: 0, dueNow: 30_000, upcoming: 0, held: 0 });
});

test("signing the offer comes first, and deadlines are the delivery dates still ahead", () => {
  const unsigned = job({ agreement: { purchaser_signed: true, performer_signed: false } });
  assert.deepEqual(nextMovesOf(unsigned, NOW), ["sign", "mark_done"]);
  assert.equal(deadlineOf(unsigned), unsigned.needed_by);
  assert.equal(deadlineOf(job({ standing: "done" })), null);
});

test("clients with something waiting on you come first, then the soonest deadline; totals add every client", () => {
  const quiet = job({ task_id: "q", purchaser: "npub1aaa", standing: "done", needed_by: NOW + 100 });
  const soon = job({ task_id: "s", purchaser: "npub1bbb", needed_by: NOW + 200 });
  const later = job({ task_id: "l", purchaser: "npub1ccc", needed_by: NOW + 900 });
  const over = job({ task_id: "o", purchaser: "npub1ddd", standing: "paid", final: true, paid_at: 5,
    assessment: { grade: "Superb", sats: 100_000, assessor: "npub1ddd", reasons: "", at: 1 } });
  const books = booksOf([over, quiet, later, soon], NOW);
  assert.deepEqual(books.map((b) => b.client), ["npub1bbb", "npub1ccc", "npub1aaa", "npub1ddd"]);
  assert.deepEqual(books.map((b) => b.waiting), [1, 1, 0, 0]);
  assert.deepEqual(books[3].finished.map((t) => t.task_id), ["o"]);
  assert.equal(totalOf(books).received, 100_000);
  assert.equal(totalOf(books).upcoming, 300_000);
});
