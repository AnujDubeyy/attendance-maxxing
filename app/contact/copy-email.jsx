"use client";
import { useState } from "react";
import { Copy, Check } from "lucide-react";

export default function CopyEmail({ address }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setStatus("Copied");
    } catch {
      setStatus("Select the address to copy it.");
    }
  }
  return (
    <button type="button" className="outline" onClick={copy} aria-live="polite">
      {status === "Copied" ? <Check size={16} /> : <Copy size={16} />}{" "}
      {status || "Copy email"}
    </button>
  );
}
