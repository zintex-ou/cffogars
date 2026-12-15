"use client";
/** Subscribe to the fixtures feed: webcal:// opens the phone's calendar app; the plain link works everywhere else. */
export default function CalendarButton({ label, hint }: { label: string; hint: string }) {
  const open = () => {
    const host = window.location.host;
    const webcal = `webcal://${host}/calendari.ics`;
    const ua = navigator.userAgent;
    // iOS/macOS and most phones understand webcal:; others get the file and can import it
    if (/iPhone|iPad|Macintosh|Android/.test(ua)) window.location.href = webcal; else window.location.href = `${window.location.protocol}//${host}/calendari.ics`;
  };
  return (
    <span className="calbtn">
      <button type="button" className="btn white" onClick={open}>📅 {label}</button>
      <small>{hint}</small>
    </span>
  );
}
