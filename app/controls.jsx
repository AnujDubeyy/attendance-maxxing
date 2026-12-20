"use client";
import { useRef, useEffect } from "react";
import { CalendarDays, ChevronUp, ChevronDown, X } from "lucide-react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";

export function DateField({ label, value, min, max, change }) {
  const dialog = useRef(null);
  const local = (v) => new Date(v + "T12:00:00");
  const selected = local(value);
  return (
    <div className="field">
      <span>{label}</span>
      <button
        className="pick-date"
        aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}
      >
        <CalendarDays size={19} />
        {selected.toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
      </button>
      <dialog
        ref={dialog}
        className="date-dialog"
        aria-label={label}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <div className="line">
            <b>{label}</b>
            <button
              className="icon"
              aria-label="Close calendar"
              onClick={() => dialog.current.close()}
            >
              <X />
            </button>
          </div>
          <DayPicker
            key={value}
            mode="single"
            required
            weekStartsOn={1}
            defaultMonth={selected}
            selected={selected}
            startMonth={min ? local(min) : undefined}
            endMonth={max ? local(max) : undefined}
            disabled={[
              ...(min ? [{ before: local(min) }] : []),
              ...(max ? [{ after: local(max) }] : []),
            ]}
            onSelect={(d) => {
              dialog.current.close();
              change(
                [
                  d.getFullYear(),
                  String(d.getMonth() + 1).padStart(2, "0"),
                  String(d.getDate()).padStart(2, "0"),
                ].join("-"),
              );
            }}
          />
        </div>
      </dialog>
    </div>
  );
}
export function Wheel({ label, value, max, change, unit = "" }) {
  const node = useRef(null),
    drag = useRef(null);
  const n = Number(value);
  const adjust = (next) => change(Math.min(max, Math.max(0, next)));
  useEffect(() => {
    const el = node.current;
    function scroll(e) {
      if (!el.contains(document.activeElement)) return;
      e.preventDefault();
      adjust(n + Math.sign(e.deltaY));
    }
    el.addEventListener("wheel", scroll, { passive: false });
    return () => el.removeEventListener("wheel", scroll);
  });
  return (
    <div
      className="dial"
      ref={node}
      onPointerDown={(e) => {
        if (e.isPrimary && e.button === 0) {
          drag.current = { y: e.clientY, n };
        }
      }}
      onPointerMove={(e) => {
        const g = drag.current;
        if (!g || !e.isPrimary || !e.buttons) return;
        const step = Math.round((g.y - e.clientY) / 15);
        if (!step && !g.moved) return;
        if (!g.moved) {
          e.currentTarget.setPointerCapture(e.pointerId);
          g.moved = true;
        }
        adjust(g.n + step);
      }}
      onPointerCancel={() => (drag.current = null)}
      onPointerUp={() => (drag.current = null)}
    >
      <button
        aria-label={"Increase " + label}
        disabled={n >= max}
        onClick={() => adjust(n + 1)}
      >
        <ChevronUp size={16} />
        {n < max ? n + 1 : "–"}
      </button>
      <div>
        <input
          aria-label={label}
          type="number"
          inputMode="numeric"
          min="0"
          max={max}
          value={value}
          onFocus={(e) => e.target.select()}
          onChange={(e) =>
            e.target.value === ""
              ? change("")
              : adjust(Math.round(+e.target.value))
          }
          onBlur={() => {
            if (value === "") change(0);
          }}
        />
        <span>{unit}</span>
      </div>
      <button
        aria-label={"Decrease " + label}
        disabled={n <= 0}
        onClick={() => adjust(n - 1)}
      >
        <ChevronDown size={16} />
        {n > 0 ? n - 1 : "–"}
      </button>
    </div>
  );
}
export function Commute({ value, change }) {
  const hours = Math.floor(value / 60),
    minutes = value % 60;
  return (
    <div className="duration">
      <Wheel
        label="Hours"
        unit="hr"
        value={hours}
        max={10}
        change={(h) => change(Math.min(600, h * 60 + minutes))}
      />
      <Wheel
        label="Minutes"
        unit="min"
        value={minutes}
        max={hours === 10 ? 0 : 59}
        change={(m) => change(hours * 60 + Number(m))}
      />
    </div>
  );
}
export function Gauge({ t }) {
  const attended = t.total - t.missed,
    pct = (100 * attended) / t.total;
  return (
    <article className="meter" data-low={pct < t.target}>
      <div>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="43" />
          <circle
            cx="50"
            cy="50"
            r="43"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 - pct}
          />
          <path
            d="M50 1V13"
            transform={"rotate(" + 3.6 * t.target + " 50 50)"}
          />
        </svg>
        <strong>{+pct.toFixed(1)}%</strong>
      </div>
      <b>{t.name}</b>
      <small>
        {attended}/{t.total} attended · Target {t.target}%
      </small>
    </article>
  );
}
