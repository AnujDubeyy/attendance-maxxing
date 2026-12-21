import Image from "next/image";
import Link from "next/link";
import { ArrowUp, ArrowUpRight } from "lucide-react";

import PosterGallery from "./poster-gallery";

export const email = "nangabhaalu@gmail.com";

export function Logo() {
  return (
    <picture className="site-logo">
      <source media="(max-width: 600px)" srcSet="/brand/at.webp" />
      <Image
        src="/brand/attendance.png"
        alt="Attendance Maxxing"
        width={2048}
        height={682}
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
          <Link href="/">
            <Roll>Home</Roll>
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
    <PosterGallery />
  );
}

export function SiteFooter({ onStart }) {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <a className="footer-mail" href={`mailto:${email}`}>
          <span>Feedback &amp; support</span>
          <strong>{email}</strong>
          <ArrowUpRight aria-hidden="true" />
        </a>
        <div className="footer-links">
          <nav aria-label="Footer">
            <a href="https://github.com/AnujDubeyy/attendance-maxxing">wanna contribute??</a>
            <Link href="/">Home</Link>
            <Link href="/how-it-works">How it works</Link>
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
      <div className="footer-lockup" aria-label="Attendance Maxxing" role="img">
        <svg viewBox="0 0 1000 166" aria-hidden="true">
          <text x="0" y="155" textLength="1000" lengthAdjust="spacingAndGlyphs">ATTENDANCE</text>
        </svg>
        <span aria-hidden="true">maxxing</span>
      </div>
    </footer>
  );
}
