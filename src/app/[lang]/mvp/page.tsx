import PushToggle from "@/components/PushToggle";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLang, t as dict, fmtDate } from "@/lib/i18n";
import { getFeed, played, isMine } from "@/lib/league";
import { NoData, Badge } from "@/components/league";
import MvpVote from "@/components/MvpVote";
import { mvpProps, playerName } from "@/lib/mvp-view";
import { voteState, winners, mvpTable } from "@/lib/mvp";
import { localPhoto } from "@/content/portraits";
import { leagueAsset } from "@/lib/league";

export const dynamic = "force-dynamic";

export default async function Mvp({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const feed = await getFeed();
  if (!feed) return <NoData t={t} />;
  const matches = feed.matches.filter(played).sort((a, b) => b.date.localeCompare(a.date) || b.round - a.round);
  const table = [...mvpTable(matches).entries()].sort((a, b) => b[1] - a[1]);
  const current = matches.find((m) => voteState(m) === "open") ?? matches[0];
  const cur = current ? await mvpProps(feed, current, t) : null;
  return (
    <main>
      <section className="page-hero"><div className="wrap">
        <div><div className="kicker">{t.mvpKicker}</div><h1 className="h-page">{t.mvpTitle}</h1></div>
      </div></section>
      <section className="wrap section" style={{ display: "flex", flexWrap: "wrap", gap: "clamp(32px,5vw,72px)", alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 360px", maxWidth: 560 }}>
          <p style={{ margin: "0 0 18px", fontSize: 17, color: "var(--ink-2)" }}>{t.mvpIntro}</p>
          <PushToggle lang={lang} t={{ on: t.pushOn, off: t.pushOff, denied: t.pushDenied, unsupported: t.pushUnsupported, hint: t.pushHint }} />
          {current && cur ? (
            <>
              <div className="mvp-match">
                <span className="j">J{current.round} · {fmtDate(lang, current.date).short}</span>
                <span className={isMine(feed, current) ? "me" : ""}><Badge team={current.home} size={24} dark={isMine(feed, current)} />{current.home.name}</span>
                <b>{current.homeGoals}–{current.awayGoals}</b>
                <span className={isMine(feed, current) ? "" : "me"}>{current.away.name}<Badge team={current.away} size={24} dark={!isMine(feed, current)} /></span>
              </div>
              <MvpVote matchId={current.id} candidates={cur.candidates} initial={cur.initial} t={cur.t} lang={lang} featured={cur.featured} />
            </>
          ) : <p style={{ color: "var(--muted)" }}>{t.mvpPending}</p>}
        </div>
        <div style={{ flex: "1 1 300px", minWidth: 0 }}>
          <h2 className="h-sec rule">{t.mvpRanking}</h2>
          {table.length === 0 ? <p style={{ color: "var(--muted)" }}>{t.mvpNoVotes}</p> : (
            <div className="mvp-rank">
              {table.map(([pid, n], i) => { const p = feed.squad.find((x) => x.id === pid); const photo = p ? localPhoto(p) ?? leagueAsset(p.photo) : null; return (
                <Link key={pid} href={`/${lang}/jugador/${pid}`} className="row">
                  <span className="rk">{i + 1}</span>
                  <span className="ph" style={photo ? { backgroundImage: `url(${photo})` } : undefined} />
                  <span className="nm">{playerName(feed, pid)}</span>
                  <span className="n">{n} <small>★</small></span>
                </Link>
              ); })}
            </div>
          )}
          <h2 className="h-sec rule" style={{ marginTop: 32 }}>{t.mvpHistory}</h2>
          <div className="mvp-hist">
            {matches.map((m) => { const st = voteState(m); const w = st === "closed" ? winners(m.id) : []; return (
              <div key={m.id} className="row">
                <span className="j">J{m.round}</span>
                <span className="opp">{isMine(feed, m) ? m.away.name : m.home.name} <small>{isMine(feed, m) ? `${m.homeGoals}–${m.awayGoals}` : `${m.awayGoals}–${m.homeGoals}`}</small></span>
                <span className="w">{st === "open" ? <em>{t.mvpOpen}</em> : w.length ? w.map((id) => <Link key={id} className="plk" href={`/${lang}/jugador/${id}`}>{playerName(feed, id)}</Link>).reduce<React.ReactNode[]>((acc, x, i) => (i ? [...acc, " · ", x] : [x]), []) : "—"}</span>
              </div>
            ); })}
          </div>
        </div>
      </section>
    </main>
  );
}
