import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { isLang } from "@/lib/i18n";
import { isAdminCookie, listUsers, listEntriesFull, listMessages, userFromCookie, isAdminUser } from "@/lib/guestbook";
import { getFeed, displayName, played } from "@/lib/league";
import { voteState, totalVotes, results, usersTableState } from "@/lib/mvp";
import Admin from "./Admin";

export const dynamic = "force-dynamic";

export default async function AdminPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const c = await cookies();
  const ok = isAdminCookie(c.get("gba")?.value) || isAdminUser(userFromCookie(c.get("gbu")?.value)?.id);
  const feed = ok ? await getFeed() : null;
  const players = (feed?.squad ?? []).map((p) => ({ id: p.id, label: `${p.dorsal != null ? `#${p.dorsal} ` : ""}${displayName(p)}` })).sort((a, b) => a.label.localeCompare(b.label));
  const name = (id: number) => { const p = feed?.squad.find((x) => x.id === id); return p ? displayName(p) : "?"; };
  const mvps = (feed?.matches ?? []).filter(played).sort((a, b) => b.date.localeCompare(a.date)).map((m) => {
    const r = results(m.id);
    return { id: m.id, label: `J${m.round} · ${m.home.name} ${m.homeGoals}–${m.awayGoals} ${m.away.name}`, state: voteState(m), manual: usersTableState(m.id) != null, total: totalVotes(m.id), top: r.length ? `${name(r[0].playerId)} (${r[0].votes})` : "—" };
  });
  return (
    <main>
      <section className="page-hero"><div className="wrap"><div><div className="kicker">Llibre de visites · MVP</div><h1 className="h-page">Admin</h1></div></div></section>
      <section className="wrap section">
        <Admin authed={ok} users={ok ? listUsers() : []} entries={ok ? listEntriesFull(100) : []} messages={ok ? listMessages() : []} players={players} mvps={ok ? mvps : []} />
      </section>
    </main>
  );
}
