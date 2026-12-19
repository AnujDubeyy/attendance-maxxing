import { entry, parseCell, resolveSubjects, types } from "./subjects.mjs";

export const validTime = (t) =>
  typeof t === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
export function classify(raw) {
  const s = raw.trim();
  if (/\b(lunch|recess|break|interval)\b/i.test(s)) return "break";
  if (/^(?:[-–—_]+|free(?: period)?|off|no class)$/i.test(s)) return "free";
  return /\p{L}/u.test(s) && !/^(?:unknown|unreadable)$/i.test(s)
    ? "class"
    : "unknown";
}

// Expand spans once for coverage checks, keeping exactly one session per alternative.
export function fromGrid({ days, slots, cells, aliases = [] }) {
  if (
    !days.length ||
    new Set(days).size !== days.length ||
    days.some((d) => !Number.isInteger(d) || d < 0 || d > 6) ||
    !slots.length ||
    slots.length > 32 ||
    slots.some(
      ({ start, end }, i) =>
        !validTime(start) ||
        !validTime(end) ||
        start >= end ||
        (i && start < slots[i - 1].end),
    )
  )
    throw Error("Check weekday and time headings.");
  const covered = new Map(),
    rows = [],
    grid = [];
  for (const cell of cells) {
    const { day, slot, span = 1, raw = "" } = cell;
    if (
      !days.includes(day) ||
      !Number.isInteger(slot) ||
      slot < 0 ||
      !Number.isInteger(span) ||
      span < 1 ||
      slot + span > slots.length
    )
      throw Error("Invalid cell position.");
    const start = slots[slot].start,
      end = slots[slot + span - 1].end,
      id = day + "@" + start;
    for (let i = slot; i < slot + span; i++) {
      const key = day + ":" + i;
      if (covered.has(key) || (i > slot && slots[i].start !== slots[i - 1].end))
        throw Error("Overlapping or non-contiguous cells.");
      covered.set(key, id);
    }
    let status = cell.status || classify(raw);
    const parts = cell.entries?.length ? cell.entries : parseCell(cell);
    if (status === "class" && !parts.length) status = "unknown";
    if (status === "class") {
      for (const part of parts) {
        const r = entry(
          day,
          start,
          end,
          part.name,
          part.type,
          part.batch,
          part.minor,
        );
        if (!r.name || !types.includes(r.type))
          throw Error("Check the subject or session type.");
        rows.push({
          ...r,
          cellId: id,
          ...(part.slotCode ? { slotCode: true, batch: "" } : {}),
          code: part.code || "",
          division: part.division || "",
          ...(cell.uncertain ? { review: "Check the source" } : {}),
        });
      }
    }
    grid.push({
      id,
      day,
      start,
      end,
      span,
      raw,
      status,
      box: cell.box,
      ref: cell.ref,
    });
  }
  for (const day of days)
    for (const [i, t] of slots.entries()) {
      if (!covered.has(day + ":" + i))
        grid.push({
          id: day + "@" + t.start,
          day,
          ...t,
          status: "unknown",
          span: 1,
          raw: "",
        });
    }
  if (rows.length > 250)
    throw Error("Choose a single timetable with fewer sessions.");
  return {
    rows: resolveSubjects(rows, aliases),
    grid: grid.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)),
    days,
    slots,
  };
}
