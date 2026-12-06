import { test } from "node:test";
import assert from "node:assert/strict";
import { generateSecretKey, getPublicKey, nip19 } from "nostr-tools";
import { isNpub } from "@tollbooth-dpyc/web";
import { aheadFrom, audienceFrom, audienceToStart, blankCover, coverFrom, newCommissionHref, rowsOf } from "./cover.ts";
import { endOfDay } from "./when.ts";

const npub = () => nip19.npubEncode(getPublicKey(generateSecretKey()));

test("an audience is npubs, however they were pasted, each once", () => {
  const a = npub();
  const b = npub();
  const r = audienceFrom(`${a}\n${b}, ${a}`);
  assert.deepEqual("audience" in r && r.audience, [a, b]);
  assert.deepEqual(audienceFrom(""), { problem: { key: "form.needAudience" } });
  const bad = audienceFrom(`${a} nsec1notthis`);
  assert.ok("problem" in bad && bad.problem.key === "form.notAnNpub");
});

/** Every shape of text a person page or an audience has been handed as an npub. NSEC is NPUB's own secret key. */
const SECRET = new Uint8Array(32).fill(7);
const HEX = getPublicKey(SECRET);
const NPUB = nip19.npubEncode(HEX);
const SHAPES: Record<string, unknown> = {
  valid: NPUB,
  uppercase: NPUB.toUpperCase(),
  mixedCase: `N${NPUB.slice(1)}`,
  hex: HEX,
  leadingSpace: ` ${NPUB}`,
  trailingWhitespace: `${NPUB}\n`,
  nostrUri: `nostr:${NPUB}`,
  badChecksum: NPUB.slice(0, -1) + (NPUB.endsWith("q") ? "p" : "q"),
  nsec: nip19.nsecEncode(SECRET),
  note: nip19.noteEncode("22".repeat(32)),
  nprofile: nip19.nprofileEncode({ pubkey: HEX, relays: [] }),
  npub33Bytes: nip19.encodeBytes("npub", new Uint8Array(33).fill(0x33)),
  npub31Bytes: nip19.encodeBytes("npub", new Uint8Array(31).fill(0x31)),
  truncated: "npub1abc123",
  empty: "",
  null: null,
};
const each = (fn: (text: string) => unknown) =>
  Object.fromEntries(Object.entries(SHAPES).map(([name, text]) => {
    try {
      return [name, fn(text as string)];
    } catch (e) {
      return [name, `throws ${(e as Error).message}`];
    }
  }));

test("isNpub is true for an exact npub, lowercase or all-uppercase, and nothing looser", () => {
  assert.deepEqual(each(isNpub), {
    valid: true, uppercase: true, mixedCase: false, hex: false, leadingSpace: false, trailingWhitespace: false,
    nostrUri: false, badChecksum: false, nsec: false, note: false, nprofile: false,
    // Were true: nostr-tools reads any length. The SDK reads only a 32-byte key.
    npub33Bytes: false, npub31Bytes: false, truncated: false, empty: false, null: false,
  });
});

test("an audience keeps each npub as it was typed, and names the first word that is not one", () => {
  const not = (name: string) => ({ problem: { key: "form.notAnNpub", vars: { text: (SHAPES[name] as string).slice(0, 24) } } });
  assert.deepEqual(each(audienceFrom), {
    valid: { audience: [NPUB] },
    uppercase: { audience: [NPUB.toUpperCase()] },
    mixedCase: not("mixedCase"),
    hex: not("hex"),
    leadingSpace: { audience: [NPUB] },
    trailingWhitespace: { audience: [NPUB] },
    nostrUri: not("nostrUri"),
    badChecksum: not("badChecksum"),
    nsec: not("nsec"),
    note: not("note"),
    nprofile: not("nprofile"),
    // Were taken into the audience; see isNpub.
    npub33Bytes: not("npub33Bytes"),
    npub31Bytes: not("npub31Bytes"),
    truncated: not("truncated"),
    empty: { problem: { key: "form.needAudience" } },
    null: "throws Cannot read properties of null (reading 'split')",
  });
});

test("milestones fall due after today and by the needed-by day, soonest first", () => {
  const now = Math.floor(new Date(2026, 10, 17, 12).getTime() / 1000);
  const neededBy = endOfDay("2027-11-17")!;
  const r = aheadFrom("9", [
    { name: "Final study", day: "2027-09-01", pct: "20" },
    { name: "Half way", day: "2027-05-17", pct: "45" },
  ], neededBy, now);
  assert.ok("milestones" in r);
  assert.equal(r.deposit_pct, 9);
  assert.deepEqual(r.milestones.map((m) => m.name), ["Half way", "Final study"]);
  const late = aheadFrom("0", [{ name: "After", day: "2027-12-01", pct: "10" }], neededBy, now);
  assert.ok("problem" in late && late.problem.key === "form.milestoneBadDay");
});

test("the deposit and milestones together stop at 90%", () => {
  const now = Math.floor(new Date(2026, 10, 17, 12).getTime() / 1000);
  const r = aheadFrom("50", [{ name: "Draft", day: "2026-12-01", pct: "41" }], endOfDay("2027-01-01")!, now);
  assert.ok("problem" in r && r.problem.key === "form.aheadCap");
  assert.deepEqual(aheadFrom("", [], endOfDay("2027-01-01")!, now), { deposit_pct: 0, milestones: [] });
});

test("a cover page needs a deliverable, an https spec and a real sha256", () => {
  const grades = ["Accepted", "Not accepted"];
  const ok = coverFrom({ ...blankCover(), deliverables: "One painting\n\nFramed", deemedGrade: "Accepted" }, grades);
  assert.ok("cover" in ok);
  assert.deepEqual(ok.cover.deliverables, ["One painting", "Framed"]);
  assert.equal(ok.cover.deemed_acceptance_days, 14);
  const keyOf = (r: ReturnType<typeof coverFrom>) => ("problem" in r ? r.problem.key : "");
  assert.equal(keyOf(coverFrom(blankCover(), grades)), "form.needDeliverable");
  assert.equal(keyOf(coverFrom({ ...blankCover(), deliverables: "x", specUrl: "http://a" }, grades)), "form.badSpecUrl");
  assert.equal(keyOf(coverFrom({ ...blankCover(), deliverables: "x", specHash: "ab" }, grades)), "form.badSpecHash");
  assert.equal(keyOf(coverFrom({ ...blankCover(), deliverables: "x", deemedGrade: "Gone" }, grades)), "form.badDeemedGrade");
  assert.equal(keyOf(coverFrom({ ...blankCover(), deliverables: "x", ip: "custom" }, grades)), "form.needIpCustom");
});

test("a cover page reads back into the form unchanged", () => {
  const made = coverFrom({ ...blankCover(), deliverables: "A\nB", ip: "license", law: "Texas" }, ["Done"]);
  assert.ok("cover" in made);
  const again = coverFrom(rowsOf(made.cover), ["Done"]);
  assert.deepEqual(again, made);
});

test("escrow needs an arbiter, a deemed grade, a mint and a refund date past any appeal", () => {
  const grades = ["Good"];
  const base = { ...blankCover(), deliverables: "A portrait", deemedGrade: "Good", deemedDays: "7" };
  const arbiter = npub();
  const mint = "https://testnut.cashu.space";
  const held = (over: object) => coverFrom({ ...base, escrow: true, arbiter, mint, refundDays: "28", ...over }, grades);
  assert.deepEqual(coverFrom({ ...base, arbiter: "bob" }, grades), { problem: { key: "form.badArbiter" } });
  assert.deepEqual(held({ arbiter: "" }), { problem: { key: "form.escrowNeedsArbiter" } });
  assert.deepEqual(held({ deemedGrade: "" }), { problem: { key: "form.escrowNeedsDeemed" } });
  assert.deepEqual(held({ mint: "" }), { problem: { key: "form.escrowNeedsMint" } });
  assert.deepEqual(held({ refundDays: "27" }), { problem: { key: "form.badRefundDays", vars: { least: 28, most: 90 } } });
  const ok = held({});
  assert.ok("cover" in ok);
  assert.deepEqual(
    { a: ok.cover.arbiter_npub, e: ok.cover.escrow, m: ok.cover.escrow_mint, r: ok.cover.refund_days },
    { a: arbiter, e: true, m: mint, r: 28 },
  );
  assert.deepEqual(rowsOf({ ...ok.cover, terms_version: "v1", terms_hash: "" }).refundDays, "28");
  const plain = coverFrom({ ...base, arbiter, mint }, grades);
  assert.ok("cover" in plain && plain.cover.escrow === false && plain.cover.escrow_mint === "" && plain.cover.refund_days === 0);
});

test("a new commission is written in the Project the link names", () => {
  assert.equal(newCommissionHref("8f0c-p 1"), "/commissions/new?project=8f0c-p%201");
});

test("a form opens with who it already names, or else the Project's circle", () => {
  const [a, b, c] = [npub(), npub(), npub()];
  assert.deepEqual(audienceToStart([a], [b, c]), [a]);
  assert.deepEqual(audienceToStart([], [b, c]), []);
  assert.deepEqual(audienceToStart(undefined, [b, c]), [b, c]);
  assert.deepEqual(audienceToStart(undefined, undefined), []);
});

test("commissioning one artist, or from a pitch, says so, filed in a Project or asking for one first", () => {
  const artist = npub();
  assert.equal(newCommissionHref("", { artist }), `/commissions/new?artist=${artist}`);
  assert.equal(newCommissionHref("p1", { artist }), `/commissions/new?project=p1&artist=${artist}`);
  assert.equal(newCommissionHref("p1", { pitch: "9f2e" }), "/commissions/new?project=p1&pitch=9f2e");
  assert.equal(newCommissionHref(""), "/commissions/new");
});

test("a form written for one artist opens with them alone, never the circle; editing keeps what it names", () => {
  const [artist, b, c] = [npub(), npub(), npub()];
  assert.deepEqual(audienceToStart(undefined, [b, c], artist), [artist]);
  assert.deepEqual(audienceToStart([b], [c], artist), [b]);
  assert.deepEqual(audienceToStart(undefined, [b, c], "not-an-npub"), [b, c]);
});
