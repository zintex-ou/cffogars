import { cookies } from "next/headers";
import { userFromCookie } from "./guestbook";
import { type Feed, type Match, leagueAsset, displayName } from "./league";
import { localPhoto } from "@/content/portraits";
import { type Dict } from "./i18n";
import { voteState, isVoter, myVote, results, totalVotes } from "./mvp";
import type { Candidate, MvpT } from "@/components/MvpVote";

export function candidatesFor(feed: Feed, m: Match): Candidate[] {
  const ids = m.lineup?.length ? new Set(m.lineup) : null;
  return feed.squad.filter((p) => !ids || ids.has(p.id)).map((p) => ({ id: p.id, name: p.name, surname: p.surname, dorsal: p.dorsal, photo: localPhoto(p) ?? leagueAsset(p.photo) }));
}
export async function mvpProps(feed: Feed, m: Match, t: Dict) {
  const u = userFromCookie((await cookies()).get("gbu")?.value);
  const state = voteState(m);
  const mine = u ? myVote(m.id, u.id) : null;
  const T: MvpT = { vote: t.mvpVote, yourVote: t.mvpYourVote, open: t.mvpOpen, closed: t.mvpClosed, pending: t.mvpPending, login: t.mvpLogin, notApproved: t.mvpNotApproved, votes: t.mvpVotes, vote1: t.mvpVote1, noVotes: t.mvpNoVotes, nick: t.gbNick, pass: t.gbPass, register: t.gbRegister, errLogin: t.gbErrLogin, tie: t.mvpTie, winner: t.mvpTitle, showAll: t.mvpShowAll, showLess: t.mvpShowLess, self: t.mvpSelf };
  return {
    candidates: candidatesFor(feed, m),
    initial: { state, canVote: !!u && isVoter(u.id) && state === "open" && mine == null, loggedIn: !!u, approved: !!u && isVoter(u.id), myVote: mine, self: u?.player_id ?? null, total: totalVotes(m.id), results: results(m.id) },
    t: T,
    featured: [...new Set(m.events.filter((e) => e.team === "mine" && e.playerId != null).flatMap((e) => [e.playerId as number, ...(e.assistId ? [e.assistId] : [])]))],
  };
}
export const playerName = (feed: Feed, id: number) => { const p = feed.squad.find((x) => x.id === id); return p ? displayName(p) : "?"; };
