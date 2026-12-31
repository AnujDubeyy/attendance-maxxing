"use client";
import { useRef, useState } from "react";
import { Copy, Undo2, X } from "lucide-react";
import { days } from "../lib/plan.mjs";
import { entry } from "../lib/read.mjs";

const minute = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const clock = (m) =>
  [Math.floor(m / 60), m % 60].map((x) => String(x).padStart(2, "0")).join(":");
const snap = (n) => Math.round(n / 15) * 15;
const height = 76;
const duration = (r) => minute(r.end) - minute(r.start);
export const weekDays = (s) =>
  days
    .map((_, day) => day)
    .filter((day) => !s.manual || day < 5 || s.weekends?.includes(day));
export const breakRows = (s, exclude) =>
  (s.breaks || [])
    .filter((b) => b !== exclude)
    .flatMap((b) =>
      b.days.map((day) => ({
        day,
        start: b.start,
        end: b.end,
        enabled: true,
        name: "Break",
        period: b,
      })),
    );
export function conflict(rows, r, old) {
  return rows.find(
    (x) =>
      x !== old &&
      x.day === r.day &&
      x.start < r.end &&
      r.start < x.end &&
      !x.skip &&
      x.enabled,
  );
}
function title(r) {
  return [r.name, r.type, r.batch, r.minor].filter(Boolean).join(" · ");
}
export default function Manual({ s, sessions, update, edit, create, onBreak }) {
  const [clipboard, copy] = useState(null),
    [ghost, show] = useState(null),
    [message, say] = useState(""),
    [full, expand] = useState(false),
    [undo, remember] = useState(null);
  const gesture = useRef(null),
    grid = useRef(null);
  const visible = weekDays(s);
  const rows =
    sessions ??
    s.rows.filter((r) => r.enabled && !r.skip && visible.includes(r.day));
  const breaks = breakRows(s).filter((r) => visible.includes(r.day));
  const occupied = [...rows, ...breaks];
  function toggle(day) {
    const weekends = s.weekends || [];
    const off = weekends.includes(day);
    update({
      weekends: off ? weekends.filter((d) => d !== day) : [...weekends, day],
      ...(day === 5 ? { sat: "every" } : {}),
    });
    remember(null);
    copy(null);
    say(
      days[day] +
        (off ? " is off. Turn it back on to restore its schedule." : " added."),
    );
  }
  const first = full
    ? 0
    : Math.min(8, ...occupied.map((r) => Math.floor(minute(r.start) / 60)));
  const last = full
    ? 24
    : Math.max(18, ...occupied.map((r) => Math.ceil(minute(r.end) / 60)));
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const top = (m) => (m / 60 - first) * height;
  const style = (r) => ({
    top: top(minute(r.start)),
    height: (duration(r) * height) / 60,
  });
  function location(e) {
    const rect = grid.current.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX >= rect.right ||
      e.clientY < rect.top ||
      e.clientY >= rect.bottom
    )
      return null;
    return {
      day: visible[
        Math.floor(((e.clientX - rect.left) * visible.length) / rect.width)
      ],
      at: first * 60 + ((e.clientY - rect.top) * 60) / height,
    };
  }
  function commit(row, old) {
    if (!row || row.end <= row.start) return;
    const other = conflict(occupied, row, old);
    if (other) {
      say(
        "Overlaps " +
          other.name +
          " at " +
          other.start +
          ". Choose another time.",
      );
      return;
    }
    const next = old
      ? s.rows.map((r) => (r === old ? row : r))
      : [...s.rows, row];
    remember({ before: s.rows, after: next, breaks: s.breaks });
    update({ rows: next });
    say(row.name + " · " + days[row.day] + " " + row.start + "–" + row.end);
  }
  function place(day, at, template) {
    const end = at + (template ? duration(template) : 60);
    if (end > 1439) {
      say("Choose an earlier time.");
      return;
    }
    if (template)
      commit({
        ...template,
        cellId: undefined,
        region: undefined,
        day,
        start: clock(at),
        end: clock(end),
      });
    else create(entry(day, clock(at), clock(end), ""));
  }
  function begin(e, kind, row) {
    if (!e.isPrimary || e.button !== 0) return;
    const p = location(e);
    if (!p && kind !== "copy") return;
    gesture.current = {
      kind,
      row,
      x: e.clientX,
      y: e.clientY,
      p,
      id: e.pointerId,
      offset: kind === "move" ? p.at - minute(row.start) : 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    say("");
  }
  function move(e) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    if (!g.drag && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
    g.drag = true;
    const p = location(e);
    g.next = null;
    if (!p) {
      show(null);
      return;
    }
    let day = p.day,
      start,
      end;
    if (g.kind === "draw") {
      day = g.p.day;
      const from = Math.floor(g.p.at / 15) * 15,
        to = snap(p.at);
      start = Math.min(from, to);
      end = Math.max(from + 15, to);
    } else if (g.kind === "resize") {
      day = g.row.day;
      start = minute(g.row.start);
      end = Math.max(start + 15, snap(p.at));
    } else {
      start = snap(p.at - g.offset);
      end = start + duration(g.row);
    }
    if (start < 0 || end > 1439) {
      show(null);
      return;
    }
    g.next = {
      ...(g.row || entry(day, clock(start), clock(end), "")),
      day,
      start: clock(start),
      end: clock(end),
    };
    g.old =
      g.kind === "resize" || (g.kind === "move" && !e.altKey) ? g.row : null;
    show({ ...g.next, blocked: !!conflict(occupied, g.next, g.old) });
  }
  function cancel() {
    gesture.current = null;
    show(null);
  }
  function finish(e) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    cancel();
    if (g.drag) {
      if (!g.next) {
        say("Drop inside the week.");
        return;
      }
      if (g.kind === "draw") create(g.next);
      else
        commit(
          g.old ? g.next : { ...g.next, cellId: undefined, region: undefined },
          g.old,
        );
    } else if (g.kind === "move") edit(g.row);
    else if (g.kind === "copy") copy(g.row);
    else if (g.kind === "draw")
      place(g.p.day, Math.floor(g.p.at / 60) * 60, clipboard);
  }
  const handlers = (kind, r) => ({
    onPointerDown: (e) => begin(e, kind, r),
    onPointerMove: move,
    onPointerUp: finish,
    onPointerCancel: cancel,
  });
  const templates = [
    ...new Map(rows.map((r) => [title(r) + duration(r), r])).values(),
  ];
  return (
    <section
      className="inspect block manual"
      aria-label="Weekly timetable"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          cancel();
          copy(null);
        }
      }}
    >
      <div className="pick-title">
        <strong>Your timetable</strong>
        <span>
          {rows.length} {rows.length === 1 ? "session" : "sessions"}
        </span>
        <button className="plain" onClick={() => expand(!full)}>
          {full ? "College hours" : "All hours"}
        </button>
        {undo?.after === s.rows && undo.breaks === s.breaks && (
          <button
            className="plain"
            onClick={() => {
              update({ rows: undo.before });
              remember(null);
              say("Change undone");
            }}
          >
            <Undo2 size={15} /> Undo
          </button>
        )}
      </div>
      {s.manual && (
        <div className="week-tools">
          <button
            className="add-rest"
            onClick={() => onBreak(null, { start: "11:00", end: "12:00" })}
          >
            + Add break
          </button>
          {[5, 6].map((day) => (
            <button
              key={day}
              aria-pressed={visible.includes(day)}
              onClick={() => toggle(day)}
            >
              {visible.includes(day) ? "−" : "+"} {days[day]}
            </button>
          ))}
        </div>
      )}
      <p className="hint">
        Tap a time or drag down to add a class. Drag a class to move it. Drag
        its bottom edge to resize.
      </p>
      {templates.length > 0 && (
        <div className="stamps">
          {templates.map((r) => (
            <button
              key={title(r) + duration(r)}
              {...handlers("copy", r)}
              aria-pressed={clipboard === r}
              onClick={(e) => {
                if (!e.detail) copy(r);
              }}
            >
              <Copy size={14} /> {title(r)} · {duration(r)} min
            </button>
          ))}
        </div>
      )}
      {clipboard && (
        <div className="paste-note">
          Tap a time to paste {clipboard.name}
          <button className="plain" onClick={() => copy(null)}>
            <X size={15} /> Done
          </button>
        </div>
      )}
      <div role="status" className="schedule-status">
        {ghost
          ? (ghost.blocked ? "Time conflict · " : "") +
            days[ghost.day] +
            " " +
            ghost.start +
            "–" +
            ghost.end
          : message ||
            (templates.length
              ? "Drag a subject above to copy it, or select it and tap a time."
              : "Each class repeats weekly.")}
      </div>
      <p className="scroll-hint">Swipe sideways to see the full week</p>
      <div className="week-scroll">
        <div
          className="week-inner"
          style={{
            "--columns": visible.length,
            minWidth: 62 + 108 * visible.length,
          }}
        >
          <div className="week-head">
            <span>Time</span>
            {visible.map((day) => (
              <span key={day}>{days[day].slice(0, 3)}</span>
            ))}
          </div>
          <div className="week-body">
            <div className="week-times">
              {hours.map((h) => (
                <div key={h} style={{ height }}>
                  {clock(h * 60)}
                </div>
              ))}
            </div>
            <div className="week-days" ref={grid}>
              {visible.map((day) => {
                const d = days[day];
                return (
                  <div key={day} className="day-lane">
                    {hours.map((h) => (
                      <button
                        className="hour-slot"
                        key={h}
                        aria-label={d + " " + clock(h * 60)}
                        style={{ height }}
                        {...handlers("draw")}
                        onClick={(e) => {
                          if (!e.detail) place(day, h * 60, clipboard);
                        }}
                        onKeyDown={(e) => {
                          if (
                            (e.ctrlKey || e.metaKey) &&
                            e.key.toLowerCase() === "v" &&
                            clipboard
                          ) {
                            e.preventDefault();
                            place(day, h * 60, clipboard);
                          }
                        }}
                      >
                        +
                      </button>
                    ))}
                    {breaks
                      .filter((b) => b.day === day)
                      .map((b) => (
                        <button
                          key={"break" + b.start}
                          className="break-band"
                          style={style(b)}
                          aria-label={"Edit break " + d + " " + b.start}
                          onClick={() => onBreak(b.period, b)}
                        >
                          Break{" "}
                          <small>
                            {b.start}–{b.end}
                          </small>
                        </button>
                      ))}
                    {rows
                      .filter((r) => r.day === day)
                      .map((r) => (
                        <div
                          className="meeting"
                          key={r.start}
                          style={style(r)}
                          data-kind={r.type}
                        >
                          <button
                            aria-label={
                              "Edit " + title(r) + " " + d + " " + r.start
                            }
                            {...handlers("move", r)}
                            onClick={(e) => {
                              if (!e.detail) edit(r);
                            }}
                            onKeyDown={(e) => {
                              if (
                                (e.metaKey || e.ctrlKey) &&
                                e.key.toLowerCase() === "c"
                              ) {
                                e.preventDefault();
                                copy(r);
                              }
                            }}
                          >
                            <b>{r.name}</b>
                            <span>
                              {r.start}–{r.end}
                            </span>
                            <span>
                              {r.type} {r.batch}
                            </span>
                          </button>
                          <div
                            className="stretch"
                            {...handlers("resize", r)}
                            aria-hidden="true"
                          />
                        </div>
                      ))}
                    {ghost?.day === day && (
                      <div
                        className={
                          "meeting ghost" + (ghost.blocked ? " blocked" : "")
                        }
                        style={style(ghost)}
                      >
                        {ghost.name || "New class"}
                        <br />
                        {ghost.start}–{ghost.end}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
