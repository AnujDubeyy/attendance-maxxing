"use client";

import { useEffect, useId, useRef } from "react";

export default function FooterSignature() {
  const stage = useRef(null);
  const arc = useId();

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const render = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const viewport = window.innerHeight;
      // Track the whole closing scene, reaching the resting position at
      // the actual document bottom even when the footer is taller than a screen.
      const footer = el.closest("footer");
      const footerTop = footer?.getBoundingClientRect().top ?? rect.top;
      const distanceToEnd = Math.max(
        0,
        document.documentElement.scrollHeight - viewport - window.scrollY,
      );
      const range = Math.max(1, Math.min(viewport * 0.85, rect.height * 1.45));
      const reveal = Math.max(0, Math.min(1, (viewport - rect.top) / range));
      const remaining =
        motion.matches || distanceToEnd <= 2
          ? 0
          : Math.min(1, distanceToEnd / range, 1 - reveal * 0.35);
      const nameTravel = Math.min(220, rect.height * 0.72);
      const globeTravel = Math.min(320, rect.height * 0.98);
      el.style.setProperty("--signature-shift", `${remaining * nameTravel}px`);
      el.style.setProperty("--globe-shift", `${remaining * globeTravel}px`);
      el.style.setProperty("--signature-scale", String(1 - remaining * 0.095));
      const curtain = motion.matches
        ? 0
        : Math.max(
            0,
            Math.min(
              1,
              Math.min(
                (footerTop + viewport * 0.1) / (viewport * 0.9),
                distanceToEnd / range,
              ),
            ),
          );
      footer?.style.setProperty(
        "--contact-drift",
        `${-curtain * Math.min(126, viewport * 0.14)}px`,
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    motion.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      motion.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <div className="footer-signature" ref={stage}>
      <svg
        className="footer-wordmark"
        viewBox="0 0 1200 258"
        role="img"
        aria-label="ATTENDANCE MAXXING"
      >
        <defs>
          <path id={arc} d="M 10 232 Q 600 200 1190 232" />
        </defs>
        <text textLength="1180" lengthAdjust="spacingAndGlyphs">
          <textPath href={`#${arc}`} startOffset="50%" textAnchor="middle">
            ATTENDANCE MAXXING
          </textPath>
        </text>
      </svg>
      <svg
        className="footer-wireframe"
        viewBox="0 0 1200 142"
        fill="none"
        aria-hidden="true"
      >
        <g
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        >
          <path d="M 20 142 Q 600 -140 1180 142" />
          <path d="M 195 142 Q 600 -140 1005 142" />
          <path d="M 360 142 Q 600 -140 840 142" />
          <path d="M 520 142 Q 600 -140 680 142" />
          <path d="M 600 1 V 142" />
          <path d="M 170 78 Q 600 145 1030 78" />
          <path d="M 52 127 Q 600 175 1148 127" />
          <path d="M 370 27 Q 600 65 830 27" />
        </g>
      </svg>
    </div>
  );
}
