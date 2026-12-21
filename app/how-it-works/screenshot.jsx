"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import { Maximize2, X } from "lucide-react";

export default function Screenshot({ id, label, alt, size }) {
  const dialog = useRef(null);
  const [opened, setOpened] = useState(false);
  const src = id === "dates" ? "/guide/dates.svg" : `/guide/${id}.webp`;
  const shot = (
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
          {opened && <Image src={src} alt={alt} width={size[0]} height={size[1]} unoptimized />}
        </div>
      </dialog>
    </>
  );
}
