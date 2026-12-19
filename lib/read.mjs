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
export function entry(
  day,
  start,
  end,
  raw,
  type = "",
  batch = "",
  minor = "",
  units = 1,
) {
  const name = String(raw || "")
    .replace(/\s+/g, " ")
    .trim();
  const kind = String(type || "") + " " + name;
  type = /minor/i.test(kind)
    ? "Minor"
    : /project|review/i.test(kind)
      ? "Project"
      : /lab\b|practical/i.test(kind)
        ? "Lab"
        : /sport|mentor|library|seminar|expert talk|activity|placement/i.test(
              kind,
            )
          ? "Activity"
          : /elective|honour/i.test(kind)
            ? "Elective"
            : "Theory";
  const group = name.match(
    /\b(?:batch\s*[: -]?\s*([a-z0-9]+)|([a-z]{1,2}\d{1,2}))\b/i,
  );
  batch = String(batch || group?.[1] || group?.[2] || "").toUpperCase();
  const cleaned =
    name
      .replace(/\(?\bbatch\s*[: -]?\s*[a-z0-9]+\b\)?/i, "")
      .replace(/\(?\b[a-z]{1,2}\d{1,2}\b\)?/i, "")
      .replace(/^[\s:|-]+|[\s:|-]+$/g, "") || name;
  return {
    day,
    start,
    end,
    name: cleaned,
    type,
    batch,
    minor: String(minor || (type === "Minor" ? cleaned : "")),
    policy: ["Activity", "Project"].includes(type) ? "must" : "count",
    units: +units || 1,
    enabled: true,
  };
}
function cell(day, t, text) {
  if (!t || day < 0) return [];
  return String(text || "")
    .split(/\n|[;|]|\s*\/\s*|\s+(?=[A-Z]\d\s*[:\-])/)
    .map((v) => v.trim())
    .filter(
      (v) =>
        /[a-z]/i.test(v) && !/\b(lunch|recess|break|free|interval)\b/i.test(v),
    )
    .map((v) => entry(day, t.start, t.end, v));
}
export function matrix(data) {
  const rows = data.map((r) =>
    r.map((c) =>
      c instanceof Date
        ? c.toISOString().slice(11, 16)
        : String(c ?? "").trim(),
    ),
  );
  const results = [];
  for (let i = 0; i < rows.length; i++) {
    const head = rows[i].map((v) => v.toLowerCase());
    if (
      head.includes("subject") &&
      head.includes("day") &&
      head.includes("start")
    ) {
      for (const r of rows.slice(i + 1)) {
        const val = (k) => r[head.indexOf(k)] || "";
        if (dayOf(val("day")) !== -1 && val("subject"))
          results.push(
            entry(
              dayOf(val("day")),
              clock(val("start")),
              clock(val("end")),
              val("subject"),
              val("type"),
              val("batch"),
              val("minor"),
              val("units"),
            ),
          );
      }
      return results;
    }
    const headers = head.map((v) => matchTimes(v)[0]);
    if (
      headers.filter(Boolean).length &&
      rows.slice(i + 1).some((r) => week.test(r[0]))
    ) {
      for (const r of rows.slice(i + 1))
        if (week.test(r[0]))
          r.forEach((v, j) =>
            results.push(...cell(dayOf(r[0]), headers[j], v)),
          );
      return results;
    }
    if (head.filter((v) => week.test(v)).length >= 2) {
      for (const r of rows.slice(i + 1))
        r.forEach((v, j) =>
          results.push(...cell(dayOf(head[j]), matchTimes(r[0])[0], v)),
        );
      return results;
    }
  }
  return results;
}
export function csv(t) {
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
  return matrix(rows);
}
function linesOf(words) {
  const lines = [];
  for (const w of words.slice().sort((a, b) => a.y - b.y)) {
    let last = lines.at(-1);
    if (!last || w.y - last.y > Math.max(2, w.h * 0.65)) {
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
  if (result?.rows.length) return result;
  try {
    const scan = await retry();
    if (!scan.rows.length && result?.text) return { ...result, retried: true };
    return { ...scan, retried: !!result };
  } catch (err) {
    if (result) return { ...result, retryFailed: true };
    throw err;
  }
}

export function spatial(input) {
  const words = input.flatMap(expand);
  const lines = linesOf(words),
    text = lines.map((l) => l.text).join("\n");
  const dayWords = words
    .filter((w) => week.test(w.text))
    .sort((a, b) => a.y - b.y);
  let header =
    lines
      .map((l) => {
        const times = matchTimes(l.text);
        let ix = 0;
        const parts = l.words.map((w) => {
          const p = ix;
          ix += w.text.length + 1;
          return { ...w, i: p };
        });
        return times.map((t) => {
          const matches = parts.filter(
            (p) => p.i >= t.idx && p.i < t.idx + t.size,
          );
          const f = matches[0],
            b = matches.at(-1);
          return { ...t, x: f ? (f.x + b.x + b.w) / 2 : 0, y: l.y };
        });
      })
      .sort((a, b) => b.length - a.length)[0] || [];
  if (header.length < 2) header = stackedTimes(lines, dayWords);
  const rows = [];
  function nearest(arr, v, key) {
    return arr.reduce((a, b) =>
      Math.abs(a[key] - v) < Math.abs(b[key] - v) ? a : b,
    );
  }
  if (dayWords.length >= 2 && header.length >= 2) {
    const cols = header.sort((a, b) => a.x - b.x);
    const last = dayWords.at(-1);
    const height = (last.y - dayWords[0].y) / (dayWords.length - 1);
    const cells = new Map();
    for (const word of words) {
      if (
        word.y <= header[0].y + word.h * 0.65 ||
        word.y > last.y + height * 0.55 ||
        word.x < cols[0].x - (cols[1].x - cols[0].x) * 0.58 ||
        week.test(word.text)
      )
        continue;
      const day = nearest(dayWords, word.y, "y"),
        t = nearest(cols, word.x + word.w / 2, "x");
      const key = day.text + t.start;
      if (!cells.has(key))
        cells.set(key, { day: dayOf(day.text), t, items: [] });
      cells.get(key).items.push(word);
    }
    for (const { day, t, items } of cells.values()) {
      const ls = linesOf(items).map((l) => l.text);
      const batches = ls.filter((v) => /\b[A-Z]{1,2}\d\b/.test(v));
      rows.push(...cell(day, t, batches.length >= 2 ? ls.join("\n") : ls[0]));
    }
  } else if (
    dayWords.length >= 2 &&
    Math.max(...dayWords.map((d) => d.y)) - dayWords[0].y < dayWords[0].h * 2
  ) {
    const cols = dayWords
      .sort((a, b) => a.x - b.x)
      .map((w) => ({ ...w, x: w.x + w.w / 2 }));
    for (const l of lines) {
      const t = matchTimes(l.text)[0];
      if (!t) continue;
      for (const c of cols)
        rows.push(
          ...cell(
            dayOf(c.text),
            t,
            l.words
              .filter(
                (w) =>
                  w.x >= cols[0].x - (cols[1].x - cols[0].x) * 0.5 &&
                  nearest(cols, w.x + w.w / 2, "x") === c,
              )
              .map((w) => w.text)
              .join(" "),
          ),
        );
    }
  } else
    for (const l of lines) {
      const t = matchTimes(l.text)[0];
      if (t && week.test(l.text))
        rows.push(...cell(dayOf(l.text), t, l.text.slice(t.idx + t.size)));
    }
  return { rows, text };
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
  // Remove long ruled lines before OCR while keeping original pixels in the review preview.
  const ctx = canvas.getContext("2d"),
    { width: W, height: H } = canvas,
    frame = ctx.getImageData(0, 0, W, H);
  const rows = new Uint32Array(H),
    cols = new Uint32Array(W);
  for (let i = 0; i < W * H; i++)
    if (frame.data[4 * i] < 170) {
      rows[Math.floor(i / W)]++;
      cols[i % W]++;
    }
  for (let i = 0; i < W * H; i++)
    if (rows[Math.floor(i / W)] > W * 0.43 || cols[i % W] > H * 0.42)
      frame.data.fill(255, i * 4, i * 4 + 3);
  ctx.putImageData(frame, 0, 0);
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
    const { data } = await w.recognize(
      canvas,
      {},
      { blocks: true, text: true },
    );
    const words = (data.blocks || [])
      .flatMap((b) =>
        b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)),
      )
      .map(({ text, bbox: b }) => ({
        text,
        x: b.x0,
        y: (b.y1 + b.y0) / 2,
        w: b.x1 - b.x0,
        h: b.y1 - b.y0,
      }));
    return { ...spatial(words), text: data.text };
  } finally {
    await w.terminate();
  }
}
export async function readFile(file, progress, pageNum = 1) {
  if (file.size > 20000000) throw Error("Please use a file under 20 MB.");
  if (/\.(csv|tsv|txt)$/i.test(file.name)) {
    const text = await file.text();
    return { rows: csv(text), text };
  }
  if (/\.xlsx$/i.test(file.name)) {
    if (!window.readXlsxFile) await script("read-excel-file.min.js");
    const data = await window.readXlsxFile(file);
    return {
      rows: matrix(data),
      text: data.map((r) => r.join(" ")).join("\n"),
    };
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
    const { items } = await page.getTextContent();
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
    if (words.length >= 4) result = spatial(words);
    await doc.destroy();
  } else {
    const im = await createImageBitmap(file),
      scale = Math.min(3, 2400 / Math.max(im.width, im.height));
    canvas.width = im.width * scale;
    canvas.height = im.height * scale;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
    im.close();
  }
  const preview = canvas.toDataURL("image/jpeg", 0.86);
  result = await recoverLayout(result, () => {
    progress("Checking the page image for classes…");
    return ocr(canvas, progress);
  });
  return { ...result, preview, pages };
}
