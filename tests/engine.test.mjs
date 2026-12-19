import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { csv, entry, spatial } from "../lib/read.mjs";
import { plan, validateWeek } from "../lib/plan.mjs";
import { POST } from "../app/api/plan/route.js";
const classes = csv(readFileSync("public/sample.csv", "utf8"));
const rows = classes.filter(
  (r) => (!r.batch || r.batch === "A2") && (!r.minor || r.minor === "AI"),
);
const s = {
  rows,
  start: "2027-01-04",
  end: "2027-04-25",
  mode: "each",
  target: 75,
  lab: 65,
  interval: 1,
  period: "cumulative",
  sat: "24",
  history: {},
  pins: {},
  events: [],
  style: "long",
  commute: 45,
};
const mon = [entry(0, "09:00", "10:00", "Maths")];
test("Independent minor and batch plus Saturday", () => {
  assert.equal(classes.length, 19);
  assert.equal(rows.length, 15);
  assert(rows.some((r) => r.name === "Deep Learning"));
  assert(!rows.some((r) => r.name === "Digital Forensics"));
  assert.equal(validateWeek(rows), undefined);
  assert.match(validateWeek(classes), /overlaps/);
  const p = plan(s);
  assert.equal(p.timeline[5].status, "Free");
  assert(p.timeline[12].rows.length);
  assert.equal(p.timeline[4].status, "Required");
});
test("Date rules, attendance modes and styles preserve every target", () => {
  for (const interval of [0, 1, 2])
    for (const period of ["reset", "cumulative"])
      for (const mode of ["each", "overall", "both", "theory"])
        for (const style of ["long", "weekends", "light", "spread"]) {
          const p = plan({ ...s, interval, period, mode, style });
          assert(!p.failures.length);
          for (const w of p.periods)
            for (const t of w.totals) {
              const relevant = p.timeline.filter(
                (d) =>
                  d.date <= w.to &&
                  (period === "cumulative" || d.date >= w.from),
              );
              const matches = (d) =>
                d.rows.filter(
                  (r) =>
                    r.policy === "count" &&
                    (r.type !== "Lab" || mode !== "theory") &&
                    (t.name === "Overall" || t.name === r.name),
                ).length;
              assert.equal(
                t.total,
                relevant.reduce((a, d) => a + matches(d), 0),
              );
              assert.equal(
                t.missed,
                relevant
                  .filter((d) => d.status === "Off")
                  .reduce((a, d) => a + matches(d), 0),
              );
              assert((t.total - t.missed) * 100 >= t.target * t.total);
            }
        }
});
test("No accidental rounding down, pinned leave displaces a suggestion", () => {
  const base = { ...s, rows: mon, end: "2027-01-31" };
  const p = plan(base);
  assert.equal(p.timeline.filter((d) => d.status === "Off").length, 1);
  const next = plan({ ...base, pins: { "2027-01-25": "leave" } });
  assert.equal(next.timeline[21].status, "Pinned");
  assert.equal(next.timeline.filter((d) => d.status === "Off").length, 0);
  assert(
    plan({ ...base, end: "2027-01-23", pins: { "2027-01-04": "leave" } })
      .failures.length,
  );
});
test("Holiday cancels units, credit is present, absence and past records consume allowance", () => {
  const base = {
    ...s,
    rows: mon,
    end: "2027-01-31",
    events: ["holiday", "credit", "absent"].map((kind, i) => ({
      from: ["2027-01-04", "2027-01-11", "2027-01-18"][i],
      to: ["2027-01-04", "2027-01-11", "2027-01-18"][i],
      kind,
    })),
  };
  const p = plan(base);
  assert.equal(p.periods[0].totals[0].total, 3);
  assert.equal(p.periods[0].totals[0].missed, 1);
  assert.equal(p.failures.length, 1);
  assert.equal(
    plan({ ...base, history: { Maths: { present: 1, held: 1 } } }).failures
      .length,
    0,
  );
});
test("Scan coordinates map both days and hours, separating minor and lab", () => {
  const data = [
    ["Day", "9:00-10:00", "10:00-11:00"],
    ["Monday", "Physics", "Maths"],
    ["Saturday", "Minor AI", "CN Lab (A2)"],
  ];
  const p = spatial(
    data.flatMap((r, i) =>
      r.map((text, j) => ({ x: j * 200, y: i * 100, h: 20, w: 100, text })),
    ),
  );
  assert.equal(p.rows.length, 4);
  assert.equal(p.rows[3].day, 5);
  assert.equal(p.rows[3].batch, "A2");
  assert.equal(p.rows[2].minor, "Minor AI");
});
test("API rejects invalid dates and returns structured plans", async () => {
  const send = (s) =>
    POST(
      new Request("https://localhost/api/plan", {
        method: "POST",
        body: JSON.stringify(s),
      }),
    );
  assert.equal((await send({ ...s, start: "2027-02-31" })).status, 400);
  assert.equal((await (await send(s)).json()).timeline.length, 112);
});

import { recoverLayout } from "../lib/read.mjs";
test("Retry an empty PDF mapping, never replace a valid extraction", async () => {
  const good = { text: "scan", rows: mon };
  const partial = { text: "Header only", rows: [] };
  assert.deepEqual((await recoverLayout(partial, async () => good)).rows, mon);
  assert.equal(
    await recoverLayout(good, async () => {
      throw Error("should not run");
    }),
    good,
  );
  assert.equal(
    (
      await recoverLayout(partial, async () => {
        throw Error("worker unavailable");
      })
    ).retryFailed,
    true,
  );
  assert.equal(
    (await recoverLayout(partial, async () => ({ text: "", rows: [] }))).text,
    partial.text,
  );
});
test("Time headers stacked across three lines with Saturday classes", () => {
  const source = [
    ["", "9:15", "10:15"],
    ["", "to", "to"],
    ["", "10:15", "11:15"],
    ["Thurs", "English", "Maths"],
    ["Saturday", "Minor AI", "OS Lab (B1)"],
  ];
  const doc = spatial(
    source.flatMap((row, i) =>
      row.map((text, j) => ({ text, x: j * 100, y: i * 18, h: 14, w: 65 })),
    ),
  );
  assert.equal(doc.rows.length, 4);
  assert.deepEqual(
    doc.rows.map((r) => [r.day, r.start, r.end]),
    [
      [3, "09:15", "10:15"],
      [3, "10:15", "11:15"],
      [5, "09:15", "10:15"],
      [5, "10:15", "11:15"],
    ],
  );
  assert.equal(doc.rows[3].batch, "B1");
});
test("OCR whitespace and dash variations", () => {
  const r = csv(
    "Day,9 : 15 − 10 : 15,10:15-11:15\nMonday,Maths,AI\nTuesday,English,History",
  );
  assert.equal(r.length, 4);
  assert.equal(r[0].start, "09:15");
});
