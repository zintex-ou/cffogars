import Link from "next/link";
import { notFound } from "next/navigation";
import { isLang, t as dict, fmtDate } from "@/lib/i18n";
import { getFeed, getMatch, mapUrl, displayName, LEAGUE_URL, type SheetEvent, type SheetPlayer, type TeamInfo } from "@/lib/league";

const SITE = (process.env.SITE_URL ?? "https://cffogars.com").replace(/\/$/, "");
import { getVideos } from "@/lib/veo";
import { mvpProps } from "@/lib/mvp-view";
import { voteState, winners } from "@/lib/mvp";
import { Badge, NoData } from "@/components/league";
import MvpVote from "@/components/MvpVote";
import ShareBar from "@/components/ShareBar";
import { localPhoto } from "@/content/portraits";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { id } = await params;
  const s = await getMatch(Number(id));
  if (!s) return {};
  const title = s.played ? `${s.home.name} ${s.homeGoals}–${s.awayGoals} ${s.away.name}` : `${s.home.name} – ${s.away.name}`;
  const description = `Jornada ${s.round} · ${s.date}${s.time ? ` · ${s.time}` : ""}`;
  const image = `/og/partit/${s.id}`;
  return { title, description, openGraph: { title, description, type: "article", images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [image] } };
}

export default async function Partit({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const [s, feed] = await Promise.all([getMatch(Number(id)), getFeed()]);
  if (!s) notFound();
  if (!feed) return <NoData t={t} />;
  const me = feed.team.id;
  const mineInvolved = s.home.id === me || s.away.id === me;
  const d = fmtDate(lang, s.date);
  const out = !s.played || s.homeGoals == null || s.awayGoals == null ? null
    : s.homeGoals === s.awayGoals ? "D" : (s.home.id === me) === (s.homeGoals > s.awayGoals) ? "W" : "L";
  const video = s.played ? (await getVideos()).find((v) => v.date === s.date) : undefined;
  const ourGoals = s.events.filter((e) => (e.type === "gol" || e.type === "gol_pen") && e.teamId === me).map((e) => `${e.playerShort ?? e.player}${e.minute != null ? ` ${e.minute}'` : ""}`);
  const feedMatch = feed.matches.find((m) => m.id === s.id);
  const mvp = s.played && mineInvolved && feedMatch ? await mvpProps(feed, feedMatch, t) : null;
  const myPos = s.table ? (s.home.id === me ? s.table.home : s.away.id === me ? s.table.away : null) : null;
  const mvpNames = feedMatch && voteState(feedMatch) === "closed" ? winners(feedMatch.id).map((pid) => { const p = feed.squad.find((x) => x.id === pid); return p ? displayName(p) : null; }).filter(Boolean).join(" y ") : "";

  const isOurs = (teamId: number | null) => teamId === me;
  const name = (e: SheetEvent) => {
    const label = e.playerShort ?? e.player ?? "?";
    return isOurs(e.teamId) ? <Link className="plk" href={`/${lang}/jugador/${e.playerId}`}>{label}</Link> : <span>{label}</span>;
  };
  const Goal = ({ kind }: { kind: "gol" | "gol_pen" | "pen_fallat" | "gol_pp" }) => (
    <span className={`gi ${kind}`} title={kind === "gol_pen" ? t.penShort : kind === "pen_fallat" ? t.missedPenShort : kind === "gol_pp" ? t.ownGoal : t.g}>⚽{kind === "gol_pen" && <i>P</i>}{kind === "pen_fallat" && <i className="x">✕</i>}{kind === "gol_pp" && <i className="pp">PP</i>}</span>
  );
  const icon = (type: SheetEvent["type"]) =>
    type === "groga" ? <span className="cardico y" /> : type === "vermella" ? <span className="cardico r" /> : type === "segona_groga" ? <><span className="cardico y" /><span className="cardico r" /></>
    : <Goal kind={type} />;
  const suffix = (e: SheetEvent) => e.type === "gol_pen" ? ` (${t.penShort})` : e.type === "pen_fallat" ? ` (${t.missedPenShort})` : e.type === "gol_pp" ? ` (${t.ownGoal})` : e.type === "segona_groga" ? ` (${t.secondYellow})` : "";
  // only our own line-up: the league has no opponent line-ups
  const ownLineup = s.lineups ? (s.home.id === me ? s.lineups.home : s.away.id === me ? s.lineups.away : null) : null;
  // goals only here; cards are shown next to the names in the line-up
  const events = s.events.filter((e) => e.type === "gol" || e.type === "gol_pen" || e.type === "pen_fallat" || e.type === "gol_pp").sort((a, b) => (a.minute ?? 999) - (b.minute ?? 999) || a.id - b.id);

  const marks = (pid: number) => {
    const mine = s.events.filter((e) => e.playerId === pid);
    const n = (f: (e: SheetEvent) => boolean) => mine.filter(f).length;
    return { goals: n((e) => e.type === "gol"), pens: n((e) => e.type === "gol_pen"), own: n((e) => e.type === "gol_pp"), missed: n((e) => e.type === "pen_fallat"), assists: s.events.filter((e) => e.assistId === pid).length,
      yellows: n((e) => e.type === "groga"), second: n((e) => e.type === "segona_groga"), reds: n((e) => e.type === "vermella") };
  };
  const Boot = () => <svg className="boot" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M3 15.5c0-.8.6-1.5 1.4-1.5H9l2.2-5.3c.3-.7 1-1.2 1.8-1.2h.8c.7 0 1.2.6 1.1 1.3L14 13h3.5c.9 0 1.7.5 2.1 1.3l.9 1.7c.4.9-.2 2-1.3 2H4.4c-.8 0-1.4-.7-1.4-1.5z"/><circle cx="19.5" cy="7" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>;
  const Sub = () => <svg className="subi" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M4 9h11l-3-3" fill="none" stroke="#1a9e3f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M20 15H9l3 3" fill="none" stroke="#d33" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  const Marks = ({ pid, sub }: { pid: number; sub?: boolean }) => {
    const k = marks(pid);
    if (!sub && !k.goals && !k.pens && !k.own && !k.missed && !k.assists && !k.yellows && !k.second && !k.reds) return null;
    return (
      <span className="mk">
        {sub && <span title={t.sub}><Sub /></span>}
        {Array.from({ length: k.goals }).map((_, i) => <Goal key={`g${i}`} kind="gol" />)}
        {Array.from({ length: k.pens }).map((_, i) => <Goal key={`p${i}`} kind="gol_pen" />)}
        {Array.from({ length: k.missed }).map((_, i) => <Goal key={`m${i}`} kind="pen_fallat" />)}
        {Array.from({ length: k.own }).map((_, i) => <Goal key={`o${i}`} kind="gol_pp" />)}
        {Array.from({ length: k.assists }).map((_, i) => <span key={`a${i}`} title={t.assistsFull}><Boot /></span>)}
        {Array.from({ length: k.yellows }).map((_, i) => <span key={`y${i}`} title={t.yellowsFull}><span className="cardico y" /></span>)}
        {k.second > 0 && <span className="c2" title={t.secondYellow}><span className="cardico y" /><span className="cardico r" /></span>}
        {Array.from({ length: k.reds }).map((_, i) => <span key={`r${i}`} title={t.redsFull}><span className="cardico r" /></span>)}
      </span>
    );
  };
  const Side = ({ team, L }: { team: TeamInfo; L: { titulars: SheetPlayer[]; suplents: SheetPlayer[] } }) => {
    const ours = team.id === me;
    const Row = ({ p, bench }: { p: SheetPlayer; bench?: boolean }) => {
      const photo = ours ? localPhoto(p) : null;
      const inner = <>
        {ours && <span className="ph" style={photo ? { backgroundImage: `url(${photo})` } : undefined} />}
        <span className="num">{p.dorsal ?? ""}</span>
        <span className="nm">{p.name} <b>{p.surname}</b>{p.position === "POR" && <small> ({t.gkShort})</small>}{bench && !p.entered && <small> · {t.didNotPlay}</small>}</span>
        <Marks pid={p.id} sub={bench && p.entered} />
      </>;
      return ours ? <Link className="lp" href={`/${lang}/jugador/${p.id}`}>{inner}</Link> : <span className="lp">{inner}</span>;
    };
    return (
      <div className={`lineup${ours ? " ours" : ""}`}>
        <h3><Badge team={team} size={26} dark={ours} />{team.name}</h3>
        <div className="lh">{t.starters}</div>
        <div className="ll">{L.titulars.map((p) => <Row key={p.id} p={p} />)}</div>
        {L.suplents.length > 0 && <><div className="lh">{t.subs}</div><div className="ll">{L.suplents.map((p) => <Row key={p.id} p={p} bench />)}</div></>}
      </div>
    );
  };

  return (
    <main>
      <section className="page-hero"><div className="wrap">
        <div>
          <div className="kicker">{t.md} {s.round} · {d.day} {d.long}{s.time ? ` · ${s.time}` : ""}</div>
          <h1 className="h-page">{t.matchSheet}</h1>
        </div>
        <Link className="btn white" href={`/${lang}/${s.played ? "resultats" : "calendari"}`}>← {s.played ? t.backToResults : t.fixtures}</Link>
      </div></section>

      <section className="wrap section mpage">
        <div className={`mscore${out ? " " + out : ""}`}>
          <div className={`tm${s.home.id === me ? " me" : ""}`}><Badge team={s.home} size={64} dark={s.home.id === me} />{s.home.id === me ? <span>{s.home.name}</span> : <Link href={`/${lang}/rival/${s.home.slug}`}>{s.home.name}</Link>}</div>
          <div className="num">{s.played ? <>{s.homeGoals}<span className="dash">–</span>{s.awayGoals}</> : <small>{s.status === "postponed" ? t.notPlayedYet : (s.time ?? t.timeTbc)}</small>}</div>
          <div className={`tm r${s.away.id === me ? " me" : ""}`}><Badge team={s.away} size={64} dark={s.away.id === me} />{s.away.id === me ? <span>{s.away.name}</span> : <Link href={`/${lang}/rival/${s.away.slug}`}>{s.away.name}</Link>}</div>
        </div>
        <div className="mmeta">
          {out && <span className={`tag out ${out}`}>{out === "W" ? t.win : out === "D" ? t.draw : t.loss}</span>}
          {s.field && <a href={mapUrl(s.field, s.home.town)} target="_blank" rel="noopener">{t.field}: {s.field} ↗</a>}
          {s.referee && <span>{t.referee}: {s.referee}</span>}
          {video && <a href={video.url} target="_blank" rel="noopener">▶ {t.matchVideo} ↗</a>}
          <a href={`${LEAGUE_URL}/partit/${s.id}`} target="_blank" rel="noopener">{t.officialSheet} ↗</a>
        </div>

        {s.played && (
          <ShareBar url={`${SITE}/${lang}/partit/${s.id}`} t={{ share: t.share, whatsapp: t.shareWhatsapp, copy: t.copyLink, copied: t.copied }}
            text={[`${out === "W" ? "✅" : out === "D" ? "🤝" : "❌"} J${s.round} · ${s.home.name} ${s.homeGoals}–${s.awayGoals} ${s.away.name}`,
              ...(ourGoals.length ? [`⚽ ${ourGoals.join(", ")}`] : []),
              ...(mvpNames ? [`★ MVP: ${mvpNames}`] : []),
              ...(myPos ? [`📊 ${myPos.pos}º · ${myPos.pts} pts${myPos.prevPos && myPos.prevPos !== myPos.pos ? ` (${myPos.prevPos > myPos.pos ? "↑" : "↓"}${Math.abs(myPos.prevPos - myPos.pos)})` : ""}`] : [])].join("\n")} />
        )}
        {s.played && (
          <div className="mcols">
            <div>
              <h2 className="h-sec rule">{t.g}</h2>
              {events.length === 0 ? <p className="muted">{t.noIncidents}</p> : (
                <ul className="mev">
                  {events.map((e) => (
                    <li key={e.id} className={e.teamId === s.home.id ? "h" : "a"}>
                      <span className="min">{e.minute != null ? `${e.minute}'` : ""}</span>
                      <span className="ic">{icon(e.type)}</span>
                      <span className="who">{name(e)}{suffix(e)}{e.assistId && <small> · {isOurs(e.teamId) ? <Link className="plk" href={`/${lang}/jugador/${e.assistId}`}>{e.assistShort ?? e.assist}</Link> : e.assistShort ?? e.assist}</small>}</span>
                    </li>
                  ))}
                </ul>
              )}
              {mvp && feedMatch && (
                <>
                  <h2 className="h-sec rule" style={{ marginTop: 36 }}>{t.mvpTitle}</h2>
                  <MvpVote matchId={feedMatch.id} candidates={mvp.candidates} initial={mvp.initial} t={mvp.t} lang={lang} compact={5} featured={mvp.featured} />
                </>
              )}
            </div>
            <div>
              {ownLineup && ownLineup.titulars.length + ownLineup.suplents.length > 0 && (
                <>
                  <h2 className="h-sec rule">{t.lineup}</h2>
                  <div className="mlineups">
                    <Side team={s.home.id === me ? s.home : s.away} L={ownLineup} />
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {s.form && (s.form.home.length + s.form.away.length > 0) && (
          <>
            <h2 className="h-sec rule" style={{ marginTop: 36 }}>{t.formTitle}</h2>
            <div className="forms">
              {[{ team: s.home, f: s.form.home, pos: s.table?.home }, { team: s.away, f: s.form.away, pos: s.table?.away }].map(({ team, f, pos }) => (
                <div key={team.id} className="form">
                  <h3><Badge team={team} size={26} dark={team.id === me} />{team.name}{pos && <small>{pos.pos}º · {pos.pts} {t.pts} · {pos.gf}:{pos.gc}</small>}</h3>
                  <div className="fdots">{[...f].reverse().map((x) => <Link key={x.id} href={`/${lang}/partit/${x.id}`} className={`fd ${x.r}`} title={`J${x.round} · ${x.home.name} ${x.homeGoals}–${x.awayGoals} ${x.away.name}`}>{x.r === "W" ? t.wShort : x.r === "D" ? t.dShort : t.lShort}</Link>)}</div>
                  <ul className="flist">{f.map((x) => (
                    <li key={x.id}><Link href={`/${lang}/partit/${x.id}`} className="jm"><span style={{ color: "var(--muted)", fontSize: 12 }}>J{x.round}</span><span className={x.home.id === team.id ? "me" : ""}>{x.home.name}</span><b className="sc">{x.homeGoals}–{x.awayGoals}</b><span className={x.away.id === team.id ? "me" : ""}>{x.away.name}</span></Link></li>
                  ))}</ul>
                </div>
              ))}
            </div>
          </>
        )}

        <h2 className="h-sec rule" style={{ marginTop: 36 }}>{t.h2h}</h2>
        {s.h2h.meetings.length === 0 ? <p className="muted">{t.noH2h}</p> : (
          <>
            <p className="muted" style={{ marginTop: 10 }}>{t.balance}: {s.home.short ?? s.home.name} {s.h2h.wins.home} · {t.draws} {s.h2h.wins.draws} · {s.away.short ?? s.away.name} {s.h2h.wins.away} ({s.h2h.goals.home}–{s.h2h.goals.away})</p>
            <div className="scroll"><table className="tbl" style={{ minWidth: 520 }}>
              <tbody>{s.h2h.meetings.map((m) => (
                <tr key={m.id}>
                  <td className="l" style={{ whiteSpace: "nowrap", color: "var(--muted)" }}>{m.season} · {fmtDate(lang, m.date).short}</td>
                  <td className="l"><Link href={`/${lang}/partit/${m.id}`} className="jm">
                    <span className={m.home.id === me ? "me" : ""}><Badge team={m.home} size={22} dark={m.home.id === me} />{m.home.name}</span>
                    <b className="sc">{m.homeGoals}–{m.awayGoals}</b>
                    <span className={m.away.id === me ? "me" : ""}>{m.away.name}<Badge team={m.away} size={22} dark={m.away.id === me} /></span>
                  </Link></td>
                </tr>
              ))}</tbody>
            </table></div>
          </>
        )}
      </section>
    </main>
  );
}
