import test from "node:test";
import assert from "node:assert/strict";
import { slotRows, isSlotChart } from "../lib/extraction/slots.mjs";
import { validateWeek } from "../lib/plan.mjs";

test("identify dual headers without treating a normal week as a slot chart", () => {
  assert.ok(isSlotChart("THEORY HOURS LAB HOURS A1 / L1"));
  assert.ok(!isSlotChart("MON TUE " + "09:00 AM ".repeat(26)));
});
test("include recurring theory slots once", () => {
  const { rows, unknown } = slotRows("a1 + TA1, A1 L61");
  assert.deepEqual(unknown, ["L61"]);
  assert.deepEqual(
    rows.map((r) => [r.day, r.start, r.end]),
    [
      [0, "08:00", "08:50"],
      [2, "09:00", "09:50"],
      [4, "10:00", "10:50"],
    ],
  );
});
test("use lab hours for afternoon and final sessions", () => {
  assert.deepEqual(
    slotRows("L31 + L32 L60").rows.map((r) => [r.day, r.type, r.start, r.end]),
    [
      [0, "Lab", "14:00", "14:50"],
      [0, "Lab", "14:51", "15:40"],
      [4, "Lab", "18:31", "19:20"],
    ],
  );
});
test("reject conflicting theory and lab choices", () => {
  const rows = slotRows("A1 / L1").rows.map((r) => ({
    ...r,
    name: r.code,
    units: 1,
    policy: "count",
  }));
  assert.match(validateWeek(rows), /Monday/);
});
