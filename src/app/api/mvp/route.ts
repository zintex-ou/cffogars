import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { userFromCookie, type User } from "@/lib/guestbook";
import { getFeed, played } from "@/lib/league";
import { voteState, isVoter, castVote, myVote, results, totalVotes } from "@/lib/mvp";

export const dynamic = "force-dynamic";

async function payload(matchId: number, u: User | null) {
  const feed = await getFeed();
  const m = feed?.matches.find((x) => x.id === matchId);
  if (!feed || !m || !played(m)) return null;
  const state = voteState(m);
  const userId = u?.id ?? null;
  const mine = userId ? myVote(matchId, userId) : null;
  const total = totalVotes(matchId);
  return { matchId, state, canVote: !!userId && isVoter(userId) && state === "open" && mine == null, loggedIn: !!userId, approved: !!userId && isVoter(userId), myVote: mine, self: u?.player_id ?? null, total, results: results(matchId) };
}

export async function GET(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("match"));
  const u = userFromCookie((await cookies()).get("gbu")?.value);
  const p = await payload(id, u);
  return p ? NextResponse.json(p) : NextResponse.json({ error: "not found" }, { status: 404 });
}

export async function POST(req: Request) {
  let b: { matchId?: number; playerId?: number };
  try { b = await req.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  const u = userFromCookie((await cookies()).get("gbu")?.value);
  if (!u) return NextResponse.json({ error: "login" }, { status: 401 });
  if (!isVoter(u.id)) return NextResponse.json({ error: "notapproved" }, { status: 403 });
  const feed = await getFeed();
  const m = feed?.matches.find((x) => x.id === Number(b.matchId));
  if (!feed || !m || !played(m)) return NextResponse.json({ error: "nomatch" }, { status: 404 });
  if (voteState(m) !== "open") return NextResponse.json({ error: "closed" }, { status: 409 });
  const candidates = (m.lineup?.length ? m.lineup : feed.squad.map((p) => p.id));
  if (!candidates.includes(Number(b.playerId))) return NextResponse.json({ error: "noplayer" }, { status: 400 });
  // players linked to their account cannot vote for themselves
  if (u.player_id && Number(b.playerId) === u.player_id) return NextResponse.json({ error: "self" }, { status: 403 });
  if (!castVote(m.id, u.id, Number(b.playerId))) return NextResponse.json({ error: "voted" }, { status: 409 });
  return NextResponse.json(await payload(m.id, u));
}
