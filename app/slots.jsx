"use client";
import { useState } from "react";
import { slotRows } from "../lib/extraction/slots.mjs";
import { days } from "../lib/plan.mjs";

export default function Slots({ s, update }) {
  const [input, type] = useState(""),
    [name, rename] = useState("");
  const { rows, unknown } = slotRows(input);
  const existing = rows.find((r) => s.rows.some((t) => t.code === r.code));
  const valid = rows.length > 0 && !existing && !unknown.length && name.trim();
  return (
    <section className="block slots">
      <h3>Which slots did you register for?</h3>
      <p className="hint">
        Use this template for the Monday–Friday chart with A1 / L1 on Monday and
        L60 on Friday. Theory and lab times differ. Choose only your
        registered codes and check the times below.
      </p>
      <div className="pair">
        <label className="field">
          Slot codes
          <input
            value={input}
            maxLength={100}
            placeholder="A1 + TA1 or L31 + L32"
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <label className="field">
          Subject name
          <input
            value={name}
            maxLength={100}
            placeholder="e.g. Data Structures"
            onChange={(e) => rename(e.target.value)}
          />
        </label>
      </div>
      {rows.map((r) => (
        <div key={r.code + r.day} className="slot-row">
          <b>
            {r.code} · {r.type}
          </b>
          <span>
            {days[r.day]} · {r.start} – {r.end}
          </span>
        </div>
      ))}
      {unknown.length > 0 && (
        <small>Check these codes — {unknown.join(", ")}</small>
      )}
      {existing && <small>{existing.code} is already in your week.</small>}
      <button
        className="secondary"
        disabled={!valid}
        onClick={() => {
          update({
            rows: [
              ...s.rows,
              ...rows.map((r) => ({
                ...r,
                name: name.trim(),
                enabled: true,
                policy: "count",
                batch: "",
                minor: "",
                units: 1,
              })),
            ],
          });
          type("");
          rename("");
        }}
      >
        Add subject
      </button>
      {s.rows.length > 0 && (
        <p className="hint">
          Add the rest of your subjects, then plot your week. Each lab code
          counts once. You can edit times and attendance units on the next
          screen.
        </p>
      )}
    </section>
  );
}
