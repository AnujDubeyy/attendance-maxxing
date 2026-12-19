"use client";
import { useState } from "react";
import { days } from "../lib/plan.mjs";

export default function Review({
  doc,
  s,
  update,
  edit,
  addCell,
  vision,
  scan,
  busy,
}) {
  const [focus, select] = useState("");
  const cells = doc.grid || [];
  const data = cells.map((c) => {
    const rows = s.rows.filter((r) => r.cellId === c.id);
    const status = rows.length
      ? "class"
      : s.resolutions[c.id] || (c.status === "class" ? "unknown" : c.status);
    return { ...c, rows, status, flag: rows.some((r) => r.review) };
  });
  const uncertain = data.filter((c) => c.status === "unknown");
  const current =
    data.find((c) => c.id === focus) ||
    uncertain[0] ||
    data.find((c) => c.flag) ||
    data[0];
  const box = current?.box;
  const setStatus = (value) => {
    update({ resolutions: { ...s.resolutions, [current.id]: value } });
    select("");
  };
  return (
    <section className="inspect block">
      <div className="line">
        <strong>
          {doc.method} · {s.rows.length} sessions before filtering
        </strong>
        {!!uncertain.length && <b>{uncertain.length} unresolved</b>}
      </div>
      {doc.preview && vision && doc.method !== "Gemini" && (
        <div className="vision">
          <small>
            For difficult layouts, send this page to Google Gemini. A successful
            scan replaces this review and its edits.
          </small>
          <button className="secondary" disabled={busy} onClick={scan}>
            Rescan with Gemini
          </button>
        </div>
      )}
      {doc.partial && (
        <p className="hint">
          Only individual lines were readable. Verify all days and add missing
          classes.
        </p>
      )}
      {!!current && (
        <>
          <p className="hint">
            Check the headings and select a cell to see the original. Orange
            cells need a closer look. Resolve each question mark before
            continuing.
          </p>
          <div className="table-scroll">
            <table aria-label="Detected timetable">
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
                      {slot.start}
                      <br />
                      {slot.end}
                    </th>
                    {doc.days.map((day) => {
                      const cell = data.find(
                        (c) => c.day === day && c.start === slot.start,
                      );
                      if (!cell) return null;
                      const text =
                        cell.status === "class"
                          ? cell.rows
                              .map((r) =>
                                [r.name, r.batch].filter(Boolean).join(" "),
                              )
                              .join(" / ")
                          : cell.status === "unknown"
                            ? "?"
                            : cell.status === "free"
                              ? "Free"
                              : "Break";
                      return (
                        <td key={day} rowSpan={cell.span}>
                          <button
                            className={cell.flag ? "flag" : cell.status}
                            aria-label={
                              days[day] + " " + cell.start + " " + text
                            }
                            aria-pressed={current.id === cell.id}
                            onClick={() => select(cell.id)}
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
          <div className="cell-check">
            <b>
              {days[current.day]} · {current.start} – {current.end}
              {current.ref ? " · " + current.ref : ""}
            </b>
            {doc.preview && box && box[2] > box[0] && box[3] > box[1] && (
              <div className="cell-cut" style={{ width: "min(100%, 270px)" }}>
                {/* Local document previews never use the server image optimizer. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Original timetable cell"
                  src={doc.preview}
                  style={{
                    width: 100 / (box[2] - box[0]) + "%",
                    marginLeft: (-100 * box[0]) / (box[2] - box[0]) + "%",
                    marginTop: 0,
                    transform: "translateY(" + -100 * box[1] + "%)",
                    clipPath:
                      "inset(" +
                      [box[1], 1 - box[2], 1 - box[3], box[0]]
                        .map((x) => 100 * x + "%")
                        .join(" ") +
                      ")",
                  }}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    img.parentElement.style.aspectRatio = String(
                      (img.naturalWidth * (box[2] - box[0])) /
                        (img.naturalHeight * (box[3] - box[1])),
                    );
                  }}
                  key={current.id}
                />
              </div>
            )}
            <small>Original text · {current.raw || "No readable text"}</small>
            {current.rows.map((r, i) => (
              <div className="line" key={i}>
                <div>
                  {[r.name, r.code, r.type, r.batch, r.division]
                    .filter(Boolean)
                    .join(" · ")}
                  {r.review && <small>{r.review}</small>}
                </div>
                <button className="secondary" onClick={() => edit(r)}>
                  Edit class
                </button>
              </div>
            ))}
            <div className="actions">
              <button className="secondary" onClick={() => addCell(current)}>
                {current.rows.length ? "Add parallel class" : "Add class here"}
              </button>
              {!current.rows.length && (
                <>
                  <button className="plain" onClick={() => setStatus("free")}>
                    Mark free
                  </button>
                  <button className="plain" onClick={() => setStatus("break")}>
                    Mark break
                  </button>
                </>
              )}
              {uncertain.length > 0 && (
                <button
                  className="plain"
                  onClick={() =>
                    select(
                      uncertain.find((c) => c.id !== current.id)?.id ||
                        uncertain[0].id,
                    )
                  }
                >
                  Next unknown
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
