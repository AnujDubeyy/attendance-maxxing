import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Roll, SiteHeader, SiteFooter } from "../site";
import Screenshot from "./screenshot";

export const metadata = {
  title: "How it works · Attendance Maxxing",
  description:
    "A step-by-step guide to importing a timetable, checking attendance rules and picking days off.",
};

const steps = [
  {
    id: "import",
    size: [1416, 658],
    label: "Timetable",
    title: "Bring your timetable.",
    alt: "Timetable reader set to Local OCR above the file drop area",
    body: "Upload a clear image, PDF, CSV or Excel sheet up to 20 MB. Keep the weekdays and time slots visible. For images and PDFs, pick AI scan when available or use Local OCR to read the file in your browser.",
    note: "Only have a list of lectures? Choose Enter manually to start with an empty week.",
  },
  {
    id: "week",
    size: [1344, 679],
    label: "Your week",
    title: "Keep your classes.",
    alt: "Weekly grid with Monday OS Lab, Wednesday Networks Lab and Saturday Data Mining",
    body: "Select your batch, division and minor if they appear. Pick the right lab when two groups share a slot. Check each class against the original, including how many attendance units a double period earns.",
    note: "Tap a slot to add a class. Drag a class to move it or pull its bottom edge to change the duration. Add a lunch break once and repeat it across weekdays.",
  },
  {
    id: "rules",
    size: [1320, 670],
    label: "Attendance rules",
    title: "Set the real cutoff.",
    alt: "Per subject and lab selected, with a 75% theory target and an 80% lab target",
    body: "Choose whether your college checks each subject and lab, theory only, your overall percentage, or both individual and overall totals. Set your targets and the check frequency. A stricter subject can have its own target.",
    note: "Already mid-semester? Start on the next unrecorded teaching day and enter held and attended totals for the current counting period.",
  },
  {
    id: "dates",
    size: [1416, 777],
    label: "Dates",
    title: "Account for fest week.",
    alt: "Team Arena sports fest marked as a confirmed attendance credit",
    body: "Upload your academic calendar or add dates by hand. Confirm actual college closures and mark reviews or exams as Must attend. A closed day uses no attendance. For a half day, set when teaching ends so morning classes stay and afternoon ones drop. A required day stays out of leave suggestions.",
    note: "For club events like Team Arena, select Yes, confirmed only if your college grants attendance. No / pending treats missed lectures as absences. Sessions that cross the dismissal time default to zero units until you confirm how many count.",
  },
  {
    id: "breaks",
    size: [1320, 690],
    label: "Breaks",
    title: "Pick your kind of break.",
    alt: "Long breaks selected with a 45-minute one-way commute",
    body: "Choose long breaks to group days together, spread them out for regular pauses, or extend your weekends. Pick Lightest class days if you’d prefer to miss fewer lectures per trip saved.",
    note: "Enter your one-way commute in minutes. At 45 minutes each way, a full day off saves 90 minutes of travel.",
  },
  {
    id: "plan",
    size: [1416, 695],
    label: "Leave plan",
    title: "Make Monday yours.",
    alt: "January calendar with the January 11 lecture list and buttons to take leave or lock attendance",
    body: "Select a date to see its classes. Take this day off pins your choice. I’ll attend protects a day you need on campus. The planner recalculates the other suggestions around those decisions.",
    note: "Unpinning a day makes it available for suggestions again. If you need it clear of leave, choose I’ll attend.",
  },
  {
    id: "forecast",
    size: [1416, 806],
    label: "Forecast",
    title: "Check the numbers.",
    alt: "Forecast showing Data Mining at 42 of 56 classes, exactly 75 percent",
    body: "Select a date to check the forecast for that attendance period. Each gauge compares projected attendance with your target, assuming you attend every remaining class outside planned absences.",
    note: "Here, Data Mining is at 42 out of 56. One more missed lecture would put it below 75%. If a warning appears, review your pins, events and attendance totals.",
  },
];

export default function Guide() {
  return (
    <>
      <SiteHeader guide />
      <main className="guide wrap">
        <div className="guide-intro">
          <h1>
            How it <em>works.</em>
          </h1>
          <p>
            Can you take Monday off and still make the cutoff? Follow one
            timetable from upload to the final forecast.
          </p>
        </div>
        <nav className="guide-map" aria-label="Jump to a step">
          {steps.map(({ id, label }) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>
        {steps.map(({ id, label, title, body, note, alt, size }) => (
          <article className="guide-row" key={id} id={id}>
            <div className="guide-text">
              <h2>{title}</h2>
              <p>{body}</p>
              <p>{note}</p>
            </div>
            <Screenshot {...{ id, label, alt, size }} />
          </article>
        ))}
        <section className="guide-end">
          <h2>Keep your plan.</h2>
          <p>
            Resume plan opens your last plan in this browser. Building a new one
            replaces it. Use CSV for a copy of your schedule, or choose Save to
            account and sign in to open it on another device.
          </p>
          <div className="actions">
            <Link className="primary" href="/?start=upload">
              <Roll>Upload timetable</Roll>
              <ArrowUpRight size={19} />
            </Link>
            <Link className="plain" href="/?start=manual">
              Enter manually
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
