# Attendance Maxxing

Import a weekly timetable, confirm your classes and plan days off around your attendance targets. The academic calendar is optional. There is no college-specific template to choose.

## Run locally

Use Node.js 22.13 or newer and npm. From the project root, run

```bash
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Try the [sample timetable](public/example.pdf) or [CSV](public/sample.csv). Without keys the reader uses local OCR.

```bash
npm test
npm run build
npm start
```

The default commands use Next.js and Node route handlers. For Vercel, use the Next.js preset with the repository root as the project directory. The previous Vinext worker configuration is no longer used by the default commands.

## Import and review

1. Upload a clear image, a PDF, a CSV or an XLSX file up to 20 MB. For multi-page PDFs select the relevant page under **Timetable page**. XLSX import reads the first worksheet. For a list of classes, follow the CSV template and use 24-hour times. Division and Code are optional extra columns.
2. Tap the class you attend in a split cell to hide the alternative across the week. Undo restores a selection. Use the group filters for division, batch or minor. Check orange cells, especially codes and times read from small images. Resolve each question mark before planning.
3. Select any applicable division, batch and minor. Check alternative subjects, project policies and attendance units. One merged two-hour block is one session, with one attendance unit by default. Edit this if the college counts it twice.
4. Confirm the week, then set attendance targets, teaching dates and any prior attendance. Individual percentages can override the default targets. Confirm closures and events against the college calendar before using leave projections.

## Timetable vision providers

Copy `.env.example` into `.env.local` beside `package.json` or add the variables to the Vercel project environment. Restart the dev server or redeploy after changes. Keep keys server-side.

- `GEMINI_API_KEY` enables Google Gemini. The default model is `gemini-3.8-flash`. Set `GEMINI_MODEL` to override it.
- `GROQ_API_KEY` enables `qwen/qwen3.8-27b` on Groq.

The first configured option above becomes the default. Choose another reader before uploading to switch. Remote readers bypass local OCR and ask before sending a JPEG of the entire selected timetable page (up to 3 MB) to the chosen provider. There is no automatic cross-provider retry. Local OCR remains selectable. Spreadsheets and academic calendars use the local reader.

The app does not write scans to its database or filesystem. The browser saves one plan locally after calculation. The planning endpoint receives the reviewed schedule and rules. The vision route has a per-instance request limit. Configure provider quotas and deployment-level rate limits before making a paid key available on a public deployment.

## Implementation

- [Reader](lib/read.mjs) uses PDF.js coordinates, Tesseract.js words and spreadsheet cells. It tries OCR for incomplete text mappings. The [pixel analysis](lib/extraction/pixels.mjs) preserves dark headers and checks for missing separators.
- [Grid reconstruction](lib/extraction/grid.mjs) validates days, spans, time ranges and coverage. [Subject resolution](lib/extraction/subjects.mjs) normalizes names within a document, checks codes, uses legends and proposes uncertain matches.
- [Vision endpoint](app/api/extract/route.js) validates structured output before returning it to the [review panel](app/review.jsx).
- [Planning endpoint](app/api/plan/route.js) and [planner](lib/plan.mjs) validate confirmed imports and apply attendance budgets at each checkpoint.

The reader works best with English weekday headings and explicit time ranges. Check for missing headings, split names, room codes, unrecognized batches and incorrect merges. Rotated pages, multiple overlapping schedules, unusual abbreviations and low-resolution scans can require manual edits. A complete grid alone does not guarantee a correct timetable.

## Testing

The suite covers both timetable orientations, stacked time headings, merged sessions, batch alternatives, tutorials, aliases, partial PDF recovery, API validation and attendance budgets. Vision tests simulate provider responses and need no credentials. For a real benchmark, compare against a manually checked schedule and count a match only when day, start, end, subject, type and batch all agree. Count omitted sessions, extra guesses and unresolved slots separately.
