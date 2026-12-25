// Zugang nur mit Kauf: Signatur der Digistore24-Meldung und Sperre in der App.
// Das SQL (supabase/babytakt-kauf.sql) wird hier NICHT geprüft, der Server ist nachgebaut.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Welt } from "./hilfe/handy.mjs";

const quelle = await readFile(new URL("../app/api/babytakt-kauf/signatur.js", import.meta.url), "utf8");
const { signaturOk } = await import(`data:text/javascript,${encodeURIComponent(quelle)}`);

test("Signatur: Rechenbeispiel aus der Anleitung von Digistore24", () => {
  const f = {
    buyer_email: "claus@domain-xyz.de", payment_id: "PAYID-39-22012", order_id: "273732", transaction_amount: "17.00", transaction_currency: "USD",
    sha_sign: "342770076245D14ED7DF4D2E5D82216D7EDF8F9E7969B5964C9C5DCB53E962BBECD545E90422B5329C69554FD8B1A7E7410736615FCA7FB5CBB3624CC016E4BC",
  };
  assert.equal(signaturOk(new URLSearchParams(f), "xxxxx"), true);
  assert.equal(signaturOk(new URLSearchParams({ ...f, transaction_amount: "1.00" }), "xxxxx"), false);
  assert.equal(signaturOk(new URLSearchParams(f), "anderes"), false);
  assert.equal(signaturOk(new URLSearchParams(f), ""), false);
});

test("Kaufpflicht: neues Handy ohne Kauf ist gesperrt", async (t) => {
  const w = new Welt(); t.after(() => w.ende());
  w.server.pflicht = true;
  const h = w.handy("neu"); h.speicher = { "babytakt-auth": "angemeldet" };
  await h.app(); await w.warte(3000);
  assert.match(h.text(), /noch keinen Kauf gefunden/);
  assert.doesNotMatch(h.text(), /Willkommen bei Babytakt/);
});

test("Rückgabe sperrt beide, nichts geht verloren, nach neuem Kauf geht es weiter", async (t) => {
  const w = new Welt(); t.after(() => w.ende());
  w.server.familie("familie-1"); w.server.pflicht = true; w.server.bezahlt.add("familie-1");
  const feeds = [{ id: "f1", k: "F", t: w.jetzt - 3600000, d: 0, ml: 100, by: "papa" }];
  const growth = [{ id: "g1", h: "fever", t: w.jetzt - 3600000, c: 37.4, at: "Po", by: "papa" }];
  const hs = [];
  for (const n of ["papa", "mama"]) {
    w.server.beitreten("familie-1", `user-${n}`, n);
    hs.push(await w.handy(n).eingerichtet(n === "papa" ? { feeds, growth } : {}).app()); await w.warte(3000);
  }
  for (const h of hs) { assert.doesNotMatch(h.text(), /Zugang ist beendet/); await h.zu(); }
  w.server.bezahlt.clear();
  for (const h of hs) {
    await h.app(); await w.warte(20000);
    assert.match(h.text(), /Zugang ist beendet/);
    assert.deepEqual([h.gespeichert().feeds.length, h.gespeichert().growth.length], [1, 1]);
  }
  assert.deepEqual([w.server.liste("feed").length, w.server.liste("growth").length], [1, 1]);
  w.server.bezahlt.add("familie-1");
  for (const h of hs) { await h.tippe("Noch einmal nachsehen"); await w.warte(3000); assert.doesNotMatch(h.text(), /Zugang ist beendet/); assert.equal(h.gespeichert().growth.length, 1); }
});
