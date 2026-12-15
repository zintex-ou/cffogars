"use client";
import { useEffect, useState } from "react";

type T = { install: string; step1: string; step1Safari: string; step1Chrome: string; step2: string; step3: string; android: string; close: string; title: string };
type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const ShareIcon = () => <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M12 3v12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none"/><path d="M8 7l4-4 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M6 11v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none"/></svg>;
const PlusIcon = () => <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="2" fill="none"/><path d="M12 8v8M8 12h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>;
const DotsIcon = () => <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><circle cx="12" cy="5" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="19" r="2" fill="currentColor"/></svg>;

/** "Install the app": native prompt where the browser offers one (Android/desktop Chrome), an illustrated step guide elsewhere. */
export default function InstallButton({ t }: { t: T }) {
  const [evt, setEvt] = useState<BIP | null>(null);
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios" | "android" | "done">("hidden");
  const [iosChrome, setIosChrome] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return setMode("done");
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIosChrome(/CriOS/.test(ua));
    setMode(ios ? "ios" : "android");
    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIP); setMode("prompt"); };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", () => setMode("done"));
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);
  if (mode === "hidden" || mode === "done") return null;
  const click = async () => {
    if (mode === "prompt" && evt) { await evt.prompt(); const r = await evt.userChoice; if (r.outcome === "accepted") setMode("done"); return; }
    setOpen(true);
  };
  return (
    <>
      <button type="button" className="btn white" onClick={click}>📲 {t.install}</button>
      {open && (
        <div className="sheet-bg" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-h"><b>{t.title}</b><button type="button" onClick={() => setOpen(false)} aria-label={t.close}>✕</button></div>
            {mode === "ios" ? (
              <ol className="steps">
                <li><span className="ico"><ShareIcon /></span><span><b>{t.step1}</b><small>{iosChrome ? t.step1Chrome : t.step1Safari}</small></span></li>
                <li><span className="ico"><PlusIcon /></span><span><b>{t.step2}</b></span></li>
                <li><span className="ico ok">✓</span><span><b>{t.step3}</b></span></li>
              </ol>
            ) : (
              <ol className="steps">
                <li><span className="ico"><DotsIcon /></span><span><b>{t.android}</b></span></li>
                <li><span className="ico ok">✓</span><span><b>{t.step3}</b></span></li>
              </ol>
            )}
          </div>
        </div>
      )}
    </>
  );
}
