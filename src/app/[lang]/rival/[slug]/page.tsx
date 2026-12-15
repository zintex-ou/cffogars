import Link from "next/link";
import { notFound } from "next/navigation";
import { isLang, t as dict, fmtDate } from "@/lib/i18n";
import { getFeed, getTeamFeed, played, mapUrl, leagueAsset, LEAGUE_URL, type Match } from "@/lib/league";
import { getHistory, sequence } from "@/lib/history";
import { Badge, NoData } from "@/components/league";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { slug } = await params;
  const f = await getTeamFeed(slug);
  return f ? { title: f.team.name } : {};
}

export default async function Rival({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const [f, ours, hist] = await Promise.all([getTeamFeed(slug), getFeed(), getHistory()]);
  if (!f) notFound();
  if (!ours) return <NoData t={t} />;
  const me = ours.team.id;
  const them = f.team;
  const row = f.standings.find((r) => r.team.id === them.id);
  const res = (m: Match) => { const h = m.home.id === them.id; const gf = h ? m.homeGoals! : m.awayGoals!, ga = h ? m.awayGoals! : m.homeGoals!; return gf > ga ? "W" : gf < ga ? "L" : "D"; };
  const playedList = f.matches.filter(played).sort((a, b) => b.date.localeCompare(a.date) || b.round - a.round);
  const form = playedList.slice(0, 5);
  const next = f.matches.filter((m) => m.status === "scheduled").sort((a, b) => a.date.localeCompare(b.date))[0];
  const scorers = [...f.squad].filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals || b.assists - a.assists).slice(0, 8);
  const key = them.name.trim().toLowerCase();
  const meetings = hist ? sequence(hist.matches).filter((x) => x.opp.name.trim().toLowerCase() === key).sort((a, b) => b.m.date.localeCompare(a.m.date)) : [];
  const rec = { w: meetings.filter((x) => x.r === "W").length, d: meetings.filter((x) => x.r === "D").length, l: meetings.filter((x) => x.r === "L").length, gf: meetings.reduce((a, x) => a + x.gf, 0), ga: meetings.reduce((a, x) => a + x.ga, 0) };
  const upcoming = ours.matches.filter((m) => m.status === "scheduled" && (m.home.id === them.id || m.away.id === them.id)).sort((a, b) => a.date.localeCompare(b.date))[0];
  const rivalLink = (tm: { id: number; slug: string; name: string }) => tm.id === me ? <Link href={`/${lang}`} className="me">{tm.name}</Link> : tm.id === them.id ? <b>{tm.name}</b> : <Link href={`/${lang}/rival/${tm.slug}`}>{tm.name}</Link>;

  return (
    <main>
      <section className="page-hero"><div className="wrap">
        <div>
          <div className="kicker">{t.rivalKicker} · {t.season} {f.season} · {t.group} {f.group.name.replace(/^grup\s+/i, "")}</div>
          <h1 className="h-page" style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}><Badge team={them} size={64} />{them.name}</h1>
        </div>
        <Link className="btn white" href={`/${lang}/lliga`}>← {t.table}</Link>
      </div></section>

      <section className="wrap section rivpage">
        <div className="mmeta" style={{ paddingTop: 0 }}>
          {row && <span className="tag out">{row.pos}º · {row.pts} {t.pts}</span>}
          {row && <span>{row.pj} {t.matchesShort} · {row.w}-{row.d}-{row.l} · {row.gf}:{row.gc}</span>}
          {(them.field || them.town) && <a href={mapUrl(them.field, them.town)} target="_blank" rel="noopener">{[them.field, them.town].filter(Boolean).join(" · ")} ↗</a>}
          <a href={`${LEAGUE_URL}/equip/${them.slug}`} target="_blank" rel="noopener">{t.officialFooter} ↗</a>
        </div>

        {upcoming && (
          <p className="rivnext">{t.nextMeeting}: <Link href={`/${lang}/partit/${upcoming.id}`}><b>J{upcoming.round}</b> · {fmtDate(lang, upcoming.date).long}{upcoming.time ? ` · ${upcoming.time}` : ""} · {upcoming.home.name} – {upcoming.away.name}</Link></p>
        )}

        <div className="mcols" style={{ marginTop: 28 }}>
          <div>
            <h2 className="h-sec rule">{t.formTitle}</h2>
            {form.length === 0 ? <p className="muted">—</p> : (
              <>
                <div className="fdots" style={{ marginTop: 12 }}>{[...form].reverse().map((m) => { const r = res(m); return <Link key={m.id} href={`/${lang}/partit/${m.id}`} className={`fd ${r}`}>{r === "W" ? t.wShort : r === "D" ? t.dShort : t.lShort}</Link>; })}</div>
                <div className="scroll"><table className="tbl" style={{ minWidth: 480 }}><tbody>{playedList.map((m) => {
                  const r = res(m);
                  return (
                    <tr key={m.id}>
                      <td className="l" style={{ whiteSpace: "nowrap", color: "var(--muted)" }}>J{m.round} · {fmtDate(lang, m.date).short}</td>
                      <td className="l"><Link href={`/${lang}/partit/${m.id}`} className="jm"><span className={m.home.id === them.id ? "me" : ""}>{m.home.name}</span><b className={`sc ${r}`}>{m.homeGoals}–{m.awayGoals}</b><span className={m.away.id === them.id ? "me" : ""}>{m.away.name}</span></Link></td>
                    </tr>
                  );
                })}</tbody></table></div>
              </>
            )}
            {next && <p className="muted" style={{ marginTop: 10 }}>{t.theirNext}: J{next.round} · {fmtDate(lang, next.date).short}{next.time ? ` · ${next.time}` : ""} · {next.home.name} – {next.away.name}</p>}
          </div>
          <div>
            <h2 className="h-sec rule">{t.scorers}</h2>
            {scorers.length === 0 ? <p className="muted">—</p> : (
              <div className="plist" style={{ marginTop: 12 }}>
                {scorers.map((p, i) => {
                  const photo = leagueAsset(p.photo);
                  return (
                    <span key={p.id} className="prow">
                      <span className="rk">{i + 1}</span>
                      <span className="ph" style={photo ? { backgroundImage: `url(${photo})` } : undefined} />
                      <span className="nm">{p.name} <b>{p.surname}</b><small>{p.pj} {t.matchesShort}{p.assists ? ` · ${p.assists} ${t.a.toLowerCase()}` : ""}</small></span>
                      <span className="v">{p.goals}<small>{t.goals}</small></span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <h2 className="h-sec rule" style={{ marginTop: 40 }}>{t.ourMeetings}</h2>
        {meetings.length === 0 ? <p className="muted">{t.noH2h}</p> : (
          <>
            <p className="muted" style={{ marginTop: 10 }}>{t.balance}: <b style={{ color: "var(--green-dark)" }}>{rec.w}</b>-{rec.d}-<b style={{ color: "var(--red)" }}>{rec.l}</b> · {rec.gf}:{rec.ga}</p>
            <div className="scroll"><table className="tbl" style={{ minWidth: 520 }}><tbody>{meetings.map((x) => (
              <tr key={x.m.id}>
                <td className="l" style={{ whiteSpace: "nowrap", color: "var(--muted)" }}>{x.m.season} · J{x.m.round} · {fmtDate(lang, x.m.date).short}</td>
                <td className="l"><Link href={`/${lang}/partit/${x.m.id}`} className="jm"><span className={x.m.mineHome ? "me" : ""}>{x.m.home.name}</span><b className={`sc ${x.r}`}>{x.m.homeGoals}–{x.m.awayGoals}</b><span className={x.m.mineHome ? "" : "me"}>{x.m.away.name}</span></Link></td>
              </tr>
            ))}</tbody></table></div>
          </>
        )}
        <p className="muted" style={{ marginTop: 24, fontSize: 13 }}>{t.otherRivals}: {ours.standings.filter((r) => r.team.id !== me && r.team.id !== them.id).map((r, i) => <span key={r.team.id}>{i ? " · " : ""}{rivalLink(r.team)}</span>)}</p>
      </section>
    </main>
  );
}
