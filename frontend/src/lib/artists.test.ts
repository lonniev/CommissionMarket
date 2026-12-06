import { test } from "node:test";
import assert from "node:assert/strict";
import { generateSecretKey, getPublicKey, nip19 } from "nostr-tools";
import { artistHref, profileFrom, rowsOf, type OwnProfile, type ProfileRows } from "./artists.ts";
import { endOfDay } from "./when.ts";

const npub = () => nip19.npubEncode(getPublicKey(generateSecretKey()));
const kept = (rows: ProfileRows) => {
  const r = profileFrom(rows);
  assert.ok("profile" in r, JSON.stringify(r));
  return r.profile;
};
const refused = (rows: ProfileRows) => {
  const r = profileFrom(rows);
  assert.ok("problem" in r, "expected a problem");
  return r.problem;
};

test("before you keep a profile the form is empty, private, and open for work", () => {
  const rows = rowsOf(null);
  assert.equal(rows.listing, "private");
  assert.equal(rows.status, "open");
  assert.deepEqual(kept(rows), {
    headline: "", disciplines: [], about_work: "", rate_card: [], portfolio: [], listing: "private", viewers: [],
    availability: { status: "open", next_open_at: 0, note: "" },
  });
});

test("a kept profile comes back to the form and saves as it was", () => {
  const viewer = npub();
  const profile: OwnProfile = {
    headline: "Portraits in oil", disciplines: ["portrait", "oil"], about_work: "From life or photographs.",
    rate_card: [{ label: "Head and shoulders", unit: "piece", sats: 400_000, note: "40 × 50 cm" }],
    availability: { status: "limited", next_open_at: endOfDay("2027-02-01")!, note: "Two slots a month" },
    portfolio: [{ title: "Grandmother", url: "https://example.com/g.jpg", note: "" }],
    updated_at: 1_700_000_000, listing: "invite", viewers: [viewer],
  };
  const rows = rowsOf(profile);
  assert.equal(rows.disciplines, "portrait, oil");
  assert.equal(rows.nextOpen, "2027-02-01");
  const { updated_at: _, ...input } = profile;
  assert.deepEqual(kept(rows), input);
});

test("disciplines are typed in one line, each once; blank rows are dropped", () => {
  const rows = { ...rowsOf(null), disciplines: "oil, portrait; oil,, ",
    rates: [{ label: " ", unit: "hour" as const, sats: "", note: "" }], works: [{ title: "", url: "", note: "" }] };
  const p = kept(rows);
  assert.deepEqual(p.disciplines, ["oil", "portrait"]);
  assert.deepEqual(p.rate_card, []);
  assert.deepEqual(p.portfolio, []);
});

test("only an invite-only profile keeps its viewers", () => {
  const viewers = [npub()];
  assert.deepEqual(kept({ ...rowsOf(null), listing: "invite", viewers }).viewers, viewers);
  assert.deepEqual(kept({ ...rowsOf(null), listing: "private", viewers }).viewers, []);
});

test("what would be refused is said before paying to save it", () => {
  const base = rowsOf(null);
  const rate = { label: "Sketch", unit: "piece" as const, sats: "50000", note: "" };
  const work = { title: "Study", url: "https://example.com/s", note: "" };
  assert.deepEqual(refused({ ...base, disciplines: "a,b,c,d,e,f,g,h,i" }), { key: "artist.tooManyDisciplines", vars: { max: 8 } });
  assert.deepEqual(refused({ ...base, rates: [{ ...rate, label: "" }] }), { key: "artist.rateNeedsLabel" });
  for (const sats of ["0", "1.5", "5e4", "-3", "lots"]) {
    assert.deepEqual(refused({ ...base, rates: [{ ...rate, sats }] }), { key: "artist.rateWholeSats", vars: { label: "Sketch" } });
  }
  assert.deepEqual(refused({ ...base, works: [{ ...work, title: "" }] }), { key: "artist.workNeedsTitle" });
  for (const url of ["http://example.com", "example.com", "https://"]) {
    assert.deepEqual(refused({ ...base, works: [{ ...work, url }] }), { key: "artist.workNeedsHttps", vars: { title: "Study" } });
  }
  assert.deepEqual(refused({ ...base, nextOpen: "2027-02-31" }), { key: "artist.badDay" });
  assert.equal(kept({ ...base, rates: [rate], works: [work] }).rate_card[0].sats, 50_000);
});

test("an artist's page is at their npub", () => {
  const a = npub();
  assert.equal(artistHref(a), `/artists/${a}`);
});
