import { signaturOk } from "./signatur";

// Kaufbenachrichtigung (IPN) von Digistore24 für Babytakt.
// Digistore24 ruft diese Adresse bei Zahlung, Rückgabe und Rückbuchung auf und erwartet als Antwort "OK".
// Benötigt bei Vercel:
//   BABYTAKT_DIGISTORE_PASSWORT  dasselbe Passwort wie in der IPN-Verbindung bei Digistore24
//   BABYTAKT_DIGISTORE_PRODUKTE  Produkt-Nummern, die Babytakt freischalten (mit Komma getrennt)
//   BABYTAKT_KAUF_SECRET         Ausgabe von supabase/babytakt-kauf.sql
//   BABYTAKT_DIGISTORE_TEST=1    nur zum Ausprobieren: auch Testkäufe schalten frei
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUPA_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://inaysicyxeqxaocgyvsn.supabase.co";
const SUPA_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_q5KN71eMBedO0LNz_7TODQ_ya2GB5ld";
const env = (k) => (process.env[k] || "").trim();
const text = (body, status = 200) => new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export async function POST(request) {
  const passwort = env("BABYTAKT_DIGISTORE_PASSWORT"), secret = env("BABYTAKT_KAUF_SECRET");
  const produkte = env("BABYTAKT_DIGISTORE_PRODUKTE").split(",").map((x) => x.trim()).filter(Boolean);
  if (!passwort || !secret || !produkte.length) return text("ERROR: nicht eingerichtet", 503);

  const raw = await request.text();
  if (raw.length > 100000) return text("ERROR: zu groß", 413);
  const felder = new URLSearchParams(raw), f = Object.fromEntries(felder);
  if (!signaturOk(felder, passwort)) return text("ERROR: invalid sha signature", 403);

  // Alles, was Babytakt nichts angeht, freundlich bestätigen – sonst schickt Digistore24 es zehn Tage lang wieder
  if (!["on_payment", "on_refund", "on_chargeback"].includes(f.event)) return text("OK");
  if (!produkte.includes(f.product_id)) return text("OK");
  const test = f.api_mode !== "live";
  if (test && env("BABYTAKT_DIGISTORE_TEST") !== "1") return text("OK");
  if (!f.order_id || !f.email) { console.error("babytakt-kauf: Bestellnummer oder E-Mail fehlt", f.event); return text("ERROR: unvollständig", 400); }

  try {
    const r = await fetch(`${SUPA_URL}/rest/v1/rpc/babytakt_kauf_melden`, {
      method: "POST", cache: "no-store",
      headers: { apikey: SUPA_KEY, "content-type": "application/json" },
      body: JSON.stringify({ p_secret: secret, p_event: f.event, p_order: f.order_id, p_product: f.product_id, p_email: f.email, p_transaction: f.transaction_id || "", p_test: test }),
    });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
  } catch (e) {
    console.error("babytakt-kauf", f.event, f.order_id, e && e.message);
    return text("ERROR: nicht gespeichert", 500); // kein OK, damit die Meldung nicht als erledigt gilt
  }
  return text("OK");
}
