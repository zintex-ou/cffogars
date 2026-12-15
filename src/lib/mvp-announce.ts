/** Automatic guestbook posts about MVP voting: one when a match's vote opens, one with the winner when it closes. */
import { usersTable } from "./guestbook";
import { type Feed, type Match, displayName, getMatch } from "./league";
import { voteState, played, results, totalVotes, winners } from "./mvp";
import { sendPush } from "./push";

const SITE = (process.env.SITE_URL ?? "https://cffogars.com").replace(/\/$/, "");
const SILENT_AFTER_DAYS = 10; // matches older than this are marked as posted without posting (avoids a flood on first run)

function tables() {
  const d = usersTable();
  d.exec("CREATE TABLE IF NOT EXISTS mvp_posts (match_id INTEGER NOT NULL, kind TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (match_id, kind))");
  return d;
}
const posted = (matchId: number, kind: string) => !!tables().prepare("SELECT 1 FROM mvp_posts WHERE match_id = ? AND kind = ?").get(matchId, kind);
const mark = (matchId: number, kind: string) => tables().prepare("INSERT OR IGNORE INTO mvp_posts (match_id, kind) VALUES (?, ?)").run(matchId, kind);

/** The club account that signs automatic posts: first admin user, else the first user. */
function author(): { id: number; nick: string } | null {
  const d = tables();
  return (d.prepare("SELECT id, nick FROM users WHERE admin = 1 ORDER BY id LIMIT 1").get() ?? d.prepare("SELECT id, nick FROM users ORDER BY id LIMIT 1").get() ?? null) as { id: number; nick: string } | null;
}
function post(text: string) {
  const a = author();
  if (!a) return false;
  tables().prepare("INSERT INTO entries (name, message, lang, user_id) VALUES (?, ?, 'es', ?)").run(a.nick, text, a.id);
  return true;
}
const score = (m: Match) => `J${m.round} · ${m.home.name} ${m.homeGoals ?? "-"}–${m.awayGoals ?? "-"} ${m.away.name}`;
const daysOld = (m: Match) => (Date.now() - new Date(m.date + "T12:00:00Z").getTime()) / 86400e3;

/** The day before a match: form of both teams, head-to-head, suspended players and birthdays. Posted once per match. */
export async function announcePreview(feed: Feed): Promise<string[]> {
  const log: string[] = [];
  const today = new Date(); const tomorrow = new Date(today.getTime() + 86400e3);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const next = feed.matches.filter((m) => m.status === "scheduled" && (m.date === iso(today) || m.date === iso(tomorrow))).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!next || posted(next.id, "preview")) return log;
  const s = await getMatch(next.id);
  if (!s) return log;
  const me = feed.team.id, home = s.home.id === me, opp = home ? s.away : s.home;
  const seq = (f: { r: string }[]) => f.map((x) => x.r === "W" ? "V" : x.r === "D" ? "E" : "D").reverse().join("");
  const ours = home ? s.form.home : s.form.away, theirs = home ? s.form.away : s.form.home;
  const pos = (p: { pos: number; pts: number } | null) => (p ? `${p.pos}º, ${p.pts} pts` : "");
  const h2h = s.h2h.meetings.length ? `Precedentes: ${home ? s.h2h.wins.home : s.h2h.wins.away} victorias, ${s.h2h.wins.draws} empates, ${home ? s.h2h.wins.away : s.h2h.wins.home} derrotas (${s.h2h.meetings.slice(0, 2).map((x) => `${x.homeGoals}–${x.awayGoals}`).join(", ")})` : "";
  const out = feed.squad.filter((p) => p.suspended > 0).map(displayName);
  const [, mm, dd] = next.date.split("-");
  const bdays = feed.squad.filter((p) => p.birthday === `${mm}-${dd}`).map(displayName);
  const when = next.date === iso(today) ? "Hoy" : "Mañana";
  const text = [
    `📣 ${when} jugamos · J${next.round} · ${s.home.name} – ${s.away.name}${next.time ? ` · ${next.time}` : ""}${s.field ? ` · ${s.field}` : ""}`,
    `Nosotros: ${pos(home ? s.table.home : s.table.away)}${ours.length ? ` · forma ${seq(ours)}` : ""}`,
    `${opp.name}: ${pos(home ? s.table.away : s.table.home)}${theirs.length ? ` · forma ${seq(theirs)}` : ""}`,
    h2h, out.length ? `⛔ Sancionados: ${out.join(", ")}` : "", bdays.length ? `🎂 Cumpleaños: ${bdays.join(", ")}` : "",
    `${SITE}/es/partit/${next.id}`,
  ].filter(Boolean).join("\n");
  if (post(text)) { log.push(`preview J${next.round}`); await sendPush({ title: `${when} jugamos · J${next.round}`, body: `${s.home.name} – ${s.away.name}${next.time ? ` · ${next.time}` : ""}`, url: `/es/partit/${next.id}`, tag: `preview-${next.id}` }); }
  mark(next.id, "preview");
  return log;
}

/** Run after the league feed refreshes. Returns a log of what was posted. */
export async function announceMvp(feed: Feed): Promise<string[]> {
  const log: string[] = [];
  const name = (id: number) => { const p = feed.squad.find((x) => x.id === id); return p ? displayName(p) : `#${id}`; };
  for (const m of feed.matches) {
    if (!played(m)) continue;
    const state = voteState(m);
    const old = daysOld(m) > SILENT_AFTER_DAYS;
    if (state === "open" && !posted(m.id, "open")) {
      if (!old && post(`🗳️ Votación MVP abierta · ${score(m)}\nVota a tu mejor jugador del partido (2 días): ${SITE}/es/mvp`)) { log.push(`open J${m.round}`); await sendPush({ title: "Votación MVP abierta", body: score(m), url: "/es/mvp", tag: `mvp-open-${m.id}` }); }
      mark(m.id, "open");
    }
    if (state === "closed" && !posted(m.id, "closed")) {
      const total = totalVotes(m.id);
      if (!old && total > 0) {
        const w = winners(m.id), top = results(m.id)[0]?.votes ?? 0;
        const who = w.map(name).join(" y ");
        const text = w.length > 1
          ? `🏆 MVP ${score(m)}\n${total} votos. Empate: ${who} (${top} votos cada uno).`
          : `🏆 MVP ${score(m)}\n${total} votos. Ganador: ${who} (${top} votos).`;
        if (post(text)) { log.push(`closed J${m.round}: ${who}`); await sendPush({ title: `MVP ${score(m)}`, body: `${who} (${top} votos)`, url: `/es/partit/${m.id}`, tag: `mvp-closed-${m.id}` }); }
      }
      mark(m.id, "closed");
    }
  }
  return log;
}
