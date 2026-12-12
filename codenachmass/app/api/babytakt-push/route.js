import { timingSafeEqual } from "node:crypto";
import webpush from "web-push";
import { VAPID_PUBLIC } from "../../components/babytaktPushKey";

// Versand der Babytakt-Mitteilungen.
// 1) Supabase ruft diese Adresse jede Minute mit den fälligen Erinnerungen auf
//    (Kopfzeile x-babytakt-secret, siehe supabase/babytakt-push.sql).
// 2) Die App ruft sie mit der Anmeldung des Nutzers auf, um eine Test-Mitteilung
//    an das eigene Handy zu schicken.
// Benötigt bei Vercel: BABYTAKT_VAPID_PRIVATE und BABYTAKT_PUSH_SECRET.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUPA_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://inaysicyxeqxaocgyvsn.supabase.co";
const SUPA_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_q5KN71eMBedO0LNz_7TODQ_ya2GB5ld";
const json = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

let ready = false;
const setup = () => {
  if (ready) return true;
  const priv = process.env.BABYTAKT_VAPID_PRIVATE;
  if (!priv || !process.env.BABYTAKT_PUSH_SECRET) return false;
  webpush.setVapidDetails("https://www.codenachmass.de/babytakt", VAPID_PUBLIC, priv.trim());
  ready = true;
  return true;
};

const supa = (path, init = {}) => fetch(`${SUPA_URL}${path}`, {
  ...init,
  headers: { apikey: SUPA_KEY, "content-type": "application/json", ...(init.headers || {}) },
  cache: "no-store",
});

// Schickt Mitteilungen; gibt Adressen zurück, die es nicht mehr gibt (abbestellt, App gelöscht)
const sendAll = async (messages) => {
  const gone = [];
  let sent = 0;
  await Promise.all(messages.map(async (m) => {
    const endpoint = str(m.endpoint, 1000);
    if (!endpoint.startsWith("https://")) return;
    const payload = JSON.stringify({ title: str(m.title, 120) || "Babytakt", body: str(m.body, 200), tag: str(m.tag, 80) || undefined, url: "/babytakt" });
    try {
      await webpush.sendNotification({ endpoint, keys: { p256dh: str(m.p256dh, 200), auth: str(m.auth, 100) } }, payload, { TTL: 60 * 60, urgency: "high" });
      sent += 1;
    } catch (e) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) gone.push(endpoint);
      else console.error("babytakt-push", e && e.statusCode, e && e.body);
    }
  }));
  return { sent, gone };
};

export async function POST(request) {
  if (!setup()) return json({ error: "Mitteilungen sind noch nicht eingerichtet." }, 503);
  let body = {};
  try { body = await request.json(); } catch (e) { return json({ error: "Ungültige Anfrage." }, 400); }

  // ---------- Minutentakt aus Supabase
  const secret = request.headers.get("x-babytakt-secret");
  if (secret) {
    if (!same(secret, process.env.BABYTAKT_PUSH_SECRET.trim())) return json({ error: "Nicht erlaubt." }, 401);
    const messages = Array.isArray(body.messages) ? body.messages.slice(0, 2000) : [];
    const { sent, gone } = await sendAll(messages);
    if (gone.length) {
      await supa("/rest/v1/rpc/babytakt_push_gone", { method: "POST", body: JSON.stringify({ p_secret: secret, p_endpoints: gone }) }).catch(() => {});
    }
    return json({ sent, gone: gone.length });
  }

  // ---------- Test-Mitteilung an das eigene Handy
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const endpoint = str(body.endpoint, 1000);
  if (!token || !endpoint) return json({ error: "Nicht angemeldet." }, 401);
  const auth = { authorization: `Bearer ${token}` };
  const u = await supa("/auth/v1/user", { headers: auth });
  if (!u.ok) return json({ error: "Nicht angemeldet." }, 401);
  // Die Schutzregeln in Supabase geben nur die eigenen Handys heraus
  const r = await supa(`/rest/v1/push_subs?select=endpoint,p256dh,auth&endpoint=eq.${encodeURIComponent(endpoint)}`, { headers: auth });
  const rows = r.ok ? await r.json() : [];
  if (!rows.length) return json({ error: "Dieses Handy ist nicht für Mitteilungen angemeldet." }, 404);
  const { sent, gone } = await sendAll(rows.map((x) => ({ ...x, title: "Babytakt", body: "So sehen eure Erinnerungen aus – auch wenn die App geschlossen ist.", tag: "test" })));
  if (gone.length) return json({ error: "Das Handy hat die Mitteilungen abbestellt. Bitte aus- und wieder einschalten." }, 410);
  return json({ sent });
}
