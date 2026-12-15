import Link from "next/link";
import { notFound } from "next/navigation";
import { isLang, t as dict, fmtDate } from "@/lib/i18n";
import { getFeed, getMatch, mapUrl, LEAGUE_URL, type SheetEvent, type SheetPlayer, type TeamInfo } from "@/lib/league";
import { getVideos } from "@/lib/veo";
import { mvpProps } from "@/lib/mvp-view";
import { Badge, NoData } from "@/components/league";
import MvpVote from "@/components/MvpVote";
import { localPhoto } from "@/content/portraits";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { id } = await params;
  const s = await getMatch(Number(id));
  if (!s) return {};
  return { title: s.played ? `${s.home.name} ${s.homeGoals}–${s.awayGoals} ${s.away.name}` : `${s.home.name} – ${s.away.name}` };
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
  const feedMatch = feed.matches.find((m) => m.id === s.id);
  const mvp = s.played && mineInvolved && feedMatch ? await mvpProps(feed, feedMatch, t) : null;

  const isOurs = (teamId: number | null) => teamId === me;
  const name = (e: SheetEvent) => {
    const label = e.playerShort ?? e.player ?? "?";
    return isOurs(e.teamId) ? <Link className="plk" href={`/${lang}/jugador/${e.playerId}`}>{label}</Link> : <span>{label}</span>;
  };
  const icon = (type: SheetEvent["type"]) =>
    type === "groga" ? <span className="cardico y" /> : type === "vermella" ? <span className="cardico r" /> : type === "segona_groga" ? <><span className="cardico y" /><span className="cardico r" /></>
    : type === "pen_fallat" ? <span className="penx" title={t.missedPenShort}>⚽</span> : <span>⚽</span>;
  const suffix = (e: SheetEvent) => e.type === "gol_pen" ? ` (${t.penShort})` : e.type === "pen_fallat" ? ` (${t.missedPenShort})` : e.type === "segona_groga" ? ` (${t.secondYellow})` : "";
  const events = [...s.events].sort((a, b) => (a.minute ?? 999) - (b.minute ?? 999) || a.id - b.id);

  const Side = ({ team, L }: { team: TeamInfo; L: { titulars: SheetPlayer[]; suplents: SheetPlayer[] } }) => {
    const ours = team.id === me;
    const Row = ({ p, bench }: { p: SheetPlayer; bench?: boolean }) => {
      const photo = ours ? localPhoto(p) : null;
      const inner = <>
        {ours && <span className="ph" style={photo ? { backgroundImage: `url(${photo})` } : undefined} />}
        <span className="num">{p.dorsal ?? ""}</span>
        <span className="nm">{p.name} <b>{p.surname}</b>{bench && !p.entered && <small> · {t.didNotPlay}</small>}</span>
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
          <div className={`tm${s.home.id === me ? " me" : ""}`}><Badge team={s.home} size={64} dark={s.home.id === me} /><span>{s.home.name}</span></div>
          <div className="num">{s.played ? <>{s.homeGoals}<span className="dash">–</span>{s.awayGoals}</> : <small>{s.status === "postponed" ? t.notPlayedYet : (s.time ?? t.timeTbc)}</small>}</div>
          <div className={`tm r${s.away.id === me ? " me" : ""}`}><Badge team={s.away} size={64} dark={s.away.id === me} /><span>{s.away.name}</span></div>
        </div>
        <div className="mmeta">
          {out && <span className={`tag out ${out}`}>{out === "W" ? t.win : out === "D" ? t.draw : t.loss}</span>}
          {s.field && <a href={mapUrl(s.field, s.home.town)} target="_blank" rel="noopener">{t.field}: {s.field} ↗</a>}
          {s.referee && <span>{t.referee}: {s.referee}</span>}
          {video && <a href={video.url} target="_blank" rel="noopener">▶ {t.matchVideo} ↗</a>}
          <a href={`${LEAGUE_URL}/partit/${s.id}`} target="_blank" rel="noopener">{t.officialSheet} ↗</a>
        </div>

        {s.played && (
          <div className="mcols">
            <div>
              <h2 className="h-sec rule">{t.incidents}</h2>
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
              {s.lineups && (s.lineups.home.titulars.length + s.lineups.away.titulars.length > 0) && (
                <>
                  <h2 className="h-sec rule">{t.lineups}</h2>
                  <div className="mlineups">
                    <Side team={s.home} L={s.lineups.home} />
                    <Side team={s.away} L={s.lineups.away} />
                  </div>
                </>
              )}
            </div>
          </div>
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
