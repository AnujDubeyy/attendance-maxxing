import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../lib/plan.mjs";
import { normalizeUpdate } from "../lib/class-groups.mjs";

const baseState = (overrides = [], extra = {}) => ({
  mode: "each",
  target: 75,
  lab: 75,
  interval: 0,
  sat: "off",
  start: "2026-12-21", // Monday
  end: "2027-01-03", // Sunday (2 weeks)
  batch: "B1",
  rows: [
    {
      day: 2, // Wednesday
      start: "09:00",
      end: "10:00",
      name: "Algorithms",
      type: "Theory",
      policy: "count",
      units: 1,
    },
  ],
  events: [],
  pins: {},
  history: {},
  overrides,
  ...extra,
});

const dayUnits = (result, date) => {
  const entry = result.timeline.find((d) => d.date === date);
  return entry ? entry.rows.reduce((sum, r) => sum + +r.units, 0) : 0;
};

test("acceptance: extra Wednesday lab for tomorrow affects both classmates once, leaves next Wednesday and outsiders unaffected", () => {
  const extraLabRow = {
    id: "upd-1",
    group_id: "grp-cs101",
    kind: "add",
    date: "2026-12-23", // Tomorrow (Wednesday)
    target_date: null,
    batch: null,
    payload: {
      name: "DBMS",
      type: "Lab",
      start: "14:00",
      end: "16:00",
      units: 2,
      policy: "count",
    },
    created_by: "student-a",
    created_at: "2026-12-22T10:00:00Z",
    retracted_at: null,
  };

  const normalized = normalizeUpdate(extraLabRow);

  // Student A (who posted it, with their own private leave pin on Monday)
  const studentA = plan(
    baseState([normalized], { pins: { "2026-12-21": "leave" } }),
  );
  // Student B (same class group, different private pins)
  const studentB = plan(
    baseState([normalized, normalized], { pins: { "2026-12-28": "go" } }),
  );
  // Student C (outside that class group)
  const outsider = plan(baseState([]));

  // Both classmates see the extra 2-unit lab tomorrow (1 + 2 = 3 units)
  assert.equal(dayUnits(studentA, "2026-12-23"), 3);
  // Reflected once even if duplicate update rows exist
  assert.equal(dayUnits(studentB, "2026-12-23"), 3);
  // Next Wednesday (2026-12-30) is unaffected (1 unit)
  assert.equal(dayUnits(studentA, "2026-12-30"), 1);
  assert.equal(dayUnits(studentB, "2026-12-30"), 1);
  // Outsider is unaffected tomorrow
  assert.equal(dayUnits(outsider, "2026-12-23"), 1);
});

test("batch scope: update for B1 applies to B1 and not B2", () => {
  const b1Only = normalizeUpdate({
    id: "upd-b1",
    group_id: "grp-cs101",
    kind: "add",
    date: "2026-12-23",
    batch: "B1",
    payload: {
      name: "OS",
      type: "Lab",
      start: "14:00",
      end: "16:00",
      units: 2,
    },
    created_at: "2026-12-22T10:00:00Z",
  });

  const b1Plan = plan(baseState([b1Only], { batch: "B1" }));
  const b2Plan = plan(baseState([b1Only], { batch: "B2" }));

  assert.equal(dayUnits(b1Plan, "2026-12-23"), 3);
  assert.equal(dayUnits(b2Plan, "2026-12-23"), 1);
});

test("cancellations, reschedules, and retractions only affect targeted dates", () => {
  const reschedule = normalizeUpdate({
    id: "upd-resched",
    group_id: "grp-cs101",
    kind: "reschedule",
    date: "2026-12-23",
    target_date: "2026-12-24", // Moved from Wed to Thu
    batch: null,
    payload: {
      name: "Algorithms",
      type: "Theory",
      start: "09:00",
      end: "10:00",
      newStart: "11:00",
      newEnd: "12:00",
      units: 1,
    },
    created_at: "2026-12-22T10:00:00Z",
  });

  const moved = plan(baseState([reschedule]));
  assert.equal(dayUnits(moved, "2026-12-23"), 0);
  assert.equal(dayUnits(moved, "2026-12-24"), 1);
  assert.equal(dayUnits(moved, "2026-12-30"), 1);

  // Retracting the mistaken update restores original schedule
  const retracted = { ...reschedule, retractedAt: "2026-12-22T11:00:00Z" };
  const restored = plan(baseState([retracted]));
  assert.equal(dayUnits(restored, "2026-12-23"), 1);
  assert.equal(dayUnits(restored, "2026-12-24"), 0);
});
