import { test } from "node:test";
import assert from "node:assert/strict";
import { generateSecretKey, getPublicKey, nip19 } from "nostr-tools";
import { blankPitch, formFromPitch, pitchFrom, type PitchRows } from "./pitches.ts";
import { endOfDay } from "./when.ts";

const npub = () => nip19.npubEncode(getPublicKey(generateSecretKey()));
const NOW = endOfDay("2027-03-01")! - 12 * 3600;
const grades = [{ name: "Accepted", sats: "900000", criteria: "As sketched" }, { name: "Not accepted", sats: "0", criteria: "" }];
const rows = (over: Partial<PitchRows> = {}): PitchRows => ({ ...blankPitch(grades), client: npub(), title: "A portrait", ...over });

test("a pitch is sent with its proposal; what is left blank is left to the client", () => {
  const client = npub();
  const r = pitchFrom(rows({ client, message: " Hello ", brief: "Two sittings", deliverables: "One portrait\n\n Framed ", deposit: "20",
    neededBy: "2027-05-01", expires: "2027-03-20" }), NOW);
  assert.ok("pitch" in r);
  assert.deepEqual(r.pitch, {
    client_npub: client, message: "Hello", expires_at: endOfDay("2027-03-20"),
    proposal: {
      title: "A portrait", brief: "Two sittings", deliverables: ["One portrait", "Framed"], deposit_pct: 20, needed_by: endOfDay("2027-05-01"),
      rubric: { grades: [{ name: "Accepted", sats: 900_000, criteria: "As sketched" }, { name: "Not accepted", sats: 0, criteria: "" }], appeal: "" },
    },
  });
  const bare = pitchFrom(rows(), NOW);
  assert.ok("pitch" in bare);
  assert.equal(bare.pitch.expires_at, 0);
  assert.equal(bare.pitch.proposal.needed_by, 0);
  assert.equal(bare.pitch.proposal.deposit_pct, 0);
});

test("what would be refused is said before paying to send it", () => {
  assert.deepEqual(pitchFrom(rows({ client: " " }), NOW), { problem: { key: "pitch.needClient" } });
  assert.deepEqual(pitchFrom(rows({ title: "" }), NOW), { problem: { key: "form.needTitle" } });
  assert.deepEqual(pitchFrom(rows({ grades: [{ name: "Done", sats: "lots", criteria: "" }] }), NOW),
    { problem: { key: "rubric.wholeNumber", vars: { name: "Done" } } });
  for (const deposit of ["91", "1.5", "-1", "half"]) {
    assert.deepEqual(pitchFrom(rows({ deposit }), NOW), { problem: { key: "pitch.badDeposit", vars: { max: 90 } } }, deposit);
  }
  assert.deepEqual(pitchFrom(rows({ neededBy: "2027-02-01" }), NOW), { problem: { key: "form.needDay" } });
  assert.deepEqual(pitchFrom(rows({ expires: "2027-02-30" }), NOW), { problem: { key: "pitch.badExpiry" } });
});

test("a commission posted from a pitch starts from its proposal", () => {
  const proposal = {
    title: "A portrait", brief: "Two sittings", deliverables: ["One portrait", "Framed"], deposit_pct: 20, needed_by: endOfDay("2027-05-01")!,
    rubric: { grades: [{ name: "Accepted", sats: 900_000, criteria: "" }], appeal: "" },
  };
  assert.deepEqual(formFromPitch(proposal, NOW), {
    title: "A portrait", description: "Two sittings", rows: [{ name: "Accepted", sats: "900000", criteria: "" }],
    deposit: "20", due: "2027-05-01", deliverables: "One portrait\nFramed",
  });
  assert.equal(formFromPitch({ ...proposal, needed_by: 0, deposit_pct: 0 }, NOW).due, "");
  assert.equal(formFromPitch({ ...proposal, needed_by: 0, deposit_pct: 0 }, NOW).deposit, "");
});
