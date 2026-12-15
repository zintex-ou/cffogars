/** Automatic guestbook posts about MVP voting: one when a match's vote opens, one with the winner when it closes. */
import { usersTable } from "./guestbook";
import { type Feed, type Match, displayName } from "./league";
import { voteState, played, results, totalVotes, winners } from "./mvp";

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

/** Run after the league feed refreshes. Returns a log of what was posted. */
export function announceMvp(feed: Feed): string[] {
  const log: string[] = [];
  const name = (id: number) => { const p = feed.squad.find((x) => x.id === id); return p ? displayName(p) : `#${id}`; };
  for (const m of feed.matches) {
    if (!played(m)) continue;
    const state = voteState(m);
    const old = daysOld(m) > SILENT_AFTER_DAYS;
    if (state === "open" && !posted(m.id, "open")) {
      if (!old && post(`🗳️ Votación MVP abierta · ${score(m)}\nVota a tu mejor jugador del partido (2 días): ${SITE}/es/mvp`)) log.push(`open J${m.round}`);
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
        if (post(text)) log.push(`closed J${m.round}: ${who}`);
      }
      mark(m.id, "closed");
    }
  }
  return log;
}
