import Link from "next/link";
import { notFound } from "next/navigation";
import { isLang, t as dict, fmtDate } from "@/lib/i18n";
import { getFeed, leagueAsset, type TeamInfo } from "@/lib/league";
import { getHistory, summary, onThisDay, type Seq, type Streak } from "@/lib/history";
import { Badge, NoData } from "@/components/league";
import { localPhoto } from "@/content/portraits";
import { CLUB } from "@/content/club";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return isLang(lang) ? { title: `${dict(lang).records} · ${CLUB.name}` } : {};
}

export default async function Records({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const [h, feed] = await Promise.all([getHistory(), getFeed()]);
  if (!h || !feed) return <NoData t={t} />;
  const S = summary(h);
  const me = feed.team.id;
  const today = onThisDay(h);

  const MatchRow = ({ x, value }: { x: Seq; value?: string }) => (
    <tr>
      <td className="l" style={{ whiteSpace: "nowrap", color: "var(--muted)" }}>{x.m.season} · {fmtDate(lang, x.m.date).short}</td>
      <td className="l"><Link href={`/${lang}/partit/${x.m.id}`} className="jm">
        <span className={x.m.mineHome ? "me" : ""}><Badge team={x.m.home} size={22} dark={x.m.mineHome} />{x.m.home.name}</span>
        <b className="sc">{x.m.homeGoals}–{x.m.awayGoals}</b>
        <span className={x.m.mineHome ? "" : "me"}>{x.m.away.name}<Badge team={x.m.away} size={22} dark={!x.m.mineHome} /></span>
      </Link></td>
      {value != null && <td className="r"><b>{value}</b></td>}
    </tr>
  );
  const StreakRow = ({ label, s }: { label: string; s: Streak | null }) => s ? (
    <div className="rec">
      <b>{s.n}</b>
      <div><span>{label}</span><small>{t.fromTo.replace("{a}", `J${s.from.round} ${fmtDate(lang, s.from.date).short}`).replace("{b}", `J${s.to.round} ${fmtDate(lang, s.to.date).short}`)}</small></div>
    </div>
  ) : null;
  const cur = S.streak;
  const curLabel = cur.kind === "W" ? t.streakW : cur.kind === "L" ? t.streakL : t.streakU;
  const PlayerList = ({ title, rows, val, unit }: { title: string; rows: typeof S.topScorers; val: (p: typeof S.topScorers[number]) => number; unit: string }) => (
    <div>
      <h3 className="h-sub">{title}</h3>
      <div className="plist">
        {rows.map((p, i) => {
          const photo = localPhoto(p) ?? leagueAsset(p.photo);
          const inner = <>
            <span className="rk">{i + 1}</span>
            <span className="ph" style={photo ? { backgroundImage: `url(${photo})` } : undefined} />
            <span className="nm">{p.name} <b>{p.surname}</b><small>{p.seasons.length > 1 ? `${p.seasons[0]} – ${p.seasons[p.seasons.length - 1]}` : p.seasons[0] ?? ""}{p.pj > 0 ? ` · ${p.pj} ${t.matchesShort}` : ""}</small></span>
            <span className="v">{val(p)}<small>{unit}</small></span>
          </>;
          return p.id > 0 ? <Link key={p.id} href={`/${lang}/jugador/${p.id}`} className="prow">{inner}</Link> : <span key={p.id} className="prow">{inner}</span>;
        })}
      </div>
    </div>
  );
  const Rec = ({ r }: { r: typeof S.all }) => <>{r.pj} · <b style={{ color: "var(--green-dark)" }}>{r.w}</b>-{r.d}-<b style={{ color: "var(--red)" }}>{r.l}</b> · {r.gf}:{r.ga}</>;

  return (
    <main>
      <section className="page-hero"><div className="wrap">
        <div><div className="kicker">{t.recordsKicker} · {S.bySeason.length} {t.seasonsPlayed.toLowerCase()}</div><h1 className="h-page">{t.records}</h1></div>
        <div className="record">
          <div><b>{S.all.w}</b><small>{t.wins}</small></div>
          <div><b>{S.all.d}</b><small>{t.draws}</small></div>
          <div><b>{S.all.l}</b><small>{t.losses}</small></div>
        </div>
      </div></section>

      <section className="wrap section recpage">
        <div className="rstats">
          <div><b>{S.all.pj}</b><small>{t.matches}</small></div>
          <div><b>{S.all.gf}</b><small>{t.goalsFor}</small></div>
          <div><b>{S.all.ga}</b><small>{t.goalsAgainst}</small></div>
          <div><b>{S.cleanSheets}</b><small>{t.cleanSheetsLbl}</small></div>
          <div><b>{cur.n}</b><small>{t.currentStreak}: {curLabel}</small></div>
        </div>
        <p className="muted" style={{ marginTop: 12 }}>{t.atHome}: <Rec r={S.home} /> &nbsp;·&nbsp; {t.awayFrom}: <Rec r={S.away} /></p>

        {today.length > 0 && (
          <>
            <h2 className="h-sec rule" style={{ marginTop: 40 }}>{t.onThisDay}</h2>
            <div className="scroll"><table className="tbl" style={{ minWidth: 520 }}><tbody>{today.map((x) => <MatchRow key={x.m.id} x={x} />)}</tbody></table></div>
          </>
        )}

        <h2 className="h-sec rule" style={{ marginTop: 40 }}>{t.streaks}</h2>
        <div className="recs">
          <StreakRow label={t.longestUnbeaten} s={S.unbeaten} />
          <StreakRow label={t.longestWinning} s={S.winning} />
          <StreakRow label={t.longestScoring} s={S.scoring} />
          <StreakRow label={t.longestWinless} s={S.winless} />
        </div>

        <h2 className="h-sec rule" style={{ marginTop: 40 }}>{t.biggestWins}</h2>
        <div className="scroll"><table className="tbl" style={{ minWidth: 520 }}><tbody>{S.bestWins.map((x) => <MatchRow key={x.m.id} x={x} value={`+${x.gf - x.ga}`} />)}</tbody></table></div>
        <h2 className="h-sec rule" style={{ marginTop: 40 }}>{t.worstLosses}</h2>
        <div className="scroll"><table className="tbl" style={{ minWidth: 520 }}><tbody>{S.worstLosses.map((x) => <MatchRow key={x.m.id} x={x} value={`−${x.ga - x.gf}`} />)}</tbody></table></div>
        <h2 className="h-sec rule" style={{ marginTop: 40 }}>{t.mostGoalsMatch}</h2>
        <div className="scroll"><table className="tbl" style={{ minWidth: 520 }}><tbody>{S.mostGoals.map((x) => <MatchRow key={x.m.id} x={x} value={String(x.gf + x.ga)} />)}</tbody></table></div>

        <h2 className="h-sec rule" style={{ marginTop: 40 }}>{t.allTime} · {t.team}</h2>
        <div className="mcols" style={{ marginTop: 18 }}>
          <PlayerList title={t.careerScorers} rows={S.topScorers} val={(p) => p.goals} unit={t.goals} />
          <PlayerList title={t.careerApps} rows={S.mostApps} val={(p) => p.pj} unit={t.matchesShort} />
        </div>
        {S.topAssists.length > 0 && <div className="mcols" style={{ marginTop: 18 }}><PlayerList title={t.careerAssists} rows={S.topAssists} val={(p) => p.assists} unit={t.a.toLowerCase()} /></div>}
        <p className="muted" style={{ marginTop: 14, fontSize: 13 }}>{t.legacyNote}: {S.legacy.map((L) => `${L.season} (${L.team}${L.note ? `, ${t.until} ${L.note}` : ""})`).join(" · ")}.</p>

        <h2 className="h-sec rule" style={{ marginTop: 40 }}>{t.bySeason}</h2>
        <div className="scroll"><table className="tbl" style={{ minWidth: 520 }}>
          <thead><tr><th className="l">{t.season}</th><th className="l">{t.group}</th><th>{t.matchesShort}</th><th>{t.wins}</th><th>{t.draws}</th><th>{t.losses}</th><th>{t.GF}</th><th>{t.GA}</th></tr></thead>
          <tbody>{[...S.bySeason].reverse().map((s) => <tr key={s.season}><td className="l"><b>{s.season}</b></td><td className="l">{s.group}</td><td>{s.rec.pj}</td><td>{s.rec.w}</td><td>{s.rec.d}</td><td>{s.rec.l}</td><td>{s.rec.gf}</td><td>{s.rec.ga}</td></tr>)}</tbody>
        </table></div>

        <h2 className="h-sec rule" style={{ marginTop: 40 }}>{t.vsOpponents}</h2>
        <div className="scroll"><table className="tbl" style={{ minWidth: 520 }}>
          <thead><tr><th className="l">{t.opponent}</th><th>{t.matchesShort}</th><th>{t.wins}</th><th>{t.draws}</th><th>{t.losses}</th><th>{t.GF}</th><th>{t.GA}</th></tr></thead>
          <tbody>{S.opponents.map((o) => <tr key={o.team.name}><td className="l"><span className="jm"><Badge team={o.team as TeamInfo} size={22} />{o.team.name}</span></td><td>{o.rec.pj}</td><td>{o.rec.w}</td><td>{o.rec.d}</td><td>{o.rec.l}</td><td>{o.rec.gf}</td><td>{o.rec.ga}</td></tr>)}</tbody>
        </table></div>
        <p className="muted" style={{ marginTop: 10, fontSize: 13 }}>{t.officialFooter}: {h.seasons.join(", ")}</p>
      </section>
    </main>
  );
}
