import Image from "next/image";
import Link from "next/link";
import { ArrowUp, ArrowUpRight } from "lucide-react";

export const email = "nangabhaalu@gmail.com";

export function Logo() {
  return (
    <picture className="site-logo">
      <source media="(max-width: 600px)" srcSet="/brand/at.webp" />
      <Image
        src="/brand/attendance.webp"
        alt="Attendance Maxxing"
        width={630}
        height={198}
        loading="eager"
        unoptimized
      />
    </picture>
  );
}

export function Roll({ children }) {
  return (
    <span className="roll">
      <span>{children}</span>
      <span aria-hidden="true">{children}</span>
    </span>
  );
}

export function SiteHeader({ guide = false }) {
  return (
    <header className="top wrap" id="top">
      <Link href="/" aria-label="Attendance Maxxing home">
        <Logo />
      </Link>
      <nav>
        {guide ? (
          <Link href="/contact">
            <Roll>Contact</Roll>
          </Link>
        ) : (
          <Link href="/how-it-works">
            <Roll>How it works</Roll>
          </Link>
        )}
        <Link href="/?start=upload" className="outline">
          <Roll>Start planning</Roll> <ArrowUpRight size={16} />
        </Link>
      </nav>
    </header>
  );
}

export function ComingSoon() {
  return (
    <section className="coming" aria-labelledby="coming-title">
      <div className="wrap">
        <h2 id="coming-title">
          Coming <span>soon</span>
        </h2>
        <div className="products">
          <div>
            <Image
              src="/brand/internship.webp"
              alt="Internship Maxxing"
              width={640}
              height={202}
              unoptimized
            />
          </div>
          <div>
            <Image
              src="/brand/lab.webp"
              alt="Lab Maxxing"
              width={488}
              height={202}
              unoptimized
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter({ onStart }) {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="foot-info">
          <div className="foot-message">
            <p>
              75% is the joke.
              <br />
              You set the rules.
            </p>
            <a href={`mailto:${email}`}>
              {email} <ArrowUpRight size={16} />
            </a>
          </div>
          <nav aria-label="Footer">
            <Link href="/">Home</Link>
            <Link href="/how-it-works">How it works</Link>
            <Link href="/contact">Contact</Link>
          </nav>
          <nav aria-label="Planner">
            {onStart ? (
              <>
                <button onClick={() => onStart(1)}>Upload timetable</button>
                <button onClick={() => onStart(2)}>Enter manually</button>
              </>
            ) : (
              <>
                <Link href="/?start=upload">Upload timetable</Link>
                <Link href="/?start=manual">Enter manually</Link>
              </>
            )}
            {process.env.NEXT_PUBLIC_SUPABASE_URL &&
              process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && (
                <Link href="/login">Log in</Link>
              )}
          </nav>
        </div>
        <div className="foot-meta">
          <small>© {new Date().getFullYear()} Attendance Maxxing</small>
          <a href="#top">
            <Roll>Back to top</Roll> <ArrowUp size={16} />
          </a>
        </div>
      </div>
      <Image
        className="foot-art"
        src="/brand/attendance.webp"
        alt=""
        width={630}
        height={198}
        unoptimized
      />
    </footer>
  );
}
