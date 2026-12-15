import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { userFromCookie } from "@/lib/guestbook";
import { pushEnabled, vapidPublicKey, saveSubscription, removeSubscription } from "@/lib/push";

export const dynamic = "force-dynamic";

/** GET: public VAPID key (or enabled:false). POST: save a subscription. DELETE: remove it. */
export async function GET() {
  return NextResponse.json({ enabled: pushEnabled(), key: pushEnabled() ? vapidPublicKey() : null });
}
export async function POST(req: Request) {
  if (!pushEnabled()) return NextResponse.json({ error: "disabled" }, { status: 503 });
  let b: { subscription?: { endpoint?: string }; lang?: string };
  try { b = await req.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  if (!b.subscription?.endpoint) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const u = userFromCookie((await cookies()).get("gbu")?.value);
  saveSubscription(b.subscription as { endpoint: string }, u?.id ?? null, b.lang ?? null);
  return NextResponse.json({ ok: true });
}
export async function DELETE(req: Request) {
  let b: { endpoint?: string };
  try { b = await req.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  if (b.endpoint) removeSubscription(b.endpoint);
  return NextResponse.json({ ok: true });
}
