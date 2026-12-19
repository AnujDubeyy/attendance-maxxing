"use client";
import { useState } from "react";
import { days } from "../lib/plan.mjs";
export default function Review({ doc, s, update, edit, addCell, rows }) {
  const [focus, select] = useState("");
  const cells = (doc.grid || []).map((c) => {
    const sessions = rows.filter((r) => r.cellId === c.id);
    const status = sessions.length
      ? "class"
      : s.resolutions[c.id] ||
        (c.status === "class"
          ? s.rows.some((r) => r.cellId === c.id)
            ? "excluded"
            : "unknown"
          : c.status);
    return { ...c, sessions, status };
  });
  if (!cells.length) return null;
  const current = cells.find((c) => c.id === focus);
  const missing = cells.filter((c) => c.status === "unknown");
  function decide(value) {
    update({ resolutions: { ...s.resolutions, [current.id]: value } });
    select(missing.find((c) => c.id !== focus)?.id || "");
  }
  return (
    <section className="inspect block">
      <strong>Your timetable · {rows.length} sessions</strong>
      <p className="hint">
        Select a class to edit it. Check the orange cells before confirming your
        week.
      </p>
      {missing.length > 0 && (
        <button className="plain" onClick={() => select(missing[0].id)}>
          Resolve {missing.length} unknown{" "}
          {missing.length === 1 ? "slot" : "slots"}
        </button>
      )}
      <div className="table-scroll">
        <table aria-label="Your timetable">
          <thead>
            <tr>
              <th>Time</th>
              {doc.days.map((d) => (
                <th key={d}>{days[d].slice(0, 3)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {doc.slots.map((slot) => (
              <tr key={slot.start}>
                <th>
                  <span>{slot.start}</span>
                  <br />
                  <span>{slot.end}</span>
                </th>
                {doc.days.map((day) => {
                  const c = cells.find(
                    (x) => x.day === day && x.start === slot.start,
                  );
                  if (!c) return null;
                  const text = c.sessions.length
                    ? c.sessions
                        .map((r) => [r.name, r.batch].filter(Boolean).join(" "))
                        .join(" / ")
                    : {
                        unknown: "?",
                        excluded: "—",
                        break: "Break",
                        free: "Free",
                      }[c.status];
                  return (
                    <td key={day} rowSpan={c.span}>
                      <button
                        className={
                          c.sessions.some((r) => r.review) ? "flag" : c.status
                        }
                        aria-label={days[day] + " " + c.start + " " + text}
                        aria-pressed={focus === c.id}
                        onClick={() => {
                          if (c.sessions.length === 1) {
                            select("");
                            edit(c.sessions[0]);
                          } else select(c.id === focus ? "" : c.id);
                        }}
                      >
                        {text}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {current && (
        <div className="cell-check">
          <strong>
            {days[current.day]} · {current.start} – {current.end}
          </strong>
          {current.status === "unknown" && (
            <span>What happens in this slot?</span>
          )}
          {current.sessions.map((r, i) => (
            <button className="secondary" key={i} onClick={() => edit(r)}>
              {r.name} · {r.type} {r.batch}
            </button>
          ))}
          <div className="actions">
            <button
              className="secondary"
              onClick={() => {
                addCell(current);
                select("");
              }}
            >
              Add class here
            </button>
            {!current.sessions.length && (
              <>
                <button className="plain" onClick={() => decide("free")}>
                  Mark free
                </button>
                <button className="plain" onClick={() => decide("break")}>
                  Mark break
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
