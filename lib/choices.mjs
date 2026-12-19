const norm = (value) => (value || "").trim().toUpperCase();
const identity = (r) =>
  JSON.stringify(
    [
      r.name,
      r.type,
      r.code,
      r.division,
      r.batch,
      r.minor,
      r.region && !/^[a-z]{1,6}\d{1,4}$/i.test(r.name) ? r.cellId : "",
    ].map(norm),
  );
export function label(r) {
  return [
    ...new Set(
      [
        r.name,
        r.code,
        r.batch,
        r.minor,
        r.division && "Div " + r.division,
      ].filter(Boolean),
    ),
  ].join(" · ");
}
const atSlot = (r) =>
  JSON.stringify([r.cellId || "", r.day, r.start, r.end, identity(r)]);
export function hidden(r, choices = []) {
  return choices.some((c) =>
    c.hide.some(
      ({ field, value }) =>
        value ===
        (field === "slot" ? atSlot(r) : field ? norm(r[field]) : identity(r)),
    ),
  );
}
// Only propagate group labels when two actual alternatives differ on that
// dimension. A bare slot code is never interpreted as a college-wide batch.
export function choose(keep, others) {
  const losers = others.filter((r) => r !== keep);
  return {
    kept: keep ? label(keep) : "",
    removed: losers.map(label).join(", "),
    hide: losers.map((r) => {
      // Skipping a split period is local. A class can be valid on other days.
      if (
        (!keep && others.length > 1) ||
        (keep && identity(r) === identity(keep))
      )
        return { field: "slot", value: atSlot(r) };
      const differing = ["division", "minor", "batch"].filter(
        (k) => r[k] && keep?.[k] && norm(r[k]) !== norm(keep[k]),
      );
      const field =
        differing.length === 1 && !r.slotCode && !keep.slotCode
          ? differing[0]
          : "";
      return { field, value: field ? norm(r[field]) : identity(r) };
    }),
  };
}
export function reviewGrid(doc, all, visible, resolutions = {}) {
  const base = doc?.grid || [];
  const cells = base.map((c) => ({ ...c, items: [] }));
  const lookup = new Map(cells.map((c) => [c.id, c]));
  for (const r of all) {
    let c = lookup.get(r.cellId);
    if (!c) {
      const id = r.day + "@" + r.start;
      c = lookup.get(id);
      if (!c) {
        c = {
          id,
          day: r.day,
          start: r.start,
          end: r.end,
          status: "class",
          span: 1,
          items: [],
        };
        cells.push(c);
        lookup.set(id, c);
      }
    }
    c.items.push(r);
  }
  const live = new Set(visible);
  for (const c of cells) {
    c.sessions = c.items.filter((r) => live.has(r));
    c.status = c.sessions.length
      ? "class"
      : resolutions[c.id] ||
        (c.status === "class"
          ? c.items.length
            ? "excluded"
            : "unknown"
          : c.status);
  }
  const days = [...new Set(cells.map((c) => c.day))].sort((a, b) => a - b);
  const slots = [
    ...new Map(
      cells.map((c) => [c.start, { start: c.start, end: c.end }]),
    ).values(),
  ].sort((a, b) => a.start.localeCompare(b.start));
  for (const slot of slots) {
    const heading = doc?.slots?.find((t) => t.start === slot.start);
    if (heading) slot.end = heading.end;
  }
  return { days, slots, cells };
}
