import Link from "next/link";
import { notFound } from "next/navigation";
import { isLang, t as dict, fmtDate, ordinal } from "@/lib/i18n";
import { getFeed, LEAGUE_URL, LEAGUE_HOST, isMine, myScorers, mapUrl, leagueAsset, displayName, played } from "@/lib/league";
import { Badge, StandingsTable, NoData, ScorerLine } from "@/components/league";
import { Sponsors } from "@/components/Footer";
import { CLUB } from "@/content/club";
import { getVideos } from "@/lib/veo";
import MvpVote from "@/components/MvpVote";
import PushToggle from "@/components/PushToggle";
import { mvpProps } from "@/lib/mvp-view";
import { getHistory, onThisDay } from "@/lib/history";
import { localPhoto } from "@/content/portraits";

export const dynamic = "force-dynamic";

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const feed = await getFeed();
  if (!feed) return <NoData t={t} />;

  const me = feed.standings.find((r) => r.team.id === feed.team.id);
  const last = feed.lastMatch, next = feed.nextMatch;
  const lastRound = Math.max(0, ...feed.matches.filter(played).map((m) => m.round));
  const groupName = feed.group.name.replace(/^grup\s+/i, "");
  const latestVideo = (await getVideos())[0];
  const heroPhoto = latestVideo?.thumb ?? CLUB.heroPhoto ?? leagueAsset(feed.team.photo);
  // standings excerpt: 8 rows around us
  const n = feed.standings.length;
  let start = Math.max(0, (me?.pos ?? 1) - 4);
  start = Math.min(start, Math.max(0, n - 8));
  const excerpt = feed.standings.slice(start, start + 8);
  const scorers = [...feed.squad].filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals || b.assists - a.assists).slice(0, 5);
  const [top, ...rest] = scorers;
  const nd = next ? fmtDate(lang, next.date) : null;
  const mvp = last ? await mvpProps(feed, last, t) : null;
  const hist = await getHistory();
  // birthdays in the next 7 days (month-day only; year is never published)
  const now = new Date(), y = now.getUTCFullYear();
  const inDays = (md: string) => { const [m, d] = md.split("-").map(Number); for (const yy of [y, y + 1]) { const diff = Math.round((Date.UTC(yy, m - 1, d) - Date.UTC(y, now.getUTCMonth(), now.getUTCDate())) / 86400e3); if (diff >= 0 && diff <= 7) return { diff, year: yy }; } return null; };
  const bdays = feed.squad.filter((p) => p.birthday).map((p) => ({ p, hit: inDays(p.birthday!) })).filter((x): x is { p: typeof x.p; hit: { diff: number; year: number } } => !!x.hit).map((x) => ({ p: x.p, in: x.hit.diff, turns: x.p.birthYear ? x.hit.year - x.p.birthYear : null })).sort((a, b) => a.in - b.in);
  const memory = hist ? onThisDay(hist).slice(0, 3) : [];

  return (
    <main>
      <section className="hero">
        <div className="wrap">
          <div className="visual" style={heroPhoto ? { backgroundImage: `url(${heroPhoto})` } : undefined}>
            {latestVideo && <a className="play" href={latestVideo.url} target="_blank" rel="noopener"><span className="tri" />{t.latestVideo}: {latestVideo.title}</a>}
            <div className="cap">
              <div className="meta">
                {me && <span className="pill">{ordinal(lang, me.pos)} · {me.pts} pts</span>}
                <span>{t.heroKicker}</span>
                <span>{t.season} {feed.season}</span>
              </div>
              <h1>
                <span style={{ display: "block" }}>{CLUB.shortName}</span>
                <span className="outline">{t.group} {groupName}</span>
              </h1>
            </div>
          </div>
          <div className="cards">
            {last ? (
              <article className="card light">
                <div className="head"><span className="title">{t.lastMatch}</span><span className="sub">J{last.round} · {fmtDate(lang, last.date).short}</span></div>
                <div className="score-row">
                  <div className={`team${isMine(feed, last) ? "" : " other"}`}><Badge team={last.home} size={52} dark={isMine(feed, last)} />{last.home.name}</div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <Link className="score" href={`/${lang}/partit/${last.id}`} title={t.matchSheet}>{last.homeGoals}<span className="dash">–</span>{last.awayGoals}</Link>
                    <span className="tag" style={{ marginTop: 6, background: "var(--green-light)", color: "var(--green-dark)", fontSize: 14, letterSpacing: ".14em" }}>{t.final}</span>
                  </div>
                  <div className={`team${isMine(feed, last) ? " other" : ""}`}><Badge team={last.away} size={52} dark={!isMine(feed, last)} />{last.away.name}</div>
                </div>
                {myScorers(last).length > 0 && (
                  <div style={{ borderTop: "1px solid var(--line-2)", paddingTop: 10 }}>
                    <div className="scorers-h">{t.scorers} · {CLUB.shortName}</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      {myScorers(last).map((s) => <ScorerLine key={s.name} s={s} className="scorer" lang={lang} />)}
                    </div>
                  </div>
                )}
              </article>
            ) : null}
            <article className="card green">
              <div className="head"><span className="title">{t.nextMatch}</span>{next && <span className="sub">{t.md} {next.round}</span>}</div>
              {next && nd ? (
                <>
                  <div className="next-date">
                    <span className="dm">{nd.dayMonth}</span>
                    <span className="side">
                      <span className="d">{nd.day}</span>
                      <span className="tm">{next.time ? `${next.time} h` : t.tbd}</span>
                    </span>
                  </div>
                  <div className="vs-row">
                    <div className="side"><Badge team={next.home} size={40} dark />{next.home.name}</div>
                    <span className="vs">VS</span>
                    <div className="side r">{next.away.name}<Badge team={next.away} size={40} /></div>
                  </div>
                  {next.field && (
                    <a className="venue" href={mapUrl(next.field, next.home.town)} target="_blank" rel="noopener">
                      <span className="ico"><span className="pin" /></span>
                      <span><span className="v1">{next.field}</span><span className="v2">{t.map} →</span></span>
                    </a>
                  )}
                </>
              ) : <p style={{ margin: 0, fontSize: 18 }}>{t.noNext}</p>}
            </article>
          </div>
        </div>
      </section>

      {last && mvp && mvp.initial.total > 0 && (
        <section className="wrap" style={{ paddingTop: "clamp(40px,5vw,72px)" }}>
          <div className="rule" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
            <div><div className="kicker dark">J{last.round} · {fmtDate(lang, last.date).short}</div><h2 className="h-sec" style={{ marginTop: 4 }}>{t.mvpTitle}</h2></div>
            <Link className="btn" href={`/${lang}/mvp`}>{t.mvpSeeAll} →</Link>
          </div>
          <MvpVote matchId={last.id} candidates={mvp.candidates} initial={mvp.initial} t={mvp.t} lang={lang} compact={3} featured={mvp.featured} />
          <PushToggle lang={lang} t={{ on: t.pushOn, off: t.pushOff, denied: t.pushDenied, unsupported: t.pushUnsupported, hint: t.pushHint }} />
        </section>
      )}
      {bdays.length > 0 && (
        <section className="wrap" style={{ paddingTop: "clamp(40px,5vw,72px)" }}>
          <div className="rule"><div className="kicker dark">{t.birthdaysKicker}</div><h2 className="h-sec" style={{ marginTop: 4 }}>{t.birthdays}</h2></div>
          <div className="bdays">
            {bdays.map(({ p, in: n, turns }) => {
              const photo = localPhoto(p) ?? leagueAsset(p.photo);
              const [m, d] = p.birthday!.split("-").map(Number);
              return (
                <Link key={p.id} href={`/${lang}/jugador/${p.id}`} className={`bd${n === 0 ? " today" : ""}`}>
                  <span className="ph" style={photo ? { backgroundImage: `url(${photo})` } : undefined} />
                  <span className="nm">{p.name} <b>{p.surname}</b><small>{n === 0 ? `🎂 ${t.bdToday}` : n === 1 ? t.bdTomorrow : fmtDate(lang, `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`).dayMonth}{turns ? ` · ${turns} ${t.age}` : ""}</small></span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      {memory.length > 0 && (
        <section className="wrap" style={{ paddingTop: "clamp(40px,5vw,72px)" }}>
          <div className="rule" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
            <div><div className="kicker dark">{t.onThisDayKicker}</div><h2 className="h-sec" style={{ marginTop: 4 }}>{t.onThisDay}</h2></div>
            <Link className="btn" href={`/${lang}/records`}>{t.records} →</Link>
          </div>
          <div className="memory">
            {memory.map((x) => (
              <Link key={x.m.id} href={`/${lang}/partit/${x.m.id}`} className={`mem ${x.r}`}>
                <small>{x.m.season} · J{x.m.round} · {fmtDate(lang, x.m.date).short}</small>
                <span className="row"><span className={x.m.mineHome ? "me" : ""}>{x.m.home.name}</span><b>{x.m.homeGoals}–{x.m.awayGoals}</b><span className={x.m.mineHome ? "" : "me"}>{x.m.away.name}</span></span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="wrap" style={{ paddingTop: "clamp(56px,7vw,104px)", paddingBottom: "clamp(56px,7vw,104px)", display: "flex", flexWrap: "wrap", gap: "clamp(32px,4vw,56px)" }}>
        <div style={{ flex: "2 1 560px", minWidth: 0 }}>
          <div className="rule" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
            <div>
              <div className="kicker dark">{t.group} {groupName} · J{lastRound}</div>
              <h2 className="h-sec" style={{ marginTop: 4 }}>{t.table}</h2>
            </div>
            <Link className="btn" href={`/${lang}/lliga`}>{t.fullTable} →</Link>
          </div>
          <StandingsTable feed={feed} t={t} rows={excerpt} lang={lang} />
        </div>
        <aside style={{ flex: "1 1 320px", minWidth: 0 }}>
          <div className="rule">
            <div className="kicker dark">{CLUB.shortName}</div>
            <h2 className="h-sec" style={{ marginTop: 4 }}>{t.topScorers}</h2>
          </div>
          {top ? (
            <>
              <div className="top1">
                <div className="txt">
                  <div className="n">{top.goals}</div>
                  <div>
                    <div className="name"><Link className="plk" href={`/${lang}/jugador/${top.id}`}>{displayName(top)}</Link></div>
                    <div className="meta">{feed.team.name}{top.dorsal != null ? ` · #${top.dorsal}` : ""} · {t.goals}</div>
                  </div>
                </div>
                <div className="ph" style={(localPhoto(top) ?? leagueAsset(top.photo)) ? { backgroundImage: `url(${localPhoto(top) ?? leagueAsset(top.photo)})` } : undefined} />
              </div>
              <div>
                {rest.map((p, i) => (
                  <div key={p.id} className="srow">
                    <span className="rk">{i + 2}</span>
                    <span className="nm"><Link className="plk" href={`/${lang}/jugador/${p.id}`} style={{ fontWeight: 600 }}>{displayName(p)}</Link><small>{p.assists} {t.a.toLowerCase()}</small></span>
                    <span className="g">{p.goals}</span>
                  </div>
                ))}
              </div>
            </>
          ) : <p style={{ color: "var(--muted)" }}>—</p>}
        </aside>
      </section>

      <section style={{ background: "var(--green-dark)", color: "#fff" }}>
        <div className="wrap" style={{ paddingTop: "clamp(48px,6vw,88px)", paddingBottom: "clamp(48px,6vw,88px)", display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 32 }}>
          <div style={{ flex: "1 1 520px" }}>
            <div className="kicker" style={{ fontSize: 16 }}>{t.heroKicker}</div>
            <h2 className="h-big" style={{ marginTop: 10, fontSize: "clamp(44px,6vw,88px)" }}>{t.offTitle}</h2>
            <p style={{ margin: "18px 0 0", maxWidth: 560, fontSize: 18, color: "var(--green-light)" }}>{t.offText}</p>
          </div>
          <a className="btn solid" href={`${LEAGUE_URL}/equip/${feed.team.slug}`} target="_blank" rel="noopener">{t.visit} →</a>
        </div>
      </section>

      <Sponsors t={t} lang={lang} />
    </main>
  );
}
