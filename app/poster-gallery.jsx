"use client";

import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";

export default function PosterGallery() {
  const section = useRef(null);
  useEffect(() => {
    const el = section.current;
    let frame = 0;
    function paint() {
      frame = 0;
      const distance = el.offsetHeight - el.firstElementChild.offsetHeight;
      if (distance <= 0) return;
      const p = Math.max(0, Math.min(1, -el.getBoundingClientRect().top / distance));
      const x = p < .3 ? p / .3 - 1 : Math.max(0, (p - .68) / .32);
      el.style.setProperty("--travel", x * 102 + "%");
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    paint();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return (
    <section className="poster-track" ref={section} aria-labelledby="poster-heading">
      <div className="poster-window"><div className="poster-sheet">
        <h2 id="poster-heading">Coming Soon</h2>
        <div className="poster-pair">
          {["internship", "lab"].map((name) => (
            <div key={name} className={'poster-panel ' + name} role="img"
              aria-label={name === "lab" ? "Lab Maxxing. Ace the viva. Tyler holding a microphone." : "Internship Maxxing. Get hired. Kanye with both hands raised."}>
              <ArrowUpRight aria-hidden="true" />
            </div>
          ))}
        </div>
      </div></div>
    </section>
  );
}
