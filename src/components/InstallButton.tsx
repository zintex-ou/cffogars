"use client";
import { useEffect, useState } from "react";

type T = { install: string; installed: string; ios: string; android: string; close: string };
type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** "Install the app": uses the browser's install prompt where available (Android/desktop Chrome), shows how-to on iPhone. */
export default function InstallButton({ t }: { t: T }) {
  const [evt, setEvt] = useState<BIP | null>(null);
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios" | "help" | "done">("hidden");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return setMode("done");
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setMode(ios ? "ios" : "help");
    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIP); setMode("prompt"); };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", () => setMode("done"));
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);
  if (mode === "hidden" || mode === "done") return null;
  const click = async () => {
    if (mode === "prompt" && evt) { await evt.prompt(); const r = await evt.userChoice; if (r.outcome === "accepted") setMode("done"); return; }
    setOpen((o) => !o);
  };
  return (
    <span className="installbtn">
      <button type="button" className="btn white" onClick={click}>📲 {t.install}</button>
      {open && mode !== "prompt" && <span className="howto">{mode === "ios" ? t.ios : t.android} <button type="button" onClick={() => setOpen(false)} aria-label={t.close}>✕</button></span>}
    </span>
  );
}
