"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Download, Share2, X } from "lucide-react";
import { display } from "../lib/plan.mjs";

/**
 * Render the leave-plan card onto an offscreen canvas with curved corners
 * and trigger a PNG download.
 */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function downloadCardPng({
  darkCard,
  detailsTag,
  target,
  rangeText,
  off,
  pinned,
  longest,
  travelText,
  periodEnd,
}) {
  if (document.fonts?.ready) await document.fonts.ready;

  const logoSrc = darkCard
    ? "/brand/share-logo-neon.png"
    : "/brand/share-logo-ink.png";
  const logoImg = await loadImage(logoSrc).catch(() => null);

  const W = 1080;
  const H = 800;
  const R = 48;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const bg = darkCard ? "#0b0b0b" : "#afff2c";
  const fg = darkCard ? "#afff2c" : "#0b0b0b";

  // Clip entire canvas to a rounded rectangle so downloaded PNG has curved corners.
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, R);
  ctx.clip();

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Outer card border inside the curved clip.
  ctx.strokeStyle = fg;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(2, 2, W - 4, H - 4, R - 2);
  ctx.stroke();

  const pad = 56;

  // Brand header (cropped two-color logo)
  if (logoImg) {
    const logoH = 62;
    const logoW = Math.round((logoImg.width / logoImg.height) * logoH);
    ctx.drawImage(logoImg, pad, pad - 4, logoW, logoH);
  } else {
    ctx.fillStyle = fg;
    ctx.font = '400 34px Logo, "Shrikhand", Georgia, serif';
    ctx.textBaseline = "middle";
    ctx.fillText("attendance maxxing", pad, pad + 20);
  }

  // Right-side target pill
  const targetLabel = `TARGET ${target}%`;
  ctx.font = '700 18px Pop, Arial, sans-serif';
  ctx.textBaseline = "middle";
  const pillW = ctx.measureText(targetLabel).width + 36;
  const pillX = W - pad - pillW;
  const pillY = pad + 4;
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, 40, 20);
  ctx.fill();
  ctx.fillStyle = bg;
  ctx.textAlign = "center";
  ctx.fillText(targetLabel, pillX + pillW / 2, pillY + 21);
  ctx.textAlign = "left";

  // Title + date range
  ctx.fillStyle = fg;
  ctx.font = '400 54px Block, "Bowlby One SC", Impact, sans-serif';
  ctx.fillText("LEAVE PLAN", pad, 174);

  ctx.font = '600 22px Pop, Arial, sans-serif';
  const subLine = [detailsTag, rangeText].filter(Boolean).join("  ·  ");
  ctx.fillText(subLine, pad, 224);

  // 3-column stats strip (strictly two colors, no tinted box fill)
  const statsY = 272;
  const statsH = 166;
  const colW = (W - pad * 2 - 32) / 3;
  const stats = [
    {
      num: String(off.length),
      label: "Leave days",
      sub: `${pinned} pinned · ${off.length - pinned} suggested`,
    },
    {
      num: String(longest),
      label: "Longest break",
      sub: "Days incl. holidays",
    },
    {
      num: travelText || "0m",
      label: "Travel saved",
      sub: "Round-trip commute",
    },
  ];

  stats.forEach((item, i) => {
    const x = pad + i * (colW + 16);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, statsY, colW, statsH, 22);
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.font = '400 42px Block, "Bowlby One SC", Impact, sans-serif';
    ctx.fillText(item.num, x + 22, statsY + 54);

    ctx.font = '700 20px Pop, Arial, sans-serif';
    ctx.fillText(item.label, x + 22, statsY + 106);

    ctx.font = '500 15px Pop, Arial, sans-serif';
    ctx.fillText(item.sub, x + 22, statsY + 136);
  });

  // Planned leave dates section
  ctx.fillStyle = fg;
  ctx.font = '700 17px Pop, Arial, sans-serif';
  ctx.fillText("PLANNED LEAVE DATES", pad, 488);

  const maxChips = 8;
  const shown = off.slice(0, maxChips);
  const extraCount = off.length - shown.length;

  let cx = pad;
  let cy = 522;
  const chipH = 44;
  const gap = 12;

  if (off.length === 0) {
    ctx.font = '500 20px Pop, Arial, sans-serif';
    ctx.fillText("No leave days planned yet.", pad, 540);
  } else {
    const labels = shown.map((d) => display(d.date));
    if (extraCount > 0) labels.push(`+${extraCount} more`);

    ctx.font = '600 18px Pop, Arial, sans-serif';
    for (const label of labels) {
      const w = ctx.measureText(label).width + 32;
      if (cx + w > W - pad) {
        cx = pad;
        cy += chipH + gap;
      }
      ctx.strokeStyle = fg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx, cy, w, chipH, 12);
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.fillText(label, cx + 16, cy + chipH / 2 + 1);
      cx += w + gap;
    }
  }

  // Footer divider and metadata
  ctx.strokeStyle = fg;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, H - 88);
  ctx.lineTo(W - pad, H - 88);
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = '600 18px Pop, Arial, sans-serif';
  ctx.fillText(`Forecast through ${periodEnd}`, pad, H - 48);

  ctx.textAlign = "right";
  ctx.fillText("attendancemaxxing", W - pad, H - 48);
  ctx.textAlign = "left";

  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = "attendance-maxxing-plan.png";
  a.click();
}

export default function ShareModal({
  open,
  onClose,
  s,
  off,
  pinned,
  longest,
  travelText,
  periodEnd,
}) {
  const dialogRef = useRef(null);
  const [darkCard, setDarkCard] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px), (pointer: coarse)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const detailsTag = [
    s.division && !["*", "?"].includes(s.division)
      ? `Div ${s.division}`
      : "",
    s.batch && !["*", "?"].includes(s.batch) ? `Batch ${s.batch}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const rangeText = `${display(s.start)} – ${display(s.end)}`;
  const shownDates = off.slice(0, 8);
  const extraCount = off.length - shownDates.length;

  const shareLink = async () => {
    const url = window.location.href;
    const summary = `My Attendance Maxxing plan: ${off.length} leave days, ${longest}-day longest break, ${travelText} travel saved (${rangeText}).`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "My Attendance Maxxing Leave Plan",
          text: summary,
          url,
        });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${summary}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copy your share link:", url);
    }
  };

  const downloadPng = () =>
    downloadCardPng({
      darkCard,
      detailsTag,
      target: s.target,
      rangeText,
      off,
      pinned,
      longest,
      travelText,
      periodEnd,
    });

  return (
    <dialog
      ref={dialogRef}
      className="share-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="line">
        <h3>Share your leave plan</h3>
        <button
          type="button"
          className="icon"
          aria-label="Close share popup"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      <div className="share-toolbar">
        <span>Card theme</span>
        <div className="share-theme-toggle" role="group" aria-label="Card theme">
          <button
            type="button"
            className={darkCard ? "active" : ""}
            onClick={() => setDarkCard(true)}
          >
            Black &amp; Neon
          </button>
          <button
            type="button"
            className={!darkCard ? "active" : ""}
            onClick={() => setDarkCard(false)}
          >
            Neon &amp; Black
          </button>
        </div>
      </div>

      <div className={`share-card ${darkCard ? "is-dark" : "is-neon"}`}>
        <div className="share-card-top">
          <img
            src={
              darkCard
                ? "/brand/share-logo-neon.png"
                : "/brand/share-logo-ink.png"
            }
            alt="Attendance Maxxing"
            className="share-brand-logo"
          />
          <span className="share-target">TARGET {s.target}%</span>
        </div>

        <div className="share-card-head">
          <strong>LEAVE PLAN</strong>
          <span>{[detailsTag, rangeText].filter(Boolean).join(" · ")}</span>
        </div>

        <div className="share-card-stats">
          <div>
            <strong>{off.length}</strong>
            <span>Leave days</span>
            <small>
              {pinned} pinned · {off.length - pinned} suggested
            </small>
          </div>
          <div>
            <strong>{longest}</strong>
            <span>Longest break</span>
            <small>Days incl. holidays</small>
          </div>
          <div>
            <strong>{travelText}</strong>
            <span>Travel saved</span>
            <small>Round-trip commute</small>
          </div>
        </div>

        <div className="share-card-dates">
          <span className="share-dates-label">PLANNED LEAVE DATES</span>
          {off.length === 0 ? (
            <p>No leave days planned yet.</p>
          ) : (
            <div className="share-date-chips">
              {shownDates.map((item) => (
                <span key={item.date}>{display(item.date)}</span>
              ))}
              {extraCount > 0 && <span>+{extraCount} more</span>}
            </div>
          )}
        </div>

        <div className="share-card-foot">
          <span>Forecast through {periodEnd}</span>
          <strong>attendancemaxxing</strong>
        </div>
      </div>

      <div className="share-actions">
        {isMobile ? (
          <button type="button" className="primary" onClick={shareLink}>
            {copied ? <Check size={18} /> : <Share2 size={18} />}
            {copied ? "Link copied!" : "Share link"}
          </button>
        ) : (
          <button type="button" className="primary" onClick={downloadPng}>
            <Download size={18} />
            Download PNG
          </button>
        )}
      </div>
    </dialog>
  );
}
