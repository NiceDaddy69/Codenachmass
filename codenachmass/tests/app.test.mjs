// Die ganze App (app/components/Babytakt.jsx) auf zwei Handys, bedient über die echten Knöpfe
import { test } from "node:test";
import assert from "node:assert/strict";
import { Welt } from "./hilfe/handy.mjs";

const MIN = 60000, STD = 60 * MIN;
const ts = (s) => new Date(s).getTime();

const welt = (t, start) => {
  const w = new Welt(start);
  t.after(() => w.ende());
  w.server.familie("familie-1", "abc123def456");
  w.server.beitreten("familie-1", "user-papa", "papa");
  return w;
};
// Papa hat die Familie mit seinem Stand angelegt, Mama ist verbunden
const paar = async (w, stand = {}) => {
  w.server.beitreten("familie-1", "user-mama", "mama");
  const papa = await w.handy("papa").eingerichtet(stand).app();
  await w.warte(3000);
  const mama = await w.handy("mama").eingerichtet({ by: "mama" }).app();
  await w.warte(3000);
  assert.deepEqual([papa.fehler, mama.fehler], [[], []]);
  return [papa, mama];
};
// Neues Handy, das über den Einladungslink kommt und schon angemeldet ist
const eingeladen = (w, opt) => { const h = w.handy("mama", opt); h.speicher = { "babytakt-auth": "angemeldet", "babytakt-einladung": "abc123def456" }; return h.app(); };
// Drei Nächte und ein Mittagsschlaf – genug, damit die App eine Schlafenszeit vorhersagt
const naechte = () => [
  { id: "n1", s: ts("2026-03-07T19:30:00"), e: ts("2026-03-08T06:00:00"), by: "papa" },
  { id: "n2", s: ts("2026-03-08T19:30:00"), e: ts("2026-03-09T06:00:00"), by: "papa" },
  { id: "n3", s: ts("2026-03-09T19:30:00"), e: ts("2026-03-10T06:00:00"), by: "papa" },
  { id: "m1", s: ts("2026-03-10T14:30:00"), e: ts("2026-03-10T15:30:00"), by: "papa" },
];

test("Papa startet den Schlaf, Mama beendet ihn: beide sehen denselben Eintrag", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  await papa.tippe("Eingeschlafen");
  await w.warte(2000);
  assert.ok(mama.knopf("Aufgewacht"));
  await w.warte(40 * MIN);
  await mama.tippe("Aufgewacht");
  await w.warte(2000);
  const [s] = papa.gespeichert().sleeps;
  assert.equal(papa.gespeichert().sleeps.length, 1);
  assert.equal(papa.gespeichert().sleepStart, null);
  assert.equal(s.by, "mama");
  assert.equal(Math.round((s.e - s.s) / MIN), 40);
  assert.deepEqual(mama.gespeichert().sleeps, papa.gespeichert().sleeps);
});

test("Fläschchen und Windel gleichzeitig: beide Einträge bleiben", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  for (const h of [papa, mama]) await h.tippe("Essen");
  await papa.tippe("Fläschchen"); await mama.tippe("Windel");
  await papa.tippe("120 ml speichern"); await mama.tippe("Pipi");
  await w.warte(3000);
  for (const h of [papa, mama]) {
    assert.equal(h.gespeichert().feeds.length, 1);
    assert.equal(h.gespeichert().diapers.length, 1);
  }
});

test("Einladung annehmen: Name, Einträge und laufender Schlaf der Familie sind da", async (t) => {
  const w = welt(t);
  await w.handy("papa").eingerichtet({ sleepStart: w.jetzt - 20 * MIN, feeds: [{ id: "f1", k: "F", t: w.jetzt - STD, d: 0, ml: 100, by: "papa" }] }).app();
  await w.warte(3000);
  const mama = await eingeladen(w);
  await w.warte(3000);
  await mama.tippe("Mama"); await mama.tippe("Einladung annehmen");
  await w.warte(3000);
  await mama.tippe("Los geht’s");
  const g = mama.gespeichert();
  assert.deepEqual([g.baby, g.birth, g.by, g.feeds.length], ["Mila", "2025-10-01", "mama", 1]);
  assert.ok(mama.knopf("Aufgewacht"));
});

test("Start ohne Internet: App gilt weiter als verbunden, Eintrag wird nachgeholt", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  await mama.zu();
  mama.netz.online = false;
  await mama.app();
  await w.warte(3000);
  await mama.tippe("Eingeschlafen");
  await w.warte(30 * MIN);
  await mama.tippe("Aufgewacht");
  await mama.tippe("Mila");
  assert.match(mama.text(), /Offline · wird nachgeholt/);
  await mama.zu(); // noch ohne Internet geschlossen
  mama.netz.online = true;
  await mama.app();
  await w.warte(5000);
  assert.equal(papa.gespeichert().sleeps.length, 1);
  assert.equal(papa.gespeichert().sleeps[0].by, "mama");
});

test("Alle Einträge löschen gilt für beide Handys", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w, { sleeps: naechte() });
  assert.equal(mama.gespeichert().sleeps.length, 4);
  await mama.tippe("Mila");
  await mama.tippe("Alle Einträge löschen");
  assert.match(mama.text(), /für die ganze Familie/);
  await mama.tippe("Für alle löschen");
  await w.warte(3000);
  assert.equal(papa.gespeichert().sleeps.length, 0);
  assert.equal(papa.gespeichert().baby, "Mila");
});

test("Abgemeldet löschen betrifft die Familie nicht, nach der Anmeldung ist alles wieder da", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w, { sleeps: naechte() });
  await mama.tippe("Mila");
  await mama.tippe("Abmelden");
  await w.warte(1000);
  await mama.tippe("Alle Einträge löschen"); await mama.tippe("Ja, löschen");
  await w.warte(3000);
  assert.equal(mama.gespeichert().sleeps.length, 0);
  assert.equal(papa.gespeichert().sleeps.length, 4);
  await mama.zu();
  await mama.app(); // wieder angemeldet
  await w.warte(3000);
  assert.equal(mama.gespeichert().sleeps.length, 4);
  assert.equal(papa.gespeichert().sleeps.length, 4);
});

test("Momente (Tagebuch, Zähne) werden abgeglichen", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  papa.w.bt.momenteStore.set("k1", { miles: [], diary: [{ id: "t1", t: w.jetzt, text: "Erster Brei" }], teeth: { a1: w.jetzt } });
  await w.warte(3000);
  const m = JSON.parse(mama.w.localStorage.getItem("babytakt-momente-k1"));
  assert.equal(m.diary[0].text, "Erster Brei");
  assert.deepEqual(Object.keys(m.teeth), ["a1"]);
});

test("Zweites Kind erscheint auf dem anderen Handy", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  await papa.tippe("Mila");
  await papa.tippe("+ Weiteres Kind");
  await w.warte(3000);
  assert.equal(mama.gespeichert().others.length, 1);
  assert.equal(mama.gespeichert().baby, "Mila", "das ausgewählte Kind wechselt nicht");
});

test("Eine Stunde lang offen, auch über den Wechsel in den Abend: die Handys schreiben nicht im Kreis", async (t) => {
  const w = welt(t, "2026-03-10T16:30:00"), [papa, mama] = await paar(w, { sleeps: naechte() });
  const vorher = w.server.schreibzugriffe.length;
  await w.warte(STD);
  assert.ok(w.server.schreibzugriffe.length - vorher < 10, `${w.server.schreibzugriffe.length - vorher} Schreibzugriffe ohne Eingabe`);
  assert.deepEqual(mama.gespeichert().sleeps, papa.gespeichert().sleeps);
});

test("Öffnen der App lässt den laufenden Schlaf-Timer des anderen in Ruhe", async (t) => {
  const w = welt(t, "2026-03-10T16:00:00"), [papa, mama] = await paar(w, { sleeps: naechte() });
  await mama.zu(); await papa.zu();
  w.springe(65 * MIN); // Inzwischen ist Abend, damit ändert sich die Schlaf-Vorhersage
  await papa.app();
  await w.warte(3000);
  await papa.tippe("Eingeschlafen");
  await w.warte(5 * MIN);
  assert.ok(papa.gespeichert().sleepStart);
  await mama.app(); // Mama schaut nur nach
  await w.warte(5000);
  assert.ok(papa.gespeichert().sleepStart && mama.gespeichert().sleepStart, "Papas Schlaf-Timer läuft weiter, Mama sieht ihn");
});

test("Funkloch beim Beitritt: Name, Geburtstag und Timer der Familie bleiben", async (t) => {
  const w = welt(t);
  const papa = await w.handy("papa").eingerichtet({ sleepStart: w.jetzt - 20 * MIN }).app();
  await w.warte(3000);
  const mama = await eingeladen(w);
  await w.warte(3000);
  await mama.tippe("Mama");
  const { CloudSync } = mama.w.bt, start = CloudSync.prototype.start;
  // Der Beitritt klappt noch, das erste Laden der Einträge scheitert; nach einer halben Sekunde ist das Netz zurück
  CloudSync.prototype.start = function (o) { mama.offline(); mama.welt.server.nach(500, () => mama.online()); CloudSync.prototype.start = start; return start.call(this, o); };
  await mama.tippe("Einladung annehmen");
  await w.warte(MIN);
  assert.ok(mama.gespeichert().by === "mama");
  assert.ok(papa.gespeichert().baby === "Mila" && papa.gespeichert().sleepStart, "Papa sieht weiter Mila und den laufenden Schlaf");
  assert.equal(w.server.schreibzugriffe.some((r) => r.von === "user-mama" && r.coll === "kid" && !r.data.baby), false);
  assert.equal(mama.gespeichert().baby, "Mila");
});

test("Zurück aus dem Hintergrund: Timer des anderen bleibt, auch bei langsamem Netz", async (t) => {
  const w = welt(t, "2026-03-10T16:50:00"), [papa, mama] = await paar(w, { sleeps: naechte() });
  // iPhone gesperrt: Mamas App steht still, der Live-Kanal ist weg
  mama.netz.stumm = true; mama.sichtbar = false;
  const uhr = mama.uhr; mama.uhr = null;
  await papa.tippe("Eingeschlafen");
  await w.warte(15 * MIN); // währenddessen wird es Abend, Mamas Vorhersage ändert sich
  mama.uhr = uhr; uhr.setSystemTime(w.jetzt); mama.netz.dauer = 1000;
  await w.warte(25000); // die App rechnet weiter, bevor sie nach Neuem fragt
  mama.sichtbar = true; mama.w.document.dispatchEvent(new mama.w.Event("visibilitychange"));
  await w.warte(MIN);
  assert.ok(papa.gespeichert().sleepStart && mama.gespeichert().sleepStart);
});

test("Beide tippen gleichzeitig auf „Aufgewacht“: der Schlaf steht nur einmal da", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w, { sleepStart: ts("2026-03-10T09:00:00") });
  await papa.tippe("Aufgewacht"); await mama.tippe("Aufgewacht");
  await w.warte(3000);
  assert.ok(papa.gespeichert().sleeps.length >= 1);
  assert.ok(papa.gespeichert().sleeps.length === 1, "Es gibt nur einen Schlaf-Eintrag");
});

test("Mama startet Stillen, Papa gleichzeitig Schlafen: beide Timer laufen", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  await mama.tippe("Essen"); await mama.tippe("Stillen");
  await mama.tippe("Links starten"); await papa.tippe("Eingeschlafen");
  await w.warte(3000);
  for (const h of [papa, mama]) assert.ok(h.gespeichert().sleepStart && h.gespeichert().feedRun, h.name);
  await papa.tippe("Essen");
  await papa.tippe("Fertig"); await mama.tippe("Fertig"); // beide beenden dasselbe Stillen
  await w.warte(3000);
  for (const h of [papa, mama]) {
    const g = h.gespeichert();
    assert.deepEqual([g.feeds.length, g.feedRun, !!g.sleepStart], [1, null, true], h.name);
  }
});

test("Leerer Geburtstag bleibt leer, auch auf dem anderen Handy und nach dem Neustart", async (t) => {
  const w = welt(t), [papa, mama] = await paar(w);
  await papa.tippe("Mila");
  const feld = papa.w.document.querySelector('input[type="date"]');
  Object.getOwnPropertyDescriptor(papa.w.HTMLInputElement.prototype, "value").set.call(feld, "");
  feld.dispatchEvent(new papa.w.Event("input", { bubbles: true }));
  await w.warte(3000);
  await mama.zu(); await mama.app();
  await w.warte(3000);
  assert.equal(mama.gespeichert().birth, "");
  assert.equal(w.server.zeile("kid", "k1").data.birth, "");
  assert.match(mama.text(), /Geburtstag fehlt/);
});

test("Beitritt ohne Netz: was bis zum ersten Abgleich eingetragen wird, kommt zur Familie dazu", async (t) => {
  const w = welt(t);
  const papa = await w.handy("papa").eingerichtet({ feeds: [{ id: "f1", k: "F", t: ts("2026-03-10T09:00:00"), d: 0, ml: 100, by: "papa" }] }).app();
  await w.warte(3000);
  const mama = await eingeladen(w);
  await w.warte(3000);
  await mama.tippe("Mama");
  const { CloudSync } = mama.w.bt, start = CloudSync.prototype.start;
  CloudSync.prototype.start = function (o) { mama.offline(); CloudSync.prototype.start = start; return start.call(this, o); };
  await mama.tippe("Einladung annehmen");
  await w.warte(1000);
  // Einrichtung ohne Netz zu Ende bringen
  await mama.tippe("Los geht’s");
  const feld = async (el, v) => { Object.getOwnPropertyDescriptor(mama.w.HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new mama.w.Event("input", { bubbles: true })); await w.warte(50); };
  await feld(mama.w.document.querySelector(".bt-start input"), "Emilia");
  await feld(mama.w.document.querySelector('.bt-start input[type="date"]'), "2026-01-01");
  await mama.tippe("Weiter");
  await mama.tippe("Eingeschlafen");
  await mama.tippe("Essen"); await mama.tippe("Windel"); await mama.tippe("Pipi");
  await w.warte(2000);
  await mama.zu(); await mama.app(); // zwischendurch geschlossen, immer noch ohne Netz
  await w.warte(2000);
  mama.online();
  await w.warte(20000);
  for (const h of [papa, mama]) {
    const g = h.gespeichert();
    assert.deepEqual([g.baby, g.birth, g.feeds.length, g.diapers.length, !!g.sleepStart], ["Mila", "2025-10-01", 1, 1, true], h.name);
  }
});
