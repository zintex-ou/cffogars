import { ImageResponse } from "next/og";
import { getFeed, getMatch, leagueAsset, displayName, type TeamInfo } from "@/lib/league";
import { localCrest } from "@/content/crests";
import { voteState, winners } from "@/lib/mvp";
import { fmtDate } from "@/lib/i18n";
import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

const GREEN = "#1b5e2a", DARK = "#0f3d1a", GOLD = "#e3c15a";

/** Share image (1200×630) for a match: crests, score, our scorers and the MVP, in club colours. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  void req;
  // local images are inlined (the renderer refuses to fetch from localhost); league crests stay remote
  const local = (p: string) => { try { const f = path.join(process.cwd(), "public", p); const ext = path.extname(f).slice(1).replace("svg", "svg+xml").replace("jpg", "jpeg"); return `data:image/${ext};base64,${fs.readFileSync(f).toString("base64")}`; } catch { return null; } };
  const [s, feed] = await Promise.all([getMatch(Number(id)), getFeed()]);
  if (!s) return new Response("not found", { status: 404 });
  const me = feed?.team.id;
  const crest = (t: TeamInfo) => (t.id === me ? local("logo.png") : leagueAsset(t.logo) ?? (localCrest(t) ? local(localCrest(t)!) : null));
  const d = fmtDate("es", s.date);
  const scorers = s.events.filter((e) => (e.type === "gol" || e.type === "gol_pen") && e.teamId === me).map((e) => `${e.playerShort ?? e.player}${e.minute != null ? ` ${e.minute}'` : ""}`);
  const fm = feed?.matches.find((m) => m.id === s.id);
  const mvp = feed && fm && voteState(fm) === "closed" ? winners(fm.id).map((pid) => { const p = feed.squad.find((x) => x.id === pid); return p ? displayName(p) : null; }).filter(Boolean).join(" y ") : "";
  const Team = ({ t }: { t: TeamInfo }) => {
    const src = crest(t);
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 360, gap: 18 }}>
        {src ? <img src={src} width={150} height={150} style={{ objectFit: "contain" }} alt="" /> : <div style={{ width: 150, height: 150, borderRadius: 75, background: "rgba(255,255,255,.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 56, fontWeight: 800 }}>{(t.short ?? t.name).slice(0, 3).toUpperCase()}</div>}
        <div style={{ fontSize: 34, fontWeight: 800, textAlign: "center", lineHeight: 1.05, textTransform: "uppercase", letterSpacing: 1, color: t.id === me ? "#fff" : "rgba(255,255,255,.85)" }}>{t.name}</div>
      </div>
    );
  };
  const font = fs.readFileSync(path.join(process.cwd(), "public", "fonts", "DejaVuSans-Bold.ttf"));
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", background: `linear-gradient(135deg, ${GREEN} 0%, ${DARK} 100%)`, color: "#fff", fontFamily: "Sans", padding: "44px 56px", position: "relative" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 24, letterSpacing: 4, textTransform: "uppercase", color: GOLD, fontWeight: 700 }}>
          <span>Jornada {s.round} · {d.short}{s.time ? ` · ${s.time}` : ""}</span>
          <span>{s.played ? "Final" : s.status === "postponed" ? "Aplazado" : "Próximo partido"}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flex: 1 }}>
          <Team t={s.home} />
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 300 }}>
            <div style={{ fontSize: s.played ? 150 : 56, fontWeight: 900, lineHeight: 1, letterSpacing: -4 }}>{s.played ? `${s.homeGoals}–${s.awayGoals}` : s.time ?? "vs"}</div>
          </div>
          <Team t={s.away} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24, fontSize: 26 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxWidth: 760 }}>
            {scorers.length > 0 && <div style={{ display: "flex" }}><span style={{ color: GOLD, marginRight: 12 }}>GOLES</span><span>{scorers.join(" · ")}</span></div>}
            {mvp && <div style={{ display: "flex" }}><span style={{ color: GOLD, marginRight: 12 }}>★</span><span>MVP: {mvp}</span></div>}
          </div>
          <div style={{ fontSize: 24, color: "rgba(255,255,255,.7)", letterSpacing: 2 }}>cffogars.com</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: [{ name: "Sans", data: font, weight: 700, style: "normal" }] },
  );
}
