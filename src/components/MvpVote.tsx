"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

export type Candidate = { id: number; name: string; surname: string; dorsal: number | null; photo: string | null };
type Data = { state: "open" | "closed" | "pending"; canVote: boolean; loggedIn: boolean; approved: boolean; myVote: number | null; total: number; results: { playerId: number; votes: number }[] };
export type MvpT = Record<"vote" | "yourVote" | "open" | "closed" | "pending" | "login" | "notApproved" | "votes" | "vote1" | "noVotes" | "nick" | "pass" | "register" | "errLogin" | "tie" | "winner", string>;

export default function MvpVote({ matchId, candidates, initial, t, lang }: { matchId: number; candidates: Candidate[]; initial: Data; t: MvpT; lang: string }) {
  const [d, setD] = useState<Data>(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [login, setLogin] = useState(false);
  useEffect(() => { setD(initial); }, [initial]);

  const vote = async (playerId: number) => {
    if (!d.canVote || busy) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/mvp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ matchId, playerId }) });
    if (r.ok) setD(await r.json()); else setErr((await r.json()).error ?? "error");
    setBusy(false);
  };
  const doLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setErr("");
    const fd = new FormData(e.currentTarget);
    const r = await fetch("/api/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "login", nick: fd.get("nick"), pass: fd.get("pass") }) });
    if (!r.ok) { setErr(t.errLogin); setBusy(false); return; }
    const g = await fetch(`/api/mvp?match=${matchId}`, { cache: "no-store" });
    if (g.ok) setD(await g.json());
    setLogin(false); setBusy(false);
  };

  const votesOf = (id: number) => d.results.find((r) => r.playerId === id)?.votes ?? 0;
  const show = d.results.length > 0 || d.state === "closed";
  const top = d.results[0]?.votes ?? 0;
  const list = [...candidates].sort((a, b) => (show ? votesOf(b.id) - votesOf(a.id) : 0) || (a.dorsal ?? 999) - (b.dorsal ?? 999));
  const tag = d.state === "open" ? t.open : d.state === "closed" ? t.closed : t.pending;

  return (
    <div className="mvp">
      <div className="mvp-head">
        <span className={`tag ${d.state}`}>{tag}</span>
        <span className="cnt">{d.total} {d.total === 1 ? t.vote1 : t.votes}</span>
      </div>
      {d.state === "open" && !d.loggedIn && (
        login ? (
          <form className="mvp-login" onSubmit={doLogin}>
            <input name="nick" placeholder={t.nick} required autoComplete="username" />
            <input name="pass" type="password" placeholder={t.pass} required autoComplete="current-password" />
            <button className="btn" disabled={busy} type="submit">{t.login}</button>
            <Link className="plk" href={`/${lang}/llibre`}>{t.register}</Link>
          </form>
        ) : <button className="btn" type="button" onClick={() => setLogin(true)}>{t.login}</button>
      )}
      {d.state === "open" && d.loggedIn && !d.approved && <p className="mvp-note">{t.notApproved}</p>}
      {err && <p className="mvp-note err">{err}</p>}
      <ul className="mvp-list">
        {list.map((p) => {
          const v = votesOf(p.id), pct = d.total ? Math.round((v / d.total) * 100) : 0;
          const mine = d.myVote === p.id, win = d.state === "closed" && show && v > 0 && v === top;
          return (
            <li key={p.id} className={`${mine ? "mine" : ""} ${win ? "win" : ""} ${d.canVote ? "can" : ""}`}>
              <button type="button" disabled={!d.canVote || busy} onClick={() => vote(p.id)}>
                <span className="ph" style={p.photo ? { backgroundImage: `url(${p.photo})` } : undefined} />
                <span className="nm"><small>{p.dorsal != null ? `#${p.dorsal} ` : ""}{p.name}</small><b>{p.surname}</b></span>
                {show ? <span className="res"><b>{pct}%</b><small>{v}</small></span> : d.canVote ? <span className="go">{t.vote}</span> : null}
                {mine && <span className="chk" title={t.yourVote}>✓</span>}
                {win && <span className="crown" title={t.winner}>★</span>}
                {show && <span className="bar" style={{ width: `${pct}%` }} />}
              </button>
            </li>
          );
        })}
      </ul>
      {show && d.total === 0 && <p className="mvp-note">{t.noVotes}</p>}
    </div>
  );
}
