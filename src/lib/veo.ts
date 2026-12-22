import { VIDEOS as MANUAL, type Video } from "@/content/videos";

const CLUB = process.env.VEO_CLUB ?? "cf-fogars";
const WEEK = 7 * 24 * 3600;
type VeoRec = { identifier: string; slug: string; title: string; start: string; created: string; privacy: string; thumbnail: string | null; url: string };
type VeoMatch = { slug: string; title: string; start: string; privacy: string; thumbnail: string | null; url: string };

/** Match slugs added by hand when the club listing is not reachable (newest first). Title, date and thumbnail come from the public match endpoint. */
const SLUGS = [
  "20261219-partido-cf-fogars-v7f7f8f0",
  "20261212-partido-cf-fogars-v0aaf424",
  "20261128-partido-cf-fogars-v70d5772",
  "20261121-partido-cf-fogars-v0afc438",
  "20261114-partido-cf-fogars-v5756ff1",
  "20261107-partido-cf-fogars-v7427b3a",
  "20261031-partido-cf-fogars-v18b3cbb",
];

const clean = (t: string) => t.replace(/^Partido - /i, "").trim() || "CF Fogars";
const slugOf = (url: string) => url.match(/\/matches\/([^/]+)/)?.[1] ?? null;

/** Club listing from app.veo.co (needs the club to be public; the endpoint has started to require a login, so this often fails). */
async function listing(): Promise<Video[]> {
  const r = await fetch(`https://app.veo.co/api/app/clubs/${CLUB}/recordings/?filter=own&page_size=200`, { next: { revalidate: WEEK, tags: ["veo"] }, headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(String(r.status));
  const list = (await r.json()) as VeoRec[];
  return list.filter((v) => v.privacy === "public").map((v) => ({ title: clean(v.title), date: (v.start ?? v.created).slice(0, 10), url: `https://app.veo.co${v.url.startsWith("/") ? v.url : `/matches/${v.slug}/`}`, thumb: v.thumbnail ?? undefined }));
}

/** One public match (title, date, current signed thumbnail). Cached a week; the thumbnail is re-signed on every refresh. */
async function match(slug: string): Promise<Video | null> {
  try {
    const r = await fetch(`https://app.veo.co/api/app/matches/${slug}/`, { next: { revalidate: WEEK, tags: ["veo"] }, headers: { accept: "application/json" } });
    if (!r.ok) return null;
    const m = (await r.json()) as VeoMatch;
    if (m.privacy && m.privacy !== "public") return null;
    return { title: clean(m.title), date: m.start.slice(0, 10), url: `https://app.veo.co/matches/${slug}/`, thumb: m.thumbnail ?? undefined };
  } catch { return null; }
}

/** Public recordings of the club: the listing when available, otherwise the hand-kept slugs plus the manual list. Newest first, one entry per match. */
export async function getVideos(): Promise<Video[]> {
  let out: Video[] = [];
  try { out = await listing(); } catch {}
  if (!out.length) {
    const recent = (await Promise.all(SLUGS.map(match))).filter((v): v is Video => !!v);
    out = [...recent, ...MANUAL];
  }
  const seen = new Set<string>();
  return out.filter((v) => { const k = slugOf(v.url) ?? v.url; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => b.date.localeCompare(a.date));
}
