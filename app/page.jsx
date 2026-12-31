"use client";
import { useEffect, useState, useRef, useEffectEvent } from "react";
import {
  Plus,
  X,
  Upload,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Trash2,
  Share2,
} from "lucide-react";
import { entry } from "../lib/extraction/subjects.mjs";
const readFile = async (...args) => (await import("../lib/read.mjs")).readFile(...args);
import {
  days,
  add,
  iso,
  dateAt,
  display,
  validateWeek,
  groups,
  plan,
  sessionKey,
  weekday,
} from "../lib/plan.mjs";
import { validTime } from "../lib/extraction/grid.mjs";
import { hidden, reviewGrid } from "../lib/choices.mjs";
import {
  localKey as key,
  draftKey,
  returnKey,
  snapshot,
} from "../lib/cloud.mjs";
import Link from "next/link";
import { ComingSoon, Logo, Roll, SiteFooter } from "./site";
import Select from "./select";
import { Wheel, Commute, Gauge, DateField } from "./controls";
import Review from "./review";
import Manual, { conflict, weekDays, breakRows } from "./manual";
import dynamic from "next/dynamic";
const ShareModal = dynamic(() => import("./share-modal"));
import { types } from "../lib/extraction/subjects.mjs";
import india from "../lib/india.json";

const cloudReady = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
function SavePrompt({ plan, busy, stored }) {
  const [dismissed, dismiss] = useState(false);
  const [error, fail] = useState("");
  function login() {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(snapshot(plan)));
      location.assign("/login?save=1");
    } catch {
      fail("Allow storage in this tab to continue.");
    }
  }
  if (stored)
    return (
      <div className="cloud-line" role="status">
        Saved to your account <a href="/login">Account</a>
      </div>
    );
  if (dismissed)
    return (
      <button className="plain" disabled={busy} onClick={login}>
        Save to account
      </button>
    );
  return (
    <section className="cloud-prompt">
      <div>
        <h3>Save your progress?</h3>
        <p>
          Log in to open your timetable, attendance and leave plan on another
          device.
        </p>
      </div>
      <div className="cloud-actions">
        <button className="primary" disabled={busy} onClick={login}>
          Save to account
        </button>
        <button className="plain" onClick={() => dismiss(true)}>
          Maybe later
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
const uniq = (a) => [...new Set(a.filter(Boolean))];

const fresh = (start) => ({
  rows: [],
  division: "",
  resolutions: {},
  targets: {},
  reviewed: false,
  batch: "",
  minor: "",
  target: 75,
  lab: 75,
  mode: "each",
  interval: 0,
  period: "cumulative",
  sat: "every",
  start,
  end: add(start, 111),
  style: "long",
  commute: 45,
  events: [],
  pins: {},
  history: {},
  region: "India",
  clubs: "",
  source: "",
  mid: false,
});
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
const active = (s) =>
  s.rows.filter(
    (r) =>
      r.enabled &&
      (!s.manual || weekDays(s).includes(r.day)) &&
      !hidden(r, s.choices) &&
      !r.skip &&
      (!r.division || r.division === s.division || s.division === "*") &&
      (!r.batch || r.batch === s.batch || s.batch === "*") &&
      (!r.minor || r.minor === s.minor || s.minor === "*"),
  );
const kinds = {
  holiday: "College closed",
  must: "Must attend",
  credit: "Event · attendance credited",
  absent: "Event · lectures missed",
};
const timeValue = (t) => (t || "").slice(0, 5);
const subjectKey = (r) =>
  JSON.stringify([
    r.name,
    r.type,
    r.batch,
    r.minor,
    r.division || "",
    r.region ? r.cellId : "",
  ]);
const steps = [
  "Documents",
  "Subjects",
  "Your week",
  "Rules",
  "Dates",
  "Breaks",
  "Your plan",
];
const seed = "2027-01-04";
function Brand({ onClick }) {
  return (
    <button
      className="home-logo"
      onClick={onClick}
      aria-label="Attendance Maxxing home"
    >
      <Logo />
    </button>
  );
}
function Star({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 60 60" aria-hidden="true">
      <path
        d="M30 0Q33 28 60 30Q33 32 30 60Q27 33 0 30Q27 27 30 0"
        fill="currentColor"
      />
    </svg>
  );
}
function Curve() {
  const [position, set] = useState(75);
  const n = Math.round(position);
  const range = useRef(null);
  const distance = Math.min(1, Math.abs(position - 75) / 18);
  const mood = distance * distance * (3 - 2 * distance);
  const corner = 54 + 16 * mood;
  const bend = 91 - 34 * mood;
  const x = (p) => 53 + p * 3.84,
    y = (p) => 278 - 203 * Math.exp(-0.5 * ((p - 75) / 11.5) ** 2);
  const line = Array.from(
    { length: 201 },
    (_, i) => (i ? "L" : "M") + x(i / 2).toFixed(1) + " " + y(i / 2).toFixed(1),
  ).join(" ");
  const drag = (e) => {
    // Map viewport coordinates through the paper rotation and SVG viewBox.
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    );
    const p = (point.x - x(0)) / (x(1) - x(0));
    set(Math.max(0, Math.min(100, Math.abs(p - 75) < 0.8 ? 75 : p)));
  };
  return (
    <div className="paper">
      <div className="tape" />
      <div className="holes" />
      <svg
        viewBox="0 0 490 360"
        className="curve"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.preventDefault();
          range.current.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          drag(e);
        }}
        onPointerMove={(e) => {
          if (e.isPrimary && e.currentTarget.hasPointerCapture(e.pointerId))
            drag(e);
        }}
        aria-label="A playful curve of peace against attendance, peaking at 75%"
        role="img"
      >
        <defs>
          <clipPath id="attendance-progress">
            <rect x={x(0)} y="0" width={x(position) - x(0)} height="278" />
          </clipPath>
          <pattern id="dots" width="5" height="5" patternUnits="userSpaceOnUse">
            <circle cx="2.5" cy="2.5" r="1" fill="#171912" opacity=".37" />
          </pattern>
        </defs>
        <path d={line + " V278 H53Z"} fill="#101111" opacity=".05" />
        <g clipPath="url(#attendance-progress)">
          <path d={line + " V278 H53Z"} fill="#a0f532" />
          <path d={line + " V278 H53Z"} fill="url(#dots)" />
        </g>
        <g
          fill="none"
          stroke="#101111"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={line} pathLength="1" className="ink" />
          <path d="M52 278 Q49 141 52 53 l-8 14 m8-14 8 14 M47 279 Q230 276 459 279 l-15 -8 m15 8 -15 8" />
          <path d="M341 78 L341 277" strokeWidth="2.3" strokeDasharray="6 6" />
          <path d="M228 99Q262 46 319 70l-17-15m17 15 -22 4" strokeWidth="3" />
          <path d="M329 45l-6-12m19 9 1-17m11 22 10-13" />
        </g>
        <g
          textAnchor="middle"
          fontFamily="Pen, cursive"
          fontSize="21"
          fill="#101111"
        >
          <text transform="translate(30,173) rotate(-90)">Peace</text>
          <text x="254" y="338">
            Attendance (%)
          </text>
          <text x="54" y="304">
            0
          </text>
          <text x="438" y="304">
            100
          </text>
          <ellipse
            cx="341"
            cy="301"
            rx="34"
            ry="18"
            fill="#a0f532"
            transform="rotate(-7 341 301)"
          />
          <text x="341" y="308" fontSize="24">
            75%
          </text>
          <g transform="rotate(-9 167 132)" fontSize="27">
            <text x="165" y="110">
              Maximum
            </text>
            <text x="165" y="138">
              peace
            </text>
            <path
              d="M110 145Q155 142 217 147"
              stroke="#111"
              strokeWidth="2"
              fill="none"
            />
          </g>
        </g>
        <circle
          cx={x(position)}
          cy={y(position)}
          r="11"
          fill="#fff"
          stroke="#111"
          strokeWidth="4"
        />
        <circle cx={x(position)} cy={y(position)} r="5" fill="#111" />
      </svg>
      <input
        ref={range}
        type="range"
        min="0"
        max="100"
        value={n}
        aria-label="Explore the attendance curve"
        onChange={(e) => set(+e.target.value)}
      />
      <div className="face">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r="47"
            fill="#a0f532"
            stroke="black"
            strokeWidth="4"
          />
          <g fill="#080808">
            <ellipse cx="36" cy="36" rx="5" ry="13" />
            <ellipse cx="63" cy="36" rx="5" ry="13" />
          </g>
          <path
            className="expression"
            d={`M${19 + 3 * mood} ${corner} C30 ${bend} 69 ${bend} ${81 - 3 * mood} ${corner}`}
            stroke="black"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </div>
      <span className="joke" aria-live="polite">
        {n === 75
          ? "THAT’S WHAT SHE SAID"
          : n +
            "% · " +
            (n < 60
              ? "HOD wants a word."
              : n < 75
                ? "A little to the right…"
                : n > 94
                  ? "Do you live here?"
                  : "A little to the left…")}
      </span>
    </div>
  );
}
function Wave() {
  return (
    <svg
      className="wave"
      viewBox="0 0 1440 64"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        fill="#a0f532"
        d="M0 26C260 107 428 -33 751 17S1160 -25 1440 30V64H0Z"
      />
      <path
        fill="#afff2c"
        d="M0 32C260 113 428 -27 751 23S1160 -19 1440 36V64H0Z"
      />
    </svg>
  );
}
function Hero({ go, saved, resume }) {
  return (
    <>
      <header className="top wrap" id="top">
        <Brand onClick={() => window.scrollTo(0, 0)} />
        <nav>
          <Link href="/how-it-works" className="guide-link">
            <Roll>How it works</Roll>
          </Link>
          {cloudReady && (
            <a className="cloud-link" href="/login">
              Log in
            </a>
          )}
          {saved && (
            <button className="outline" onClick={resume}>
              Resume plan
            </button>
          )}
        </nav>
      </header>
      <main className="hero wrap">
        <div className="copy">
          <div className="pre">
            We believe <Star />
          </div>
          <h1
            className="split-title"
            aria-label="College is fun until you keep hitting the right spot."
          >
            {[
              "College is",
              "fun until",
              "you keep",
              "hitting the",
              <em key="spot">right spot.</em>,
            ].map((line, i) => (
              <span key={i} style={{ "--line-index": i }}>
                <span>{line}</span>{" "}
              </span>
            ))}
          </h1>
          <p>
            Turn your timetable into a leave plan that keeps your attendance on
            target.
          </p>
          <div className="actions">
            <button className="primary" onClick={() => go(1)}>
              <Upload size={20} strokeWidth={2.7} />{" "}
              <Roll>Upload timetable</Roll>
            </button>
            <button className="plain" onClick={() => go(2)}>
              Enter manually
            </button>
          </div>
        </div>
        <Curve />
      </main>
      <Wave />
      <section className="mint" id="how">
        <div className="wrap explain">
          <h2>How it works</h2>
          <div className="trio">
            {[
              [
                "Pick your classes",
                "Upload your timetable. Check your batch, labs, minor and any projects that count.",
              ],
              [
                "Set your limits",
                "Choose how often attendance is checked, set your targets and confirm college holidays.",
              ],
              [
                "Find your break",
                "Pin a day off and see which other dates change to keep each subject on track.",
              ],
            ].map(([title, body]) => (
              <div key={title}>
                <Star />
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
          <div className="actions">
            <button className="primary dark" onClick={() => go(1)}>
              <Roll>Upload your timetable</Roll>
            </button>
            <Link className="plain" href="/how-it-works">
              See the full guide ↗
            </Link>
          </div>
        </div>
      </section>
      <ComingSoon />
      <SiteFooter onStart={go} />
    </>
  );
}
function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Options({ label, value, values, set }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="options">
        {Object.entries(values).map(([k, v]) => (
          <button
            key={k}
            aria-pressed={k === String(value)}
            onClick={() => set(k)}
          >
            {k === String(value) && <Check size={16} />}
            {v}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
function Edit({
  row,
  save,
  close,
  remove,
  manual,
  period,
  startBreak,
  saveBreak,
}) {
  const [r, set] = useState(row),
    dialog = useRef(null),
    [rename, apply] = useState(true);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const [rest, setRest] = useState(!!startBreak);
  const [repeat, setRepeat] = useState(
    period?.days || [0, 1, 2, 3, 4, ...(row.day >= 5 ? [row.day] : [])],
  );
  const checkDays = rest ? repeat : [r.day];
  const occupied = manual ? [...manual.rows, ...breakRows(manual, period)] : [];
  const collision =
    manual &&
    !r.skip &&
    checkDays
      .map((day) => conflict(occupied, { ...r, day }, row))
      .find(Boolean);
  const patch = (prop, v) => set({ ...r, [prop]: v });
  return (
    <dialog ref={dialog} onCancel={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (collision || r.end <= r.start) return;
          if (rest) {
            if (repeat.length)
              saveBreak({ days: repeat, start: r.start, end: r.end });
            return;
          }
          save(
            {
              ...r,
              name: r.name.trim(),
              review: undefined,
              suggestions: undefined,
              minor: r.minor.trim(),
              batch: r.batch.trim(),
            },
            rename,
          );
        }}
      >
        <div className="line">
          <h3>
            {remove ? "Edit " : "Add "}
            {rest ? "break" : "class"}
          </h3>
          <button
            type="button"
            className="icon"
            onClick={close}
            aria-label="Close"
          >
            <X />
          </button>
        </div>
        {manual && !remove && !startBreak && (
          <div className="week-tools" role="group" aria-label="Entry kind">
            <button
              type="button"
              aria-pressed={!rest}
              onClick={() => setRest(false)}
            >
              Class
            </button>
            <button
              type="button"
              aria-pressed={rest}
              onClick={() => setRest(true)}
            >
              Break
            </button>
          </div>
        )}
        {rest ? (
          <fieldset className="repeat-break">
            <legend>Repeat each week</legend>
            <div className="week-tools">
              {weekDays(manual).map((day) => (
                <button
                  type="button"
                  key={day}
                  aria-label={days[day]}
                  aria-pressed={repeat.includes(day)}
                  onClick={() =>
                    setRepeat(
                      repeat.includes(day)
                        ? repeat.filter((d) => d !== day)
                        : [...repeat, day],
                    )
                  }
                >
                  {days[day].slice(0, 3)}
                </button>
              ))}
            </div>
            <p className="hint">Breaks don’t count towards attendance.</p>
          </fieldset>
        ) : (
          <>
            <Field label={manual ? "Subject" : "Subject or activity"}>
              <input
                required
                value={r.name}
                maxLength="100"
                onChange={(e) => patch("name", e.target.value)}
              />
            </Field>
            {row.suggestions?.length > 0 && (
              <div className="actions">
                {row.suggestions.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className="plain"
                    onClick={() => patch("name", n)}
                  >
                    Use {n}
                  </button>
                ))}
              </div>
            )}
            {remove && r.name !== row.name && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={rename}
                  onChange={(e) => apply(e.target.checked)}
                />
                Rename matching “{row.name}” sessions of this type and group
              </label>
            )}
          </>
        )}
        <div className="pair">
          {!rest && (
            <>
              <Field label="Weekday">
                <Select
                  value={r.day}
                  options={
                    manual
                      ? Object.fromEntries(
                          weekDays(manual).map((i) => [i, days[i]]),
                        )
                      : { ...days }
                  }
                  onChange={(v) => patch("day", +v)}
                />
              </Field>
              <Field label="Type">
                <Select
                  value={r.type}
                  options={Object.fromEntries(
                    (manual ? ["Theory", "Lab"] : types).map((t) => [t, t]),
                  )}
                  onChange={(v) => patch("type", v)}
                />
              </Field>
            </>
          )}
          {["start", "end"].map((k) => (
            <Field key={k} label={k === "start" ? "Starts" : "Ends"}>
              <input
                type="time"
                required
                value={r[k]}
                onChange={(e) => patch(k, e.target.value)}
              />
            </Field>
          ))}
          {!manual && (
            <>
              {["batch", "minor"].map((k) => (
                <Field
                  key={k}
                  label={
                    k === "batch" ? "Batch, if specific" : "Minor, if specific"
                  }
                >
                  <input
                    value={r[k]}
                    maxLength="45"
                    onChange={(e) => patch(k, e.target.value)}
                  />
                </Field>
              ))}
              <Field label="Division, if specific">
                <input
                  value={r.division || ""}
                  maxLength="45"
                  onChange={(e) => patch("division", e.target.value)}
                />
              </Field>
            </>
          )}
          {!rest && (
            <>
              <Field label="Attendance units">
                <input
                  type="number"
                  required
                  min={1}
                  max={20}
                  value={r.units}
                  onChange={(e) => patch("units", e.target.value)}
                />
              </Field>
              <Field label="Attendance">
                <Select
                  value={r.policy}
                  options={{
                    count: "Count",
                    must: "Required",
                    ignore: "Optional",
                  }}
                  onChange={(v) => patch("policy", v)}
                />
              </Field>
            </>
          )}
        </div>
        {collision && (
          <p role="alert">
            Overlaps {collision.name} on {days[collision.day]} at{" "}
            {collision.start}. Choose another time.
          </p>
        )}
        {r.end <= r.start && (
          <p role="alert">End time must follow start time.</p>
        )}
        {remove && !rest && (
          <label className="check">
            <input
              type="checkbox"
              checked={!r.skip}
              onChange={(e) => patch("skip", !e.target.checked)}
            />
            Include this session in my week
          </label>
        )}
        <div className="line">
          {remove && (
            <button type="button" className="plain" onClick={remove}>
              <Trash2 size={16} /> Delete
            </button>
          )}
          <button
            disabled={
              !!collision ||
              r.end <= r.start ||
              (rest ? !repeat.length : !r.name.trim())
            }
            className="primary"
          >
            {rest ? "Save break" : "Save class"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
function Subjects({ s, update, edit, children }) {
  const visibleRows = s.manual
    ? s.rows.filter((r) => weekDays(s).includes(r.day))
    : s.rows;
  const entries = uniq(
      visibleRows.filter((r) => !hidden(r, s.choices)).map(subjectKey),
    ),
    divisions = uniq(s.rows.map((r) => r.division)),
    batches = uniq(s.rows.map((r) => r.batch)),
    minors = uniq(s.rows.map((r) => r.minor));
  const change = (name, v) =>
    update({
      rows: s.rows.map((r) => (subjectKey(r) === name ? { ...r, ...v } : r)),
    });
  return (
    <>
      {children}
      {divisions.length + batches.length + minors.length > 0 && (
        <details className="group-filters">
          <summary>Filter by division, batch or minor</summary>
          <div className="pair">
            {divisions.length > 0 && (
              <Field label="Which division are you in?">
                <Select
                  options={{
                    ...Object.fromEntries(divisions.map((d) => [d, d])),
                    "*": "Show all",
                  }}
                  value={s.division}
                  onChange={(division) => update({ division })}
                />
              </Field>
            )}
            {batches.length > 0 && (
              <Field label="Which batch are you in?">
                <Select
                  options={{
                    "": "Common classes only",
                    ...Object.fromEntries(batches.map((b) => [b, b])),
                    "*": "Show all",
                  }}
                  value={s.batch}
                  onChange={(batch) => update({ batch })}
                />
              </Field>
            )}
            {minors.length > 0 && (
              <Field label="Which minor do you take?">
                <Select
                  options={{
                    "": "No minor",
                    ...Object.fromEntries(minors.map((b) => [b, b])),
                    "*": "Show all",
                  }}
                  value={s.minor}
                  onChange={(minor) => update({ minor })}
                />
              </Field>
            )}
          </div>
        </details>
      )}
      {["Subjects & labs", "Projects & activities"].map((title, i) => {
        const list = entries.filter(
          (name) =>
            s.rows.some(
              (r) =>
                subjectKey(r) === name &&
                (!r.division ||
                  r.division === s.division ||
                  s.division === "*") &&
                (!r.batch || r.batch === s.batch || s.batch === "*") &&
                (!r.minor || r.minor === s.minor || s.minor === "*"),
            ) &&
            ["Project", "Activity"].includes(
              visibleRows.find((r) => subjectKey(r) === name).type,
            ) === !!i,
        );
        return list.length ? (
          <section key={i} className="block">
            <h3>{title}</h3>
            {i === 1 && (
              <p className="hint">
                Include mini projects? Choose Count for attendance, Required for
                compulsory sessions, or Optional to free the slot. Add
                individual review days under Dates.
              </p>
            )}
            {list.map((name) => {
              const r = visibleRows.find((r) => subjectKey(r) === name),
                rs = s.rows.filter((t) => subjectKey(t) === name),
                match = rs.some(
                  (t) =>
                    (!t.division ||
                      t.division === s.division ||
                      s.division === "*") &&
                    (!t.batch || t.batch === s.batch || s.batch === "*") &&
                    (!t.minor || t.minor === s.minor || s.minor === "*"),
                );
              return (
                <div className="item" key={name}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={r.enabled}
                      onChange={(e) =>
                        change(name, { enabled: e.target.checked })
                      }
                    />
                    <span>
                      {r.name}
                      <small>
                        {uniq([
                          r.name.toLowerCase().includes(r.type.toLowerCase())
                            ? ""
                            : r.type,
                          ...rs.map((t) => t.code),
                          r.division && "Div " + r.division,
                          ...rs.map((t) => t.batch),
                          ...rs.map((t) => (t.minor === t.name ? "" : t.minor)),
                        ]).join(" · ")}
                        {!match ? " · Outside your selection" : ""}
                      </small>
                    </span>
                  </label>
                  <Select
                    label={"Attendance for " + r.name}
                    value={r.policy}
                    onChange={(policy) => change(name, { policy })}
                    options={{
                      count: "Count",
                      must: "Required",
                      ignore: "Optional",
                    }}
                  />
                  <button
                    className="icon"
                    type="button"
                    aria-label={"Edit " + r.name}
                    title={"Edit " + r.name + " or rename matching sessions"}
                    onClick={() => edit(r)}
                  >
                    <Pencil size={17} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </section>
        ) : null;
      })}
      {visibleRows.some((r) => r.skip) && (
        <div className="block">
          <h3>Excluded sessions</h3>
          {visibleRows
            .filter((r) => r.skip)
            .map((r, i) => (
              <button key={i} className="plain" onClick={() => edit(r)}>
                {days[r.day]} · {r.start} {r.name}
              </button>
            ))}
        </div>
      )}
      <button className="secondary" onClick={() => edit(null)}>
        <Plus size={17} />
        Add a class
      </button>
    </>
  );
}
function Week({ s, update, edit, open }) {
  const rows = active(s);
  return (
    <>
      <Manual
        s={s}
        sessions={rows}
        update={update}
        edit={edit}
        create={(row) => open({ old: null, row })}
        onBreak={(period, row) => open({ period, startBreak: true, row })}
      />
      {weekDays(s).includes(5) && (
        <Field
          label={
            rows.some((r) => r.day === 5)
              ? "Saturday classes detected. When do they run?"
              : "Saturday schedule · add sessions above if needed"
          }
        >
          <Select
            value={s.sat}
            onChange={(sat) => update({ sat })}
            options={{
              every: "Follow the timetable",
              off: "All Saturdays off",
              24: "Second and fourth off",
            }}
          />
        </Field>
      )}
    </>
  );
}
function Rules({ s, update }) {
  const fields = uniq(active(s).flatMap((c) => groups(c, s)));
  const number = (k, label) => (
    <div className="target-control">
      <b>{label}</b>
      <Wheel
        label={label}
        value={s[k]}
        max={100}
        unit="%"
        change={(v) => update({ [k]: v })}
      />
    </div>
  );
  return (
    <>
      <Options
        label="How does your college count attendance?"
        value={s.mode}
        set={(mode) => update({ mode, history: {} })}
        values={{
          each: "Per subject & lab",
          theory: "Theory only",
          overall: "Overall",
          both: "Both",
        }}
      />
      <div className="pair">
        {number(
          "target",
          s.mode === "overall"
            ? "Overall target (%)"
            : s.mode === "both"
              ? "Theory & overall target (%)"
              : "Theory target (%)",
        )}
        {["each", "both"].includes(s.mode) && number("lab", "Lab target (%)")}
      </div>
      <p className="hint">
        Use the higher of your own target and the college minimum.{" "}
        {s.mode === "theory"
          ? "Labs will stay protected. Mark optional labs in Subjects."
          : "Required sessions are protected but ungraded. Optional sessions do not count."}
      </p>
      {s.mode !== "overall" && (
        <details className="block">
          <summary>Set individual subject and tutorial targets</summary>
          <div className="pair">
            {fields
              .filter((k) => k !== "Overall")
              .map((k) => (
                <Field key={k} label={k + " (%)"}>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Default"
                    value={s.targets?.[k] ?? ""}
                    onChange={(e) =>
                      update({ targets: { ...s.targets, [k]: e.target.value } })
                    }
                  />
                </Field>
              ))}
          </div>
        </details>
      )}
      <Options
        label="When is attendance checked?"
        values={{ 1: "Monthly", 2: "Every two months", 0: "Semester end" }}
        value={s.interval}
        set={(interval) => update({ interval })}
      />
      {+s.interval !== 0 && (
        <Options
          label="What happens after a check?"
          values={{ cumulative: "Carry totals forward", reset: "Start fresh" }}
          value={s.period}
          set={(period) => update({ period })}
        />
      )}
      <div className="pair">
        {["start", "end"].map((k) => (
          <DateField
            key={k}
            label={k === "start" ? "Plan from" : "Last teaching day"}
            value={s[k]}
            change={(v) => update({ [k]: v, pins: {} })}
          />
        ))}
      </div>
      <p className="hint">
        Checks use calendar months from the start month. For a semester in
        progress, start with the next unrecorded teaching day.
      </p>
      <label className="check toggle-check">
        <input
          type="checkbox"
          checked={s.mid}
          onChange={(e) => update({ mid: e.target.checked, history: {} })}
        />
        I already have attendance records
      </label>
      {s.mid && (
        <section className="block">
          <p>
            Enter totals before the plan starts, within the current counting
            period.
          </p>
          {fields.map((g) => (
            <div className="record" key={g}>
              <b>{g}</b>
              {["present", "held"].map((k) => (
                <Field key={k} label={k === "present" ? "Attended" : "Held"}>
                  <input
                    type="number"
                    min={0}
                    value={s.history[g]?.[k] ?? ""}
                    onChange={(e) =>
                      update({
                        history: {
                          ...s.history,
                          [g]: { ...s.history[g], [k]: e.target.value },
                        },
                      })
                    }
                  />
                </Field>
              ))}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
function Dates({ s, update }) {
  const [event, setEvent] = useState({
    from: s.start,
    to: s.start,
    name: "",
    kind: "holiday",
    until: "",
    keep: {},
  });
  const [club, setClub] = useState({
    name: "",
    from: s.start,
    to: s.start,
    credit: "credit",
    missed: 1,
  });
  const [extra, setExtra] = useState([]),
    [progress, setProgress] = useState("");
  const append = (e) => update({ events: [...s.events, e] });
  const suggestions = [
    ...extra,
    ...Object.entries(india[s.region]).map(([from, name]) => ({
      from,
      name,
      to: from,
      kind: "holiday",
    })),
  ].filter((e) => e.from >= s.start && e.from <= s.end);
  const week = active(s);
  const straddlers = (() => {
    const until = timeValue(event.until);
    if (event.kind !== "holiday" || !until || !validTime(until)) return [];
    const seen = new Map();
    for (let d = event.from; d <= event.to; d = add(d, 1)) {
      for (const r of week.filter(
        (row) =>
          +row.day === weekday(d) && row.start < until && row.end > until,
      )) {
        const key = sessionKey(r);
        if (!seen.has(key)) seen.set(key, r);
      }
    }
    return [...seen.values()];
  })();
  const setClosure = (next) => {
    const until = timeValue(next.until);
    const keep = { ...(next.keep || {}) };
    if (next.kind !== "holiday" || !until || !validTime(until)) {
      setEvent({ ...next, until: "", keep: {} });
      return;
    }
    const allowed = new Set();
    for (let d = next.from; d <= next.to; d = add(d, 1)) {
      for (const r of week.filter(
        (row) =>
          +row.day === weekday(d) && row.start < until && row.end > until,
      )) {
        const key = sessionKey(r);
        allowed.add(key);
        if (!Object.hasOwn(keep, key)) keep[key] = 0;
      }
    }
    for (const key of Object.keys(keep)) if (!allowed.has(key)) delete keep[key];
    setEvent({ ...next, until, keep });
  };
  const dateInputs = (e, set) => (
    <div className="pair">
      {["from", "to"].map((k) => (
        <DateField
          key={k}
          label={k === "from" ? "From" : "Through"}
          min={k === "from" ? s.start : e.from}
          max={s.end}
          value={e[k]}
          change={(v) =>
            set({
              ...e,
              [k]: v,
              ...(k === "from" && v > e.to ? { to: v } : {}),
            })
          }
        />
      ))}
    </div>
  );
  const valid = (e) =>
    e.from >= s.start &&
    e.from <= e.to &&
    e.to <= s.end &&
    (e.kind !== "holiday" || !e.until || validTime(timeValue(e.until)));
  async function calendar(f) {
    if (!f) return;
    setProgress("Reading calendar…");
    try {
      const { text, pages } = await readFile(f, setProgress);
      const found = [];
      for (const l of text.split("\n")) {
        const m = l.match(
          /\b(?:(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})|(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})|(\d{1,2})\s+([a-z]{3,9})[ ,]+(\d{4}))\b/i,
        );
        if (!m) continue;
        const mm =
          m[2] || m[5] || String(new Date(m[8] + " 1, 2027").getMonth() + 1);
        const from =
          (m[1] || m[6] || m[9]) +
          "-" +
          mm.padStart(2, "0") +
          "-" +
          (m[3] || m[4] || m[7]).padStart(2, "0");
        if (
          !isNaN(+dateAt(from)) &&
          iso(dateAt(from)) === from &&
          from >= s.start &&
          from <= s.end
        )
          found.push({
            from,
            to: from,
            kind: "holiday",
            name: l.replace(m[0], "").trim().slice(0, 80) || "Calendar date",
          });
      }
      setExtra(found);
      setProgress(
        found.length +
          " candidate dates in range. Tick only confirmed closures. Add ranges and exams separately." +
          (pages > 1 ? " Only page 1 was read." : ""),
      );
    } catch {
      setProgress("Could not read calendar. Add dates manually.");
    }
  }
  return (
    <>
      <h3>College holidays</h3>
      <p className="hint">
        Tick only dates your college closes. Verify festival dates with your
        college.
      </p>
      <div className="pair">
        <Field label="India · state or territory">
          <Select
            value={s.region}
            onChange={(region) => update({ region })}
            options={Object.fromEntries(Object.keys(india).map((k) => [k, k]))}
          />
        </Field>
        <Field label="Academic calendar (optional)">
          <input
            type="file"
            accept="image/*,.pdf,.csv,.txt"
            onChange={(e) => calendar(e.target.files[0])}
          />
        </Field>
      </div>
      {progress && <p role="status">{progress}</p>}
      <div className="suggestions">
        {!suggestions.length &&
          "No suggestions for this period. Add any closures below."}
        {suggestions.map((e, i) => {
          const checked = s.events.find(
            (ev) =>
              ev.name === e.name && ev.from === e.from && ev.kind === "holiday",
          );
          return (
            <label className="check" key={i}>
              <input
                type="checkbox"
                checked={!!checked}
                onChange={() =>
                  checked
                    ? update({
                        events: s.events.filter((ev) => ev !== checked),
                      })
                    : append(e)
                }
              />
              <span>
                <small>{display(e.from)}</small>
                {e.name}
              </span>
            </label>
          );
        })}
      </div>
      <section className="block">
        <h3>Add a closure or required day</h3>
        <div className="pair">
          <Field label="Name">
            <input
              placeholder="Vacation, project review…"
              value={event.name}
              onChange={(e) => setClosure({ ...event, name: e.target.value })}
            />
          </Field>
          <Field label="Treatment">
            <Select
              options={{ holiday: "College closed", must: "Must attend" }}
              value={event.kind}
              onChange={(kind) => setClosure({ ...event, kind })}
            />
          </Field>
        </div>
        {dateInputs(event, setClosure)}
        {event.kind === "holiday" && (
          <>
            <Field label="Teaching ends at (optional)">
              <input
                type="time"
                value={event.until || ""}
                onChange={(e) =>
                  setClosure({ ...event, until: e.target.value })
                }
              />
            </Field>
            <p className="hint">
              Leave blank for a full closed day. With a time, morning sessions
              stay in the totals; sessions after the cutoff are cancelled for
              that date only. The following week is unchanged.
            </p>
            {!!straddlers.length && (
              <div className="stack">
                <p className="hint">
                  These sessions cross the cutoff. Confirm how many attendance
                  units still count (default 0 — treat as cancelled).
                </p>
                {straddlers.map((r) => {
                  const key = sessionKey(r);
                  return (
                    <Field
                      key={key}
                      label={
                        r.name +
                        " · " +
                        r.start +
                        "–" +
                        r.end +
                        " · up to " +
                        r.units
                      }
                    >
                      <input
                        type="number"
                        min={0}
                        max={+r.units}
                        value={event.keep?.[key] ?? 0}
                        onChange={(e) => {
                          const n = Math.min(
                            +r.units,
                            Math.max(0, Math.floor(+e.target.value || 0)),
                          );
                          setClosure({
                            ...event,
                            keep: { ...event.keep, [key]: n },
                          });
                        }}
                      />
                    </Field>
                  );
                })}
              </div>
            )}
          </>
        )}
        <button
          className="secondary"
          disabled={!valid(event)}
          onClick={() => {
            const until = timeValue(event.until);
            const payload = {
              from: event.from,
              to: event.to,
              kind: event.kind,
              name: event.name.trim() || kinds[event.kind],
            };
            if (event.kind === "holiday" && until) {
              payload.until = until;
              if (Object.keys(event.keep || {}).length)
                payload.keep = { ...event.keep };
            }
            append(payload);
            setClosure({
              ...event,
              name: "",
              until: "",
              keep: {},
            });
          }}
        >
          <Plus size={16} />
          Add dates
        </button>
      </section>
      <Options
        label="Are you in a club, team or committee?"
        values={{ yes: "Yes", no: "No" }}
        value={s.clubs}
        set={(clubs) => update({ clubs })}
      />
      {s.clubs === "yes" && (
        <Options
          label="Any events this semester?"
          values={{ yes: "Yes", no: "None yet" }}
          value={s.hasEvents}
          set={(hasEvents) => update({ hasEvents })}
        />
      )}
      {s.clubs === "yes" && s.hasEvents === "yes" && (
        <section className="block">
          <Field label="Club and event">
            <input
              placeholder="IEEEEEEEEE · Random ahh Event"
              value={club.name}
              onChange={(e) => setClub({ ...club, name: e.target.value })}
            />
          </Field>
          <Options
            label="Does college give you attendance for it?"
            values={{ credit: "Yes, confirmed", absent: "No / pending" }}
            value={club.credit}
            set={(credit) => setClub({ ...club, credit })}
          />
          {club.credit === "absent" && (
            <Field label="How many consecutive days will you miss lectures?">
              <input
                type="number"
                min={1}
                max={365}
                value={club.missed}
                onChange={(e) => {
                  const missed = Math.floor(Math.max(1, +e.target.value));
                  setClub({
                    ...club,
                    missed,
                    to: add(club.from || s.start, Math.min(365, +missed) - 1),
                  });
                }}
              />
            </Field>
          )}
          {dateInputs(club, (v) =>
            setClub({
              ...v,
              missed:
                1 + Math.round((dateAt(v.to) - dateAt(v.from)) / 86400000),
            }),
          )}
          <p className="hint">
            Covers all scheduled lectures in the range. Add separate ranges for
            preparation days or non-consecutive absences. Holidays use no
            attendance.
          </p>
          <button
            className="secondary"
            disabled={!valid(club) || !club.name.trim()}
            onClick={() => {
              append({ ...club, kind: club.credit });
              setClub({ ...club, name: "" });
            }}
          >
            <Plus size={16} />
            Save event
          </button>
        </section>
      )}
      {!!s.events.length && (
        <section className="block">
          <h3>Saved dates</h3>
          {s.events.map((e, i) => (
            <div key={i} className="line item">
              <div>
                {e.name}
                <small>
                  {display(e.from)} – {display(e.to)} · {kinds[e.kind]}
                  {e.until ? " · ends " + e.until : ""}
                  {!valid(e) ? " · Check date range" : ""}
                </small>
              </div>
              <button
                className="icon"
                aria-label={"Remove " + e.name}
                onClick={() =>
                  update({ events: s.events.filter((_, k) => k !== i) })
                }
              >
                <X size={18} />
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
function Calendar({ s, result, update, go, busy }) {
  const { timeline, periods, failures, longest } = result;
  const [selected, set] = useState(
    () => timeline.find((d) => d.status === "Off")?.date || timeline[0].date,
  );
  const [shareOpen, setShareOpen] = useState(false);
  const d = timeline.find((d) => d.date === selected) || timeline[0],
    month = d.date.slice(0, 7),
    dates = timeline.filter((t) => t.date.startsWith(month));
  const off = timeline.filter((t) => ["Off", "Pinned"].includes(t.status));
  const pinned = off.filter((t) => t.status === "Pinned").length;
  const travel = (count) => {
    const mins = Math.round(count * 2 * s.commute);
    return [
      mins >= 60 ? Math.floor(mins / 60) + "h" : "",
      mins % 60 || !mins ? (mins % 60) + "m" : "",
    ]
      .filter(Boolean)
      .join(" ");
  };
  const months = uniq(timeline.map((t) => t.date.slice(0, 7)));
  const move = (i) => {
    const t = timeline.find((t) =>
      t.date.startsWith(months[months.indexOf(month) + i]),
    );
    if (t) set(t.date);
  };
  const w = periods[d.period];
  const pin = (val) => {
    const pins = { ...s.pins };
    if (val) pins[d.date] = val;
    else delete pins[d.date];
    update({ pins });
  };
  const downloadable = () => {
    const output = [
      "Date,Plan,Sessions",
      ...timeline.map((t) =>
        [
          t.date,
          t.status,
          t.rows
            .map((r) => r.start + " " + r.name.replace(/[\r\n"]/g, " "))
            .join(" / "),
        ]
          .map((v) => '"' + v + '"')
          .join(","),
      ),
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([output], { type: "text/csv" }));
    a.download = "attendance-plan.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <>
      {failures.length > 0 ? (
        <div className="error" role="alert">
          <strong>{failures[0]}.</strong>
          {failures.length > 1 && (
            <details>
              <summary>{failures.length - 1} more shortfalls</summary>
              {failures.slice(1).map((message, i) => (
                <div key={i}>{message}</div>
              ))}
            </details>
          )}
          <p>
            Lower a pinned leave day, raise a subject target, or credit an event
            under Dates if your college grants attendance for it.
          </p>
          <div className="actions">
            {pinned > 0 && (
              <button className="plain" onClick={() => set(off[0].date)}>
                Review pinned leave
              </button>
            )}
            <button className="plain" onClick={() => go(4)}>
              Check records
            </button>
            <button className="plain" onClick={() => go(5)}>
              Check event credit
            </button>
          </div>
        </div>
      ) : (
        <div className="score" aria-live="polite">
          <div>
            <strong>{off.length}</strong>
            <span className="score-label">Leave days</span>
            <small>
              {pinned} pinned · {off.length - pinned} suggested
            </small>
          </div>
          <div>
            <strong>{longest}</strong>
            <span className="score-label">Longest break</span>
            <small>Includes holidays and free days</small>
          </div>
          <div>
            <strong>{travel(off.length)}</strong>
            <span className="score-label">Travel saved</span>
            <small>
              {off.length} {off.length === 1 ? "day" : "days"} × {s.commute * 2}{" "}
              min round trip
            </small>
          </div>
        </div>
      )}
      <p className="hint">Pick a date to change your plan.</p>
      <div className="results">
        <div>
          <div className="line">
            <button
              className="icon"
              aria-label="Previous month"
              disabled={month === months[0]}
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </button>
            <h3>
              {dateAt(d.date).toLocaleString("en-GB", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </h3>
            <button
              className="icon"
              aria-label="Next month"
              disabled={month === months.at(-1)}
              onClick={() => move(1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="grid">
            {days.map((day) => (
              <b key={day}>{day.slice(0, 3)}</b>
            ))}
            {Array.from({ length: dates[0].dow }, (_, i) => (
              <span key={i} />
            ))}
            {dates.map((day) => (
              <button
                key={day.date}
                className={day.status}
                aria-pressed={day.date === d.date}
                aria-label={display(day.date) + " " + day.status}
                onClick={() => set(day.date)}
              >
                {+day.date.slice(-2)}
                <small>
                  {{
                    Off: "Leave",
                    Class: "Go",
                    Pinned: "Pin",
                    Going: "Go ✓",
                    Free: "Free",
                    Required: "Must",
                    Holiday: "Hol",
                    Credited: "Credit",
                  }[day.status] || day.status}
                </small>
              </button>
            ))}
          </div>
          <div className="hint">
            Leave = suggested · Pin = your choice · Go ✓ = locked
          </div>
        </div>
        <aside>
          <h3>
            {days[d.dow].slice(0, 3)}, {display(d.date)}
          </h3>
          <p>
            {
              {
                Off: "Suggested day off",
                Class: "Attend classes",
                Required: "Attendance required",
                Going: "Locked for attendance",
                Pinned: "Your pinned leave",
                Event: "Uncredited event",
                Credited: "Credited event",
                Holiday: "College holiday",
                Free: "No classes",
              }[d.status]
            }
          </p>
          {d.events.map((e, i) => (
            <div key={i}>{e}</div>
          ))}
          {d.rows.map((r, i) => (
            <div className="session" key={i}>
              {r.name}
              <small>
                {r.start} – {r.end} · {r.type}
              </small>
            </div>
          ))}
          {d.status === "Class" && d.tight.length > 0 && (
            <p className="hint">
              Taking this day as well would affect {d.tight.join(", ")}. Pin it
              to check for a swap.
            </p>
          )}
          {["Off", "Class", "Pinned", "Going"].includes(d.status) && (
            <div className="stack">
              <button
                className="primary"
                disabled={busy}
                onClick={() => pin(d.status === "Pinned" ? "" : "leave")}
              >
                {d.status === "Pinned" ? "Unpin leave" : "Take this day off"}
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => pin(d.status === "Going" ? "" : "go")}
              >
                {d.status === "Going" ? "Unlock attendance" : "I’ll attend"}
              </button>
            </div>
          )}
        </aside>
      </div>
      <section className="forecast">
        <h3>Forecast through {display(w.to)}</h3>
        <p className="hint">
          {s.period === "reset" && +s.interval
            ? "Counting from " + display(w.from)
            : "Cumulative"}{" "}
          · Assumes you attend every remaining class outside planned absences.
        </p>
        <div className="meters">
          {w.totals.map((t) => (
            <Gauge key={t.name} t={t} />
          ))}
        </div>
      </section>
      <div className="actions">
        <button className="secondary" onClick={() => go(3)}>
          <Pencil size={16} />
          Edit week
        </button>
        <button className="secondary" onClick={() => go(4)}>
          Edit rules
        </button>
        <button className="secondary" onClick={() => go(5)}>
          Edit dates
        </button>
        <button className="secondary" onClick={downloadable}>
          <Download size={18} />
          CSV
        </button>
        {Object.keys(s.pins).length > 0 && (
          <button className="plain" onClick={() => update({ pins: {} })}>
            Clear locks
          </button>
        )}
      </div>
      <section className="share-cta">
        <div>
          <h3>Share it with your friends</h3>
          <p className="hint">
            Turn your leave plan into a shareable card with your stats and
            planned off dates.
          </p>
        </div>
        <button className="primary" onClick={() => setShareOpen(true)}>
          <Share2 size={18} />
          Share leave plan
        </button>
      </section>
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        s={s}
        off={off}
        pinned={pinned}
        longest={longest}
        travelText={travel(off.length)}
        periodEnd={display(w.to)}
      />
    </>
  );
}
function check(step, s) {
  if (step === 2 && s.division === "?") return "Choose your division.";
  if (step === 2 && (s.batch === "?" || s.minor === "?"))
    return "Confirm your batch and minor before plotting your week.";
  if (step === 2 && !active(s).length)
    return "Select your subjects or add a class to continue.";
  if (step === 3)
    return validateWeek(
      active(s).filter((r) => r.day !== 5 || s.sat !== "off"),
    );
  if (step === 4) {
    if (!s.start || !s.end || s.start > s.end || s.end > add(s.start, 365))
      return "Choose a teaching period up to a year long.";
    if (
      [s.target, s.lab].some(
        (v) => v === "" || +v > 100 || +v < 0 || !Number.isInteger(+v),
      )
    )
      return "Use whole percentages from 0 through 100.";
    const names = uniq(active(s).flatMap((c) => groups(c, s)));
    if (!names.length)
      return "No counted subjects. Check your attendance settings or add a counted class.";
    if (
      Object.values(s.targets || {}).some(
        (v) => v !== "" && (!Number.isInteger(+v) || +v < 0 || +v > 100),
      )
    )
      return "Choose individual targets from 0 through 100.";
    if (s.mid)
      for (const g of names) {
        const h = s.history[g];
        if (
          !h ||
          !h.held ||
          !h.present ||
          +h.held < +h.present ||
          +h.present < 0 ||
          ![h.held, h.present].every((x) => Number.isInteger(+x))
        )
          return "Enter valid attendance totals for " + g + ".";
      }
  }
  if (
    step === 6 &&
    (!Number.isFinite(+s.commute) ||
      s.commute === "" ||
      s.commute < 0 ||
      s.commute > 600 ||
      !Number.isInteger(+s.commute))
  )
    return "Enter a one-way commute in whole minutes (0–600).";
}
export default function Page() {
  const [s, set] = useState(() => fresh(seed)),
    [step, setStep] = useState(0),
    [busy, status] = useState(""),
    [result, show] = useState(null),
    [error, warn] = useState(""),
    [source, preview] = useState(null),
    [providers, setProviders] = useState([]),
    [reader, setReader] = useState(""),
    [editor, open] = useState(null),
    [saved, save] = useState(null),
    [synced, setSynced] = useState(null);
  const fileRef = useRef(),
    token = useRef(0);
  const restoreAccount = useEffectEvent(() => {
    const params = new URLSearchParams(location.search);
    if (!params.has("resume")) {
      const entry = params.get("start");
      if (entry === "upload" || entry === "manual") {
        history.replaceState(null, "", "/");
        start(entry === "manual" ? 2 : 1);
      }
      return;
    }
    history.replaceState(null, "", "/");
    try {
      const restored = JSON.parse(sessionStorage.getItem(returnKey));
      if (!restored) return;
      const next = restored.plan;
      if (!Array.isArray(next?.rows) || !Array.isArray(next?.events))
        throw Error();
      sessionStorage.removeItem(returnKey);
      set(next);
      if (restored.saved) setSynced(next);
      go(6);
      run(next);
    } catch {
      go(1);
      warn(
        "Couldn’t restore this plan. Your previous browser copy is still available.",
      );
    }
  });
  useEffect(() => {
    fetch("/api/extract")
      .then((r) => r.json())
      .then(({ providers = [] }) => {
        setProviders(providers);
        setReader(providers.length ? "AI" : "Local");
      })
      .catch(() => setReader("Local"));
    const frame = requestAnimationFrame(() => {
      try {
        save(JSON.parse(localStorage.getItem(key)));
      } catch {}
      restoreAccount();
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (!error) return;
    const node = document.querySelector(".work .error[role='alert']");
    node?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [error]);
  function go(n) {
    if (n === 0) {
      token.current++;
      status("");
    }
    warn("");
    setStep(n);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function update(patch) {
    set((prev) => ({
      ...prev,
      ...patch,
      ...(prev.imported &&
      [
        "choices",
        "rows",
        "resolutions",
        "division",
        "batch",
        "minor",
        "sat",
      ].some((k) => k in patch)
        ? { reviewed: false }
        : {}),
    }));
    warn("");
  }
  async function run(next) {
    const id = ++token.current;
    status("Checking attendance…");
    warn("");
    const payload = {
      ...next,
      source: "",
      unresolved: unresolved.map((c) => c.id),
      rows: active(next).filter((r) => next.sat !== "off" || r.day !== 5),
      events: next.events.map((e) => ({ ...e, name: "" })),
    };
    try {
      let data;
      try {
        const r = await fetch("/api/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        data = await r.json();
      } catch {
        data = plan(payload);
      }
      if (id !== token.current) return;
      if (data.error) throw Error(data.error);
      for (const d of data.timeline)
        d.events = next.events
          .filter((e) => e.from <= d.date && e.to >= d.date)
          .map((e) => e.name);
      show(data);
      set(next);
      if (step !== 7) go(7);
      try {
        localStorage.setItem(key, JSON.stringify(next));
        save(next);
      } catch {
        warn(
          "Your browser could not save this plan. Download the CSV before leaving.",
        );
      }
    } catch (e) {
      warn(e.message);
    } finally {
      if (id === token.current) status("");
    }
  }
  function accept(doc, page) {
    if (doc.rows.length > 250) throw Error("Choose a smaller timetable.");
    const rows = doc.rows;
    preview({ ...doc, page });
    set({
      ...fresh(today()),
      imported: true,
      source: fileRef.current.name,
      rows,
      division: "*",
      batch: "*",
      minor: "*",
    });
    go(2);
  }
  function failedScan() {
    window.alert(
      "Couldn’t read that timetable clearly. Try a sharper photo or PDF, or ask an image tool to redraw a clean weekly grid and upload that instead.",
    );
  }
  async function load(file, page = 1) {
    if (!file || busy || !reader) return;
    const remote =
      reader !== "Local" && !/\.(csv|tsv|txt|xlsx)$/i.test(file.name);
    const id = ++token.current;
    status("Reading timetable…");
    warn("");
    try {
      let doc = await readFile(
        file,
        (v) => {
          if (id === token.current) status(v);
        },
        page,
        remote,
      );
      if (id !== token.current) return;
      if (remote) {
        if (doc.pages > 1 && !source?.pages) {
          fileRef.current = file;
          accept({ ...doc, page: null }, null);
          return;
        }
        const order = ["Groq", "Gemini"].filter((p) => providers.includes(p));
        if (!order.length) {
          warn("AI scan is unavailable. Choose Local OCR.");
          return;
        }
        const destination =
          order.length === 2
            ? "Groq first and Google Gemini if Groq fails"
            : order[0];
        if (
          !window.confirm(
            "Send the whole timetable page " +
              page +
              " to " +
              destination +
              "?",
          )
        )
          return;
        const blob = await (await fetch(doc.preview)).blob();
        for (const provider of order) {
          if (id !== token.current) return;
          status("Reading with " + provider + "…");
          let response, result;
          try {
            response = await fetch("/api/extract", {
              method: "POST",
              headers: {
                "Content-Type": "image/jpeg",
                "X-Timetable-Page": "1",
                "X-Vision-Provider": provider,
              },
              body: blob,
            });
            result = await response.json();
          } catch {
            continue;
          }
          if (id !== token.current) return;
          if (response.ok && result.rows?.length) {
            doc = { ...doc, ...result };
            break;
          }
          if (response.status >= 400 && response.status < 500) {
            warn(result.error || "Scan failed.");
            return;
          }
        }
      }
      if (id !== token.current) return;
      const sheet = /\.(csv|tsv|txt|xlsx)$/i.test(file.name);
      if (!doc.rows?.length && !sheet) {
        failedScan();
        if (!doc.grid?.length && !(doc.pages > 1)) return;
      }
      fileRef.current = file;
      accept(doc, page);
      if (!doc.rows.length && sheet)
        warn("No weekly classes found. Check the spreadsheet headings.");
    } catch {
      if (id !== token.current) return;
      if (file.size > 20000000) warn("Please use a file under 20 MB.");
      else if (/\.(csv|tsv|txt|xlsx)$/i.test(file.name))
        warn("Couldn’t read the spreadsheet.");
      else failedScan();
    } finally {
      if (id === token.current) status("");
    }
  }
  function edit(r, day = 0) {
    open({ old: r, row: r || entry(day, "09:00", "10:00", "") });
  }
  function start(n) {
    set({
      ...fresh(today()),
      manual: n === 2,
      division: "*",
      batch: "*",
      minor: "*",
    });
    preview(null);
    go(n);
  }
  const grid = reviewGrid(source, s.rows, active(s), s.resolutions);
  const unresolved =
    source?.grid?.filter(
      (c) =>
        ["class", "unknown"].includes(c.status) &&
        !s.resolutions?.[c.id] &&
        !s.rows.some((r) => r.cellId === c.id),
    ) || [];
  function next() {
    if (step === 2 && [s.batch, s.minor, s.division].includes("?")) {
      warn("Select your groups to see your timetable.");
      return;
    }
    if (step === 2 && grid.cells.some((c) => c.sessions.length > 1)) {
      warn("Pick the class you attend in each split cell, or skip that slot.");
      return;
    }
    if (step === 2 && unresolved.length) {
      warn("Review each unknown slot. Add a class or mark it free or a break.");
      return;
    }
    if (step === 3 && unresolved.length) {
      warn("Return to Subjects and resolve the removed class before planning.");
      return;
    }
    if (step === 3 && s.imported && !s.reviewed) {
      warn("Confirm the timetable and attendance units first.");
      return;
    }
    const msg = check(step, s);
    if (msg) {
      warn(msg);
      return;
    }
    if (step === 6) run(s);
    else go(step + 1);
  }
  const headings = [
    "",
    "Your timetable",
    s.manual ? "Build your week" : "Pick your classes",
    "Check your week",
    "Attendance rules",
    "Mark your dates",
    "Pick your breaks",
    "Your leave plan",
  ];
  const lower = [
    "",
    "",
    "Plot my week",
    "Confirm week",
    "Set dates",
    "Choose breaks",
    "Build my plan",
  ];
  if (!step)
    return (
      <Hero
        go={start}
        saved={saved}
        resume={() => {
          preview(null);
          set(saved);
          go(6);
          run(saved);
        }}
      />
    );
  return (
    <div className="workspace">
      <header className="top wrap">
        <Brand onClick={() => go(0)} />
        <nav>
          <button className="outline" onClick={() => go(0)}>
            Home
          </button>
        </nav>
      </header>
      <div className="desk">
        <main key={step} className="work" data-step={step}>
          <div className="track" role="navigation" aria-label="Planner steps">
            {steps.map((t, i) => (
              <button
                key={t}
                type="button"
                disabled={i + 1 >= step || !!busy}
                className={i + 1 <= step ? "lit" : ""}
                aria-label={`Step ${i + 1}: ${t}`}
                aria-current={i + 1 === step ? "step" : undefined}
                onClick={() => go(i + 1)}
              >
                <span className="track-full">{t}</span>
                <span className="track-short" aria-hidden="true">
                  {i + 1}
                </span>
              </button>
            ))}
          </div>
          <div className="line heading">
            <h2>{headings[step]}</h2>
            {s.source && step >= 2 && (
              <span className="filename">{s.source}</span>
            )}
          </div>
          {step === 1 && (
            <>
              <Field label="Timetable reader">
                <Select
                  label="Timetable reader"
                  disabled={!!busy || !reader}
                  value={reader}
                  onChange={setReader}
                  options={{
                    ...(reader ? {} : { "": "Checking readers…" }),
                    AI: {
                      label:
                        "AI scan" + (providers.length ? "" : " (unavailable)"),
                      disabled: !providers.length,
                    },
                    Local: "Local OCR",
                  }}
                />
              </Field>
              <label
                className="upload"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!busy) load(e.dataTransfer.files[0]);
                }}
              >
                <Upload size={36} />
                <b>Choose a file or drop it here</b>
                <span>PDF, JPG, PNG, WebP, CSV or XLSX · up to 20 MB</span>
                <input
                  disabled={!!busy || !reader}
                  type="file"
                  accept=".pdf,.csv,.xlsx,.tsv,image/*"
                  onChange={(e) => {
                    load(e.target.files[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              <p className="hint">
                Use a clear English timetable with weekday names and time
                ranges. Spreadsheets stay local.{" "}
                {reader === "Local"
                  ? "Images and PDFs are read in this browser. "
                  : "You’ll confirm before AI scans the selected page. "}
                Planning sends your reviewed schedule and rules to the
                calculation service.
              </p>
              <div className="examples">
                <span>Try a sample</span>
                <button
                  type="button"
                  className="plain"
                  disabled={!!busy || !reader}
                  onClick={async () => {
                    try {
                      const res = await fetch("/sample.csv");
                      if (!res.ok) throw Error();
                      const blob = await res.blob();
                      load(
                        new File([blob], "sample.csv", {
                          type: "text/csv",
                        }),
                      );
                    } catch {
                      warn("Couldn’t load the sample timetable.");
                    }
                  }}
                >
                  sample.csv
                </button>
                <a className="plain" href="/example.pdf" download>
                  example.pdf
                </a>
              </div>
              <div className="actions">
                <button
                  className="secondary"
                  disabled={!!busy}
                  onClick={() => start(2)}
                >
                  Enter manually
                </button>
              </div>
            </>
          )}
          {step === 2 && (
            <>
              {source?.pages > 1 && (
                <Field label="Timetable page">
                  <Select
                    label="Timetable page"
                    disabled={!!busy}
                    value={source.page ?? ""}
                    onChange={(v) => load(fileRef.current, +v)}
                    options={{
                      ...(source.page === null
                        ? {
                            "": {
                              label: "Choose a page to scan",
                              disabled: true,
                            },
                          }
                        : {}),
                      ...Object.fromEntries(
                        Array.from({ length: source.pages }, (_, i) => [
                          i + 1,
                          "Page " + (i + 1),
                        ]),
                      ),
                    }}
                  />
                </Field>
              )}

              <Subjects {...{ s, update, edit }}>
                {s.manual ? (
                  <Manual
                    {...{ s, update, edit }}
                    onBreak={(period, row) =>
                      open({ period, startBreak: true, row })
                    }
                    create={(row) => open({ old: null, row })}
                  />
                ) : (
                  grid.cells.length > 0 && (
                    <Review
                      doc={grid}
                      preview={source?.preview}
                      key={s.source + source?.page}
                      s={s}
                      update={update}
                      edit={edit}
                      rows={active(s)}
                      addCell={(c) =>
                        open({
                          old: null,
                          row: {
                            ...entry(c.day, c.start, c.end, ""),
                            cellId: c.id,
                          },
                        })
                      }
                    />
                  )
                )}
              </Subjects>
            </>
          )}
          {step === 3 && <Week {...{ s, update, edit, open }} />}
          {step === 3 && s.imported && (
            <label className="check">
              <input
                type="checkbox"
                checked={s.reviewed}
                onChange={(e) => update({ reviewed: e.target.checked })}
              />
              I’ve checked the days, subjects, batches, times and attendance
              units against my timetable.
            </label>
          )}
          {step === 4 && <Rules {...{ s, update }} />}
          {step === 5 && <Dates {...{ s, update }} />}
          {step === 6 && (
            <>
              <Options
                label="What kind of holidays do you like?"
                values={{
                  long: "Long breaks",
                  spread: "Spread them out",
                  weekends: "Extended weekends",
                  light: "Lightest class days",
                }}
                value={s.style}
                set={(style) => update({ style })}
              />
              <b>How long is your one-way commute?</b>
              <Commute
                value={s.commute}
                change={(commute) => update({ commute })}
              />
              <p className="hint">
                Building a plan replaces the one saved in this browser.
              </p>
            </>
          )}
          {step === 7 && result && (
            <Calendar
              {...{ s, result, go, busy }}
              update={(p) => run({ ...s, ...p })}
            />
          )}
          {step === 7 && result && cloudReady && (
            <SavePrompt plan={s} busy={!!busy} stored={s === synced} />
          )}
          {busy && <p role="status">{busy}</p>}
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <div className="line bottom">
            <button
              className="back-link"
              disabled={!!busy}
              onClick={() => go(step - 1)}
            >
              <ChevronLeft size={18} aria-hidden="true" /> Back
            </button>
            {step > 1 && step < 7 && (
              <button className="primary" disabled={!!busy} onClick={next}>
                {lower[step]}
              </button>
            )}
            {step === 7 && (
              <button
                className="plain"
                onClick={() => {
                  if (window.confirm("Remove this plan from this browser?")) {
                    try {
                      localStorage.removeItem(key);
                    } catch {}
                    save(null);
                    start(0);
                  }
                }}
              >
                Forget on this device
              </button>
            )}
          </div>
          {editor && (
            <Edit
              manual={s.manual ? s : null}
              startBreak={editor.startBreak}
              period={editor.period}
              saveBreak={(b) => {
                update({
                  breaks: [
                    ...(s.breaks || []).filter((x) => x !== editor.period),
                    b,
                  ],
                });
                open(null);
              }}
              row={editor.row}
              close={() => open(null)}
              remove={
                editor.period
                  ? () => {
                      update({
                        breaks: s.breaks.filter((b) => b !== editor.period),
                      });
                      open(null);
                    }
                  : editor.old
                    ? () => {
                        update({
                          rows: s.rows.filter((r) => r !== editor.old),
                        });
                        open(null);
                      }
                    : null
              }
              save={(r, rename) => {
                update({
                  rows: editor.old
                    ? s.rows.map((t) =>
                        t === editor.old
                          ? r
                          : rename && subjectKey(t) === subjectKey(editor.old)
                            ? { ...t, name: r.name }
                            : t,
                      )
                    : [...s.rows, r],
                  ...(r.division && !s.division ? { division: "*" } : {}),
                  ...(r.cellId
                    ? { resolutions: { ...s.resolutions, [r.cellId]: null } }
                    : {}),
                  ...(r.batch && !s.batch ? { batch: "*" } : {}),
                  ...(r.minor && !s.minor ? { minor: "*" } : {}),
                });
                open(null);
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
