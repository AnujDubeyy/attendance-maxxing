# Attendance Maxxing

Upload a weekly timetable, check the detected classes for your batch and minor, and plan days off around your attendance targets. An academic calendar is optional.

## Run locally

Use Node.js 22.13 or newer and npm.

```bash
npm ci
npm run dev
```

Open the address printed by the terminal. Try [the sample timetable](public/example.pdf) or [CSV](public/sample.csv) first. No model API key or database is required.

## Test and build

```bash
node --test tests/engine.test.mjs
npm run build
```

## How it works

- [Document reader](lib/read.mjs) extracts timetable data in the browser using PDF.js, Tesseract.js and spreadsheet parsing. The OCR assets and English language data are bundled.
- [Timetable review](app/page.jsx) lets you correct subjects, lab batches, minors and times. The browser stores one plan locally.
- [Planning API](app/api/plan/route.js) receives the reviewed schedule and preferences. The [planner](lib/plan.mjs) calculates attendance limits and ranks leave suggestions.
- [Holiday data](lib/india.json) provides suggestions to check against your college calendar.

## If a timetable looks wrong

Check the selected PDF page and compare **Check original document** with **See extracted text**. If a PDF has selectable text but no class rows are detected, the reader retries with OCR. Merged cells, unusual abbreviations and blurry photos can still cause errors. For CSV imports, follow the sample headers, use 24-hour times and leave batch and minor blank for common classes.

Confirm classes, holidays, event credits and attendance rules with your college before relying on a projection.

See [framework setup](FRAMEWORK.md) for the original vinext starter documentation.
