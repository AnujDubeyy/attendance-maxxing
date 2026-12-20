"use client";
import { useRef } from "react";
import Image from "next/image";
import { Maximize2, X } from "lucide-react";

export default function Screenshot({ id, label, alt, size }) {
  const dialog = useRef(null);
  const shot = (
    <Image
      src={`/guide/${id}.webp`}
      alt={alt}
      width={size[0]}
      height={size[1]}
      unoptimized
    />
  );
  return (
    <>
      <button
        type="button"
        className="guide-shot"
        aria-label={`Enlarge ${label} screenshot`}
        aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}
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
          {shot}
        </div>
      </dialog>
    </>
  );
}
