import Link from "next/link";
import { notFound } from "next/navigation";
import { isLang, t as dict, posLabel, fmtDate } from "@/lib/i18n";
import { getPlayer, getFeed, leagueAsset, played } from "@/lib/league";
import { mvpTable, results as mvpResults, voteState } from "@/lib/mvp";
import { getHistory, careerWithLegacy } from "@/lib/history";
import { Badge } from "@/components/league";
import { localPhoto } from "@/content/portraits";

export const dynamic = "force-dynamic";

const RATIO: Record<string, number> = { "0": 0.449, "1": 0.23, "2": 0.463, "3": 0.45, "4": 0.477, "5": 0.439, "6": 0.459, "7": 0.458, "8": 0.435, "9": 0.45 };

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { id } = await params;
  const c = await getPlayer(Number(id));
  return c ? { title: `${c.player.name} ${c.player.surname} · ${c.team.name}` } : {};
}

export default async function Jugador({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const c = await getPlayer(Number(id));
  if (!c) notFound();
  const { player: p, team, stats: st, history } = c;
  const feed = await getFeed();
  const mvps = feed && feed.team.id === team.id ? mvpTable(feed.matches).get(p.id) ?? 0 : 0;
  const gk = p.position === "POR";
  const photo = localPhoto(p) ?? leagueAsset(p.photo);
  const label = (r: string) => (t as Record<string, string>)[r] ?? r;
  const hist = [...history].reverse();

  // --- deeper season stats (from the per-match history)
  const mine = (x: { id: number }) => x.id === team.id;
  const fin = history.filter((m) => m.status === "played" || m.status === "walkover");
  const res = (m: typeof history[number]) => { const gf = mine(m.home) ? m.homeGoals! : m.awayGoals!, ga = mine(m.home) ? m.awayGoals! : m.homeGoals!; return gf > ga ? "W" : gf < ga ? "L" : "D"; };
  const starts = fin.filter((m) => !m.sub).length, subs = fin.length - starts;
  const fromPlay = st.goals - st.pen;
  // longest run of consecutive team matches with this player (by round) and of consecutive matches scoring
  const teamRounds = feed ? feed.matches.filter((m) => played(m)).map((m) => m.round).sort((a, b) => a - b) : [];
  const playedRounds = new Set(fin.map((m) => m.round));
  const run = (ok: (r: number) => boolean) => { let best = 0, cur = 0; for (const r of teamRounds) { cur = ok(r) ? cur + 1 : 0; best = Math.max(best, cur); } return best; };
  const runPlayed = run((r) => playedRounds.has(r));
  const scoringRounds = new Set(fin.filter((m) => m.goals > 0).map((m) => m.round));
  const runScoring = run((r) => scoringRounds.has(r));
  let curRun = 0; for (let i = teamRounds.length - 1; i >= 0 && playedRounds.has(teamRounds[i]); i--) curRun++;
  // goals per opponent
  const byOpp = new Map<string, { name: string; goals: number; assists: number; pj: number }>();
  for (const m of fin) { const o = mine(m.home) ? m.away : m.home; const e = byOpp.get(o.name) ?? { name: o.name, goals: 0, assists: 0, pj: 0 }; e.goals += m.goals; e.assists += m.assists; e.pj++; byOpp.set(o.name, e); }
  const favOpp = [...byOpp.values()].filter((o) => o.goals > 0).sort((a, b) => b.goals - a.goals || b.assists - a.assists).slice(0, 3);
  // MVP votes received this season
  const votes = feed ? feed.matches.filter((m) => played(m) && voteState(m) !== "pending").reduce((a, m) => a + (mvpResults(m.id).find((r) => r.playerId === p.id)?.votes ?? 0), 0) : 0;
  // career across seasons (league + earlier seasons kept on the club site)
  const h = feed && feed.team.id === team.id ? await getHistory() : null;
  const career = h ? careerWithLegacy(h.career).find((c) => c.id === p.id) ?? null : null;
  const maxG = Math.max(1, ...fin.map((m) => m.goals + m.assists));
  return (
    <main>
      <section className="page-hero"><div className="wrap">
        <div>
          <div className="kicker">{t.playerCard} · {team.name}</div>
          <h1 className="h-page">{p.name} <span className="jout">{p.surname}</span></h1>
        </div>
        <Link className="btn white" href={`/${lang}/equip`}>← {t.backToSquad}</Link>
      </div></section>

      <section className="wrap jcard">
        <div className="jphoto">
          <div className="ph" style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
            {!photo && <span className="sil"><svg viewBox="0 0 100 90"><circle cx="50" cy="28" r="18" /><path d="M10 90c0-24 18-36 40-36s40 12 40 36z" /></svg></span>}
            {p.dorsal != null && <span className="num" aria-label={String(p.dorsal)}>{String(p.dorsal).split("").map((ch, i) => <span key={i} className="dg" style={{ aspectRatio: String(RATIO[ch] ?? 0.45), ["--m" as string]: `url(/numbers/${ch}.svg)` }} />)}</span>}
          </div>
          <div className="meta">
            <span className="pos">{posLabel(lang, p.position)}</span>
            {p.dorsal != null && <span>· {t.dorsal} {p.dorsal}</span>}
            {p.age != null && <span>· {p.age} {t.age}</span>}
            {st.suspended > 0 && <span className="tag" style={{ background: "var(--card-red)", color: "#fff" }}>{t.suspended} · {st.suspended}</span>}
            {!p.active && <span className="tag">{t.inactive}</span>}
          </div>
        </div>
        <div className="jstats">
          <div className="jgrid">
            <div><b>{st.pj}</b><small>{t.matches}</small></div>
            <div><b>{st.goals}{st.pen ? <em> ({st.pen})</em> : null}</b><small>{t.goalsPen}</small></div>
            <div><b>{st.assists}</b><small>{t.assistsFull}</small></div>
            {gk && <div><b>{st.conceded}</b><small>{t.conceded}</small></div>}
            <div><b>{st.yellows}</b><small><span className="cardico y" />{t.yellowsFull}</small></div>
            <div className={st.reds ? "warn" : ""}><b>{st.reds}</b><small><span className="cardico r" />{t.redsFull}</small></div>
            {mvps > 0 && <div><b>{mvps}</b><small>★ {t.mvpAwards}</small></div>}
          </div>

          {fin.length > 0 && (
            <>
              <h2 className="h-sec rule" style={{ marginTop: 28 }}>{t.seasonChart}</h2>
              <div className="jchart" aria-label={t.seasonChart}>
                {history.map((m) => {
                  const r = m.status === "played" || m.status === "walkover" ? res(m) : null;
                  const hG = m.goals ? Math.max(8, Math.round((m.goals / maxG) * 56)) : 0, hA = m.assists ? Math.max(6, Math.round((m.assists / maxG) * 56)) : 0;
                  return (
                    <Link key={m.id} href={`/${lang}/partit/${m.id}`} className={`jc ${r ?? ""}${m.sub ? " sub" : ""}`} title={`J${m.round} · ${m.home.name} ${m.homeGoals ?? ""}–${m.awayGoals ?? ""} ${m.away.name}${m.goals ? ` · ${m.goals} ${t.goals}` : ""}${m.assists ? ` · ${m.assists} ${t.a}` : ""}`}>
                      <span className="bars"><span className="g" style={{ height: hG }} /><span className="a" style={{ height: hA }} /></span>
                      <span className="rd">{m.round}</span>
                      <span className="rs" />
                    </Link>
                  );
                })}
              </div>
              <div className="jlegend"><span><i className="g" />{t.g}</span><span><i className="a" />{t.assistsFull}</span><span><i className="W" />{t.win}</span><span><i className="D" />{t.draw}</span><span><i className="L" />{t.loss}</span><span className="subl">{t.subLegend}</span></div>

              <div className="jfacts">
                <div><b>{starts}<small>/{subs}</small></b><span>{t.startsSubs}</span></div>
                <div><b>{fromPlay}<small>+{st.pen}</small></b><span>{t.goalsPlayPen}{st.suspended ? "" : ""}</span></div>
                {history.some((m) => m.missedPen) && <div><b>{history.reduce((a, m) => a + m.missedPen, 0)}</b><span>{t.missedPen}</span></div>}
                <div><b>{runPlayed}</b><span>{t.runPlayed}</span></div>
                {runScoring > 1 && <div><b>{runScoring}</b><span>{t.runScoring}</span></div>}
                {curRun > 0 && <div><b>{curRun}</b><span>{t.curRun}</span></div>}
                {votes > 0 && <div><b>{votes}</b><span>{t.mvpVotesGot}</span></div>}
                {career && career.seasons.length > 1 && <div><b>{career.goals}</b><span>{t.careerGoals} · {career.seasons[0]}–{career.seasons[career.seasons.length - 1]}</span></div>}
              </div>
              {favOpp.length > 0 && (
                <p className="jopp">{t.favOpp}: {favOpp.map((o, i) => <span key={o.name}>{i ? " · " : ""}<b>{o.name}</b> {o.goals} {o.goals === 1 ? t.goal1 : t.goals}{o.assists ? ` + ${o.assists} ${t.a.toLowerCase()}` : ""}</span>)}</p>
              )}
            </>
          )}

          {c.sanctions.length > 0 && (
            <>
              <h2 className="h-sec rule" style={{ marginTop: 28 }}>{t.sanctionsHist}</h2>
              <div className="scroll"><table className="tbl" style={{ minWidth: 420 }}>
                <thead><tr><th className="l">{t.reason}</th><th>{t.md}</th><th>{t.matches}</th><th className="r">{t.remaining}</th></tr></thead>
                <tbody>{c.sanctions.map((s, i) => (
                  <tr key={i}><td className="l">{label(s.reason)}{s.notes ? ` — ${s.notes}` : ""}</td><td>{s.startRound ? `J${s.startRound}` : "—"}</td><td>{s.matches}</td><td className="r">{s.remaining > 0 ? <b style={{ color: "var(--card-red)" }}>{s.remaining}</b> : 0}</td></tr>
                ))}</tbody>
              </table></div>
            </>
          )}

          <h2 className="h-sec rule" style={{ marginTop: 28 }}>{t.matches}</h2>
          {hist.length === 0 ? <p style={{ color: "var(--muted)" }}>{t.noMatches}</p> : (
            <div className="scroll"><table className="tbl" style={{ minWidth: 560 }}>
              <thead><tr><th className="l">{t.md}</th><th className="l">{t.match}</th><th>{t.g}</th><th>{t.a}</th><th>{t.yc}</th><th>{t.rc}</th>{gk && <th>{t.concededShort}</th>}</tr></thead>
              <tbody>{hist.map((m) => {
                const mine = (x: { id: number }) => x.id === team.id;
                const fin = m.status === "played" || m.status === "walkover";
                return (
                  <tr key={m.id}>
                    <td className="l" style={{ whiteSpace: "nowrap" }}><b>J{m.round}</b> <span style={{ color: "var(--muted)" }}>{fmtDate(lang, m.date).short}</span></td>
                    <td className="l">
                      <Link href={`/${lang}/partit/${m.id}`} className="jm">
                        <span className={mine(m.home) ? "me" : ""}><Badge team={m.home} size={22} dark={mine(m.home)} />{m.home.name}</span>
                        <b className="sc">{fin ? `${m.homeGoals}–${m.awayGoals}` : "–"}</b>
                        <span className={mine(m.away) ? "me" : ""}>{m.away.name}<Badge team={m.away} size={22} dark={mine(m.away)} /></span>
                      </Link>
                      {m.sub && <span style={{ color: "var(--muted)", fontSize: 12 }}> · {t.sub}</span>}
                    </td>
                    <td style={{ fontFamily: "Barlow Condensed", fontWeight: 800, fontSize: 18, color: "var(--green-dark)" }}>{m.goals ? `${m.goals}${m.pen ? ` (${m.pen})` : ""}` : ""}{m.missedPen ? <span title={t.missedPen} style={{ color: "var(--card-red)", fontSize: 13, marginLeft: 4 }}>✕{m.missedPen > 1 ? m.missedPen : ""}</span> : null}</td>
                    <td>{m.assists || ""}</td>
                    <td>{m.yellows ? Array.from({ length: m.yellows }).map((_, i) => <span key={i} className="cardico y" />) : ""}</td>
                    <td>{m.reds ? Array.from({ length: m.reds }).map((_, i) => <span key={i} className="cardico r" />) : ""}</td>
                    {gk && <td>{m.conceded ?? ""}</td>}
                  </tr>
                );
              })}</tbody>
            </table></div>
          )}
        </div>
      </section>
    </main>
  );
}
