"use client";
import { useState } from "react";
import { choose, label } from "../lib/choices.mjs";
import { days } from "../lib/plan.mjs";
function Option({ r, preview }) {
  if (!r.region || !preview) return label(r);
  // Keep the original lettering inside its button when tiny glyphs blur.
  const [x, y, w, h] = r.region;
  return (
    <span
      className="slot-label"
      style={{
        backgroundImage: "var(--sheet)",
        backgroundPosition:
          (100 * x) / (1 - w) + "% " + (100 * y) / (1 - h) + "%",
        backgroundSize: 100 / w + "% " + 100 / h + "%",
        aspectRatio: w + "/" + h,
      }}
    />
  );
}
export default function Review({
  preview,
  doc,
  s,
  update,
  edit,
  addCell,
  rows,
}) {
  const [focus, select] = useState("");
  const { cells } = doc;
  const choices = s.choices || [];
  const split = cells.filter((c) => c.sessions.length > 1);
  function pick(keep, others) {
    update({ choices: [...choices, choose(keep, others)] });
    select("");
  }
  if (!cells.length) return null;
  const current = cells.find((c) => c.id === focus);
  const missing = cells.filter((c) => c.status === "unknown");
  function decide(value) {
    update({ resolutions: { ...s.resolutions, [current.id]: value } });
    select(missing.find((c) => c.id !== focus)?.id || "");
  }
  return (
    <section
      className="inspect block"
      style={
        preview && rows.some((r) => r.region)
          ? { "--sheet": "url(" + preview + ")" }
          : undefined
      }
    >
      <div className="pick-title">
        <strong>Your timetable</strong>
        <span className={split.length ? "pick-count pending" : "pick-count"}>
          {split.length
            ? split.length + " to choose"
            : rows.length + " sessions"}
        </span>
      </div>
      {split.length > 0 && (
        <p className="choice-banner" role="status">
          Resolve each split slot below before plotting your week. Tap the class
          you attend, or Skip if neither option is yours.
        </p>
      )}
      <p className="hint">
        {split.length
          ? "Matching alternatives disappear across your week once you choose."
          : "Tap a class to edit it. Use × to hide matching classes for the week."}
        {missing.length > 0 ? " Check orange cells." : ""}
      </p>
      {rows.some((r) => r.region) && (
        <p className="hint">
          Check the highlighted codes and times. Tap a chosen class to correct
          its label.
        </p>
      )}
      {choices.length > 0 && (
        <div className="choice-log" role="status">
          <span>Hidden this week · {choices.at(-1).removed}</span>
          <button
            className="plain"
            onClick={() => update({ choices: choices.slice(0, -1) })}
          >
            Undo
          </button>
          {choices.length > 1 && (
            <button className="plain" onClick={() => update({ choices: [] })}>
              Reset choices
            </button>
          )}
        </div>
      )}
      {split.length > 1 && rows.some((r) => r.slotCode) && (
        <button
          className="plain"
          onClick={() => {
            const rest = split.flatMap((c) => c.sessions);
            const action = choose(null, rest);
            update({
              choices: [
                ...choices,
                { ...action, removed: split.length + " remaining split slots" },
              ],
            });
          }}
        >
          Skip remaining split slots
        </button>
      )}
      {missing.length > 0 && (
        <button className="plain" onClick={() => select(missing[0].id)}>
          Resolve {missing.length} unknown{" "}
          {missing.length === 1 ? "slot" : "slots"}
        </button>
      )}
      <p className="scroll-hint">Swipe sideways to see every weekday</p>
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
                  if (!c)
                    return cells.some(
                      (x) =>
                        x.day === day &&
                        x.span > 1 &&
                        x.start < slot.start &&
                        x.end > slot.start,
                    ) ? null : (
                      <td key={day} />
                    );
                  const multiple = c.sessions.length > 1;
                  if (c.sessions.length)
                    return (
                      <td key={day} rowSpan={c.span}>
                        <div className={multiple ? "alternatives" : "picked"}>
                          {c.sessions.map((r, i) => (
                            <button
                              key={i}
                              className={r.review ? "flag" : "class"}
                              aria-label={
                                (multiple ? "Keep " : "Edit ") +
                                label(r) +
                                " " +
                                days[day] +
                                " " +
                                r.start
                              }
                              onClick={() =>
                                multiple ? pick(r, c.sessions) : edit(r)
                              }
                            >
                              <Option r={r} preview={preview} />
                              {r.region && !multiple && <span>{label(r)}</span>}
                              <small>
                                {r.type}
                                {r.start !== slot.start ||
                                r.end !== slot.end ||
                                r.slotCode
                                  ? " · " + r.start + "–" + r.end
                                  : ""}
                              </small>
                            </button>
                          ))}
                          <button
                            className="dismiss"
                            aria-label={
                              (multiple
                                ? "Skip slot "
                                : "Hide " +
                                  label(c.sessions[0]) +
                                  " for the week ") +
                              days[day] +
                              " " +
                              c.start
                            }
                            onClick={() => pick(null, c.sessions)}
                          >
                            {multiple ? "Skip" : "×"}
                          </button>
                        </div>
                      </td>
                    );
                  const text = {
                    unknown: "?",
                    excluded: "—",
                    break: "Break",
                    free: "Free",
                  }[c.status];
                  return (
                    <td key={day} rowSpan={c.span}>
                      <button
                        className={c.status}
                        aria-label={days[day] + " " + c.start + " " + text}
                        aria-pressed={focus === c.id}
                        onClick={() => select(c.id === focus ? "" : c.id)}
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
