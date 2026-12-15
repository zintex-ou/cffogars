"use client";
import { useState } from "react";

/** Share buttons for a match: WhatsApp (prefilled text), native share where available, copy link. */
export default function ShareBar({ text, url, t }: { text: string; url: string; t: { share: string; whatsapp: string; copy: string; copied: string } }) {
  const [done, setDone] = useState(false);
  const full = `${text}\n${url}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(full)}`;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const copy = async () => { try { await navigator.clipboard.writeText(full); setDone(true); setTimeout(() => setDone(false), 1800); } catch {} };
  const native = async () => { try { await navigator.share({ text, url }); } catch {} };
  return (
    <div className="sharebar">
      <a className="btn wa" href={wa} target="_blank" rel="noopener">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.1.6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z"/></svg>
        {t.whatsapp}
      </a>
      {canShare && <button type="button" className="btn" onClick={native}>{t.share}</button>}
      <button type="button" className="btn ghost" onClick={copy}>{done ? t.copied : t.copy}</button>
    </div>
  );
}
