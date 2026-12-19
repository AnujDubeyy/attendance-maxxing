// Detect ruled grids by their continuous edges. No stored course codes,
// weekday order or bell times are used.
function lines(n, count, minimum) {
  const out = [];
  for (let i = 0; i < n;) {
    if (count(i) < minimum) {
      i++;
      continue;
    }
    const start = i++;
    while (i < n && count(i) >= minimum) i++;
    out.push(Math.floor((i + start) / 2));
  }
  return out;
}
export async function readRuled(canvas, worker) {
  const { width: w, height: h } = canvas;
  const data = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  const ink = (x, y) => data[(y * w + x) * 4 + 1] < 176;
  const ys = lines(
    h,
    (y) => {
      let n = 0;
      for (let x = 0; x < w; x++) if (ink(x, y)) n++;
      return n;
    },
    w * 0.74,
  );
  // Find two heading rows with separate clocks followed by shorter day rows.
  const first = ys.findIndex((y, i) => {
    const a = ys[i + 1] - y,
      b = ys[i + 2] - ys[i + 1],
      c = ys[i + 3] - ys[i + 2];
    return a > 15 && b > a * 0.7 && b < a * 1.4 && c > 10 && c < b * 0.85;
  });
  if (first < 0) return;
  const y = ys.slice(first, first + 10);
  const step = y[3] - y[2];
  for (let i = 4; i < y.length; i++)
    if (Math.abs(y[i] - y[i - 1] - step) > step * 0.2) {
      y.splice(i);
      break;
    }
  const xs = lines(
    w,
    (x) => {
      let n = 0;
      for (let j = y[0]; j < y.at(-1); j++) if (ink(x, j)) n++;
      return n;
    },
    (y.at(-1) - y[0]) * 0.6,
  );
  if (xs.length < 4 || xs.length > 35) return;
  const left = Math.max(0, xs[0] - (xs[1] - xs[0]));
  if (xs[0] > step) xs.unshift(left);
  else if (xs[1] - xs[0] > step * 2.5)
    xs[0] = Math.max(0, xs[1] - (xs[2] - xs[1]));
  const widths = xs
    .slice(1)
    .map((x, i) => x - xs[i])
    .sort((a, b) => a - b);
  const typical = widths[Math.floor(widths.length / 2)];
  const cols = xs
    .slice(1)
    .map((x, i) => [xs[i], x])
    .filter(([a, b]) => b - a > typical * 0.5);
  const cells = [],
    boxes = [];
  for (let j = 0; j < y.length - 1; j++)
    for (const [i, [a, b]] of cols.entries()) {
      const pad = Math.max(2, Math.round(typical * 0.06)),
        top = y[j] + pad,
        bottom = y[j + 1] - pad;
      if (j < 2 && i > 0) {
        const band = Math.floor((bottom - top) * 0.38);
        cells.push(
          [a + pad, top, b - pad, top + band],
          [a + pad, bottom - band, b - pad, bottom],
        );
      } else if (j >= 2 && i > 0) {
        // Detect separated short labels on either side of a slash. Save source
        // geometry so the student can still read a blurred code in its own cell.
        const x = a + pad,
          r = b - pad;
        const shade = (xx) => {
          let darkest = 255;
          for (let yy = top; yy < bottom; yy++)
            darkest = Math.min(darkest, data[(yy * w + xx) * 4 + 1]);
          return darkest;
        };
        const shadows = Array.from({ length: r - x }, (_, k) => shade(x + k));
        const threshold = (Math.min(...shadows) + Math.max(...shadows)) / 2;
        const indices = shadows.flatMap((v, k) =>
          v < threshold ? [k + x] : [],
        );
        const lo = indices[0],
          hi = indices.at(-1);
        const regions = [];
        if (hi - lo > typical * 0.41) {
          const gaps = [];
          for (let k = 1; k < indices.length; k++) {
            const left = indices[k - 1],
              right = indices[k];
            if (
              right - left > 1 &&
              left > lo + (hi - lo) * 0.19 &&
              right < hi - (hi - lo) * 0.19
            )
              gaps.push({ at: (left + right) / 2, width: right - left });
          }
          const [u, v] = gaps
            .sort((l, r) => r.width - l.width)
            .slice(0, 2)
            .sort((l, r) => l.at - r.at);
          if (u && v && v.at - u.at < typical * 0.32)
            regions.push(
              [x, top, Math.floor(u.at), bottom],
              [Math.ceil(v.at), top, r, bottom],
            );
        }
        if (!regions.length) regions.push([x, top, r, bottom]);
        boxes.push(
          regions.map(([x, t, r, b]) => [
            x / w,
            t / h,
            (r - x) / w,
            (b - t) / h,
          ]),
        );
        cells.push(...regions);
      } else cells.push([a + pad, top, b - pad, bottom]);
    }
  // Stack separated lines for a single OCR pass, retaining geometry for blanks.
  if (cells.length > 420) return;
  const strip = document.createElement("canvas");
  strip.width = 300;
  strip.height = 72 * cells.length;
  const ctx = strip.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, strip.width, strip.height);
  cells.forEach(([x, t, r, b], i) => {
    const width = r - x,
      height = b - t;
    if (width < 1 || height < 1) return;
    const scale = Math.min(266 / width, 64 / height);
    ctx.drawImage(
      canvas,
      x,
      t,
      width,
      height,
      15,
      i * 72 + (72 - scale * height) / 2,
      width * scale,
      height * scale,
    );
  });
  // Suppress cell fills including highlighted alternatives.
  const img = ctx.getImageData(0, 0, strip.width, strip.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const gray = img.data[i + 1];
    img.data[i] = img.data[i + 1] = img.data[i + 2] = gray;
  }
  cells.forEach((_, j) => {
    const begin = 300 * 72 * 4 * j,
      end = begin + 300 * 72 * 4;
    let min = 255;
    for (let k = begin; k < end; k += 4) min = Math.min(min, img.data[k]);
    for (let k = begin; k < end; k += 4) {
      const v = Math.max(
        0,
        Math.min(255, (img.data[k] - (min + (255 - min) * 0.3)) * 4 + 128),
      );
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
    }
  });
  ctx.putImageData(img, 0, 0);
  await worker.setParameters({
    tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:/.",
  });
  const { data: result } = await worker.recognize(
    strip,
    {},
    { blocks: true, text: true },
  );
  await worker.setParameters({ tessedit_char_whitelist: "" });
  const words = cells.map(() => "");
  for (const block of result.blocks || [])
    for (const p of block.paragraphs)
      for (const l of p.lines)
        for (const word of l.words) {
          const i = Math.floor((word.bbox.y0 + word.bbox.y1) / 144);
          words[i] += " " + word.text;
        }
  const matrix = [];
  let n = 0;
  for (let j = 0; j < y.length - 1; j++) {
    const row = [words.shift().trim()];
    for (let i = 1; i < cols.length; i++) {
      const value = words.shift().trim();
      if (j >= 2)
        row.push(
          boxes[n++].length === 2
            ? [value, words.shift().trim()].join("/")
            : value,
        );
      else
        row.push(
          [value, words.shift().trim()]
            .map((t) =>
              t
                .replace(/\s/g, "")
                .replace(/S/g, "5")
                .replace(/^(\d)5(\d{2}[AP]M)$/, "$1:$2")
                .replace(/^([2-9])1:(\d\d[AP]M)$/, "$1:$2")
                .replace(/^(\d{1,2})[.:]?(\d{2})(AM|PM)$/i, "$1:$2$3"),
            )
            .join(" to "),
        );
    }
    matrix.push(row);
  }
  return { matrix, boxes };
}
