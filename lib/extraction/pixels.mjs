// Preserve white lettering on shaded headers. Only thin contiguous runs are
// plausible table rules. Work on a copy so previews retain the original.
export function prepare(canvas) {
  const width = canvas.width,
    height = canvas.height;
  const frame = canvas.getContext("2d").getImageData(0, 0, width, height);
  const copy = document.createElement("canvas");
  copy.width = width;
  copy.height = height;
  const gray = new Uint8Array(width * height);
  const { data } = frame;
  const xs = new Uint32Array(width),
    ys = new Uint32Array(height);
  for (let i = 0; i < gray.length; i++) {
    const k = i * 4;
    gray[i] = (data[k] * 3 + data[k + 1] * 6 + data[k + 2]) / 10;
    if (gray[i] < 120) {
      ys[Math.floor(i / width)]++;
      xs[i % width]++;
    }
  }
  function bands(counts, length) {
    const out = new Uint8Array(counts.length);
    for (let start = 0; start < counts.length;) {
      if (counts[start] < length * 0.41) {
        start++;
        continue;
      }
      let end = start + 1;
      while (end < counts.length && counts[end] >= length * 0.41) end++;
      out.fill(
        end - start <= Math.max(3, counts.length * 0.004) ? 1 : 2,
        start,
        end,
      );
      start = end;
    }
    return out;
  }
  const cols = bands(xs, height),
    rows = bands(ys, width);
  for (let i = 0; i < gray.length; i++) {
    const row = rows[Math.floor(i / width)],
      col = cols[i % width];
    // Only invert inside the header. Inverting the margins produces black
    // bars that confuse Tesseract when the upload includes browser chrome.
    const x = i % width,
      y = Math.floor(i / width);
    const dark = row === 2 || col === 2;
    let ink = row !== 1 && col !== 1 && gray[i] < 139;
    if (dark) {
      ink = false;
      if (gray[i] > 150) {
        const offset = row === 2 ? width : 1;
        const limit = row === 2 ? height : width;
        const pos = row === 2 ? y : x;
        let before = false,
          after = false;
        for (let j = 1; j < Math.min(80, limit / 30); j++) {
          if (pos >= j && gray[i - j * offset] < 120) before = true;
          if (pos + j < limit && gray[i + j * offset] < 120) after = true;
          if (before && after) {
            ink = true;
            break;
          }
        }
      }
    }
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = ink ? 0 : 255;
  }
  copy.getContext("2d").putImageData(frame, 0, 0);
  return copy;
}

// Look for a thin rule or a bright gutter near each predicted border.
// Require other lanes to show the border before inferring a missing one.
export function borders(canvas, vertical, lanes, times) {
  const { width, height } = canvas;
  const pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;
  const light = (lane, t) => {
    const x = vertical ? lane : t,
      y = vertical ? t : lane;
    const k = 4 * (Math.round(y) * width + Math.round(x));
    return Math.min(pixels[k], pixels[k + 1], pixels[k + 2]);
  };
  return times.slice(1).map((time, i) => {
    const delta = time - times[i],
      mid = (time + times[i]) / 2;
    const marks = lanes.map(([a, b]) => {
      const samples = [];
      for (
        let j = Math.floor(mid - delta * 0.41);
        j <= mid + delta * 0.41;
        j++
      ) {
        const values = Array.from({ length: 19 }, (_, k) =>
          light(a + (b - a) * (0.1 + (0.8 * k) / 18), j),
        ).sort((x, y) => x - y);
        samples.push({ j, light: values[6], dark: values[15] });
      }
      const base = samples.map((v) => v.dark).sort((a, b) => a - b)[
        Math.floor(samples.length / 2)
      ];
      const bright = samples.reduce((best, v) =>
        best.light >= v.light ? best : v,
      );
      const dark = samples.reduce((best, v) =>
        best.dark <= v.dark ? best : v,
      );
      if (dark.dark < 100 && base - dark.dark > 55) return dark.j;
      if (bright.light > 231 && bright.light - base > 6) return bright.j;
      // A background colour change is also a boundary, even when a
      // one-pixel separator disappeared while resizing the upload.
      const colour = (t) =>
        [0, 1, 2].map(
          (c) =>
            Array.from({ length: 15 }, (_, k) => {
              const l =
                a + (b - a) * (k < 7 ? 0.06 + 0.02 * k : 0.94 - 0.02 * (k - 7));
              const x = vertical ? l : t,
                y = vertical ? t : l;
              return pixels[4 * (Math.round(y) * width + Math.round(x)) + c];
            }).sort((x, y) => x - y)[7],
        );
      const before = colour(mid - delta * 0.42),
        after = colour(mid + delta * 0.42);
      if (before.some((v, i) => Math.abs(v - after[i]) > 19))
        return Math.round(mid);
      return null;
    });
    const visible = marks.filter((v) => v != null);
    return {
      marks,
      ruled: visible.length >= Math.max(1, Math.ceil(lanes.length * 0.35)),
    };
  });
}
