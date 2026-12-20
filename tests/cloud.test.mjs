import assert from "node:assert/strict";
import { test } from "node:test";
import { snapshot, readAccount, writeAccount } from "../lib/cloud.mjs";
import { entry } from "../lib/read.mjs";
import { plan } from "../lib/plan.mjs";

const state = {
  source: "private.jpg",
  preview: "private-image",
  rows: [
    {
      ...entry(0, "09:00", "10:00", "Maths"),
      raw: "private text",
      region: [1, 2, 3],
      cellId: "1",
    },
  ],
  events: [
    {
      kind: "holiday",
      name: "Festival",
      from: "2027-01-18",
      to: "2027-01-18",
      raw: "private",
    },
  ],
  start: "2027-01-04",
  end: "2027-04-25",
  mode: "each",
  target: 75,
  lab: 65,
  interval: 1,
  period: "cumulative",
  sat: "24",
  history: {},
  pins: { "2027-01-04": "go" },
  style: "long",
  commute: 45,
  imported: true,
  reviewed: true,
};
test("cloud snapshot preserves calculated leave without source evidence", () => {
  const saved = JSON.parse(JSON.stringify(snapshot(state)));
  assert(!JSON.stringify(saved).includes("private"));
  assert.deepEqual(saved.pins, state.pins);
  assert.deepEqual(plan(saved).periods, plan(state).periods);
  assert.deepEqual(
    plan(saved).timeline.map((t) => t.status),
    plan(state).timeline.map((t) => t.status),
  );
});
test("saving checks the owner and version and reports an outdated write", async () => {
  const filters = [];
  const db = {
    from: () => db,
    select: () => db,
    update: () => db,
    eq: (k, v) => {
      filters.push([k, v]);
      return db;
    },
    maybeSingle: async () => ({ data: null, error: null }),
  };
  assert.equal(await readAccount(db, { id: "A" }), null);
  await assert.rejects(
    writeAccount(db, { id: "A" }, state, { updated_at: "old" }),
    /newer plan/,
  );
  assert.deepEqual(filters, [
    ["user_id", "A"],
    ["user_id", "A"],
    ["updated_at", "old"],
  ]);
});
