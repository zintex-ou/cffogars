/** All-time club history from the league (every season): records, streaks, "on this day". */
import { LEAGUE_API_URL, TEAM_SLUG, type TeamInfo } from "./league";
import { LEGACY_GOALS } from "@/content/legacy-goals";

export type HistMatch = { id: number; season: string; group: string; round: number; date: string; home: TeamInfo; away: TeamInfo; homeGoals: number; awayGoals: number; mineHome: boolean };
export type Career = { id: number; name: string; surname: string; dorsal: number | null; position: string; photo: string | null; active: boolean; seasons: string[]; goals: number; pen: number; assists: number; pj: number; yellows: number; reds: number };
export type History = { team: TeamInfo; seasons: string[]; matches: HistMatch[]; career: Career[]; generatedAt: string };

export async function getHistory(): Promise<History | null> {
  try {
    const res = await fetch(`${LEAGUE_API_URL}/api/public/team/${TEAM_SLUG}/history`, { next: { revalidate: 1800 } });
    if (!res.ok) return null;
    return (await res.json()) as History;
  } catch { return null; }
}

export type Seq = { m: HistMatch; gf: number; ga: number; r: "W" | "D" | "L"; opp: TeamInfo };
export const sequence = (matches: HistMatch[]): Seq[] => matches.map((m) => {
  const gf = m.mineHome ? m.homeGoals : m.awayGoals, ga = m.mineHome ? m.awayGoals : m.homeGoals;
  return { m, gf, ga, r: gf > ga ? "W" : gf < ga ? "L" : "D", opp: m.mineHome ? m.away : m.home };
});

export type Streak = { n: number; from: HistMatch; to: HistMatch };
/** longest run of matches satisfying ok (chronological input) */
export function longest(seq: Seq[], ok: (s: Seq) => boolean): Streak | null {
  let best: Streak | null = null, start = -1;
  for (let i = 0; i <= seq.length; i++) {
    if (i < seq.length && ok(seq[i])) { if (start < 0) start = i; continue; }
    if (start >= 0) { const n = i - start; if (!best || n > best.n) best = { n, from: seq[start].m, to: seq[i - 1].m }; start = -1; }
  }
  return best;
}
export function current(seq: Seq[]): { kind: "W" | "L" | "U" | "N"; n: number } {
  if (!seq.length) return { kind: "N", n: 0 };
  const last = seq[seq.length - 1].r;
  const count = (ok: (r: Seq["r"]) => boolean) => { let n = 0; for (let i = seq.length - 1; i >= 0 && ok(seq[i].r); i--) n++; return n; };
  if (last === "W") return { kind: "W", n: count((r) => r === "W") };
  if (last === "L") return { kind: "L", n: count((r) => r === "L") };
  return { kind: "U", n: count((r) => r !== "L") };
}

export type Record = { w: number; d: number; l: number; gf: number; ga: number; pj: number };
export const record = (xs: Seq[]): Record => ({ pj: xs.length, w: xs.filter((x) => x.r === "W").length, d: xs.filter((x) => x.r === "D").length, l: xs.filter((x) => x.r === "L").length, gf: xs.reduce((a, x) => a + x.gf, 0), ga: xs.reduce((a, x) => a + x.ga, 0) });

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Career list with goals from seasons outside the league database folded in (matched by name fragment). */
export function careerWithLegacy(career: Career[]): Career[] {
  const out = career.map((c) => ({ ...c, seasons: [...c.seasons] }));
  let nextId = -1;
  for (const L of LEGACY_GOALS) for (const [who, goals, display] of L.goals) {
    let c = out.find((x) => norm(`${x.name} ${x.surname}`).includes(norm(who)));
    if (!c) {
      const full = display ?? who; const parts = full.split(" ");
      c = { id: nextId--, name: parts.length > 1 ? parts[0] : "", surname: parts.length > 1 ? parts.slice(1).join(" ") : full, dorsal: null, position: "MIG", photo: null, active: false, seasons: [], goals: 0, pen: 0, assists: 0, pj: 0, yellows: 0, reds: 0 };
      out.push(c);
    }
    c.goals += goals;
    if (!c.seasons.includes(L.season)) c.seasons.push(L.season);
  }
  for (const c of out) c.seasons.sort();
  return out;
}

export function summary(h: History) {
  const career = careerWithLegacy(h.career);
  const seq = sequence(h.matches);
  const bySeason = h.seasons.map((s) => ({ season: s, group: h.matches.find((m) => m.season === s)?.group ?? "", rec: record(seq.filter((x) => x.m.season === s)) })).filter((x) => x.rec.pj > 0);
  const wins = seq.filter((x) => x.r === "W").sort((a, b) => (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || b.m.date.localeCompare(a.m.date));
  const losses = seq.filter((x) => x.r === "L").sort((a, b) => (b.ga - b.gf) - (a.ga - a.gf) || b.ga - a.ga || b.m.date.localeCompare(a.m.date));
  const mostGoals = [...seq].sort((a, b) => (b.gf + b.ga) - (a.gf + a.ga) || b.m.date.localeCompare(a.m.date));
  const mostScored = [...seq].sort((a, b) => b.gf - a.gf || b.m.date.localeCompare(a.m.date));
  // opponents: all-time record against each club (by name)
  const opp = new Map<string, { team: TeamInfo; rec: Record }>();
  for (const x of seq) { const k = x.opp.name.trim().toLowerCase(); const o = opp.get(k) ?? { team: x.opp, rec: { pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 } }; o.team = x.opp; o.rec.pj++; o.rec[x.r === "W" ? "w" : x.r === "D" ? "d" : "l"]++; o.rec.gf += x.gf; o.rec.ga += x.ga; opp.set(k, o); }
  const opponents = [...opp.values()].sort((a, b) => b.rec.pj - a.rec.pj || a.team.name.localeCompare(b.team.name));
  return {
    seq, all: record(seq), home: record(seq.filter((x) => x.m.mineHome)), away: record(seq.filter((x) => !x.m.mineHome)), bySeason,
    bestWins: wins.slice(0, 5), worstLosses: losses.slice(0, 3), mostGoals: mostGoals.slice(0, 3), mostScored: mostScored.slice(0, 3),
    cleanSheets: seq.filter((x) => x.ga === 0).length,
    unbeaten: longest(seq, (x) => x.r !== "L"), winning: longest(seq, (x) => x.r === "W"), scoring: longest(seq, (x) => x.gf > 0), winless: longest(seq, (x) => x.r !== "W"),
    streak: current(seq), opponents,
    topScorers: career.filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals || a.pj - b.pj).slice(0, 10),
    mostApps: career.filter((p) => p.pj > 0).sort((a, b) => b.pj - a.pj || b.goals - a.goals).slice(0, 10),
    topAssists: career.filter((p) => p.assists > 0).sort((a, b) => b.assists - a.assists).slice(0, 5),
    legacy: LEGACY_GOALS,
  };
}

/** Matches from earlier seasons played within ±days of today's calendar date. */
export function onThisDay(h: History, today = new Date(), days = 3): Seq[] {
  const t0 = Date.UTC(2001, today.getUTCMonth(), today.getUTCDate());
  const near = (iso: string) => { const [, m, d] = iso.split("-").map(Number); const diff = Math.abs(Date.UTC(2001, m - 1, d) - t0) / 86400e3; return Math.min(diff, 365 - diff) <= days; };
  const old = (iso: string) => today.getTime() - new Date(iso + "T12:00:00Z").getTime() > 300 * 86400e3; // earlier seasons only
  return sequence(h.matches).filter((x) => old(x.m.date) && near(x.m.date)).sort((a, b) => b.m.date.localeCompare(a.m.date));
}
