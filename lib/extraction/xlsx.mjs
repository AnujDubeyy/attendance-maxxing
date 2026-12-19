import { unzipSync, strFromU8 } from "fflate";

// Only read the first worksheet and shared strings. Keep A1 coordinates intact
// (including leading empty cells) so merged ranges line up with the grid.
export function workbook(bytes) {
  let total = 0;
  const files = unzipSync(bytes, {
    filter: (f) => {
      if (
        !/^xl\/(?:sharedStrings|workbook|worksheets\/sheet\d+)\.xml$/.test(
          f.name,
        ) &&
        f.name !== "xl/_rels/workbook.xml.rels"
      )
        return false;
      if ((total += f.originalSize) > 24e6)
        throw Error("Please export this sheet as CSV.");
      return true;
    },
  });
  const parse = (name) => {
    if (!files[name]) return null;
    const xml = strFromU8(files[name]);
    if (/<!DOCTYPE/i.test(xml)) throw Error("Invalid workbook.");
    return new DOMParser().parseFromString(xml, "application/xml");
  };
  const id = parse("xl/workbook.xml")
    ?.querySelector("sheet")
    ?.getAttribute("r:id");
  const path = parse("xl/_rels/workbook.xml.rels")?.querySelectorAll(
    "Relationship",
  );
  const target = Array.from(path || [])
    .find((el) => el.getAttribute("Id") === id)
    ?.getAttribute("Target");
  const sheet = parse(
    target?.startsWith("/")
      ? target.slice(1)
      : "xl/" + (target || "worksheets/sheet1.xml"),
  );
  if (!sheet || sheet.querySelector("parsererror"))
    throw Error("Cannot read this sheet.");
  const strings = Array.from(
    parse("xl/sharedStrings.xml")?.querySelectorAll("si") || [],
    (s) => s.textContent,
  );
  function point(ref) {
    const [, col, row] = ref.match(/^([A-Z]+)(\d+)$/);
    return [
      +row - 1,
      [...col].reduce((n, c) => 26 * n + c.charCodeAt(0) - 64, 0) - 1,
    ];
  }
  const rows = [],
    merges = new Map();
  for (const c of sheet.querySelectorAll("c[r]")) {
    const t = c.getAttribute("t"),
      v = c.querySelector("v")?.textContent;
    const text =
      t === "inlineStr"
        ? c.querySelector("is")?.textContent
        : t === "s"
          ? strings[+v]
          : v;
    if (!text) continue;
    const [i, j] = point(c.getAttribute("r"));
    if (i > 2000 || j > 300) throw Error("Choose a smaller sheet.");
    while (rows.length <= i) rows.push([]);
    rows[i][j] = text;
  }
  for (const m of sheet.querySelectorAll("mergeCell")) {
    const [p, q] = m.getAttribute("ref").split(":").map(point);
    merges.set(p.join(","), q);
  }
  return { rows: rows.map((r) => Array.from(r, (v) => v ?? "")), merges };
}
