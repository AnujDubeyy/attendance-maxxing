// This is an opt-in timetable format. A slash means alternative timetables,
// and the green shading does not establish which courses a student takes.
const theory = [
  "A1 F1 D1 TB1 TG1 - A2 F2 D2 TB2 TG2 - V3",
  "B1 G1 E1 TC1 TAA1 - B2 G2 E2 TC2 TAA2 - V4",
  "C1 A1 F1 V1 V2 - C2 A2 F2 TD2 TBB2 - V5",
  "D1 B1 G1 TE1 TCC1 - D2 B2 G2 TE2 TCC2 - V6",
  "E1 C1 TA1 TF1 TD1 - E2 C2 TA2 TF2 TDD2 - V7",
];
const periods = {
  Theory:
    "08:00-08:50 09:00-09:50 10:00-10:50 11:00-11:50 12:00-12:50 - 14:00-14:50 15:00-15:50 16:00-16:50 17:00-17:50 18:00-18:50 - 19:01-19:50".split(
      " ",
    ),
  Lab: "08:00-08:50 08:51-09:40 09:51-10:40 10:41-11:30 11:40-12:30 12:31-13:20 14:00-14:50 14:51-15:40 15:51-16:40 16:41-17:30 17:40-18:30 18:31-19:20".split(
    " ",
  ),
};
export function isSlotChart(text) {
  const times = text.match(/\d[\d.: ]{1,6}\s*[AP]M\b/gi) || [];
  return (
    (/theory/i.test(text) &&
      /\blab\b/i.test(text) &&
      /\bL\d{1,2}\b/i.test(text)) ||
    (times.length >= 18 && /theory|\bL\d{1,2}\b/i.test(text))
  );
}
export function slotRows(input) {
  const codes = [
    ...new Set(
      input
        .toUpperCase()
        .split(/[\s,+/]+/)
        .filter(Boolean),
    ),
  ];
  const rows = [];
  for (const code of codes) {
    for (const [day, line] of theory.entries()) {
      const lab = /^L([1-9]|[1-5]\d|60)$/.test(code);
      const type = lab ? "Lab" : "Theory";
      let col;
      if (lab) {
        const index = Number(code.slice(1)) - 1;
        if (Math.floor((index % 30) / 6) !== day) continue;
        col = (index % 6) + (index >= 30 ? 6 : 0);
      } else col = line.split(" ").indexOf(code);
      const t = periods[type][col];
      if (!t || t === "-") continue;
      const [start, end] = t.split("-");
      rows.push({ day, start, end, type, code });
    }
  }
  return {
    rows,
    unknown: codes.filter((c) => !rows.some((r) => r.code === c)),
  };
}
