import { test } from "node:test";
import assert from "node:assert/strict";
import { grouped, matches, personOf, type Browsable } from "./browse.ts";

const job = (over: Partial<Browsable>): Browsable => ({
  task_id: "t", title: "A portrait", description: "", purchaser: "npub1client", performer: null, standing: "posted", needed_by: 100, your_roles: [], ...over,
});
const name = (npub: string) => ({ npub1client: "the client", npub1painter: "the painter" })[npub] ?? npub;
const said = (s: string) => ({ posted: "Open", claimed: "In progress" })[s] ?? s;

test("every word searched for is found in the title, brief, people or standing", () => {
  const t = job({ title: "Paint a portrait of Murray Rothbard", description: "For the new Library", performer: "npub1painter", standing: "claimed" });
  assert.ok(matches(t, "", name, said));
  assert.ok(matches(t, "rothbard library", name, said));
  assert.ok(matches(t, "PAINTER progress", name, said));
  assert.ok(matches(t, "npub1client", name, said));
  assert.ok(!matches(t, "rothbard sculpture", name, said));
});

test("by due is one section, soonest first; by person and by state, a section each", () => {
  const a = job({ task_id: "a", needed_by: 300, performer: "npub1painter", standing: "claimed" });
  const b = job({ task_id: "b", needed_by: 100 });
  const c = job({ task_id: "c", needed_by: 200, standing: "claimed", performer: "npub1painter" });
  assert.deepEqual(grouped([a, b, c], "due", name).map((g) => g.rows.map((r) => r.task_id)), [["b", "c", "a"]]);
  assert.deepEqual(grouped([a, b, c], "person", name).map((g) => [g.key, g.rows.map((r) => r.task_id)]),
    [["npub1painter", ["c", "a"]], ["npub1client", ["b"]]].sort((x, y) => name(x[0] as string).localeCompare(name(y[0] as string))));
  assert.deepEqual(grouped([a, b, c], "state", said).map((g) => g.key), ["claimed", "posted"]);
  assert.deepEqual(grouped([], "due", name), []);
});

test("seen by the professional, by person groups their work by client, one section each", () => {
  const mine = (task_id: string, purchaser: string) =>
    job({ task_id, purchaser, performer: "npub1painter", standing: "claimed", your_roles: ["performer"] });
  const work = [mine("a", "npub1one"), mine("b", "npub1two"), mine("c", "npub1one")];
  assert.equal(personOf(work[0]), "npub1one");
  assert.deepEqual(grouped(work, "person", name).map((g) => [g.key, g.rows.map((r) => r.task_id)]),
    [["npub1one", ["a", "c"]], ["npub1two", ["b"]]]);
  // Commissioning yourself: you are both, and the person is you either way.
  assert.equal(personOf(job({ purchaser: "npub1painter", performer: "npub1painter", standing: "claimed", your_roles: ["purchaser", "performer"] })), "npub1painter");
});

test("seen by the client or an invitee, the person is the professional once claimed, the client while open", () => {
  const posted = job({ your_roles: ["purchaser"] });
  const claimed = job({ your_roles: ["purchaser"], performer: "npub1painter", standing: "claimed" });
  const invited = job({ your_roles: ["audience"] });
  assert.equal(personOf(posted), "npub1client");
  assert.equal(personOf(claimed), "npub1painter");
  assert.equal(personOf(invited), "npub1client");
});
