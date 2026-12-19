import { test } from "node:test";
import assert from "node:assert/strict";
import { spatial, readFile, entry, csv, recoverLayout } from "../lib/read.mjs";
import { fromGrid } from "../lib/extraction/grid.mjs";
import {
  validateVision,
  extractPage,
  extractGroq,
} from "../lib/extraction/vision.mjs";
import { POST as extract } from "../app/api/extract/route.js";
import { POST as calculate } from "../app/api/plan/route.js";
import { resolveSubjects } from "../lib/extraction/subjects.mjs";
import { plan } from "../lib/plan.mjs";

const slots = [
  { start: "09:00", end: "10:00" },
  { start: "10:00", end: "11:00" },
];
const session = {
  name: "Digital Logic",
  code: "CS203",
  type: "Lab",
  batch: "P1",
  division: "C",
  minor: "",
};
const raw = "Digital Logic Lab (P1)";
const lab = {
  day: 2,
  slot: 0,
  span: 2,
  status: "class",
  entries: [session],
  raw,
  uncertain: false,
};
const doc = { days: [2, 5], slots, cells: [lab], aliases: [] };
const config = {
  start: "2027-01-04",
  end: "2027-01-31",
  mode: "each",
  interval: 0,
  period: "cumulative",
  target: 75,
  lab: 65,
  history: {},
  events: [],
  pins: {},
  style: "long",
  commute: 0,
};

test("Days across, wrapped names, codes, breaks and genuinely unknown slots", () => {
  const word = (text, x, y) => ({ text, x, y, w: 80, h: 10 });
  const d = spatial([
    word("Monday", 130, 10),
    word("Wednesday", 280, 10),
    word("9:00–10:00", 0, 60),
    word("10:00–11:00", 0, 120),
    word("Applications of", 130, 44),
    word("Generative AI", 130, 57),
    word("16U3906", 130, 72),
    word("Lunch / break", 130, 120),
    word("—", 280, 120),
  ]);
  assert.deepEqual(
    d.rows.map((r) => [r.day, r.start, r.end, r.name, r.type, r.code]),
    [
      [
        0,
        "09:00",
        "10:00",
        "Applications of Generative AI",
        "Theory",
        "16U3906",
      ],
    ],
  );
  assert.deepEqual(
    d.grid.map((c) => c.status),
    ["class", "break", "unknown", "free"],
  );
  assert.match(d.grid[0].raw, /Applications of\nGenerative AI/);
});
test("Alternative batches retain their sessions. Faculty and rooms stay in source.", () => {
  const r = fromGrid({
    days: [1],
    slots,
    cells: [
      {
        day: 1,
        slot: 0,
        span: 2,
        raw: "Web lab(E2)KNS ITL6\nSensor lab(E3) SGL ITL5",
      },
    ],
  });
  assert.deepEqual(
    r.rows.map((v) => [v.name, v.type, v.batch, v.start, v.end]),
    [
      ["Web lab", "Lab", "E2", "09:00", "11:00"],
      ["Sensor lab", "Lab", "E3", "09:00", "11:00"],
    ],
  );
  assert.match(r.grid[0].raw, /KNS/);
});
test("Spreadsheet axes, division and type remain independent", async () => {
  const d = await readFile({
    name: "schedule.csv",
    text: async () =>
      "Time,Tuesday,Thursday\n08:30-09:20,Physics Tutorial Div A,Break\n09:20-10:10,Free,Elective",
  });
  assert.equal(d.rows[0].division, "A");
  assert.equal(d.rows[0].type, "Tutorial");
  assert.equal(d.rows[0].name, "Physics Tutorial");
  assert.equal(d.rows[1].day, 3);
  assert.equal(d.grid[0].ref, "R2C2");
});
test("Exact aliases stay local. Near matches prompt review and never replace the name", () => {
  const rs = csv(
    "Day,Start,End,Subject,Type,Batch\nMonday,9,10,DBMS,Theory,\nTuesday,9,10,D.B.M.S.,Theory,\nWednesday,9,10,DBM5,Theory,\nFriday,9,10,DBMS,Lab,B2\nSaturday,9,10,DBMS,Lab,B1",
  );
  resolveSubjects(rs, [{ alias: "DBMS", name: "Database Management Systems" }]);
  assert.equal(rs[0].name, rs[1].name);
  assert.equal(rs[0].name, "Database Management Systems");
  assert.equal(rs[2].name, "DBM5");
  assert.ok(rs[2].review);
  assert.equal(rs[3].type, "Lab");
  assert.deepEqual(
    rs.slice(3).map((r) => r.batch),
    ["B2", "B1"],
  );
  assert.equal(
    resolveSubjects([entry(0, "09:00", "10:00", "DBMS")])[0].name,
    "DBMS",
  );
});
test("Partial PDF result retries OCR. A poor retry cannot replace good sessions.", async () => {
  const first = { ...fromGrid(doc), text: raw };
  const second = {
    ...first,
    rows: [...first.rows, entry(5, "10:00", "11:00", "Philosophy")],
  };
  assert.equal((await recoverLayout(first, async () => second)).rows.length, 2);
  assert.equal(
    (await recoverLayout(first, async () => ({ rows: [] }))).rows.length,
    1,
  );
});
test("One vision request, one merged lab, omitted cells stay unknown", async () => {
  let calls = 0;
  const result = await extractPage(
    "jpeg",
    "mock-key",
    "gemini-test",
    async (url, args) => {
      calls++;
      assert.ok(!url.includes("mock-key"));
      assert.equal(args.headers["x-goog-api-key"], "mock-key");
      assert.equal(
        JSON.parse(args.body).contents[0].parts[1].inlineData.data,
        "jpeg",
      );
      return Response.json({
        candidates: [
          {
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify(doc) }] },
          },
        ],
      });
    },
  );
  assert.equal(calls, 1);
  assert.equal(result.rows[0].end, "11:00");
  assert.equal(result.rows[0].division, "C");
  assert.equal(result.rows.length, 1);
  assert.equal(result.grid.filter((c) => c.status === "unknown").length, 2);
});
test("Reject overlaps, broken spans, unsupported types and invalid dates/times", () => {
  for (const bad of [
    { cells: [lab, lab] },
    { cells: [{ ...lab, span: 3 }] },
    { days: [2, 2] },
    { slots: [{ start: "26:00", end: "27:00" }] },
    { cells: [{ ...lab, entries: [{ ...session, type: "unknown" }] }] },
    { slots: [slots[0], { start: "10:30", end: "11:30" }] },
  ])
    assert.throws(() => validateVision({ ...doc, ...bad }));
  const free = { ...lab, entries: [], status: "free", day: 5, raw: "blurry" };
  assert.equal(
    validateVision({ ...doc, cells: [lab, free] }).grid[1].status,
    "unknown",
  );
});
test("Extraction route is opt-in, bounds uploads and rejects cross-site requests", async () => {
  const old = process.env.GEMINI_API_KEY;
  const req = (headers = {}) =>
    new Request("https://localhost/api/extract", {
      method: "POST",
      headers: {
        "content-type": "image/jpeg",
        "x-timetable-page": "1",
        ...headers,
      },
      body: "invalid",
    });
  try {
    delete process.env.GEMINI_API_KEY;
    assert.equal((await extract(req())).status, 503);
    process.env.GEMINI_API_KEY = "mock-key";
    assert.equal(
      (await extract(req({ "sec-fetch-site": "cross-site" }))).status,
      403,
    );
    assert.equal(
      (await extract(req({ "content-length": "3000001" }))).status,
      413,
    );
    assert.equal((await extract(req())).status, 400);
  } finally {
    if (old === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = old;
  }
});
test("Planning blocks unknowns and unconfirmed imports, separates tutorial and lab targets", async () => {
  const rows = ["Lab", "Theory", "Tutorial"].map((kind, d) =>
    entry(d, "09:00", "10:00", "Logic", kind),
  );
  const cfg = {
    ...config,
    rows,
    imported: true,
    reviewed: true,
    targets: { "Logic (Tutorial)": 90 },
  };
  const post = (body) =>
    calculate(
      new Request("https://localhost/api/plan", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    );
  assert.equal((await post({ ...cfg, unresolved: ["2@09:00"] })).status, 400);
  assert.equal((await post({ ...cfg, reviewed: false })).status, 400);
  assert.equal((await post({ ...cfg, targets: { Logic: 102 } })).status, 400);
  assert.deepEqual(
    plan(cfg).periods[0].totals.map((t) => t.target),
    [65, 75, 90],
  );
});

test("Multi-college course spellings, parallel labs and code conflicts", () => {
  const layout = fromGrid({
    days: [0, 2],
    slots,
    cells: [
      { day: 0, slot: 0, raw: "D.B.M.S." },
      { day: 2, slot: 0, raw: "Database Management Systems" },
      { day: 0, slot: 1, raw: "DBMS Lab (B1) / OS Lab (B2)" },
    ],
  });
  assert.equal(layout.rows[0].name, "Database Management Systems");
  assert.deepEqual(
    layout.rows.slice(2).map((r) => [r.name, r.type, r.batch]),
    [
      ["DBMS Lab", "Lab", "B1"],
      ["OS Lab", "Lab", "B2"],
    ],
  );
  const conflict = resolveSubjects(
    ["History", "Geography"].map((n) => ({
      ...entry(0, "09:00", "10:00", n),
      code: "HS107",
    })),
  );
  assert.ok(conflict.every((r) => r.review));
});
test("Vision rejects partial provider output and does not expose upstream data", async () => {
  await assert.rejects(
    extractPage("jpeg", "test", "gemini-test", async () =>
      Response.json({ candidates: [{ finishReason: "MAX_TOKENS" }] }),
    ),
    /Incomplete scan/,
  );
  await assert.rejects(
    extractPage(
      "jpeg",
      "test",
      "gemini-test",
      async () => new Response("private provider details", { status: 429 }),
    ),
    /^Error: Provider unavailable$/,
  );
});

test("Groq sends a single image and validates its returned grid", async () => {
  let calls = 0;
  const result = await extractGroq("jpeg", "mock-key", async (url, args) => {
    calls++;
    assert.equal(new URL(url).hostname, "api.groq.com");
    assert.equal(args.headers.Authorization, "Bearer mock-key");
    const body = JSON.parse(args.body);
    assert.equal(body.model, "qwen/qwen3.8-27b");
    assert.equal(
      body.messages[0].content[1].image_url.url,
      "data:image/jpeg;base64,jpeg",
    );
    return Response.json({
      choices: [
        { finish_reason: "stop", message: { content: JSON.stringify(doc) } },
      ],
    });
  });
  assert.equal(calls, 1);
  assert.equal(result.method, "Groq");
  assert.equal(result.rows[0].end, "11:00");
  await assert.rejects(
    extractGroq("jpeg", "mock-key", async () =>
      Response.json({ choices: [{ finish_reason: "length" }] }),
    ),
  );
});
