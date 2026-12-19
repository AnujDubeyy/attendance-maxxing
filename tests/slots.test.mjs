import test from "node:test";
import assert from "node:assert/strict";
import { choose, hidden, reviewGrid } from "../lib/choices.mjs";
import { matrix } from "../lib/read.mjs";
import { fromGrid } from "../lib/extraction/grid.mjs";
const slots = [{ start: "10:00", end: "11:00" }];
function fixture(...texts) {
  const days = texts.map((_, i) => i);
  return fromGrid({
    days,
    slots,
    cells: texts.map((raw, day) => ({ raw, day, slot: 0 })),
  });
}
test("Tap LB31, hide LB32 for the week, keep LB33 and undo", () => {
  const doc = fixture("LB31 / LB32", "LB32", "LB33");
  const choices = [choose(doc.rows[0], doc.rows.slice(0, 2))];
  const remaining = doc.rows.filter((r) => !hidden(r, choices));
  assert.deepEqual(
    remaining.map((r) => r.name),
    ["LB31", "LB33"],
  );
  assert.equal(
    reviewGrid(doc, doc.rows, remaining).cells[1].status,
    "excluded",
  );
  assert.equal(
    doc.rows.filter((r) => !hidden(r, choices.slice(0, -1))).length,
    4,
  );
});
test("rotating lab groups follow the chosen batch even when subjects switch", () => {
  const { rows } = fixture(
    "Physics Lab (B1) / OS Lab (B2)",
    "OS Lab (B1) / Physics Lab (B2)",
    "Physics",
  );
  const actions = [choose(rows[0], rows.slice(0, 2))];
  assert.deepEqual(
    rows.filter((r) => !hidden(r, actions)).map((r) => r.name),
    ["Physics Lab", "OS Lab", "Physics"],
  );
});
test("minor alternatives preserve the common lecture", () => {
  const { rows } = fixture(
    "Minor AI / Minor Security",
    "Minor Security / Minor AI",
    "Security",
  );
  const action = choose(rows[0], rows.slice(0, 2));
  assert.deepEqual(
    rows.filter((r) => !hidden(r, [action])).map((r) => r.name),
    ["Minor AI", "Minor AI", "Security"],
  );
});
test("use clocks and days from a different college, preserving adjacent periods", () => {
  const rows = matrix([
    ["Theory", "09:10-10:00", "10:00-10:50"],
    ["Lab", "09:00-09:45", "09:45-10:30"],
    ["Sat", "X7 / L31", "Y9 / L32"],
  ]);
  assert.deepEqual(
    rows.map((r) => [r.day, r.start, r.name]),
    [
      [5, "09:10", "X7"],
      [5, "09:00", "L31"],
      [5, "10:00", "Y9"],
      [5, "09:45", "L32"],
    ],
  );
  assert.equal(hidden(rows[3], [choose(rows[1], rows.slice(0, 2))]), false);
});
test("plain CSV sessions share a visual cell", () => {
  const rows = matrix([
    ["Day", "Start", "End", "Subject", "Type", "Batch"],
    ["Tuesday", "10:00", "11:00", "Maths", "Lab", "B1"],
    ["Tuesday", "10:00", "11:00", "Music", "Lab", "B2"],
  ]);
  assert.equal(reviewGrid(null, rows, rows).cells[0].sessions.length, 2);
});

test("skip an ambiguous period without removing other meetings", () => {
  const { rows } = fixture("LB31 / LB32", "LB32");
  const choices = [choose(null, rows.slice(0, 2))];
  assert.deepEqual(
    rows.map((r) => hidden(r, choices)),
    [true, true, false],
  );
});
