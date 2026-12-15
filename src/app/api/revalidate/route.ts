import { NextResponse } from "next/server";
import { revalidateTag, revalidatePath } from "next/cache";
import { getFeed } from "@/lib/league";
import { announceMvp, announcePreview } from "@/lib/mvp-announce";

/** POST /api/revalidate?token=ADMIN_TOKEN — refresh cached data (Veo videos, league feed) and post MVP voting announcements. Called by cron after each league sync. */
export async function POST(req: Request) {
  const tok = process.env.ADMIN_TOKEN;
  if (!tok || new URL(req.url).searchParams.get("token") !== tok) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  revalidateTag("veo", "max");
  revalidatePath("/", "layout");
  const feed = await getFeed(true);
  const posts = feed ? [...(await announceMvp(feed)), ...(await announcePreview(feed))] : [];
  if (posts.length) revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, at: new Date().toISOString(), posts });
}
