export const types = [
  "Theory",
  "Lab",
  "Tutorial",
  "Minor",
  "Elective",
  "Project",
  "Activity",
];
const batchPattern =
  /\b(?:batch\s*[: -]?\s*([a-z0-9]+)|([a-z]{1,2}\d{1,2}))\b/i;
const batchOf = (text) => {
  const match = text.match(batchPattern);
  return (match?.[1] || match?.[2] || "").toUpperCase();
};
export function entry(
  day,
  start,
  end,
  raw,
  type = "",
  batch = "",
  minor = "",
  units = 1,
) {
  const text = String(raw || "")
    .trim()
    .replace(/\s+/g, " ");
  const kind = type + " " + text;
  const actual =
    types.find((t) => t.toLowerCase() === type.toLowerCase()) ||
    (/project|review/i.test(kind)
      ? "Project"
      : /\b(?:lab(?:oratory)?|practical)\b/i.test(kind)
        ? "Lab"
        : /\b(?:tutorial|tut)\b/i.test(kind)
          ? "Tutorial"
          : /minor/i.test(kind)
            ? "Minor"
            : /sport|mentor|library|seminar|expert talk|activity|placement/i.test(
                  kind,
                )
              ? "Activity"
              : /elective|honour/i.test(kind)
                ? "Elective"
                : "Theory");
  const name =
    text
      .replace(batchPattern, " ")
      .replace(/\(\s*\)/g, " ")
      .replace(/\s+/g, " ")
      .replace(/^[\s:|–-]+|[\s:|–-]+$/g, "") || text;
  return {
    day,
    start,
    end,
    name,
    type: actual,
    batch: String(batch || batchOf(text)).toUpperCase(),
    minor: String(minor || (/minor/i.test(kind) ? name : "")),
    policy: ["Activity", "Project"].includes(actual) ? "must" : "count",
    units: +units || 1,
    enabled: true,
  };
}
export const keyOf = (s) =>
  s
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^\p{L}\d]/gu, "");
const codePattern = /^(?:\d{2,4}[a-z]\d{3,5}|[a-z]{2,6}[- ]?\d{3,5})$/i;

// A newline can wrap a subject. Split only when separate alternatives are visible.
export function parseCell(cell) {
  if (cell.raw.length > 1500) return [];
  const pieces = cell.raw.split("/");
  // Short codes can stand alone without a subject or batch legend.
  if (
    (pieces.length > 1 || /^L(?:B|AB)?\d+$/i.test(cell.raw.trim())) &&
    pieces.every((p) => /^[a-z]{1,6}[- ]?\d{1,5}$/i.test(p.trim()))
  ) {
    return pieces.map((p) => ({
      name: p.trim(),
      slotCode: true,
      type: /^L(?:B|AB)?\d/i.test(p.trim()) ? "Lab" : "Theory",
    }));
  }
  const text =
    pieces.length > 1 &&
    (pieces.every(batchOf) ||
      pieces.every((p) => /\b(?:minor|elective|lab|practical)\b/i.test(p)) ||
      (/\s\/\s/.test(cell.raw) &&
        pieces.every((p) => /^[A-Z]{2,10}$/.test(p.trim()))))
      ? pieces.join(";")
      : cell.raw;
  const lines = text
    .split(
      /\n|;|\s+\|\s+|\s*\/\s*(?=(?:batch\s*)?[a-z]\d\b)|\s+(?=[A-Z]\d\s*[:\-])/i,
    )
    .map((s) => s.trim())
    .filter(Boolean);
  const alternatives =
    text.includes(";") ||
    lines.filter((p) => /\b(?:minor|elective)\b/i.test(p)).length > 1 ||
    lines.filter((s) => batchOf(s)).length > 1 ||
    /;|\s+\|\s+/.test(cell.raw);
  const groups = alternatives ? lines.map((l) => [l]) : [lines];
  return groups.flatMap((parts) => {
    let code = "";
    const body = parts.filter((p, i) => {
      const compact = p.replace(/\s/g, "");
      if (codePattern.test(compact)) {
        code = compact.toUpperCase();
        return false;
      }
      if (i > 0 && /^\d[\w/ ]{4,10}$/.test(p) && /\d.*\d/.test(p)) return false;
      return true;
    });
    let name = body
      .filter(
        (p, i) =>
          !body.some(
            (v, j) =>
              i !== j && p.length >= 5 && v.length > p.length && v.includes(p),
          ),
      )
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    const suffix = name.match(
      /\s+(\d{2,4}[a-z]\d{3,5}|[a-z]{2,6}[- ]?\d{3,5})$/i,
    );
    if (suffix) {
      code = suffix[1].toUpperCase();
      name = name.slice(0, suffix.index);
    }
    const division = name.match(/\bdiv(?:ision)?[.: -]+([A-Z0-9]{1,4})\b/i);
    if (division) name = name.replace(division[0], "").trim();
    const batch = batchOf(name);
    // Faculty initials and a numbered room often follow a parenthesized group.
    if (batch)
      name = name.replace(
        /(\(\s*[A-Z]{1,2}\d{1,2}\s*\))\s*[A-Z]{2,5}\s+[A-Z]{0,6}\d{1,4}$/i,
        "$1",
      );
    name = name
      .replace(/\s+\d{5,}$/, "")
      .replace(/(?<=\w)-[|i]$/, "-I")
      .replace(/\bAl\b/g, "AI")
      .replace(/(\w) (ing|tion|s)\b/g, "$1$2");
    if (!/[\p{L}]/u.test(name)) return [];
    return [
      {
        name,
        code,
        batch,
        type: "",
        minor: "",
        division: division?.[1]?.toUpperCase() || "",
      },
    ];
  });
}
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++)
      row.push(
        Math.min(
          prev[j] + 1,
          row[j - 1] + 1,
          prev[j - 1] + (a[i - 1] !== b[j - 1] ? 1 : 0),
        ),
      );
    prev = row;
  }
  return prev[b.length];
}
export function legendOf(text) {
  const out = [];
  for (const line of text.split("\n")) {
    const m = line
      .trim()
      .match(
        /^([A-Z][A-Z.0-9]{1,11})\s*[:=–-]\s*([\p{L}][\p{L} &.,'-]{4,90})$/u,
      );
    if (m) out.push({ alias: m[1], name: m[2] });
  }
  return out;
}
// Registries are scoped to a single document. Never copy batch/type from another cell.
export function resolveSubjects(rows, aliases = []) {
  if (rows.length > 250) throw Error("Choose a single timetable.");
  const registry = new Map(),
    codes = new Map(),
    names = new Map(),
    frequencies = new Map();
  const put = (k, n) => {
    if (!k) return;
    if (!registry.has(k)) registry.set(k, new Map());
    registry.get(k).set(keyOf(n), n);
  };
  for (const { alias, name } of aliases) put(keyOf(alias), name);
  for (const r of rows) {
    const k = keyOf(r.name);
    frequencies.set(k, (frequencies.get(k) || 0) + 1);
    // Prefer the least fragmented spelling for the same normalized name.
    const cost = (s) =>
      s.split(/\s/).length +
      (s.match(/[a-z][A-Z]|[A-Z]{2}[a-z]/g) || []).length;
    if (!names.has(k) || cost(r.name) < cost(names.get(k)))
      names.set(k, r.name);
    if (k === "DATABASEMANAGEMENTSYSTEMS") put("DBMS", r.name);
    const words = r.name.match(/[\p{L}\d]+/gu) || [];
    if (words.length >= 2 && words.some((w) => w.length > 1)) {
      const acronym = words
        .map((w) => w[0])
        .join("")
        .toUpperCase();
      // Do not infer a lecture name from a practical or tutorial.
      if (!/\b(?:lab|laboratory|tutorial|practical)\b/i.test(r.name))
        put(acronym, r.name);
    }
    if (r.code) {
      const id = r.type + ":" + keyOf(r.code);
      if (!codes.has(id)) codes.set(id, new Set());
      codes.get(id).add(k);
    }
  }
  for (const r of rows) {
    const k = keyOf(r.name);
    const exact = registry.get(k);
    if (exact?.size === 1) r.name = [...exact.values()][0];
    else if (exact?.size > 1) r.review = "Ambiguous abbreviation";
    else r.name = names.get(k);
    if (r.code) {
      const same = codes.get(r.type + ":" + keyOf(r.code));
      const canonical = new Set(
        [...same].map((id) =>
          registry.get(id)?.size === 1
            ? keyOf([...registry.get(id).values()][0])
            : id,
        ),
      );
      if (canonical.size > 1)
        r.review = "Different names share this course code";
    }
    if (exact || k.length < 4 || k.length > 70) continue;
    // Approximate matches are suggestions only, even with a single candidate.
    const candidates = [
      ...new Set([...names.keys(), ...registry.keys()]),
    ].filter(
      (v) =>
        v !== k &&
        (!frequencies.has(v) || frequencies.get(v) >= frequencies.get(k)) &&
        Math.abs(v.length - k.length) <= 2 &&
        distance(k, v) <= (k.length > 9 ? 2 : 1),
    );
    if (candidates.length) {
      r.suggestions = candidates
        .slice(0, 2)
        .map((v) => names.get(v) || [...registry.get(v).values()][0]);
      r.review = "Check spelling against " + r.suggestions.join(" or ");
    }
  }
  return rows;
}
