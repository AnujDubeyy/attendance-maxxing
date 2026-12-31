import { validTime } from "./extraction/grid.mjs";
import { types } from "./extraction/subjects.mjs";
export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const dateAt = (d) => new Date(d + "T00:00:00Z");
export const iso = (d) => d.toISOString().slice(0, 10);
export const add = (d, n) => iso(new Date(dateAt(d).valueOf() + n * 86400000));
export const weekday = (d) => (dateAt(d).getUTCDay() + 6) % 7;
export const display = (d) =>
  dateAt(d).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  });
export const label = (c) =>
  c.name.trim() +
  (c.type === "Lab" && !/\blab(?:oratory)?\b/i.test(c.name)
    ? " (Lab)"
    : c.type === "Tutorial" && !/\btutorial\b/i.test(c.name)
      ? " (Tutorial)"
      : "");
export const counted = (c, s) =>
  c.policy === "count" && !(s.mode === "theory" && c.type === "Lab");
export const groups = (c, s) =>
  !counted(c, s)
    ? []
    : s.mode === "overall"
      ? ["Overall"]
      : s.mode === "both"
        ? [label(c), "Overall"]
        : [label(c)];
/** Stable id for confirming straddling-session units on a partial closure. */
export const sessionKey = (r) => [r.name, r.type, r.start, r.end].join("\t");
/**
 * Apply a dated dismissal time to one day's sessions.
 * Sessions ending at or before `until` stay. Sessions starting at or after
 * are cancelled. A session that straddles the cutoff (common for multi-unit
 * labs) defaults to 0 credited units; the student may confirm 0..units via
 * `keep[sessionKey(row)]`. Credited events and future one-off timetable
 * changes should resolve that day's rows first, then call this filter so the
 * cutoff only affects the named date.
 */
export function applyDismissal(rows, until, keep = {}) {
  if (!until) return rows;
  if (!validTime(until)) throw Error("Check the dismissal time.");
  const next = [];
  for (const row of rows) {
    if (row.end <= until) {
      next.push(row);
      continue;
    }
    if (row.start >= until) continue;
    const key = sessionKey(row);
    const units = Object.hasOwn(keep, key) ? +keep[key] : 0;
    if (!Number.isInteger(units) || units < 0 || units > +row.units)
      throw Error(
        "Confirm attendance units for " +
          row.name +
          " when teaching ends mid-session.",
      );
    if (units > 0) next.push({ ...row, units, end: until });
  }
  return next;
}
export function validateWeek(rows) {
  if (!rows.length) return "Choose at least one class.";
  for (let r of rows) {
    if (
      typeof r.name !== "string" ||
      !r.name.trim() ||
      r.name.length > 150 ||
      !types.includes(r.type) ||
      !["must", "ignore", "count"].includes(r.policy) ||
      !Number.isInteger(r.day) ||
      !validTime(r.start) ||
      !validTime(r.end) ||
      r.day < 0 ||
      r.day > 6 ||
      !r.start ||
      !r.end ||
      r.end <= r.start ||
      !Number.isInteger(+r.units) ||
      +r.units < 1 ||
      +r.units > 20
    )
      return (
        "Check the names, times and attendance units on " +
        (days[r.day] || "your timetable") +
        "."
      );
    if (r.policy === "ignore") continue;
    const overlap = rows.find(
      (a) =>
        a !== r &&
        a.policy !== "ignore" &&
        r.day === a.day &&
        a.start < r.end &&
        a.end > r.start,
    );
    if (overlap)
      return (
        days[r.day] +
        ": " +
        r.name +
        " overlaps " +
        overlap.name +
        ". Pick the correct class or change the times."
      );
  }
}
export function plan(s) {
  if (
    s.unresolved?.length ||
    s.rows.some((r) => r.status === "unknown" || r.status === "UNKNOWN") ||
    ((s.imported || s.rows.some((r) => r.cellId || r.review)) &&
      s.reviewed !== true) ||
    [s.division, s.batch, s.minor].includes("?")
  )
    throw Error("Resolve unknown slots and confirm your timetable first.");
  if (!["overall", "theory", "each", "both"].includes(s.mode))
    throw Error("Choose an attendance mode.");
  if (
    ![s.start, s.end].every(
      (d) =>
        /^\d{4}-\d{2}-\d{2}$/.test(d) &&
        iso(dateAt(d)) === d &&
        d >= "1900-01-01" &&
        d < "9999-01-01",
    )
  )
    throw Error("Invalid date range.");
  const error = validateWeek(s.rows);
  if (error) throw Error(error);
  if (!s.start || !s.end || s.start > s.end || add(s.start, 365) < s.end)
    throw Error("Choose a date range of up to one year.");
  if (
    [s.target, s.lab].some(
      (v) => !Number.isInteger(+v) || +v < 0 || +v > 100 || v === "",
    )
  )
    throw Error("Targets must be whole percentages from 0 to 100.");
  const table = Array.from({ length: 7 }, (_, i) =>
    s.rows
      .filter((c) => +c.day === i && c.policy !== "ignore")
      .sort((a, b) => a.start.localeCompare(b.start)),
  );
  const thresholds = new Map();
  for (const c of s.rows)
    for (const g of groups(c, s)) {
      const custom =
        g !== "Overall" && Object.hasOwn(s.targets || {}, g)
          ? s.targets[g]
          : "";
      const target =
        custom === ""
          ? +(c.type === "Lab" && g !== "Overall" ? s.lab : s.target)
          : +custom;
      if (
        !Number.isInteger(target) ||
        target < 0 ||
        target > 100 ||
        custom === null
      )
        throw Error("Check the attendance target for " + g + ".");
      thresholds.set(g, Math.max(thresholds.get(g) || 0, target));
    }
  const timeline = [],
    windows = new Map();
  const firstMonth = dateAt(s.start).getUTCMonth();
  for (let date = s.start; date <= s.end; date = add(date, 1)) {
    const d = dateAt(date),
      dow = weekday(date),
      sat =
        dow === 5 &&
        (s.sat === "off" ||
          (s.sat === "24" && [2, 4].includes(Math.ceil(d.getUTCDate() / 7))));
    const month =
      (d.getUTCFullYear() - dateAt(s.start).getUTCFullYear()) * 12 +
      d.getUTCMonth() -
      firstMonth;
    const period = +s.interval ? Math.floor(month / +s.interval) : 0;
    if (!windows.has(period))
      windows.set(period, { from: date, to: date, totals: new Map() });
    const window = windows.get(period);
    window.to = date;
    const events = s.events.filter((e) => e.from <= date && e.to >= date);
    const has = (k) => events.some((e) => e.kind === k);
    const closures = events.filter((e) => e.kind === "holiday");
    const fullClose = closures.some((e) => !e.until);
    const until = fullClose
      ? ""
      : closures
          .map((e) => e.until)
          .filter(Boolean)
          .sort()[0] || "";
    const keep = Object.assign(
      {},
      ...closures.filter((e) => e.until).map((e) => e.keep || {}),
    );
    const mandatory = has("must");
    // One-off dated timetable edits (issue #1) should replace table[dow]
    // before dismissal so the cutoff applies only to this date's sessions.
    let rows = fullClose || sat ? [] : table[dow];
    if (!fullClose && !sat && until) rows = applyDismissal(rows, until, keep);
    const holiday = fullClose || (!!until && !rows.length);
    const pin = s.pins[date];
    const blocked =
      mandatory || rows.some((r) => r.policy === "must" || !counted(r, s));
    const sizes = new Map();
    for (const row of rows)
      for (const g of groups(row, s))
        sizes.set(g, (sizes.get(g) || 0) + +row.units);
    const status = holiday
      ? "Holiday"
      : mandatory
        ? "Required"
        : !rows.length
          ? "Free"
          : has("credit")
            ? "Credited"
            : has("absent")
              ? "Event"
              : blocked
                ? "Required"
                : pin === "leave"
                  ? "Pinned"
                  : pin === "go"
                    ? "Going"
                    : "Class";
    if ((status === "Event" || status === "Credited") && blocked)
      throw Error(
        display(date) +
          " has a required class. Check its policy before marking the event.",
      );
    if (mandatory && events.some((e) => e.kind !== "must"))
      throw Error("Review overlapping events on " + display(date) + ".");
    if (has("credit") && has("absent") && rows.length)
      throw Error("Conflicting event credit on " + display(date) + ".");
    timeline.push({
      date,
      dow,
      status,
      period,
      rows,
      sizes,
      events: events.map((e) => e.name),
      costs: [],
    });
  }
  if (!timeline.some((d) => d.sizes.size))
    throw Error(
      "No counted classes in this period. Check the date range, holidays and timetable.",
    );
  const periods = [...windows.values()];
  for (const [i, w] of periods.entries()) {
    for (const [g, target] of thresholds) {
      const history =
        i === 0 || s.period === "cumulative" ? s.history[g] : null;
      const total = +(history?.held || 0),
        attended = +(history?.present || 0);
      if (
        !Number.isInteger(total) ||
        !Number.isInteger(attended) ||
        attended < 0 ||
        total < attended
      )
        throw Error("Check attendance counts for " + g + ".");
      w.totals.set(g, { name: g, target, total, missed: total - attended });
    }
  }
  for (const day of timeline)
    for (const [g, units] of day.sizes) {
      const last = s.period === "cumulative" ? periods.length : day.period + 1;
      for (let i = day.period; i < last; i++) {
        const stat = periods[i].totals.get(g);
        stat.total += units;
        if (["Event", "Pinned"].includes(day.status)) stat.missed += units;
        day.costs.push([stat, units]);
      }
    }
  const failures = [];
  for (const w of periods)
    for (const stat of w.totals.values()) {
      stat.left =
        stat.total - Math.ceil((stat.total * stat.target) / 100) - stat.missed;
      if (stat.left < 0)
        failures.push(
          stat.name +
            " needs " +
            -stat.left +
            " more attendance unit" +
            (stat.left === -1 ? "" : "s") +
            " by " +
            display(w.to),
        );
    }
  const open = (d) => ["Free", "Holiday", "Off", "Pinned"].includes(d?.status);
  const possible = (d) => d.costs.every(([meter, n]) => meter.left >= n);
  const candidates = timeline.filter(
    (d) => d.status === "Class" && d.costs.length,
  );
  // Re-score after each pick. Only spend units available at every relevant checkpoint.
  if (!failures.length)
    while (true) {
      let pick,
        highest = -Infinity;
      for (const day of candidates) {
        if (day.status !== "Class" || !possible(day)) continue;
        const i = timeline.indexOf(day);
        let a = 0,
          b = 0;
        while (open(timeline[i - a - 1])) a++;
        while (open(timeline[i + b + 1])) b++;
        const near = timeline
          .slice(Math.max(0, i - 5), i + 6)
          .filter((d) => ["Off", "Pinned"].includes(d.status)).length;
        const load = day.rows.reduce((t, r) => t + +r.units, 0);
        const score =
          (s.style === "long"
            ? 10 * (a + b) + 20 * (a && b ? 1 : 0)
            : s.style === "spread"
              ? -18 * near
              : s.style === "weekends"
                ? ([0, 4].includes(day.dow) ? 35 : 0) + 2 * (a + b)
                : 0) +
          Math.min(180, +s.commute) / 10 / load -
          load -
          day.costs.reduce((t, [m, n]) => t + n / (m.left + 1), 0);
        if (score > highest) {
          highest = score;
          pick = day;
        }
      }
      if (!pick) break;
      pick.status = "Off";
      for (const [stat, n] of pick.costs) {
        stat.left -= n;
        stat.missed += n;
      }
    }
  let run = 0,
    longest = 0;
  for (const d of timeline) {
    run = open(d) ? run + 1 : 0;
    longest = Math.max(run, longest);
    d.tight = [
      ...new Set(d.costs.filter(([m, n]) => m.left < n).map(([m]) => m.name)),
    ];
    delete d.costs;
    delete d.sizes;
  }
  return {
    timeline,
    failures,
    longest,
    periods: periods.map((w) => ({
      ...w,
      totals: [...w.totals.values()].filter((x) => x.total),
    })),
  };
}
