/** MVP of the match: one vote per approved user per match. Stored in the guestbook sqlite. */
import { usersTable } from "./guestbook";

export const VOTE_DAYS = 2; // voting stays open this many days after match day unless the admin closes/opens it by hand

function tables() {
  const d = usersTable();
  d.exec(`CREATE TABLE IF NOT EXISTS mvp_votes (
    match_id INTEGER NOT NULL, user_id INTEGER NOT NULL, player_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (match_id, user_id))`);
  d.exec(`CREATE TABLE IF NOT EXISTS mvp_matches (match_id INTEGER PRIMARY KEY, state TEXT)`); // state: 'open' | 'closed' | NULL (automatic)
  try { d.exec("ALTER TABLE mvp_matches ADD COLUMN winner INTEGER"); } catch {} // manually awarded MVP (overrides the vote)
  try { d.exec("ALTER TABLE users ADD COLUMN voter INTEGER NOT NULL DEFAULT 0"); } catch {}
  return d;
}

export type MatchLike = { id: number; date: string; status: string };
export const played = (m: MatchLike) => m.status === "played" || m.status === "walkover";

/** open | closed | pending (not played yet) */
export function voteState(m: MatchLike): "open" | "closed" | "pending" {
  if (!played(m)) return "pending";
  const row = tables().prepare("SELECT state, winner FROM mvp_matches WHERE match_id = ?").get(m.id) as { state: string | null; winner: number | null } | undefined;
  if (row?.winner) return "closed";
  if (row?.state === "open") return "open";
  if (row?.state === "closed") return "closed";
  const limit = new Date(m.date + "T23:59:59Z").getTime() + VOTE_DAYS * 86400e3;
  return Date.now() <= limit ? "open" : "closed";
}
/** manual override for a match, if any */
export function usersTableState(matchId: number): "open" | "closed" | null {
  const row = tables().prepare("SELECT state FROM mvp_matches WHERE match_id = ?").get(matchId) as { state: string | null } | undefined;
  return (row?.state as "open" | "closed" | undefined) ?? null;
}
export function setVoteState(matchId: number, state: "open" | "closed" | null) {
  if (state) tables().prepare("INSERT INTO mvp_matches (match_id, state) VALUES (?, ?) ON CONFLICT(match_id) DO UPDATE SET state = excluded.state").run(matchId, state);
  else tables().prepare("DELETE FROM mvp_matches WHERE match_id = ?").run(matchId);
}

export function isVoter(userId: number) {
  const r = tables().prepare("SELECT voter FROM users WHERE id = ?").get(userId) as { voter: number } | undefined;
  return !!r?.voter;
}
export function setVoter(userId: number, on: boolean) { tables().prepare("UPDATE users SET voter = ? WHERE id = ?").run(on ? 1 : 0, userId); }
export function listVoters(): number[] { return (tables().prepare("SELECT id FROM users WHERE voter = 1").all() as { id: number }[]).map((r) => r.id); }

/** One vote per user per match; a second vote is rejected (returns false). */
export function castVote(matchId: number, userId: number, playerId: number): boolean {
  const r = tables().prepare("INSERT OR IGNORE INTO mvp_votes (match_id, user_id, player_id) VALUES (?, ?, ?)").run(matchId, userId, playerId);
  return r.changes > 0;
}
export function myVote(matchId: number, userId: number): number | null {
  const r = tables().prepare("SELECT player_id FROM mvp_votes WHERE match_id = ? AND user_id = ?").get(matchId, userId) as { player_id: number } | undefined;
  return r?.player_id ?? null;
}
/** votes per player for a match, most first */
export function results(matchId: number): { playerId: number; votes: number }[] {
  return (tables().prepare("SELECT player_id AS playerId, COUNT(*) AS votes FROM mvp_votes WHERE match_id = ? GROUP BY player_id ORDER BY votes DESC, MIN(created_at) ASC").all(matchId) as { playerId: number; votes: number }[]);
}
export function totalVotes(matchId: number) {
  return (tables().prepare("SELECT COUNT(*) AS n FROM mvp_votes WHERE match_id = ?").get(matchId) as { n: number }).n;
}
/** Winner(s) of a match (ties share it). Only meaningful once voting is closed. */
export function manualWinner(matchId: number): number | null {
  const r = tables().prepare("SELECT winner FROM mvp_matches WHERE match_id = ?").get(matchId) as { winner: number | null } | undefined;
  return r?.winner ?? null;
}
export function winners(matchId: number): number[] {
  const manual = manualWinner(matchId);
  if (manual) return [manual];
  const r = results(matchId);
  if (!r.length) return [];
  return r.filter((x) => x.votes === r[0].votes).map((x) => x.playerId);
}
/** MVP counts across closed matches: playerId → number of MVP awards */
export function mvpTable(matches: MatchLike[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const m of matches) {
    if (voteState(m) !== "closed") continue;
    for (const p of winners(m.id)) out.set(p, (out.get(p) ?? 0) + 1);
  }
  return out;
}
export function voterDetails(matchId: number): { userId: number; nick: string; playerId: number; at: string }[] {
  return tables().prepare("SELECT v.user_id AS userId, u.nick, v.player_id AS playerId, v.created_at AS at FROM mvp_votes v JOIN users u ON u.id = v.user_id WHERE v.match_id = ? ORDER BY v.created_at").all(matchId) as { userId: number; nick: string; playerId: number; at: string }[];
}
