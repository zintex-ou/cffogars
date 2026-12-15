/** Web push: subscriptions live in the guestbook sqlite; VAPID keys come from the environment. */
import webpush from "web-push";
import { usersTable } from "./guestbook";

const PUB = process.env.VAPID_PUBLIC_KEY ?? "", PRIV = process.env.VAPID_PRIVATE_KEY ?? "", SUBJ = process.env.VAPID_SUBJECT ?? "mailto:info@cffogars.com";
export const pushEnabled = () => !!(PUB && PRIV);
export const vapidPublicKey = () => PUB;

function tables() {
  const d = usersTable();
  d.exec("CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, sub TEXT NOT NULL, user_id INTEGER, lang TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), failed INTEGER NOT NULL DEFAULT 0)");
  return d;
}
export function saveSubscription(sub: { endpoint: string }, userId: number | null, lang: string | null) {
  tables().prepare("INSERT INTO push_subs (endpoint, sub, user_id, lang) VALUES (?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET sub = excluded.sub, user_id = COALESCE(excluded.user_id, push_subs.user_id), lang = excluded.lang, failed = 0").run(sub.endpoint, JSON.stringify(sub), userId, lang);
}
export function removeSubscription(endpoint: string) { tables().prepare("DELETE FROM push_subs WHERE endpoint = ?").run(endpoint); }
export function countSubscriptions() { return (tables().prepare("SELECT COUNT(*) AS n FROM push_subs").get() as { n: number }).n; }

export type PushMessage = { title: string; body: string; url: string; tag?: string };
/** Send to every subscription; dead endpoints (410/404) are dropped. Returns sent/failed counts. */
export async function sendPush(msg: PushMessage) {
  if (!pushEnabled()) return { sent: 0, failed: 0, skipped: true };
  webpush.setVapidDetails(SUBJ, PUB, PRIV);
  const rows = tables().prepare("SELECT endpoint, sub FROM push_subs").all() as { endpoint: string; sub: string }[];
  let sent = 0, failed = 0;
  await Promise.all(rows.map(async (r) => {
    try { await webpush.sendNotification(JSON.parse(r.sub), JSON.stringify(msg), { TTL: 6 * 3600 }); sent++; }
    catch (e) { failed++; const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) removeSubscription(r.endpoint); else tables().prepare("UPDATE push_subs SET failed = failed + 1 WHERE endpoint = ?").run(r.endpoint); }
  }));
  return { sent, failed, skipped: false };
}
