"use client";
import { useEffect, useState } from "react";

type T = { on: string; off: string; denied: string; unsupported: string; hint: string };
const b64 = (s: string) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...raw].map((c) => c.charCodeAt(0))); };

/** "Avísame" button: subscribes this browser to push notifications (voting opened, match preview). */
export default function PushToggle({ t, lang }: { t: T; lang: string }) {
  const [state, setState] = useState<"loading" | "unsupported" | "disabled" | "off" | "on" | "denied" | "busy">("loading");
  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
      const r = await fetch("/api/push").then((x) => x.json()).catch(() => null);
      if (!r?.enabled) return setState("disabled");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })();
  }, []);
  const toggle = async () => {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.ready;
      const cur = await reg.pushManager.getSubscription();
      if (cur) { await fetch("/api/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: cur.endpoint }) }); await cur.unsubscribe(); return setState("off"); }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState("denied");
      const { key } = await fetch("/api/push").then((x) => x.json());
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
      const ok = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON(), lang }) });
      setState(ok.ok ? "on" : "off");
    } catch { setState("off"); }
  };
  if (state === "loading" || state === "disabled") return null;
  if (state === "unsupported") return <p className="mvp-note">{t.unsupported}</p>;
  if (state === "denied") return <p className="mvp-note">{t.denied}</p>;
  return (
    <span className="pushbtn">
      <button type="button" className={`btn${state === "on" ? " solid" : ""}`} disabled={state === "busy"} onClick={toggle}>{state === "on" ? `🔔 ${t.on}` : `🔕 ${t.off}`}</button>
      {state === "off" && <small>{t.hint}</small>}
    </span>
  );
}
