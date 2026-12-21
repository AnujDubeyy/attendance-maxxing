"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

export default function FooterSignature() {
  const stage = useRef(null);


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
      el.style.setProperty("--signature-shift", `${remaining * nameTravel}px`);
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
      <Image src="/brand/attendance.png" alt="Attendance" width={2048} height={682} unoptimized />
      <span className="signature-tag">maxxing</span>
    </div>
  );
}
