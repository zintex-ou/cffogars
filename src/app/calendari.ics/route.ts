import { getFeed, played } from "@/lib/league";
import { CLUB } from "@/content/club";

export const dynamic = "force-dynamic";

const SITE = (process.env.SITE_URL ?? "https://cffogars.com").replace(/\/$/, "");
const TZ = "Europe/Madrid";
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const fold = (line: string) => { const out: string[] = []; let s = line; while (Buffer.byteLength(s) > 70) { let cut = 70; while (Buffer.byteLength(s.slice(0, cut)) > 70) cut--; out.push(s.slice(0, cut)); s = " " + s.slice(cut); } out.push(s); return out.join("\r\n"); };
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

/** iCalendar subscription with all the team's matches (kick-off time when known, result in the title once played). */
export async function GET() {
  const feed = await getFeed();
  if (!feed) return new Response("no data", { status: 503 });
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//${esc(CLUB.name)}//Calendari//ES`, "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(CLUB.name)}`, `X-WR-TIMEZONE:${TZ}`, "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H",
    "BEGIN:VTIMEZONE", `TZID:${TZ}`, "BEGIN:STANDARD", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "END:STANDARD",
    "BEGIN:DAYLIGHT", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "END:DAYLIGHT", "END:VTIMEZONE"];
  const now = stamp(new Date());
  for (const m of feed.matches) {
    if (m.status === "cancelled") continue;
    const home = m.home.id === feed.team.id;
    const opp = home ? m.away.name : m.home.name;
    const score = played(m) ? ` ${m.homeGoals}–${m.awayGoals}` : "";
    const summary = `${m.home.name}${score} – ${m.away.name}${m.status === "postponed" ? " (aplazado)" : ""}`;
    const [y, mo, d] = m.date.split("-");
    const dt = m.time && /^\d{1,2}:\d{2}/.test(m.time) ? `${y}${mo}${d}T${m.time.slice(0, 5).replace(":", "").padStart(4, "0")}00` : null;
    const desc = [`J${m.round} · ${home ? "Casa" : "Fuera"} vs ${opp}`, m.field ? `Campo: ${m.field}` : "", `${SITE}/es/partit/${m.id}`].filter(Boolean).join("\n");
    lines.push("BEGIN:VEVENT", `UID:match-${m.id}@cffogars.com`, `DTSTAMP:${now}`, `SEQUENCE:${played(m) ? 2 : 1}`,
      ...(dt ? [`DTSTART;TZID=${TZ}:${dt}`, "DURATION:PT1H45M"] : [`DTSTART;VALUE=DATE:${y}${mo}${d}`]),
      fold(`SUMMARY:${esc(summary)}`), fold(`DESCRIPTION:${esc(desc)}`), ...(m.field ? [fold(`LOCATION:${esc([m.field, m.home.town].filter(Boolean).join(", "))}`)] : []),
      `URL:${SITE}/es/partit/${m.id}`, `STATUS:${m.status === "postponed" ? "TENTATIVE" : "CONFIRMED"}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.join("\r\n") + "\r\n", { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="cffogars.ics"', "cache-control": "public, max-age=1800" } });
}
