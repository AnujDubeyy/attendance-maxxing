"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import { Maximize2, X, ChevronDown, CalendarDays, Plus } from "lucide-react";

function DatesPreview() {
  return (
    <span className="dates-preview work" aria-hidden="true">
      <span className="dates-preview-heading">College holidays</span>
      <span className="hint">Tick only dates your college closes. Verify festival dates with your college.</span>
      <span className="pair">
        <span className="field">India · state or territory
          <span className="select-trigger">Maharashtra <ChevronDown /></span>
        </span>
        <span className="field">Academic calendar (optional)
          <span className="dates-file"><span>Choose file</span> No file chosen</span>
        </span>
      </span>
      <span className="block">
        <span className="dates-preview-heading">Add a closure or required day</span>
        <span className="pair">
          <span className="field">Name<span className="dates-input">Project review</span></span>
          <span className="field">Treatment<span className="select-trigger">Must attend <ChevronDown /></span></span>
          {["From","Through"].map(label => <span className="field" key={label}>{label}<span className="pick-date"><CalendarDays />15 Jan 2027</span></span>)}
        </span>
        <span className="secondary"><Plus /> Add dates</span>
      </span>
    </span>
  );
}

export default function Screenshot({ id, label, alt, size }) {
  const dialog = useRef(null);
  const [opened, setOpened] = useState(false);
  const src = `/guide/${id}.webp`;
  const shot = id === "dates" ? <DatesPreview /> : (
    <Image
      src={src}
      alt={alt}
      width={size[0]}
      height={size[1]}
      sizes="(max-width: 900px) 84vw, 45vw"
    />
  );
  return (
    <>
      <button
        type="button"
        className="guide-shot"
        aria-label={`Enlarge ${label} screenshot`}
        aria-haspopup="dialog"
        onClick={() => { setOpened(true); dialog.current.showModal(); }}
      >
        {shot}
        <span>
          <Maximize2 size={17} />
        </span>
      </button>
      <dialog
        ref={dialog}
        className="guide-view"
        aria-label={`${label} screenshot`}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="line">
          <h3>{label}</h3>
          <button
            aria-label="Close screenshot"
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
        </div>
        <div className="guide-detail" tabIndex={0}>
          {opened && (id === "dates" ? <DatesPreview /> : <Image src={src} alt={alt} width={size[0]} height={size[1]} unoptimized />)}
        </div>
      </dialog>
    </>
  );
}
