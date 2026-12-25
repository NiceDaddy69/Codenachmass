// Abgleich zwischen den Handys (CloudSync in app/components/babytaktCloud.js), ohne Oberfläche
import { test } from "node:test";
import assert from "node:assert/strict";
import { Welt } from "./hilfe/handy.mjs";

const MIN = 60000;
const F = "familie-1";

const welt = (t) => {
  const w = new Welt();
  t.after(() => w.ende());
  w.server.familie(F);
  w.server.beitreten(F, "user-papa", "papa"); w.server.beitreten(F, "user-mama", "mama");
  return w;
};
const zeile = (coll, id, data, kid_id = "k1") => ({ family_id: F, coll, id, kid_id, data, deleted: false });
const paar = async (w, netz = {}) => {
  const papa = await w.handy("papa", { netz }).abgleich(F, {}, { fresh: true });
  const mama = await w.handy("mama", { netz }).abgleich(F, {}, { fresh: true });
  await w.warte(1500);
  return [papa, mama];
};
// Beide Handys und der Server müssen genau dasselbe zeigen
const serverStand = (w) => Object.fromEntries([...w.server.items.values()].filter((r) => !r.deleted).map((r) => [`${r.coll}|${r.id}`, r.data]).sort(([a], [b]) => (a < b ? -1 : 1)));
const handyStand = (h) => Object.fromEntries(h.schluessel().map((k) => [k, h.wert(...k.split("|"))]));
const alleGleich = (w, ...handys) => handys.forEach((h) => assert.deepEqual(handyStand(h), serverStand(w), `${h.name} zeigt etwas anderes als der Server`));

test("Prüfsumme: Reihenfolge der Schlüssel und undefined spielen keine Rolle", async (t) => {
  const w = welt(t), h = await w.handy("papa").auf(), { stable } = h.w.bt;
  assert.equal(stable({ b: 1, a: { d: [1, null], c: "x" } }), stable({ a: { c: "x", d: [1, null] }, b: 1, z: undefined }));
  assert.notEqual(stable({ a: 1 }), stable({ a: "1" }));
  assert.notEqual(stable([1, 2]), stable([2, 1]));
});

test("Eintragen, ändern und löschen kommt beim anderen Elternteil an", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  papa.setze("feed", "f1", { id: "f1", k: "F", ml: 120, by: "papa" });
  await w.warte(1500);
  assert.equal(mama.wert("feed", "f1").ml, 120);
  mama.setze("feed", "f1", { id: "f1", k: "F", ml: 90, by: "papa" });
  await w.warte(1500);
  assert.equal(papa.wert("feed", "f1").ml, 90);
  papa.loesche("feed", "f1");
  await w.warte(1500);
  assert.equal(mama.wert("feed", "f1"), undefined);
  assert.equal(w.server.zeile("feed", "f1").deleted, true, "Gelöschtes bleibt als gelöscht markiert stehen");
  alleGleich(w, papa, mama);
});

test("Eine empfangene Änderung wird nicht zurückgeschickt", async (t) => {
  const w = welt(t), [papa] = await paar(w);
  papa.setze("feed", "f1", { id: "f1", ml: 120 });
  await w.warte(5 * MIN);
  assert.equal(w.server.schreibzugriffe.length, 1);
});

test("Beide tragen gleichzeitig Verschiedenes ein: beides bleibt", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  papa.setze("feed", "f1", { id: "f1", ml: 120 });
  mama.setze("diaper", "d1", { id: "d1", k: "nass" });
  await w.warte(3000);
  assert.deepEqual(papa.schluessel(), ["diaper|d1", "feed|f1"]);
  alleGleich(w, papa, mama);
});

test("Beide ändern gleichzeitig denselben Eintrag: danach zeigen beide dasselbe", async (t) => {
  const w = welt(t);
  w.server.schreiben([zeile("feed", "f1", { id: "f1", ml: 100 })]);
  const [papa, mama] = await paar(w);
  papa.setze("feed", "f1", { id: "f1", ml: 110 });
  mama.setze("feed", "f1", { id: "f1", ml: 150 });
  await w.warte(2 * MIN);
  assert.ok([110, 150].includes(papa.wert("feed", "f1").ml));
  alleGleich(w, papa, mama);
});

test("Änderung des anderen trifft ein, während die eigene noch unterwegs ist", async (t) => {
  const w = welt(t);
  w.server.schreiben([zeile("feed", "f1", { id: "f1", ml: 100 })]);
  const [papa, mama] = await paar(w);
  papa.netz.antwort = 1500; // Papas Änderung ist gespeichert, die Bestätigung braucht aber lange
  papa.setze("feed", "f1", { id: "f1", ml: 110 });
  await w.warte(400);
  mama.setze("feed", "f1", { id: "f1", ml: 150 });
  await w.warte(2 * MIN);
  assert.equal(w.server.zeile("feed", "f1").data.ml, 150);
  alleGleich(w, papa, mama);
});

test("Offline: Einträge beider Eltern werden nachgeholt", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  papa.offline(); mama.offline();
  papa.setze("feed", "f1", { id: "f1", ml: 120 });
  mama.setze("sleep", "s1", { id: "s1", s: 1, e: 2 });
  await w.warte(10 * MIN);
  assert.equal(w.server.schreibzugriffe.length, 0);
  assert.equal(papa.status.at(-1), "offline");
  papa.online(); mama.online();
  await w.warte(20000);
  assert.deepEqual(mama.schluessel(), ["feed|f1", "sleep|s1"]);
  assert.equal(papa.status.at(-1), "ok");
  alleGleich(w, papa, mama);
});

test("Offline: App wird geschlossen und erst später mit Internet geöffnet", async (t) => {
  const w = welt(t);
  w.server.schreiben([zeile("feed", "alt", { id: "alt", ml: 60 }), zeile("feed", "weg", { id: "weg", ml: 70 })]);
  const [papa, mama] = await paar(w);
  papa.offline();
  papa.setze("feed", "neu", { id: "neu", ml: 120 });
  papa.loesche("feed", "weg");
  await w.warte(1000);
  const stand = JSON.parse(JSON.stringify(papa.stand));
  await papa.zu();
  mama.setze("feed", "alt", { id: "alt", ml: 65 });
  await w.warte(5 * MIN);
  papa.netz.online = true;
  await papa.abgleich(F, stand);
  await w.warte(5000);
  assert.deepEqual(papa.schluessel(), ["feed|alt", "feed|neu"]);
  assert.equal(papa.wert("feed", "alt").ml, 65);
  alleGleich(w, papa, mama);
});

test("Start ohne Internet: der Abgleich beginnt von selbst, sobald es wieder da ist", async (t) => {
  const w = welt(t);
  w.server.schreiben([zeile("feed", "f1", { id: "f1", ml: 120 })]);
  const papa = await w.handy("papa", { netz: { online: false } }).abgleich(F, {}, { fresh: true });
  await w.warte(1000);
  assert.equal(papa.status.at(-1), "offline");
  papa.online();
  await w.warte(16000);
  assert.equal(papa.wert("feed", "f1").ml, 120);
});

test("Fällt der Live-Kanal aus, holt die minütliche Abfrage die Änderungen", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  mama.netz.stumm = true;
  papa.setze("feed", "f1", { id: "f1", ml: 120 });
  await w.warte(5000);
  assert.equal(mama.wert("feed", "f1"), undefined);
  await w.warte(65000);
  assert.equal(mama.wert("feed", "f1").ml, 120);
});

test("Zurück in die App: verpasste Änderungen werden sofort geholt", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  mama.sichtbar = false; mama.netz.stumm = true;
  papa.setze("feed", "f1", { id: "f1", ml: 120 });
  await w.warte(5 * MIN);
  assert.equal(mama.wert("feed", "f1"), undefined);
  mama.sichtbar = true; mama.w.document.dispatchEvent(new mama.w.Event("visibilitychange"));
  await w.warte(1000);
  assert.equal(mama.wert("feed", "f1").ml, 120);
});

test("Abgelaufene Anmeldung: eine leere Antwort löscht nichts", async (t) => {
  const w = welt(t);
  w.server.schreiben([zeile("feed", "f1", { id: "f1", ml: 120 })]);
  const [papa] = await paar(w);
  const stand = JSON.parse(JSON.stringify(papa.stand));
  await papa.zu();
  await papa.auf();
  papa.leitung.sitzungWeg();
  papa.stand = stand;
  papa.sync = new papa.w.bt.CloudSync(papa.leitung.sb, F, { getItems: () => papa.stand, applyItems: (m) => { papa.stand = m; } });
  papa.sync.start();
  await w.warte(MIN);
  assert.equal(papa.wert("feed", "f1").ml, 120);
  assert.equal(w.server.zeile("feed", "f1").deleted, false);
});

test("Beitritt: Stand der Familie ersetzt den Stand auf dem Handy", async (t) => {
  const w = welt(t);
  w.server.schreiben([zeile("kid", "k1", { baby: "Mila", birth: "2025-10-01" })]);
  const mama = await w.handy("mama").abgleich(F, { "kid|k1": { coll: "kid", id: "k1", kid: "k1", data: { baby: "Test", birth: "" } } }, { fresh: true });
  await w.warte(3000);
  assert.equal(mama.wert("kid", "k1").baby, "Mila");
  assert.equal(w.server.zeile("kid", "k1").data.baby, "Mila");
});

test("Mehr als 1000 Einträge kommen vollständig an", async (t) => {
  const w = welt(t);
  const stand = Object.fromEntries(Array.from({ length: 2350 }, (_, i) => [`feed|f${i}`, { coll: "feed", id: `f${i}`, kid: "k1", data: { id: `f${i}`, ml: i } }]));
  await w.handy("papa").abgleich(F, stand);
  await w.warte(5000);
  assert.equal(w.server.liste("feed").length, 2350);
  const mama = await w.handy("mama").abgleich(F, {}, { fresh: true });
  await w.warte(3000);
  assert.equal(mama.schluessel().length, 2350);
});

// Festgehaltenes Verhalten, kein Fehler im engeren Sinn: Es zählt, wer zuletzt abgleicht, nicht wer zuletzt getippt hat.
test("So ist es heute: eine ältere Offline-Änderung überschreibt eine neuere des anderen", async (t) => {
  const w = welt(t);
  w.server.schreiben([zeile("feed", "f1", { id: "f1", ml: 100 })]);
  const [papa, mama] = await paar(w);
  papa.offline();
  papa.setze("feed", "f1", { id: "f1", ml: 110 });
  await w.warte(10 * MIN);
  mama.setze("feed", "f1", { id: "f1", ml: 150 });
  await w.warte(5000);
  papa.online();
  await w.warte(20000);
  assert.equal(w.server.zeile("feed", "f1").data.ml, 110);
  alleGleich(w, papa, mama);
});

// Zufällige Abläufe mit festem Startwert, damit ein Fehlschlag genau so wiederholbar ist
test("50 zufällige Abläufe mit Funklöchern und Neustarts enden immer mit demselben Stand", async (t) => {
  for (let lauf = 1; lauf <= 50; lauf++) {
    let s = lauf * 7919;
    const zufall = (n) => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return (s >> 8) % n; };
    const w = welt(t), handys = [];
    for (const name of ["papa", "mama"]) handys.push(await w.handy(name, { netz: { dauer: 20 + zufall(400), live: zufall(300) } }).abgleich(F, {}, { fresh: true }));
    await w.warte(3000);
    for (let i = 0; i < 40; i++) {
      const h = handys[zufall(2)], id = `t${zufall(6)}`, was = zufall(11);
      if (was < 5) h.setze("todo", id, { id, text: `${h.name} ${i}` }, null);
      else if (was < 7) h.loesche("todo", id);
      else if (was === 7) h.offline();
      else if (was < 10) h.online();
      else { const stand = JSON.parse(JSON.stringify(h.stand)); await h.zu(); await h.abgleich(F, stand); }
      await w.warte(zufall(3) ? zufall(900) : zufall(20000));
    }
    handys.forEach((h) => h.online());
    await w.warte(3 * MIN);
    try { alleGleich(w, ...handys); } catch (e) { e.message = `Ablauf ${lauf}: ${e.message}`; throw e; }
    await w.ende();
  }
});

test("Beitritt ohne Netz: neue Einträge bleiben, alte vom Handy nicht", async (t) => {
  const w = welt(t);
  w.server.schreiben([zeile("kid", "k9", { baby: "Mila", birth: "2025-10-01" }, "k9")]);
  const alt = { "feed|alt": { coll: "feed", id: "alt", kid: "k1", data: { id: "alt", ml: 10 } } };
  const mama = await w.handy("mama", { netz: { online: false } }).abgleich(F, alt, { fresh: true });
  await w.warte(1000);
  mama.setze("sleep", "s1", { id: "s1", s: 1, e: 2 });
  await w.warte(5000);
  mama.online();
  await w.warte(MIN);
  assert.deepEqual(mama.schluessel(), ["kid|k9", "sleep|s1"]);
  assert.equal(w.server.zeile("sleep", "s1").kid_id, "k9", "gehört jetzt zum Kind der Familie");
  alleGleich(w, mama);
});

const live = (sleepStart, feedRun = null) => ({ sleepStart, feedRun });
const timer = (d) => [d.sleepStart ?? null, d.feedRun ?? null];

test("Timer: offline gestartetes Stillen lässt den Schlaf des anderen laufen", async (t) => {
  const w = welt(t);
  w.server.schreiben([zeile("live", "k1", live(null))]);
  const [papa, mama] = await paar(w);
  mama.offline();
  mama.setze("live", "k1", live(null, { k: "L", start: 5 }));
  await w.warte(MIN);
  papa.setze("live", "k1", live(7));
  await w.warte(MIN);
  mama.online();
  await w.warte(MIN);
  for (const d of [papa.wert("live", "k1"), mama.wert("live", "k1"), w.server.zeile("live", "k1").data]) assert.deepEqual(timer(d), [7, { k: "L", start: 5 }]);
});

test("Timer: ein Handy mit älterer App-Version löst kein endloses Hin und Her aus", async (t) => {
  const w = welt(t);
  w.server.schreiben([zeile("live", "k1", live(null))]);
  const papa = await w.handy("papa").abgleich(F, {}, { fresh: true });
  await w.warte(1500);
  papa.setze("live", "k1", live(7));
  await w.warte(3000);
  w.server.schreiben([zeile("live", "k1", live(7))]); // alte Version schickt denselben Stand ohne Zeitpunkte zurück
  await w.warte(3000);
  const vorher = w.server.schreibzugriffe.length;
  await w.warte(3 * MIN);
  assert.equal(w.server.schreibzugriffe.length, vorher);
  w.server.schreiben([zeile("live", "k1", live(null))]); // alte Version beendet den Schlaf
  await w.warte(3000);
  assert.deepEqual(timer(papa.wert("live", "k1")), [null, null]);
});

test("30 zufällige Abläufe: je Timer gilt überall die letzte Änderung, auch nach Funklöchern", async (t) => {
  for (let lauf = 1; lauf <= 30; lauf++) {
    let s = lauf * 6101;
    const zufall = (n) => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return (s >> 8) % n; };
    const w = welt(t), soll = live(null), handys = [];
    w.server.schreiben([zeile("live", "k1", live(null))]);
    for (const name of ["papa", "mama"]) handys.push(await w.handy(name, { netz: { dauer: 20 + zufall(400), live: zufall(300) } }).abgleich(F, {}, { fresh: true }));
    await w.warte(3000);
    for (let i = 1; i <= 30; i++) {
      const h = handys[zufall(2)], was = zufall(10), jetzt = live(...timer(h.wert("live", "k1")));
      if (was < 6) {
        const f = was < 3 ? "sleepStart" : "feedRun";
        jetzt[f] = jetzt[f] ? null : f === "sleepStart" ? i : { k: "L", start: i };
        soll[f] = jetzt[f];
        h.setze("live", "k1", jetzt);
      } else if (was === 6) h.offline();
      else if (was < 9) h.online();
      else { const stand = JSON.parse(JSON.stringify(h.stand)); await h.zu(); await h.abgleich(F, stand); }
      await w.warte(20 + (zufall(3) ? zufall(900) : zufall(20000)));
    }
    handys.forEach((h) => h.online());
    await w.warte(3 * MIN);
    for (const d of [w.server.zeile("live", "k1").data, ...handys.map((h) => h.wert("live", "k1"))]) assert.deepEqual(timer(d), timer(soll), `Ablauf ${lauf}`);
    await w.ende();
  }
});
