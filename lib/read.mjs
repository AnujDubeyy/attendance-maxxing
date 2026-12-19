import { readRuled } from "./extraction/slots.mjs";
import {
  entry,
  parseCell,
  legendOf,
  resolveSubjects,
  keyOf,
} from "./extraction/subjects.mjs";
export { entry } from "./extraction/subjects.mjs";
import { fromGrid, classify } from "./extraction/grid.mjs";
import { prepare, borders } from "./extraction/pixels.mjs";
import { days } from "./plan.mjs";
const week =
  /^(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i;
const dayOf = (s) =>
  days.findIndex(
    (d) =>
      d.slice(0, 3).toLowerCase() ===
      String(s).trim().slice(0, 3).toLowerCase(),
  );
const ranges =
  /\b(\d{1,2}(?:[:.]\s*\d\d)?\s*(?:[ap]\.?m\.?)?)\s*(?:to|[-–—])\s*(\d{1,2}(?:[:.]\s*\d\d)?\s*(?:[ap]\.?m\.?)?)(?!\d)/gi;
function clock(s) {
  const m = String(s)
    .trim()
    .replace(/\s/g, "")
    .match(/^(\d{1,2})(?:[:.](\d\d))?\s*([ap])?/i);
  if (!m || +m[1] > 23 || +m[2] > 59) return "";
  let h = +m[1];
  if (m[3]) h = (h % 12) + (/p/i.test(m[3]) ? 12 : 0);
  else if (h >= 1 && h <= 6) h += 12;
  return String(h).padStart(2, "0") + ":" + (m[2] || "00");
}
function matchTimes(s) {
  s = s
    .replace(/[−‐‑]/g, "-")
    .replace(
      /(?<=\d)\s*:\s*(?=\d)/g,
      (part) => ":" + " ".repeat(part.length - 1),
    );
  return [...s.matchAll(ranges)]
    .map((m) => ({
      start: clock(m[1]),
      end: clock(m[2]),
      idx: m.index,
      size: m[0].length,
    }))
    .filter((t) => t.start && t.end && t.start < t.end);
}
// Side-by-side alternatives can use separate time ranges in the same column.
function dualGrid(matrix, boxes) {
  const [theory, lab, ...body] = matrix;
  const weekdays = body.map((r) => dayOf(r[0]));
  if (
    !body.length ||
    weekdays.includes(-1) ||
    new Set(weekdays).size !== body.length
  )
    return;
  const rows = [],
    grid = [],
    slots = [];
  for (let col = 1; col < theory.length; col++) {
    const ranges = [theory[col], lab[col]].map(
      (value) => matchTimes(value || "")[0],
    );
    const heading = ranges.find(Boolean);
    if (!heading) continue;
    if (slots.some((t) => t.start === heading.start)) return;
    slots.push(heading);
    for (const [i, row] of body.entries()) {
      const day = weekdays[i],
        raw = row[col] || "",
        id = day + "@" + heading.start;
      const parts = raw.split("/").map((v) => v.trim());
      const cell = {
        id,
        day,
        raw,
        start: heading.start,
        end: heading.end,
        span: 1,
        status: "unknown",
      };
      grid.push(cell);
      if (["break", "free"].includes(classify(raw))) {
        cell.status = classify(raw);
        continue;
      }
      if (parts.length > 2 || (!boxes && parts.some((p) => !p))) continue;
      for (const [k, part] of parts.entries()) {
        const name = part || "Check label";
        const index =
          parts.length === 2
            ? k
            : !ranges[0] || (/^L(?:AB)?\d+$/i.test(name) && ranges[1])
              ? 1
              : 0;
        const t = ranges[index];
        if (!t) continue;
        const r = entry(day, t.start, t.end, name, index ? "Lab" : "Theory");
        rows.push({
          ...r,
          name,
          batch: "",
          cellId: id,
          slotCode: true,
          ...(boxes
            ? {
                review: "Verify code and time",
                region: boxes[i * (theory.length - 1) + col - 1]?.[k],
              }
            : {}),
        });
        cell.status = "class";
      }
    }
  }
  if (rows.length && rows.length <= 250)
    return { days: weekdays, slots, rows, grid };
}

function sheet(data, merges = new Map()) {
  const rows = data.map((r) =>
    r.map((c) =>
      c instanceof Date
        ? c.toISOString().slice(11, 16)
        : String(c ?? "").trim(),
    ),
  );
  const text = rows.map((r) => r.join(" ")).join("\n");
  for (let i = 0; i < rows.length; i++) {
    const header = rows[i].map((v) => v.toLowerCase());
    if (["subject", "day", "start", "end"].every((k) => header.includes(k))) {
      const out = [];
      for (const r of rows.slice(i + 1)) {
        const val = (k) => r[header.indexOf(k)] || "";
        const time = (k) => {
          const stamp = val(k);
          if (/^0?\.\d+$/.test(stamp)) {
            const mins = Math.round(+stamp * 1440);
            return (
              String(Math.floor(mins / 60)).padStart(2, "0") +
              ":" +
              String(mins % 60).padStart(2, "0")
            );
          }
          return clock(stamp);
        };
        if (dayOf(val("day")) !== -1 && val("subject")) {
          const item = entry(
            dayOf(val("day")),
            time("start"),
            time("end"),
            val("subject"),
            val("type"),
            val("batch"),
            val("minor"),
            val("units"),
          );
          out.push({ ...item, division: val("division"), code: val("code") });
        }
      }
      return { rows: resolveSubjects(out), text };
    }
    if (/theory/i.test(header[0]) && /lab/i.test(rows[i + 1]?.[0])) {
      const dual = dualGrid([
        rows[i],
        rows[i + 1],
        ...rows.slice(i + 2).filter((row) => week.test(row[0])),
      ]);
      if (dual) return { ...dual, text };
    }
    const vertical = header.filter((v) => week.test(v)).length >= 2;
    const heading = vertical
      ? (v) => week.test(v)
      : (v) => matchTimes(v).length;
    const indexes = header
      .map((v, j) => (heading(v) ? j : -1))
      .filter((j) => j !== -1);
    if (!indexes.length) continue;
    const side = vertical ? (v) => matchTimes(v).length : (v) => week.test(v);
    const others = rows
      .map((r, k) => (k > i && r.slice(0, indexes[0]).some(side) ? k : -1))
      .filter((k) => k !== -1);
    if (!others.length) continue;
    const left = others.map((k) => rows[k].slice(0, indexes[0]).find(side));
    const top = indexes.map((j) => header[j]);
    const days = (vertical ? top : left).map(dayOf);
    const slots = (vertical ? left : top).map((v) => matchTimes(v)[0]);
    const times = vertical ? others : indexes;
    const cells = [];
    for (const [di, day] of days.entries()) {
      for (let slot = 0; slot < slots.length;) {
        const y = vertical ? others[slot] : others[di],
          x = vertical ? indexes[di] : indexes[slot];
        const end = merges.get([y, x].join(","));
        const span = end
          ? Math.max(1, times.indexOf(end[vertical ? 0 : 1]) - slot + 1)
          : 1;
        cells.push({
          day,
          slot,
          span,
          raw: rows[y][x] || "",
          ref: "R" + (y + 1) + "C" + (x + 1),
        });
        slot += span;
      }
    }
    return {
      ...fromGrid({ days, slots, cells, aliases: legendOf(text) }),
      text,
    };
  }
  return { rows: [], text };
}
export const matrix = (data) => sheet(data).rows;
export const csv = (t) => parseCsv(t).rows;
function parseCsv(t) {
  const delim = t.includes("\t") ? "\t" : ",";
  const rows = [[""]];
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i],
      row = rows.at(-1);
    if (c === '"') {
      if (q && t[i + 1] === '"') {
        row[row.length - 1] += '"';
        i++;
      } else q = !q;
    } else if (!q && c === delim) row.push("");
    else if (!q && c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  return sheet(rows);
}
function linesOf(words, tight = false) {
  const lines = [];
  for (const w of words.slice().sort((a, b) => a.y - b.y)) {
    let last = lines.at(-1);
    if (
      !last ||
      w.y - last.y >
        Math.max(2, tight ? Math.min(w.h, last.words[0].h) * 0.47 : w.h * 0.65)
    ) {
      last = { y: w.y, words: [] };
      lines.push(last);
    }
    last.words.push(w);
  }
  return lines.map((l) => {
    l.words.sort((a, b) => a.x - b.x);
    l.text = l.words.map((w) => w.text).join(" ");
    return l;
  });
}
function expand(w) {
  const parts = w.text.split(/\s+/).filter(Boolean);
  let i = 0;
  return parts.map((t) => {
    const v = {
      ...w,
      text: t,
      x: w.x + (w.w * i) / w.text.length,
      w: (w.w * t.length) / w.text.length,
    };
    i += t.length + 1;
    return v;
  });
}
// Some timetable PDFs put the start, "to" and end on separate lines.
// Only pair horizontally aligned times above the first weekday.
function stackedTimes(lines, days) {
  if (days.length < 2) return [];
  const parts = lines
    .filter((l) => l.y < days[0].y)
    .map((l) =>
      l.words
        .filter((w) => /^\d{1,2}[:.]\d{2}$/i.test(w.text))
        .map((w) => ({ ...w, x: w.x + w.w / 2 })),
    )
    .filter((r) => r.length >= 2);
  for (let i = 1; i < parts.length; i++) {
    const starts = parts[i - 1],
      ends = parts[i];
    if (starts.length !== ends.length) continue;
    const slots = starts.map((a, j) => {
      const b = ends[j],
        start = clock(a.text),
        end = clock(b.text);
      if (
        !start ||
        !end ||
        end <= start ||
        Math.abs(a.x - b.x) > Math.max(a.w, b.w) * 0.65 ||
        b.y - a.y > 5 * Math.max(a.h, b.h)
      )
        return null;
      return { start, end, x: (a.x + b.x) / 2, y: b.y };
    });
    if (slots.every((t, j) => t && (!j || t.start >= slots[j - 1].end)))
      return slots;
  }
  return [];
}
export async function recoverLayout(result, retry) {
  const score = (r) =>
    r.rows.length * 2 +
    (r.days?.length || 0) +
    (r.slots?.length || 0) -
    (r.grid?.filter((c) => c.status === "unknown").length || 0) * 0.25;
  if (
    result?.rows.length &&
    !result.partial &&
    (!result.grid ||
      (result.rows.length >= result.days.length &&
        !result.grid.some((c) => c.status === "unknown")))
  )
    return result;
  try {
    const scan = await retry();
    if (
      result?.text &&
      (!scan.rows.length ||
        (result.rows.length && score(result) >= score(scan)))
    )
      return { ...result, retried: true };
    return { ...scan, retried: !!result };
  } catch {
    if (result) return { ...result, retryFailed: true };
    // Keep the preview available for manual entry or an opt-in vision retry.
    return { rows: [], text: "", method: "Local OCR", retryFailed: true };
  }
}

function intervals(anchors) {
  return anchors.map((v, i) => [
    (v + (anchors[i - 1] ?? 2 * v - anchors[1])) / 2,
    (v + (anchors[i + 1] ?? 2 * v - anchors[i - 1])) / 2,
  ]);
}
const cx = (w) => w.x + w.w / 2;
function weekday(text) {
  const s = text.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, "");
  if (week.test(s)) return dayOf(s);
  if (s.length < 6) return -1;
  const near = days.filter(
    (d) =>
      d.length === s.length &&
      [...s].filter((c, i) => d.toLowerCase()[i] !== c).length === 1,
  );
  return near.length === 1 ? days.indexOf(near[0]) : -1;
}
function timeAnchors(line) {
  let ix = 0;
  const parts = line.words.map((w) => {
    const i = ix;
    ix += w.text.length + 1;
    return { ...w, i };
  });
  return matchTimes(line.text).map((t) => {
    const matches = parts.filter(
      (p) => p.i < t.idx + t.size && p.i + p.text.length > t.idx,
    );
    const f = matches[0],
      b = matches.at(-1);
    return { ...t, x: (f.x + b.x + b.w) / 2, y: f.y, h: f.h };
  });
}
function gridWords(words, canvas, text) {
  const headings = words
    .map((w) => ({ ...w, day: weekday(w.text) }))
    .filter((w) => w.day >= 0);
  if (headings.length < 2 || headings.length > 150) return;
  const across = headings
    .map((w) =>
      headings.filter((v) => Math.abs(w.y - v.y) <= Math.max(w.h, v.h)),
    )
    .sort((a, b) => b.length - a.length)[0];
  const vertical = across.length >= 2;
  const dayWords = vertical
    ? across.sort((a, b) => cx(a) - cx(b))
    : headings.sort((a, b) => a.y - b.y);
  const ds = dayWords.map((w) => w.day);
  if (new Set(ds).size !== ds.length) return;
  const lanes = intervals(dayWords.map((w) => (vertical ? cx(w) : w.y)));
  let times;
  if (vertical) {
    const left = words.filter(
      (w) =>
        !/^[.():]$/.test(w.text) && cx(w) < lanes[0][0] && w.y > dayWords[0].y,
    );
    times = linesOf(left).flatMap(timeAnchors);
  } else {
    const top = linesOf(words.filter((w) => w.y < lanes[0][0]));
    times = top.map(timeAnchors).sort((a, b) => b.length - a.length)[0] || [];
    if (times.length < 2) times = stackedTimes(top, dayWords);
  }
  if (times.length < 2 || times.length > 32) return;
  const centers = times.map((t) => (vertical ? t.y : t.x));
  const periods = intervals(centers);
  const rules = canvas ? borders(canvas, vertical, lanes, centers) : [];
  const cells = [];
  for (const [lane, [a, b]] of lanes.entries()) {
    const inLane = words.filter((w) => {
      const l = vertical ? cx(w) : w.y;
      return l >= a && l < b;
    });
    let previous;
    for (const [slot, [u, v]] of periods.entries()) {
      const t0 = rules[slot - 1]?.marks[lane] ?? u,
        t1 = rules[slot]?.marks[lane] ?? v;
      const items = inLane.filter((w) => {
        const t = vertical ? w.y : cx(w);
        return t >= t0 && t < t1;
      });
      const raw = linesOf(items, true)
        .map((l) => l.text)
        .join("\n");
      const box = vertical ? [a, t0, b, t1] : [t0, a, t1, b];
      const edge = rules[slot - 1];
      if (
        edge?.ruled &&
        edge.marks[lane] == null &&
        times[slot - 1].end === times[slot].start &&
        classify(previous.raw) === "class" &&
        (!raw || classify(raw) === "class" || /^\d/.test(raw)) &&
        !/[-–—_]$/.test(raw) &&
        !/\d{3,}\s*$/.test(previous.raw)
      ) {
        previous.span++;
        previous.raw = (previous.raw + "\n" + raw).trim();
        previous.box[2] = box[2];
        previous.box[3] = box[3];
        previous.uncertain = true;
      } else {
        previous = {
          day: ds[lane],
          slot,
          span: 1,
          raw,
          box,
          uncertain:
            !week.test(dayWords[lane].text) ||
            items.some((w) => w.confidence < 50 && /[a-z]/i.test(w.text)),
        };
        cells.push(previous);
      }
    }
  }
  for (const c of cells) {
    if (!canvas) delete c.box;
    else
      c.box = c.box.map((v, i) =>
        Math.max(0, Math.min(1, v / (i % 2 ? canvas.height : canvas.width))),
      );
  }
  const slots = times.map(({ start, end }) => ({ start, end }));
  return fromGrid({ days: ds, slots, cells, aliases: legendOf(text) });
}
export function spatial(input, canvas) {
  const words = input.flatMap(expand);
  const lines = linesOf(words),
    text = lines.map((l) => l.text).join("\n");
  try {
    const layout = gridWords(words, canvas, text);
    if (layout) return { ...layout, text };
  } catch (e) {
    return { rows: [], text, warning: e.message };
  }
  const rows = [];
  for (const l of lines) {
    const t = matchTimes(l.text)[0];
    if (t && week.test(l.text)) {
      const raw = l.text.slice(t.idx + t.size).trim();
      for (const item of parseCell({ raw }))
        rows.push(entry(dayOf(l.text), t.start, t.end, item.name));
    }
  }
  return { rows: resolveSubjects(rows), text, partial: true };
}
const script = (name) =>
  new Promise((res, rej) => {
    const a = document.createElement("script");
    if (name.endsWith(".mjs")) a.type = "module";
    a.src = "/assets/" + name;
    a.onload = res;
    a.onerror = () => rej(Error("Could not load " + name));
    document.head.append(a);
  });
async function ocr(canvas, progress) {
  const image = prepare(canvas);
  if (!window.Tesseract) await script("tesseract.min.js");
  const base = location.origin + "/assets";
  const w = await window.Tesseract.createWorker("eng", 1, {
    workerPath: base + "/worker.min.js",
    workerBlobURL: false,
    langPath: base,
    corePath: base + "/tesseract-core-lstm.wasm.js",
    gzip: false,
    logger: (m) => {
      if (m.status === "recognizing text")
        progress("Reading text · " + Math.round(m.progress * 100) + "%");
    },
  });
  try {
    await w.setParameters({ tessedit_pageseg_mode: "6" });
    const { data } = await w.recognize(image, {}, { blocks: true, text: true });
    const words = (data.blocks || [])
      .flatMap((b) =>
        b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)),
      )
      .map(({ text, bbox: b, confidence }) => ({
        confidence,
        text,
        x: b.x0,
        y: (b.y1 + b.y0) / 2,
        w: b.x1 - b.x0,
        h: b.y1 - b.y0,
      }));
    const doc = spatial(words, canvas);
    if ((!doc.rows.length || doc.partial) && /theory|lab/i.test(data.text)) {
      const ruled = await readRuled(canvas, w);
      if (ruled) {
        const dual = dualGrid(ruled.matrix, ruled.boxes);
        if (dual) return { ...dual, text: data.text, method: "Local OCR" };
      }
    }
    // Check anomalous readings in isolation. A second independent crop must
    // agree exactly with a known name before replacing the first reading.
    const doubtful = doc.rows.filter(
      (r) =>
        r.suggestions || /[^\x00-\x7F]/.test(r.name) || /\w\)$/.test(r.name),
    );
    const known = doc.rows.filter((r) => !doubtful.includes(r));
    for (const row of doubtful.slice(0, 6)) {
      const cell = doc.grid?.find((c) => c.id === row.cellId);
      if (
        !cell?.box ||
        doc.rows.filter((r) => r.cellId === row.cellId).length !== 1
      )
        continue;
      try {
        const [x, y, x2, y2] = cell.box.map(
          (v, i) => v * (i % 2 ? canvas.height : canvas.width),
        );
        const part = document.createElement("canvas");
        part.width = x2 - x + 20;
        part.height = y2 - y + 20;
        const context = part.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, part.width, part.height);
        context.drawImage(canvas, x, y, x2 - x, y2 - y, 10, 10, x2 - x, y2 - y);
        const second = await w.recognize(part);
        const alternative = parseCell({ raw: second.data.text })[0];
        if (!alternative) continue;
        const matched = known.find(
          (r) =>
            r.type === row.type &&
            r.batch === row.batch &&
            r.minor === row.minor &&
            keyOf(r.name) === keyOf(alternative.name),
        );
        if (matched && matched.name !== row.name) {
          row.name = matched.name;
          delete row.suggestions;
          row.review = "Rechecked from the original cell";
        }
      } catch {
        break;
      }
    }
    return { ...doc, text: data.text, method: "Local OCR" };
  } finally {
    await w.terminate();
  }
}
export async function readFile(
  file,
  progress,
  pageNum = 1,
  renderOnly = false,
) {
  if (file.size > 20000000) throw Error("Please use a file under 20 MB.");
  if (/\.(csv|tsv|txt)$/i.test(file.name)) {
    const text = await file.text();
    return { ...parseCsv(text), text, method: "Spreadsheet" };
  }
  if (/\.xlsx$/i.test(file.name)) {
    const { workbook } = await import("./extraction/xlsx.mjs");
    const { rows, merges } = workbook(new Uint8Array(await file.arrayBuffer()));
    return { ...sheet(rows, merges), method: "Spreadsheet" };
  }
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  let result,
    pages = 1;
  if (/\.pdf$/i.test(file.name)) {
    if (!window.amPdf) await script("pdf-load.mjs");
    const pdf = window.amPdf;
    pdf.GlobalWorkerOptions.workerSrc = "/assets/pdf.worker.min.mjs";
    const doc = await pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
    }).promise;
    pages = doc.numPages;
    const page = await doc.getPage(pageNum);
    const scale = Math.min(3, 2500 / Math.max(...page.view.slice(2))),
      viewport = page.getViewport({ scale });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: ctx, viewport }).promise;
    const { items } = renderOnly
      ? { items: [] }
      : await page.getTextContent().catch(() => ({ items: [] }));
    const words = items
      .filter((i) => i.str?.trim())
      .map((i) => {
        const [, , , , x, y] = pdf.Util.transform(
          viewport.transform,
          i.transform,
        );
        return {
          text: i.str.trim(),
          x,
          y: y - (i.height * scale) / 2,
          w: i.width * scale,
          h: i.height * scale,
        };
      });
    if (words.length >= 4)
      result = { ...spatial(words, canvas), method: "PDF text" };
    await doc.destroy();
  } else {
    const im = await createImageBitmap(file),
      scale = Math.min(4, 3000 / Math.max(im.width, im.height));
    canvas.width = im.width * scale;
    canvas.height = im.height * scale;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
    im.close();
  }
  let preview = canvas.toDataURL("image/jpeg", 0.86);
  if (preview.length > 4000000) preview = canvas.toDataURL("image/jpeg", 0.66);
  if (renderOnly) return { preview, pages, rows: [] };
  result = await recoverLayout(result, () => {
    progress("Checking the page image for classes…");
    return ocr(canvas, progress);
  });
  return { ...result, preview, pages };
}
