# Attendance Maxxing

Attendance Maxxing turns a weekly college timetable into a leave plan. Set an attendance target, pick the breaks you want, and see how taking a day off changes each subject’s forecast.

## Try a plan

1. Import the [sample timetable](public/example.pdf), upload your own timetable, or build a week manually.
2. Review the detected periods, select your batch and minor, and set the attendance units for lectures and labs.
3. Enter teaching dates, holidays, attendance so far and target percentages. Pin a day off or mark a day you’ll attend to recalculate the plan.

The basic planner runs without an account or API keys. Local OCR handles scans. Supabase account saves and hosted vision providers are optional.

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

## Optional Supabase login

Students can build a plan without an account. The browser keeps the most recent plan. Once configured, the last screen offers **Save your progress?**. Choosing **Save to account** opens `/login` for email and password authentication. After signing in, confirm the save or replacement of the existing cloud copy. Each account has one plan. Later edits stay local until saved again.

1. In the Supabase project for Attendance Maxxing, run [the migration](supabase/migrations/202612210001_attendance_plans.sql) once in the SQL editor. It creates the plan table and owner-only row policies.
2. Enable email signups in Supabase Auth. Set the Site URL to the production origin. Add the full URLs for `/login` and `/login?save=1` on that origin to the redirect allowlist. For local development add the same paths on `http://localhost:5173`. If confirmation opens in another tab, return to the original tab after confirming and sign in to finish saving.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel and redeploy. Use the project's publishable key. Never use a secret or service-role key. For local development put the same settings in `.env.local` and restart Next.js.
4. Build a plan, save it, then choose **Log in** on another browser and **Open saved plan**. Sign out from the account screen. **Forget on this device** removes only the local plan. On a shared device, sign out and clear the browser copy.

The cloud copy includes timetable entries, group choices, targets, attendance totals, events and leave preferences. Original uploads, filenames and raw OCR cells are excluded. Leaving either environment variable empty hides the account controls.

## Import and review

1. Upload a clear image, a PDF, a CSV or an XLSX file up to 20 MB. For multi-page PDFs select the relevant page under **Timetable page**. XLSX import reads the first worksheet. For a list of classes, follow the CSV template and use 24-hour times. Division and Code are optional extra columns.
2. Tap the class you attend in a split cell to hide the alternative across the week. Undo restores a selection. Use the group filters for division, batch or minor. Check orange cells, especially codes and times read from small images. Resolve each question mark before planning.
3. Select any applicable division, batch and minor. Check alternative subjects, project policies and attendance units. One merged two-hour block is one session, with one attendance unit by default. Edit this if the college counts it twice.
4. Confirm the week, then set attendance targets, teaching dates and any prior attendance. Individual percentages can override the default targets. Confirm closures and events against the college calendar before using leave projections.

## Timetable vision providers

Copy `.env.example` into `.env.local` beside `package.json` or add the variables to the Vercel project environment. Restart the dev server or redeploy after changes. Keep keys server-side.

- `GEMINI_API_KEY` enables Google Gemini. The default model is `gemini-3.8-flash`. Set `GEMINI_MODEL` to override it.
- `GROQ_API_KEY` enables `qwen/qwen3.8-27b` on Groq.

AI scan uses Groq first when configured, then tries Gemini once if the first scan fails. With one key only that provider runs. The upload asks before sending the entire selected page as a JPEG (up to 3 MB). Local OCR remains selectable. Spreadsheets and academic calendars use the local reader.

The app does not write scans to its database or filesystem. The browser saves one plan locally after calculation. The planning endpoint receives the reviewed schedule and rules. The vision route has a per-instance request limit. Configure provider quotas and deployment-level rate limits before making a paid key available on a public deployment.

## Implementation

- [Reader](lib/read.mjs) uses PDF.js coordinates, Tesseract.js words and spreadsheet cells. It tries OCR for incomplete text mappings. The [pixel analysis](lib/extraction/pixels.mjs) preserves dark headers and checks for missing separators.
- [Grid reconstruction](lib/extraction/grid.mjs) validates days, spans, time ranges and coverage. [Subject resolution](lib/extraction/subjects.mjs) normalizes names within a document, checks codes, uses legends and proposes uncertain matches.
- [Vision endpoint](app/api/extract/route.js) validates structured output before returning it to the [review panel](app/review.jsx).
- [Planning endpoint](app/api/plan/route.js) and [planner](lib/plan.mjs) validate confirmed imports and apply attendance budgets at each checkpoint.

The reader works best with English weekday headings and explicit time ranges. Check for missing headings, split names, room codes, unrecognized batches and incorrect merges. Rotated pages, multiple overlapping schedules, unusual abbreviations and low-resolution scans can require manual edits. A complete grid alone does not guarantee a correct timetable.

## Testing

The suite covers both timetable orientations, stacked time headings, merged sessions, batch alternatives, tutorials, aliases, partial PDF recovery, API validation and attendance budgets. Vision tests simulate provider responses and need no credentials. For a real benchmark, compare against a manually checked schedule and count a match only when day, start, end, subject, type and batch all agree. Count omitted sessions, extra guesses and unresolved slots separately.

## Contributing

To report a timetable parsing problem, include the expected day, time, subject and group alongside the actual result. Use a synthetic or anonymized sample. For planner changes, include a small schedule with the expected attendance totals and run `npm test` before opening a pull request.

Two open scheduling questions are [shared, date-specific timetable changes](https://github.com/AnujDubeyy/attendance-maxxing/issues/1) and [half days](https://github.com/AnujDubeyy/attendance-maxxing/issues/2).

## License

Original project code is available under the [MIT License](LICENSE). Bundled third-party software and fonts retain their respective licenses. The code license does not grant rights to the product logos or the Frank Ocean, Kanye West and Tyler, the Creator photographs. Supply artwork you have permission to distribute when publishing your own version.
