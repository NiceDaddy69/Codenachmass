"use client";
import { useEffect, useRef, useState } from "react";
import BabytaktLogo from "./BabytaktLogo";
import { useBabySounds, SoundPanel, soundStatus } from "./BabytaktSounds";
import BabytaktWehen from "./BabytaktWehen";
import BabytaktMomente from "./BabytaktMomente";
import { useFx, FxLayer } from "./BabytaktFx";
import { useCloudAccount, CloudSync, momenteStore, itemKey, stable, forgetSync } from "./babytaktCloud";
import BabytaktKonto from "./BabytaktKonto";
import BabytaktStart from "./BabytaktStart";
import BabytaktPush, { usePush } from "./BabytaktPush";
import BabytaktSperre from "./BabytaktSperre";
import { useZugang } from "./babytaktZugang";

/* Muster-Produkt „Babytakt“: Schlaf- und Ess-Tracker mit passenden Tipps, Soforthilfe und Bericht
   für Eltern im ersten Jahr. Läuft komplett im Browser: Einträge werden nur auf diesem Gerät gespeichert
   (localStorage) und nie übertragen.
   Alle Zeiten, Tipps und Daten sind Orientierungs- bzw. Beispielwerte; im echten Produkt kommen
   die Inhalte vom Creator und werden fachlich geprüft. */

// ---------------------------------------------------------------- Inhalte
// ww = typische Wachphase in Minuten (Orientierung)
const AGES = [
  { label: "0–3 Mon.", ww: [45, 90], wach: "45–90 Min", n: "4–5", ges: "14–17 Std",
    info: "In den ersten Wochen gibt es noch keinen festen Rhythmus. Achte auf Müdigkeitszeichen statt auf die Uhr: Gähnen, Wegschauen, Augenreiben.",
    feed: "In den ersten Monaten trinken Babys oft 8 bis 12 Mal in 24 Stunden – nach Bedarf, auch nachts." },
  { label: "4–6 Mon.", ww: [90, 150], wach: "1,5–2,5 Std", n: "3", ges: "12–16 Std",
    info: "Jetzt entsteht langsam ein Rhythmus. Viele Babys schlafen um den vierten Monat herum plötzlich unruhiger – das ist eine normale Entwicklungsphase und geht vorbei.",
    feed: "Viele Babys trinken jetzt etwas seltener, dafür effektiver. Beikost kann starten, sobald dein Baby bereit ist – meist zwischen dem 5. und 7. Monat." },
  { label: "7–9 Mon.", ww: [150, 210], wach: "2,5–3,5 Std", n: "2–3", ges: "12–16 Std",
    info: "Meist fällt das dritte Schläfchen weg. Krabbeln, Hochziehen und Fremdeln können den Schlaf vorübergehend durcheinanderbringen.",
    feed: "Die Beikost wird mehr, Milch bleibt aber eine wichtige Quelle. Nach und nach ersetzt ein Brei eine Milchmahlzeit." },
  { label: "10–12 Mon.", ww: [180, 240], wach: "3–4 Std", n: "2", ges: "12–16 Std",
    info: "Zwei feste Schläfchen und eine klare Abendroutine geben jetzt viel Sicherheit. Trennungsangst am Abend ist in diesem Alter häufig.",
    feed: "Das Familienessen rückt näher. Milch bleibt bis zum ersten Geburtstag ein wichtiger Teil der Ernährung." },
];
const ageGroup = (months) => (months < 4 ? 0 : months < 7 ? 1 : months < 10 ? 2 : 3);

const ROUTINE = [
  ["Licht dimmen, Bildschirme aus", "Etwa 30 Minuten vor dem Schlafen. Das signalisiert: Der Tag ist vorbei."],
  ["Waschen oder baden", "Muss nicht täglich sein – ein warmer Waschlappen reicht als Ritual."],
  ["Frische Windel und Schlafsack", "Papa-Aufgabe par excellence: Immer derselbe Ablauf, immer derselbe Ort."],
  ["Stillen oder Fläschchen", "Einschlafstillen ist völlig in Ordnung. An anderen Abenden übernimmst du – Nähe geht auch mit Papa."],
  ["Lied, Summen oder kurze Geschichte", "Immer dasselbe. Deine tiefe Stimme wirkt oft besonders beruhigend."],
  ["In den Schlaf begleiten", "Im Arm, in der Trage oder dicht daneben: Bleib, bis dein Baby schläft. Nähe ist kein Verwöhnen."],
];

const SCENARIOS = [
  { t: "Schläft nicht ein", steps: [
    ["Hunger?", "Letzte Mahlzeit länger als 2–3 Stunden her? Dann zuerst füttern. In Wachstumsphasen kommt der Hunger öfter."],
    ["Windel und Kleidung?", "Volle Windel, kratzendes Etikett, zu warm oder zu kalt? Fühl im Nacken: warm und trocken ist richtig."],
    ["Luft im Bauch?", "Hochnehmen, an die Schulter legen, sanft den Rücken klopfen. Der Fliegergriff hilft vielen Babys."],
    ["Übermüdet?", "Zu lange wach macht das Einschlafen schwerer. Reize runter: dunkler Raum, wenig Ansprache, ruhige Stimme, viel Körperkontakt."],
    ["Nähe tanken", "Ab in die Trage oder eng an die Brust und ruhig durch den Raum gehen. Weinen ist Kommunikation – du darfst immer trösten."],
    ["Gleichmäßiges Geräusch", "Leises Rauschen oder Summen kann helfen – leise und nicht direkt am Bett."],
    ["Durchatmen", "Du machst nichts falsch. Dein Baby spürt deine Ruhe. Wenn du an deine Grenze kommst: Wechselt euch ab – oder leg es kurz sicher ab, atme zwei Minuten durch und komm zurück."],
  ] },
  { t: "Wacht nachts oft auf", steps: [
    ["Erst hinhören", "Babys sind im Schlaf oft laut: Seufzen, Grunzen, kurzes Quengeln. Hör einen Moment hin, ob dein Baby wirklich wach ist."],
    ["Hunger ist erlaubt", "Nächtliches Trinken ist im ersten Jahr normal, besonders in Wachstumsschüben. Füttern ist kein Fehler."],
    ["Temperatur prüfen", "Nacken fühlen: Ist er verschwitzt, ist es zu warm. Im Schlafzimmer lieber kühl als zu warm, etwa 16–20 °C."],
    ["Zähne oder Entwicklungsschub?", "Rote Wangen, viel Sabbern, neue Fähigkeiten wie Drehen oder Krabbeln? Das kann den Schlaf ein paar Nächte stören."],
    ["Ruhig und dunkel bleiben", "Kein helles Licht, wenig reden, kein Spielen. Trösten, wickeln, füttern – alles leise und liebevoll."],
    ["Schichten teilen", "Wechselt euch ab, damit jeder ein paar Stunden am Stück schläft. In der Stillzeit bringst du das Baby und übernimmst danach."],
  ] },
  { t: "Weint und ist kaum zu beruhigen", steps: [
    ["Grundbedürfnisse checken", "Hunger, Windel, zu warm oder zu kalt, Luft im Bauch? Geh die Basics einmal ruhig durch."],
    ["Körperkontakt", "Eng am Körper tragen, am besten Haut an Haut. Dein Herzschlag und deine Wärme beruhigen."],
    ["Rhythmus", "Sanft wiegen, gleichmäßig gehen, leise „schhh“. Babys kennen Bewegung und Rauschen aus dem Bauch."],
    ["Reize raus", "Ruhiger, abgedunkelter Raum, keine wechselnden Gesichter, kein Hin- und Herreichen."],
    ["Bauch entspannen", "Fliegergriff oder sanfte Bauchmassage im Uhrzeigersinn können bei Blähungen helfen."],
    ["Niemals schütteln", "Wenn du an deine Grenze kommst: Baby sicher in sein Bett legen, den Raum verlassen, durchatmen, jemanden anrufen. Schütteln kann lebensgefährlich sein."],
    ["Hilfe holen", "Hebamme, Kinderarztpraxis oder eine Schreibabyambulanz helfen weiter. Bei Fieber, Trinkschwäche oder Teilnahmslosigkeit sofort ärztlich abklären lassen – nachts unter 116 117, im Notfall 112."],
  ] },
];
const SAFE = ["Immer in Rückenlage schlafen legen", "Nah bei euch: eigenes Bett oder Beistellbett im Elternschlafzimmer", "Schlafsack statt Decke, kein Kissen, kein Nestchen", "Rauchfreie Umgebung", "Eher kühl schlafen: etwa 16–20 °C, lieber kühler als zu warm"];

// c = Kategorie, a = Altersgruppen (Index in AGES), für die der Tipp passt
const CATS = [["alle", "Alle"], ["ein", "Einschlafen"], ["nacht", "Nachts"], ["tag", "Tagsüber"], ["essen", "Essen"], ["papa", "Für Papa"]];
const ALL = [0, 1, 2, 3];
const TIPS = [
  { c: "ein", a: ALL, t: "Müdigkeitszeichen lesen", s: "Das Zeitfenster erwischen, bevor es kippt",
    x: "Gähnen, glasiger Blick, Wegdrehen, Zupfen am Ohr: Jetzt ist der Moment. Wer wartet, bis das Baby weint, hat es meist mit einem übermüdeten Baby zu tun – und das schläft schwerer ein." },
  { c: "ein", a: ALL, t: "Immer derselbe Ablauf", s: "Die Reihenfolge zählt mehr als die Uhrzeit",
    x: "Babys lieben Vorhersehbarkeit. Wenn auf Schlafsack immer Lied und dann Kuscheln folgt, weiß dein Baby nach ein paar Tagen, was kommt – ganz gleich, ob es 18:30 oder 19:30 Uhr ist." },
  { c: "ein", a: [0, 1], t: "Tragen wirkt", s: "Nähe und Bewegung beruhigen am schnellsten",
    x: "In der Trage oder im Tuch, eng an deiner Brust, mit gleichmäßigen Schritten. Dein Herzschlag und deine Wärme tun den Rest. Tragen ist kein Verwöhnen, sondern genau das, worauf Babys eingestellt sind." },
  { c: "ein", a: ALL, t: "Dunkel und reizarm", s: "Wenn dein Baby schon lange wach ist",
    x: "Licht dimmen, Fernseher aus, leise sprechen. Je weniger Neues dein Baby verarbeiten muss, desto leichter findet es in den Schlaf – besonders, wenn es schon übermüdet ist." },
  { c: "ein", a: [2, 3], t: "Abends nicht überdrehen", s: "Toben ja – aber früher",
    x: "Wildes Spielen mit Papa ist großartig, nur nicht in der letzten Stunde vor dem Schlafen. Dann lieber Bücher anschauen, kuscheln, leise singen." },
  { c: "nacht", a: ALL, t: "Aufwachen ist normal", s: "Kein Zeichen, dass ihr etwas falsch macht",
    x: "Die meisten Babys wachen im ersten Jahr mehrmals pro Nacht auf. Das schützt sie und gehört zur Entwicklung. Durchschlafen ist ein Reifungsschritt, kein Erziehungserfolg." },
  { c: "nacht", a: ALL, t: "Nachts langweilig bleiben", s: "So lernt dein Baby den Unterschied zum Tag",
    x: "Wenig Licht, kaum sprechen, kein Spielen. Trösten, wickeln, füttern, kuscheln – alles ruhig und liebevoll, aber ohne Programm." },
  { c: "nacht", a: [1, 2], t: "Unruhige Phasen", s: "Um den 4. und um den 8.–10. Monat",
    x: "Dein Baby lernt gerade enorm viel: drehen, krabbeln, fremdeln. Das verarbeitet es nachts. Diese Phasen gehen vorbei. Bis dahin hilft vor allem eins: mehr Nähe, nicht weniger." },
  { c: "nacht", a: ALL, t: "Schichten teilen", s: "Jeder bekommt ein Stück Schlaf am Stück",
    x: "Zum Beispiel: Du übernimmst bis Mitternacht oder ab fünf Uhr morgens. In der Stillzeit bringst du das Baby, wickelst und trägst es danach – so muss Mama nur zum Stillen wach sein." },
  { c: "tag", a: ALL, t: "Tageslicht am Morgen", s: "Die innere Uhr braucht Licht",
    x: "Ein Spaziergang am Vormittag hilft deinem Baby, Tag und Nacht zu unterscheiden. Tagsüber darf es hell und lebendig sein, auch bei den Schläfchen." },
  { c: "tag", a: [0, 1], t: "Schläfchen dürfen unterwegs sein", s: "Trage und Kinderwagen zählen",
    x: "Ein Schläfchen muss nicht im Bett stattfinden. Hauptsache, dein Baby bekommt tagsüber genug Schlaf – ein ausgeruhtes Baby schläft abends leichter ein." },
  { c: "tag", a: [1, 2, 3], t: "Kurze Schläfchen verlängern", s: "Wenn dein Baby nach 30–45 Minuten aufwacht",
    x: "Viele Babys wachen nach einem Schlafzyklus auf. Bleib nah dran: Hand auflegen, leise summen oder in der Trage weiterschlafen lassen. Oft gelingt so noch ein zweiter Zyklus." },
  { c: "essen", a: ALL, t: "Hungerzeichen früh erkennen", s: "Weinen ist das späte Signal",
    x: "Schmatzen, mit dem Mund suchen, Hand zum Mund führen: Das sind frühe Hungerzeichen. Wer hier reagiert, hat ein entspannteres Baby an der Brust oder am Fläschchen." },
  { c: "essen", a: [0, 1], t: "Cluster-Feeding am Abend", s: "Ständiges Trinken ist normal",
    x: "Viele Babys wollen abends fast stündlich trinken. Das heißt nicht, dass die Milch nicht reicht. Dein Job: Mama versorgen – Getränk, Snack, Kissen, Fernbedienung." },
  { c: "essen", a: [0, 1, 2], t: "Wachstumsschübe", s: "Plötzlich mehr Hunger",
    x: "In Schüben trinken Babys ein paar Tage lang häufiger. Nach Bedarf füttern regelt das von allein. Im Verlauf siehst du, wenn sich der Rhythmus ändert." },
  { c: "essen", a: ALL, t: "Papa gibt das Fläschchen", s: "Mahlzeit mit Nähe",
    x: "Baby nah am Körper, Blickkontakt, zwischendurch Pausen und die Seite wechseln. So wird die Mahlzeit zu eurer gemeinsamen Zeit." },
  { c: "essen", a: [1, 2], t: "Bereit für Beikost?", s: "Auf die Reifezeichen achten",
    x: "Dein Baby sitzt mit Unterstützung aufrecht, interessiert sich für euer Essen und schiebt den Löffel nicht mehr reflexartig mit der Zunge heraus? Dann ist es meist bereit – oft zwischen dem 5. und 7. Monat." },
  { c: "essen", a: [1, 2, 3], t: "Neues einzeln einführen", s: "Ein Lebensmittel nach dem anderen",
    x: "Neue Lebensmittel am besten einzeln anbieten und ein paar Tage dabei bleiben. So siehst du, was dein Baby gut verträgt. Babytakt merkt sich, was schon probiert wurde." },
  { c: "essen", a: [1, 2, 3], t: "Essen ohne Druck", s: "Dein Baby bestimmt die Menge",
    x: "Abwenden, Mund zu, Löffel wegschieben heißt: satt. Kleine Mengen sind am Anfang völlig normal – es geht ums Kennenlernen." },
  { c: "papa", a: ALL, t: "Dein eigenes Ritual", s: "Du musst es nicht machen wie Mama",
    x: "Dein Lied, deine Art zu tragen, dein Brummen. Babys finden mit verschiedenen Bezugspersonen verschiedene Wege in den Schlaf. Deiner darf anders sein." },
  { c: "papa", a: [0, 1], t: "Stillzeit: dein Part", s: "Du kannst nicht stillen – aber alles drumherum",
    x: "Wasser und Kissen bringen, Bäuerchen machen, wickeln, danach tragen. Einschlafstillen ist völlig in Ordnung. Eure Bindung wächst in allem, was davor und danach passiert." },
  { c: "papa", a: ALL, t: "Wenn es gerade nur Mama will", s: "Normal – und kein Urteil über dich",
    x: "Nimm es nicht persönlich und bleib dran. Übe in ruhigen Momenten am Tag: tragen, kuscheln, das Schläfchen begleiten. Vertrauen wächst durch viele kleine Male." },
  { c: "papa", a: ALL, t: "Auf euch achten", s: "Schlafmangel ist kein Wettbewerb",
    x: "Wechselt euch ab, nehmt Hilfe an, schlaft, wenn das Baby schläft. Wer selbst am Limit ist, kann schlechter beruhigen. Für dich zu sorgen ist auch Fürsorge für dein Baby." },
];
const tipByTitle = (t) => TIPS.find((x) => x.t === t);

// Begrüßungen je Tageszeit – bei jedem Öffnen wird eine neue gewählt. {n} = Name des Babys.
const GREETINGS = {
  morgen: [ // 5–11 Uhr
    ["Guten Morgen!", "Viel Spaß mit {n} heute."],
    ["Moin moin!", "Ein neuer Tag mit {n} wartet auf euch."],
    ["Hey, guten Morgen!", "Kaffee schon in der Hand?"],
    ["Guten Morgen, ihr zwei!", "Heute wird ein schöner Tag."],
    ["Hallo, Frühaufsteher!", "Erst mal durchatmen, dann geht’s los."],
    ["Morgen!", "Egal wie die Nacht war – ihr schafft das."],
    ["Guten Morgen!", "Bereit für neue Abenteuer mit {n}?"],
    ["Hey!", "{n} freut sich auf den Tag mit dir."],
  ],
  mittag: [ // 11–14 Uhr
    ["Mahlzeit!", "Vergiss nicht, selbst auch was zu essen."],
    ["Hey!", "Wie läuft euer Tag mit {n}?"],
    ["Hallo zur Mittagszeit!", "Zeit für eine kleine Pause – auch für dich."],
    ["Schön, dass du da bist!", "Halbzeit für heute."],
    ["Hey du!", "{n} hat Glück, dich zu haben."],
    ["Mittagspause?", "Ein Schläfchen tut euch beiden gut."],
    ["Hallo!", "Ihr macht das richtig gut."],
    ["Hey!", "Schon was Schönes mit {n} erlebt heute?"],
  ],
  nachmittag: [ // 14–17 Uhr
    ["Hey!", "Viel Spaß mit {n} heute Nachmittag."],
    ["Hallo!", "Raus an die frische Luft? {n} freut sich bestimmt."],
    ["Na, wie geht’s?", "Der Nachmittag gehört euch."],
    ["Hey du!", "Zeit für eine Runde Kuscheln."],
    ["Hallo!", "Gönn dir zwischendurch einen Kaffee."],
    ["Schön, dass du da bist!", "{n} wächst jeden Tag ein Stückchen."],
    ["Hey!", "Ein kleiner Spaziergang wirkt Wunder."],
    ["Hallo!", "Fast geschafft für heute."],
  ],
  abend: [ // 17–21 Uhr
    ["Guten Abend!", "Wie war euer Tag mit {n}?"],
    ["Hey!", "Zeit, langsam runterzufahren."],
    ["Guten Abend!", "Gleich wird’s gemütlich."],
    ["Hallo!", "Bald heißt es: Gute Nacht, {n}."],
    ["N’Abend!", "Du hast heute so viel geschafft."],
    ["Hey du!", "Zeit für die Abendroutine."],
    ["Guten Abend!", "Noch ein bisschen kuscheln, dann ab ins Bett."],
    ["Hallo!", "Ihr seid ein tolles Team."],
  ],
  spaet: [ // 21–24 Uhr
    ["Hey, noch wach?", "Gönn dir auch ein bisschen Ruhe."],
    ["Bald Feierabend!", "Du hast dir eine Pause verdient."],
    ["Hallo, Nachteule!", "Schlaf gut, wenn {n} dich lässt."],
    ["Spät geworden?", "Morgen ist ein neuer Tag."],
    ["Hey!", "Leg das Handy gleich weg – du brauchst auch Schlaf."],
    ["Psst!", "Hoffentlich schläft {n} schon tief und fest."],
    ["Guten Abend!", "Jetzt ist Zeit für dich."],
    ["Hey du!", "Danke, dass du heute für {n} da warst."],
  ],
  nacht: [ // 0–5 Uhr
    ["Hallo, Nachtschicht!", "Ihr macht das großartig."],
    ["Hey, du bist nicht allein.", "Viele Eltern sind gerade auch wach."],
    ["Psst, alles gut.", "Diese Nächte gehen vorbei."],
    ["Hallo, Nachtschicht!", "Atme tief durch – du schaffst das."],
    ["Mitten in der Nacht?", "{n} hat Glück, dich zu haben."],
    ["Hey!", "Kurz kuscheln, dann wieder schlafen."],
    ["Gute Nachtschicht!", "Denk an einen Schluck Wasser für dich."],
    ["Leise, leise …", "Gleich ist wieder Ruhe."],
  ],
};
const greetSlot = (h) => (h < 5 ? "nacht" : h < 11 ? "morgen" : h < 14 ? "mittag" : h < 17 ? "nachmittag" : h < 21 ? "abend" : "spaet");

const FEED = { L: "Stillen links", R: "Stillen rechts", F: "Fläschchen", B: "Beikost" };
const FOODS = ["Karotte", "Pastinake", "Kürbis", "Kartoffel", "Banane", "Apfel", "Hirse", "Haferbrei"];
const DIAPER = { nass: "Pipi", voll: "Stuhl", beides: "Pipi + Stuhl" };
// Gesundheit & Abpumpen: Babytakt hält nur fest, was die Eltern eintragen – keine Bewertung, keine Dosierung.
const HEALTH = { fever: "Temperatur", med: "Medikament", vax: "Impfung", pump: "Abgepumpt" };
const FEVER_AT = ["Po", "Ohr", "Stirn", "Achsel", "Mund"];
const PUMP_SIDE = { L: "links", R: "rechts", LR: "beide Seiten" };
const WDS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const WHO = { papa: "Papa", mama: "Mama", beide: "Beide" };
const TODO_GROUPS = [["heute", "Heute & täglich"], ["woche", "Diese Woche"], ["irgendwann", "Später"]];
const TODO_SUGGEST = [["Vitamin D geben", true], ["Fläschchen auskochen", true], ["Windeln nachkaufen", false], ["Pre-Milch kaufen", false], ["Kinderarzt-Termin vereinbaren", false], ["Wäsche waschen", false], ["Einkaufen", false], ["Zeit für dich einplanen", false]];

const THEMES = {
  schlaf: { c: "#B9C1F0", s: "#F1F3FD", t: "#3B4380" },
  essen: { c: "#F8C6B4", s: "#FFF3EE", t: "#8A4430" },
  todo: { c: "#F5BFD2", s: "#FFF1F6", t: "#8C3C5C" },
  blick: { c: "#B3D9EF", s: "#EEF7FC", t: "#245A7A" },
  tipps: { c: "#B4E1D2", s: "#EEF9F5", t: "#2A6B58" },
  sos: { c: "#F9D3A6", s: "#FFF7EC", t: "#86531C" },
  baby: { c: "#D5C6EE", s: "#F7F2FC", t: "#5E4687" },
  momente: { c: "#EBC6E4", s: "#FCF2FA", t: "#7A3F70" },
  mehr: { c: "#D8D2E4", s: "#F6F4F9", t: "#4E4560" },
  wehen: { c: "#F4C4C4", s: "#FFF3F3", t: "#8A3A3A" },
  sounds: { c: "#C6D2F3", s: "#F2F5FD", t: "#34507F" },
  remind: { c: "#F4DFA0", s: "#FFFAEA", t: "#765811" },
  gesund: { c: "#B5DDE0", s: "#EEF8F9", t: "#24606A" },
};
const ICON_MOON = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>;
const ICON_SUN = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" /></svg>;
const ICON_DROP = <path d="M12 3.5c3.2 4.2 6 7.4 6 10.6a6 6 0 0 1-12 0c0-3.2 2.8-6.4 6-10.6z" />;
const ICON_BOTTLE = <path d="M10 2h4M10.5 2v3L8.5 8v12a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2V8l-2-3V2M8.5 12h7M8.5 16h7" />;
const ICON_SPOON = <path d="M12 3c2.2 0 4 2 4 4.8 0 2.3-1.4 4-3 4.5V21h-2v-8.7c-1.6-.5-3-2.2-3-4.5C8 5 9.8 3 12 3z" />;
const ICON_DIAPER = <path d="M3.5 7h17v3.5a8.5 8.5 0 0 1-17 0V7zM8 7v3M16 7v3" />;
const ICON_PUMP = <path d="M4 4h7l-1.5 5h-4L4 4zM7.5 9v3M5 12h5v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7zM5 16h5M10 6.5h5a3 3 0 0 1 3 3V12M15.5 12h5v5h-5z" />;
const ICON_THERMO = <path d="M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0zM12 9v8M17 5h2.5M17 8.5h2.5" />;
const ICON_PILL = <path d="M10.2 20a4.4 4.4 0 0 1-6.2-6.2L13.8 4A4.4 4.4 0 0 1 20 10.2L10.2 20zM8.9 8.9l6.2 6.2" />;
const ICON_SYRINGE = <path d="M17 3l4 4M19 5l-3 3M13 5l6 6M14.5 6.5l-9 9V19h3.5l9-9M5.5 18.5L3 21M9 12l2 2M12 9l2 2" />;
// Bereiche, die über „Mehr“ erreichbar sind
const MEHR_TABS = ["gesund", "todo", "sounds", "remind", "wehen", "tipps", "sos"];
const TITLES = { gesund: "Gesundheit", todo: "To-dos", sounds: "Einschlafgeräusche", remind: "Erinnerungen", wehen: "Wehentracker", tipps: "Tipps", sos: "Soforthilfe" };
const TILE_ICONS = {
  gesund: <g key="g">{ICON_THERMO}</g>,
  todo: <path key="d" d="M10 6h10M10 12h10M10 18h10M3.5 6l1.3 1.3L7.5 4.6M3.5 12l1.3 1.3 2.7-2.7M3.5 18l1.3 1.3 2.7-2.7" />,
  tipps: <path key="t" d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z" />,
  sos: <g key="s"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.5" /><path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9" /></g>,
  sounds: <path key="n" d="M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />,
  remind: <path key="r" d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4l2-2zM10 20.5a2 2 0 0 0 4 0" />,
  wehen: <path key="w" d="M3 12h4l2.5-6 4 12 2.5-6H21" />,
  baby: <path key="k" d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16.5 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3 20c0-3 2.4-5 5-5s5 2 5 5M13.5 20c.3-2.4 1.6-4 3.5-4s3.4 1.6 3.8 4" />,
};
const sampleReminders = () => [
  { id: "r1", text: "Vitamin D geben", time: "09:00", on: true },
  { id: "r2", text: "Fläschchen auskochen", time: "20:00", on: false },
];
const NAV = [
  ["schlaf", "Schlaf", <path key="m" d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />],
  ["essen", "Essen", <path key="b" d="M10 2h4M10.5 2v3L8.5 8v12a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2V8l-2-3V2M8.5 12h7M8.5 16h7" />],
  ["blick", "Überblick", <path key="u" d="M4 20V13M10 20V5M16 20v-9M21 20H3" />],
  ["momente", "Momente", <path key="st" d="M12 3.5l2.5 5.2 5.7.7-4.2 3.9 1.1 5.6L12 16.1l-5.1 2.8 1.1-5.6-4.2-3.9 5.7-.7z" />],
  ["mehr", "Mehr", <path key="mm" d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z" />],
];

// ---------------------------------------------------------------- Hilfsfunktionen
const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const pad = (n) => String(n).padStart(2, "0");
const clock = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dur = (ms) => {
  const m = Math.round(Math.max(0, ms) / MIN);
  if (m < 1) return "< 1 Min";
  const h = Math.floor(m / 60);
  return h ? `${h} Std ${pad(m % 60)} Min` : `${m} Min`;
};
const hm = (ms) => { const m = Math.round(Math.max(0, ms) / MIN); return m < 60 ? `${m} Min` : `${Math.floor(m / 60)}:${pad(m % 60)} Std`; };
const stopwatch = (ms) => {
  const s = Math.floor(Math.max(0, ms) / 1000), h = Math.floor(s / 3600);
  return `${h ? h + ":" : ""}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
};
const temp = (c) => `${c.toFixed(1).replace(".", ",")} °C`;
const num = (n, d = 1) => n.toLocaleString("de-DE", { maximumFractionDigits: d });
const at = (base, dayOffset, h, m) => { const d = new Date(base); d.setDate(d.getDate() + dayOffset); d.setHours(h, m, 0, 0); return d.getTime(); };
const isoDate = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dateDE = (ts) => { const d = new Date(ts); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`; };
const isNight = (ts) => { const h = new Date(ts).getHours(); return h >= 18 || h < 6; };
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
const overlap = (s, e, a, b) => Math.max(0, Math.min(e, b) - Math.max(s, a));
const rnd = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
let _id = 0;
const uid = () => `e${Date.now().toString(36)}${(++_id).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const kidOrder = (id) => (id === "k1" ? 0 : parseInt(String(id).slice(1), 36) || 1);

// Speichern auf dem Gerät – ohne Konto, ohne Server. Schlägt das fehl (privates Fenster,
// gesperrter Speicher), läuft die App einfach ohne Speichern weiter.
// Die Musterseite hat einen eigenen Speicher, damit dort nichts an echten Einträgen ändert.
const APP_STORE = "babytakt-v1", MUSTER_STORE = "babytakt-muster-v1";
const load = (key) => { try { const v = window.localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const store = (key, v) => { try { window.localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } };

// Eine realistische Woche Beispieldaten, passend zur aktuellen Uhrzeit
function sampleData(now) {
  const sleeps = [], feeds = [], diapers = [];
  const J = (d, k, span) => Math.round(rnd(d * 37 + k) * span) * MIN;
  for (let d = -7; d <= 0; d++) {
    if (d >= -6) {
      // Schläfchen
      [[9, 10, 25, 60, 35, "mama"], [12, 50, 25, 50, 45, "papa"], [16, 15, 20, 25, 20, "mama"]].forEach(([h, m, js, base, jd, by], i) => {
        const s = at(now, d, h, m) + J(d, i, js);
        sleeps.push({ id: uid(), s, e: s + base * MIN + J(d, i + 3, jd), by });
      });
      // Mahlzeiten und Windeln am Tag
      feeds.push({ id: uid(), k: d % 2 ? "L" : "R", t: at(now, d, 6, 55) + J(d, 6, 15), d: (11 + Math.round(rnd(d + 50) * 5)) * MIN, by: "mama" });
      feeds.push({ id: uid(), k: d % 2 ? "R" : "L", t: at(now, d, 10, 10) + J(d, 7, 25), d: (10 + Math.round(rnd(d + 51) * 5)) * MIN, by: "mama" });
      if (d >= -4) feeds.push({ id: uid(), k: "B", t: at(now, d, 11, 50) + J(d, 8, 15), d: 0, g: 40 + Math.round(rnd(d + 52) * 4) * 10, food: d <= -2 ? "Karotte" : "Pastinake", by: d % 2 ? "papa" : "mama" });
      feeds.push({ id: uid(), k: d % 2 ? "L" : "R", t: at(now, d, 13, 55) + J(d, 9, 20), d: (9 + Math.round(rnd(d + 53) * 5)) * MIN, by: "mama" });
      feeds.push({ id: uid(), k: "F", t: at(now, d, 15, 35) + J(d, 10, 20), d: 0, ml: 110 + Math.round(rnd(d + 54) * 4) * 10, by: "papa" });
      [[7, 0, "nass", "papa"], [10, 15, "voll", "mama"], [13, 50, "nass", "mama"], [15, 30, "beides", "papa"], [18, 25, "nass", "papa"]].forEach(([h, m, k, by], i) => {
        diapers.push({ id: uid(), t: at(now, d, h, m) + J(d, 11 + i, 10), k, by });
      });
    }
    if (d <= -1) {
      // Nacht mit zwei Wachphasen zum Stillen
      const s1 = at(now, d, 19, 5) + J(d, 20, 45);
      feeds.push({ id: uid(), k: d % 2 ? "R" : "L", t: s1 - 22 * MIN, d: (13 + Math.round(rnd(d + 55) * 4)) * MIN, by: "mama" });
      const e1 = s1 + 220 * MIN + J(d, 21, 90);
      const s2 = e1 + 15 * MIN + J(d, 22, 10);
      const e2 = s2 + 150 * MIN + J(d, 23, 60);
      const s3 = e2 + 12 * MIN + J(d, 24, 10);
      const wake = Math.max(s3 + 40 * MIN, at(now, d + 1, 6, 5) + J(d, 25, 50));
      sleeps.push({ id: uid(), s: s1, e: e1, by: "papa" }, { id: uid(), s: s2, e: e2, by: "mama" }, { id: uid(), s: s3, e: wake, by: "mama" });
      feeds.push({ id: uid(), k: "L", t: e1 + 2 * MIN, d: 11 * MIN, by: "mama" }, { id: uid(), k: "R", t: e2 + 2 * MIN, d: 9 * MIN, by: "mama" });
      diapers.push({ id: uid(), t: e1 + 1 * MIN, k: "nass", by: "papa" });
    }
  }
  let running = null;
  const keep = sleeps.filter((x) => { if (x.s > now) return false; if (x.e > now) { running = x.s; return false; } return true; });
  const ex = (x) => ({ ...x, ex: 1 });
  return { sleeps: keep.map(ex), running, feeds: feeds.filter((f) => f.t + f.d <= now).map(ex), diapers: diapers.filter((x) => x.t <= now).map(ex) };
}

// Beispiel-To-dos für ein Elternpaar
function sampleTodos(now) {
  const T = (text, who, when, extra = {}) => ({ id: uid(), text, who, when, daily: false, done: null, ...extra });
  const doneAt = (d, h, m, by) => { const t = at(now, d, h, m); return t <= now ? { by, t } : null; };
  return [
    T("Vitamin D geben", "beide", "heute", { daily: true, done: doneAt(0, 8, 10, "mama") }),
    T("Fläschchen auskochen", "papa", "heute", { daily: true }),
    T("Windeln nachkaufen (Größe 3)", "papa", "heute"),
    T("Bodys und Schlafsäcke waschen", "papa", "heute", { done: doneAt(0, 9, 30, "papa") }),
    T("U-Untersuchung beim Kinderarzt vereinbaren", "mama", "woche"),
    T("Babysitter für Samstag fragen", "papa", "woche"),
    T("Hebamme wegen Beikost fragen", "mama", "woche", { done: doneAt(-1, 15, 0, "mama") }),
    T("Pre-Milch auf Vorrat kaufen", "beide", "irgendwann"),
    T("Elterngeld-Unterlagen abschicken", "mama", "woche", { done: doneAt(-2, 11, 20, "mama") }),
    T("Kinderwagenreifen aufpumpen", "papa", "woche", { done: doneAt(-3, 18, 5, "papa") }),
    T("Babyschwimmen anmelden", "papa", "irgendwann", { done: doneAt(-4, 20, 40, "papa") }),
  ].map((x) => ({ ...x, ex: 1 }));
}

// Beispielmessungen für die Wachstumskurve, ausgehend vom Geburtstag
function sampleGrowth(birthTs, now) {
  return [[0, 3480, 51], [14, 3650, 52.5], [30, 4250, 54.5], [58, 5150, 57.5], [86, 5850, 60], [114, 6400, 62.5], [142, 6850, 64.5]]
    .map(([d, g, cm]) => ({ id: uid(), t: birthTs + d * DAY + 11 * HOUR, g, cm, ex: 1 }))
    .concat([
      { h: "pump", t: at(now, -1, 21, 10), ml: 90, side: "LR", by: "mama" },
      { h: "pump", t: at(now, 0, 8, 20), ml: 70, side: "L", by: "mama" },
      { h: "fever", t: at(now, -1, 18, 30), c: 37.4, at: "Po", by: "papa" },
      { h: "med", t: at(now, -1, 18, 45), name: "Beispiel-Medikament", dose: "", by: "papa" },
      { h: "vax", t: at(now, -30, 12, 0), name: "Beispiel-Impfung", note: "", by: "mama" },
    ].map((x) => ({ id: uid(), ...x, ex: 1 })))
    .filter((x) => x.t <= now);
}

// ---------------------------------------------------------------- App
export default function Babytakt({ fullscreen = false, initialName = null }) {
  // Kanalname: kommt schon vom Server aus ?fuer=, damit er ab dem ersten Bild dasteht.
  // In der App-Ansicht ohne Namen bleibt die Zeile leer, im Muster steht der Platzhalter.
  const [name, setName] = useState(initialName ? initialName.slice(0, 30) : fullscreen ? null : "[Dein Name]");
  const byText = name ? `mit ${name}` : "";
  const STORE = fullscreen ? APP_STORE : MUSTER_STORE;
  const [tab, setTab] = useState("schlaf");
  const [setup, setSetup] = useState(null); // Einrichtung beim ersten Öffnen: "kind" | "wer" | "konto" | null = fertig
  const [now, setNow] = useState(null);
  // Profil
  const [baby, setBaby] = useState("Mila");
  const [birth, setBirth] = useState("");
  const [by, setBy] = useState("papa");
  // Daten
  const [sleeps, setSleeps] = useState([]);
  const [sleepStart, setSleepStart] = useState(null);
  const [feeds, setFeeds] = useState([]);
  const [diapers, setDiapers] = useState([]);
  const [feedRun, setFeedRun] = useState(null); // { k: "L" | "R", start }
  // Bedienung
  const [addOpen, setAddOpen] = useState(false);
  const [addS, setAddS] = useState("13:00");
  const [addE, setAddE] = useState("14:00");
  const [routineOpen, setRoutineOpen] = useState(false);
  const [done, setDone] = useState({});
  const [nowTipOpen, setNowTipOpen] = useState(false);
  const [mode, setMode] = useState(null);
  const [sleepLog, setSleepLog] = useState(false);
  const [feedLog, setFeedLog] = useState(false);
  const [todoOpts, setTodoOpts] = useState(false);
  const [todoIdeas, setTodoIdeas] = useState(false);
  const [todoEdit, setTodoEdit] = useState(false);
  const [todoDone, setTodoDone] = useState(false);
  const [night, setNight] = useState(false); // Nachtmodus: nur von Hand über den Mond, wird gemerkt
  const [photo, setPhoto] = useState(null); // Foto vom Baby, verkleinert, nur auf dem Gerät
  const [nightBottle, setNightBottle] = useState(false);
  const [greetPick, setGreetPick] = useState(0);
  const [kidId, setKidId] = useState(fullscreen ? "k1" : "muster"); // aktives Kind
  const [others, setOthers] = useState([]); // weitere Kinder (gespeicherte Stände)
  const [kidConfirm, setKidConfirm] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [napHint, setNapHint] = useState(true);
  const [fxList, boom] = useFx(); // Animation beim Einschlafen und Aufwachen
  const [remDone, setRemDone] = useState({}); // Erinnerung → Tag, an dem sie erledigt wurde
  const [snooze, setSnooze] = useState({});
  const [napSeen, setNapSeen] = useState(null);
  const [newRem, setNewRem] = useState({ text: "", time: "09:00" });
  const snd = useBabySounds();
  const [blickView, setBlickView] = useState("kurz");
  const [blickRange, setBlickRange] = useState("24");
  const [lastSeen, setLastSeen] = useState(null);
  const [copiedSum, setCopiedSum] = useState(false);
  const [verlaufView, setVerlaufView] = useState("tag");
  const [dayOff, setDayOff] = useState(0);
  const [weekOff, setWeekOff] = useState(0);
  // Messungen (g, cm) sowie Temperatur, Medikamente, Impfungen und Abpumpen (Feld h, siehe HEALTH).
  // Beides liegt bewusst in derselben Sammlung: Ein Handy, auf dem noch die ältere App-Version offen ist,
  // würde Einträge aus einer ihm unbekannten Sammlung beim Abgleich für die ganze Familie löschen.
  const [growth, setGrowth] = useState([]);
  const [hf, setHf] = useState(null); // Formular für Gesundheit und Abpumpen; mit id = Eintrag bearbeiten
  const [healthAll, setHealthAll] = useState(false);
  const [gMetric, setGMetric] = useState("g");
  const [gAdd, setGAdd] = useState(false);
  const [gInDate, setGInDate] = useState("");
  const [gInKg, setGInKg] = useState("");
  const [gInCm, setGInCm] = useState("");
  const [gAll, setGAll] = useState(false);
  const [editKey, setEditKey] = useState(null); // Eintrag in der Liste, der gerade bearbeitet wird
  const [ed, setEd] = useState({});
  const [sampleDay, setSampleDay] = useState(null); // Tag, an dem die Beispielwoche erzeugt wurde
  const [ml, setMl] = useState(120);
  const [food, setFood] = useState(2);
  const [gram, setGram] = useState(50);
  const [saved, setSaved] = useState("");
  const [tipAge, setTipAge] = useState(null);
  const [cat, setCat] = useState("alle");
  const [open, setOpen] = useState(null);
  const [fav, setFav] = useState({});
  const [safe, setSafe] = useState(false);
  const [scen, setScen] = useState(0);
  const [step, setStep] = useState(0);
  const [copied, setCopied] = useState(false);
  const [todos, setTodos] = useState([]);
  const [todoText, setTodoText] = useState("");
  const [todoWho, setTodoWho] = useState("beide");
  const [todoWhen, setTodoWhen] = useState("heute");
  const [todoDaily, setTodoDaily] = useState(false);
  const [todoFilter, setTodoFilter] = useState("alle");
  const [ready, setReady] = useState(false);
  const [persist, setPersist] = useState(true);
  const [probe, setProbe] = useState(!fullscreen); // Muster: Beispielwoche zum Ausprobieren, nichts wird gespeichert
  const [isSample, setIsSample] = useState(true);
  const [confirm, setConfirm] = useState(null); // "leer" | "beispiel"
  // Start-Animation nur in der App-Ansicht: "on" → "out" (ausblenden) → "off"
  const [splash, setSplash] = useState(fullscreen ? "on" : "off");
  // Konto & gemeinsamer Abgleich (nur in der App-Ansicht)
  const cloud = useCloudAccount(fullscreen);
  // Zugang nur mit Kauf. Wer die App schon vorher auf dem Handy genutzt hat, nutzt sie dort weiter.
  const zugang = useZugang(cloud, () => {
    const v = load(APP_STORE);
    if (!v || !Array.isArray(v.sleeps)) return false;
    const own = [v, ...(v.others || [])].some((k) => ["sleeps", "feeds", "diapers", "growth"].some((c) => (k[c] || []).some((x) => x && !x.ex)));
    return own || (!v.setup && !v.isSample);
  });
  const zu = zugang.stand !== "offen";
  const push = usePush(cloud, napHint);
  const [syncState, setSyncState] = useState("aus");
  const [invite, setInvite] = useState(null); // Einladungscode aus dem Link
  const syncRef = useRef(null);
  const freshRef = useRef(false); // beim Beitritt: Stand der Familie übernehmen
  const createdRef = useRef(false); // gerade selbst angelegt: eigenen Stand hochladen
  const S = useRef({});

  const fillSample = (t) => {
    const d = sampleData(t);
    setBaby("Mila"); setBirth(isoDate(t - 162 * DAY));
    setSleeps(d.sleeps); setSleepStart(d.running); setFeeds(d.feeds); setDiapers(d.diapers); setFeedRun(null);
    setTodos(sampleTodos(t));
    setGrowth(sampleGrowth(new Date(`${isoDate(t - 162 * DAY)}T00:00:00`).getTime(), t));
    setReminders((r) => (r.length ? r : sampleReminders()));
    setIsSample(true); setSampleDay(isoDate(t));
  };
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const f = qs.get("fuer");
    const inv = (qs.get("einladung") || "").replace(/[^a-z0-9]/gi, "").slice(0, 20);
    try { if (inv) window.localStorage.setItem("babytakt-einladung", inv); const keepInv = inv || window.localStorage.getItem("babytakt-einladung"); if (keepInv) setInvite(keepInv); } catch (e) { if (inv) setInvite(inv); }
    if (inv) setTab("baby");
    try {
      if (f) window.localStorage.setItem("babytakt-fuer", f.slice(0, 30));
      const keep = f || window.localStorage.getItem("babytakt-fuer");
      if (keep) setName(keep.slice(0, 30));
    } catch (e) { if (f) setName(f.slice(0, 30)); }
    const t = Date.now();
    let v = load(STORE);
    if (!fullscreen) {
      // Wer im Muster schon früher eigene Einträge gemacht hat, behält sie und kann dort weitermachen
      const own = (k, list) => list.some((c) => (k[c] || []).some((x) => x && !x.ex));
      const alt = !!v && Array.isArray(v.sleeps) && ([v, ...(v.others || [])].some((k) => own(k, ["sleeps", "feeds", "diapers", "growth"]) || own(momenteStore.get(k.kidId || k.id || "muster") || {}, ["miles", "diary"])) || own(v, ["todos"]));
      if (!alt) v = null;
      setProbe(!alt); momenteStore.probe(!alt);
    }
    if (v && Array.isArray(v.sleeps)) {
      setBaby(v.baby ?? "Mila"); setBirth(v.birth ?? (v.setup ? "" : isoDate(t - 162 * DAY))); setSetup(fullscreen ? v.setup || null : null); setBy(v.by || "papa");
      setSleeps(v.sleeps); setSleepStart(v.sleepStart ?? null); setFeeds(v.feeds || []); setDiapers(v.diapers || []);
      setFeedRun(v.feedRun ?? null); setFav(v.fav || {}); setDone(v.done || {}); setIsSample(!!v.isSample);
      setTodos(Array.isArray(v.todos) ? v.todos : sampleTodos(t));
      setNight(!!v.night); setPhoto(v.photo || null); setSampleDay(v.sampleDay || null); setLastSeen(v.lastSeen || null);
      setKidId(v.kidId || kidId); setOthers(Array.isArray(v.others) ? v.others : []);
      setReminders(Array.isArray(v.reminders) ? v.reminders : sampleReminders()); setNapHint(v.napHint !== false); setRemDone(v.remDone || {});
      setGrowth(Array.isArray(v.growth) ? v.growth : v.isSample ? sampleGrowth(new Date(`${v.birth || isoDate(t - 162 * DAY)}T00:00:00`).getTime(), t) : []);
      // Beispielwoche von gestern? Dann frisch erzeugen, eigene Einträge bleiben erhalten.
      if (v.isSample && v.sampleDay && v.sampleDay !== isoDate(t)) {
        const d = sampleData(t), own = (arr) => (arr || []).filter((x) => !x.ex);
        setSleeps([...d.sleeps, ...own(v.sleeps)]); setFeeds([...d.feeds, ...own(v.feeds)]); setDiapers([...d.diapers, ...own(v.diapers)]);
        if (!v.sleepStart || t - v.sleepStart > 16 * HOUR) setSleepStart(d.running);
        setGrowth([...sampleGrowth(new Date(`${v.birth || isoDate(t - 162 * DAY)}T00:00:00`).getTime(), t), ...own(v.growth)]);
        setTodos([...sampleTodos(t), ...own(v.todos)]); setSampleDay(isoDate(t));
      }
    } else if (fullscreen) {
      // Erster Start: leer beginnen und kurz einrichten
      forgetSync();
      setBaby(""); setBirth(""); setIsSample(false);
      setReminders(sampleReminders().map((r) => ({ ...r, on: false })));
      let hasInv = !!inv; try { hasInv = hasInv || !!window.localStorage.getItem("babytakt-einladung"); } catch (e) { /* egal */ }
      setSetup(hasInv ? "konto" : "kind");
    } else fillSample(t);
    // Begrüßung: bei jedem Öffnen eine andere als beim letzten Mal
    let pick = Math.floor(Math.random() * 1000);
    try {
      const last = Number(window.localStorage.getItem("babytakt-gruss"));
      if (Number.isFinite(last) && pick % 8 === last % 8) pick += 1;
      window.localStorage.setItem("babytakt-gruss", String(pick));
    } catch (e) { /* ohne Speicher einfach zufällig */ }
    setGreetPick(pick);
    setNow(t); setReady(true);
    if (fullscreen) {
      const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const t1 = setTimeout(() => setSplash((x) => (x === "on" ? "out" : x)), calm ? 700 : 1500);
      const t2 = setTimeout(() => setSplash("off"), calm ? 1000 : 1950);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, []);
  // Jede Änderung sofort auf dem Gerät sichern
  useEffect(() => {
    if (!ready) return;
    if (!probe) setPersist(store(STORE, { setup, baby, birth, by, sleeps, sleepStart, feeds, diapers, feedRun, fav, done, isSample, todos, night, photo, sampleDay, growth, lastSeen, kidId, others, reminders, napHint, remDone }));
    if (syncRef.current) syncRef.current.localChanged();
  }, [ready, baby, birth, by, sleeps, sleepStart, feeds, diapers, feedRun, fav, done, isSample, todos, night, photo, sampleDay, growth, lastSeen, kidId, others, reminders, napHint, remDone, setup, probe]);
  const resetTo = (kind) => {
    if (kind === "leer") {
      // Ohne Verbindung zur Familie nur hier löschen – beim nächsten Anmelden gilt wieder der Stand der Familie
      if (!cloud.member) forgetSync();
      setSleeps([]); setSleepStart(null); setFeeds([]); setDiapers([]); setFeedRun(null); setDone({}); setTodos([]); setGrowth([]); setLastSeen(null); setIsSample(false);
    } else if (!fullscreen) fillSample(Date.now());
    setConfirm(null); setSaved(kind === "leer" ? "Alle Einträge gelöscht." : "Beispielwoche geladen.");
  };
  // Von der Beispielwoche zum eigenen Babytakt; selbst eingetragene Einträge bleiben erhalten
  const startOwn = () => {
    dropSample();
    if (baby === "Mila") { setBaby(""); setBirth(""); }
    setTab("schlaf"); setNight(false); setSetup("kind");
  };
  // Hintergrund-Teil anmelden, damit die App auch ohne Internet startet
  useEffect(() => {
    if (!fullscreen || process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return undefined;
    const t = setTimeout(async () => {
      try {
        await navigator.serviceWorker.register("/babytakt-sw.js", { scope: "/babytakt" });
        const reg = await navigator.serviceWorker.ready;
        const urls = performance.getEntriesByType("resource").map((r) => new URL(r.name)).filter((u) => u.origin === window.location.origin).map((u) => u.pathname);
        const fuer = new URLSearchParams(window.location.search).get("fuer");
        reg.active.postMessage({ type: "sichern", urls: [...new Set(urls)], page: `/babytakt${fuer ? `?fuer=${encodeURIComponent(fuer)}` : ""}`, sparen: !!(navigator.connection && navigator.connection.saveData) });
      } catch (e) { /* ohne Hintergrund-Teil läuft die App normal weiter */ }
    }, 3000);
    return () => clearTimeout(t);
  }, [fullscreen]);
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), sleepStart || feedRun ? 1000 : 20000);
    return () => clearInterval(iv);
  }, [sleepStart, feedRun]);
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(""), 4000); return () => clearTimeout(t); }, [saved]);

  // Mehrere Kinder: aktives Kind liegt in den normalen Zuständen, die anderen als gespeicherter Stand
  const kidSnap = () => ({ id: kidId, baby, birth, photo, sleeps, sleepStart, feeds, feedRun, diapers, growth, isSample, sampleDay, lastSeen });
  const applyKid = (k) => {
    setKidId(k.id); setBaby(k.baby ?? ""); setBirth(k.birth || ""); setPhoto(k.photo || null);
    setSleeps(k.sleeps || []); setSleepStart(k.sleepStart ?? null); setFeeds(k.feeds || []); setFeedRun(k.feedRun ?? null);
    setDiapers(k.diapers || []); setGrowth(k.growth || []); setIsSample(!!k.isSample); setSampleDay(k.sampleDay || null); setLastSeen(k.lastSeen || null);
    setHf(null); setEditKey(null); setMode(null); setNapSeen(null);
  };
  const switchKid = (id) => {
    const target = others.find((k) => k.id === id);
    if (!target) return;
    setOthers([...others.filter((k) => k.id !== id), kidSnap()]); applyKid(target);
    setSaved(`Gewechselt zu ${target.baby || "eurem Baby"}.`);
  };
  const addKid = () => {
    const t = Date.now();
    setOthers([...others, kidSnap()]); applyKid({ id: `k${t.toString(36)}`, baby: "", birth: isoDate(t) });
    setSaved("Neues Kind angelegt – trag oben Name und Geburtstag ein.");
  };
  const removeKid = (id) => {
    momenteStore.remove(id);
    if (id === kidId) { const [next, ...rest] = others; if (!next) return; setOthers(rest); applyKid(next); }
    else setOthers(others.filter((k) => k.id !== id));
    setKidConfirm(null);
  };

  // ---------- Abgleich mit der Familie
  S.current = { kidId, baby, birth, photo, sleeps, sleepStart, feeds, feedRun, diapers, growth, others, todos, reminders, lastSeen };
  // Aktueller Stand als einzelne Einträge (Beispieldaten bleiben auf dem Handy)
  const toItems = () => {
    const c = S.current, out = {};
    const put = (coll, id, kid, data) => { out[itemKey(coll, id)] = { coll, id, kid, data }; };
    const real = (arr) => (arr || []).filter((x) => x && x.id && !x.ex);
    const kids = [{ id: c.kidId, baby: c.baby, birth: c.birth, photo: c.photo, sleeps: c.sleeps, sleepStart: c.sleepStart, feeds: c.feeds, feedRun: c.feedRun, diapers: c.diapers, growth: c.growth }, ...(c.others || [])];
    kids.forEach((k) => {
      put("kid", k.id, k.id, { baby: k.baby || "", birth: k.birth || "" });
      if (k.photo) put("photo", k.id, k.id, { p: k.photo });
      const nap = k.id === c.kidId && c.nap ? c.nap : {};
      put("live", k.id, k.id, { sleepStart: k.sleepStart ?? null, feedRun: k.feedRun ?? null, ...nap });
      real(k.sleeps).forEach((x) => put("sleep", x.id, k.id, x));
      real(k.feeds).forEach((x) => put("feed", x.id, k.id, x));
      real(k.diapers).forEach((x) => put("diaper", x.id, k.id, x));
      real(k.growth).forEach((x) => put("growth", x.id, k.id, x));
      const m = momenteStore.get(k.id);
      if (m) {
        real(m.miles).forEach((x) => put("mile", x.id, k.id, x));
        real(m.diary).forEach((x) => put("diary", x.id, k.id, x));
        if (m.teeth && Object.keys(m.teeth).length) put("teeth", k.id, k.id, m.teeth);
      }
    });
    real(c.todos).forEach((x) => put("todo", x.id, null, x));
    (c.reminders || []).filter((x) => x && x.id).forEach((x) => put("rem", x.id, null, x));
    return out;
  };
  // Gesamtstand von der Familie übernehmen
  const applyItems = (map) => {
    const c = S.current, kids = {}, todosIn = [], remsIn = [];
    const K = (id) => { if (!kids[id]) kids[id] = { id, baby: "", birth: "", photo: null, sleepStart: null, feedRun: null, sleeps: [], feeds: [], diapers: [], growth: [], m: { miles: [], diary: [], teeth: {} }, has: false }; return kids[id]; };
    Object.values(map).forEach((it) => {
      const d = it.data || {};
      if (it.coll === "kid") Object.assign(K(it.id), { baby: d.baby || "", birth: d.birth || "", has: true });
      else if (it.coll === "photo") K(it.id).photo = d.p || null;
      else if (it.coll === "live") Object.assign(K(it.id), { sleepStart: d.sleepStart ?? null, feedRun: d.feedRun ?? null });
      else if (it.coll === "teeth") K(it.id).m.teeth = d;
      else if (it.coll === "todo") todosIn.push(d);
      else if (it.coll === "rem") remsIn.push(d);
      else if (it.kid) {
        const k = K(it.kid);
        if (it.coll === "sleep") k.sleeps.push(d); else if (it.coll === "feed") k.feeds.push(d); else if (it.coll === "diaper") k.diapers.push(d);
        else if (it.coll === "growth") k.growth.push(d); else if (it.coll === "mile") k.m.miles.push(d); else if (it.coll === "diary") k.m.diary.push(d);
      }
    });
    const list = Object.values(kids).filter((k) => k.has).sort((a, b) => kidOrder(a.id) - kidOrder(b.id));
    const byT = (a, b) => (a.t ?? a.s ?? 0) - (b.t ?? b.s ?? 0);
    const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    setTodos(todosIn.sort(byId));
    setReminders(remsIn.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : byId(a, b))));
    setIsSample(false); setSampleDay(null);
    if (!list.length) return; // Familie hat noch keine Kinder – der Stand auf dem Handy wird gleich hochgeladen
    const seen = {}; [{ id: c.kidId, lastSeen: c.lastSeen }, ...(c.others || [])].forEach((k) => { seen[k.id] = k.lastSeen || null; });
    list.forEach((k) => {
      k.sleeps.sort((a, b) => a.s - b.s); k.feeds.sort(byT); k.diapers.sort(byT); k.growth.sort(byT); k.m.miles.sort(byT); k.m.diary.sort(byT);
      const cur = momenteStore.get(k.id) || { miles: [], diary: [], teeth: {} };
      if (stable({ miles: cur.miles || [], diary: cur.diary || [], teeth: cur.teeth || {} }) !== stable(k.m)) momenteStore.set(k.id, k.m, "cloud");
    });
    const toKid = (k) => ({ id: k.id, baby: k.baby, birth: k.birth, photo: k.photo, sleeps: k.sleeps, sleepStart: k.sleepStart, feeds: k.feeds, feedRun: k.feedRun, diapers: k.diapers, growth: k.growth, isSample: false, sampleDay: null, lastSeen: seen[k.id] || null });
    const active = list.find((k) => k.id === c.kidId) || list[0];
    if (active.id !== c.kidId) { setHf(null); setEditKey(null); setMode(null); setNapSeen(null); }
    setKidId(active.id); setBaby(active.baby); setBirth(active.birth); setPhoto(active.photo);
    setSleeps(active.sleeps); setSleepStart(active.sleepStart); setFeeds(active.feeds); setFeedRun(active.feedRun);
    setDiapers(active.diapers); setGrowth(active.growth); setLastSeen(seen[active.id] || null);
    setOthers(list.filter((k) => k !== active).map(toKid));
  };
  useEffect(() => {
    if (!ready || !cloud.sb || !cloud.member || zu) return undefined; // ohne Zugang ruht der Abgleich, nichts geht verloren
    const sync = new CloudSync(cloud.sb, cloud.member.family_id, { getItems: toItems, applyItems, onStatus: setSyncState });
    const fresh = freshRef.current || (!sync.known && !createdRef.current);
    freshRef.current = false; createdRef.current = false;
    syncRef.current = sync;
    sync.start({ fresh });
    const unsub = momenteStore.subscribe((_k, _d, from) => { if (from === "ui") sync.localChanged(); });
    return () => { unsub(); sync.stop(); if (syncRef.current === sync) syncRef.current = null; setSyncState("aus"); };
  }, [ready, cloud.sb, cloud.member && cloud.member.family_id, zu]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const w = cloud.member && cloud.member.who; if (w === "papa" || w === "mama") setBy(w); }, [cloud.member && cloud.member.who]); // eslint-disable-line react-hooks/exhaustive-deps
  // Beispieldaten entfernen, bevor echte Daten mit der Familie geteilt werden
  const dropSample = () => {
    if (!isSample) return;
    const own = (arr) => (arr || []).filter((x) => !x.ex);
    setSleeps(own(sleeps)); setFeeds(own(feeds)); setDiapers(own(diapers)); setGrowth(own(growth)); setTodos(own(todos));
    setSleepStart(null); setFeedRun(null); setIsSample(false); setSampleDay(null);
    [kidId, ...others.map((k) => k.id)].forEach((id) => { const m = momenteStore.get(id); if (m) momenteStore.set(id, { miles: own(m.miles), diary: own(m.diary), teeth: m.teeth || {} }, "cloud"); });
  };
  const startFamily = async (who) => { dropSample(); createdRef.current = true; try { await cloud.createFamily(who); } catch (e) { createdRef.current = false; throw e; } };
  const dropInvite = () => { setInvite(null); try { window.localStorage.removeItem("babytakt-einladung"); } catch (e) { /* egal */ } };
  const joinFamily = async (code, who) => {
    freshRef.current = true;
    try { await cloud.joinFamily(code, who); } catch (e) { freshRef.current = false; throw e; }
    dropInvite();
  };
  const leaveCloud = async (kind) => {
    const sync = syncRef.current;
    await push.disable(); // Mitteilungen an dieses Handy abbestellen, solange die Anmeldung noch gilt
    if (kind === "delete") await cloud.deleteAccount(); else await cloud.signOut();
    if (sync && kind === "delete") sync.forget(); // beim Abmelden bleibt der Abgleich-Stand, damit nichts doppelt kommt
  };

  const T = THEMES[tab];
  const go = (t) => { if (hf) closeHealth(); setTab(t); const el = document.getElementById("bt-body"); if (el) el.scrollTop = 0; };

  // ---------- Profil & Alter
  const birthTs = birth ? new Date(`${birth}T00:00:00`).getTime() : null;
  const ageDays = now && birthTs ? Math.max(0, Math.floor((now - birthTs) / DAY)) : 162;
  const months = Math.floor(ageDays / 30.44);
  const ag = ageGroup(months);
  const A = AGES[ag];
  const unborn = !!(now && birthTs && birthTs > now);
  const ageText = !birthTs ? "Geburtstag fehlt" : unborn ? "bald da" : months < 1 ? `${Math.floor(ageDays / 7)} Wochen` : `${months} ${months === 1 ? "Monat" : "Monate"}`;
  const ageDat = (months < 1 ? `${Math.floor(ageDays / 7)} Wochen` : `${months} ${months === 1 ? "Monat" : "Monaten"}`) + (birthTs ? "" : " (Geburtstag fehlt)");
  const babyName = baby.trim() || "Euer Baby";

  // ---------- Schlaf
  const completed = [-6, -5, -4, -3, -2, -1];
  let sleep24 = 0, naps24 = 0, longest24 = 0, lastEnd = null;
  const week = [];
  let avgTotal = 0, avgDay = 0, avgBed = null, avgLong = 0, avgNap = 0, sleepDays = 0;
  if (now) {
    const from = now - DAY;
    sleeps.forEach((x) => {
      sleep24 += overlap(x.s, x.e, from, now);
      if (x.e >= from) { longest24 = Math.max(longest24, x.e - x.s); if (!isNight(x.s)) naps24++; }
      lastEnd = lastEnd === null ? x.e : Math.max(lastEnd, x.e);
    });
    if (sleepStart) { sleep24 += now - Math.max(sleepStart, from); longest24 = Math.max(longest24, now - sleepStart); }
    const all = sleepStart ? [...sleeps, { s: sleepStart, e: now }] : sleeps;
    for (let d = -6; d <= 0; d++) {
      const a = at(now, d, 0, 0), b = d === 0 ? now : a + DAY;
      let night = 0, day = 0;
      all.forEach((x) => { const o = overlap(x.s, x.e, a, b); if (isNight(x.s)) night += o; else day += o; });
      week.push({ l: d === 0 ? "Heute" : ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(a).getDay()], night: night / HOUR, day: day / HOUR, today: d === 0 });
    }
    const done6 = week.slice(0, 6).filter((w) => w.night + w.day > 0); // nur Tage mit Einträgen
    sleepDays = done6.length;
    avgTotal = avg(done6.map((w) => w.night + w.day));
    avgDay = avg(done6.map((w) => w.day));
    const beds = [], longs = [];
    completed.forEach((d) => {
      const a = at(now, d, 18, 0), b = at(now, d + 1, 9, 0);
      const n = sleeps.filter((x) => x.s >= a && x.s < b && isNight(x.s)).sort((p, q) => p.s - q.s);
      if (n.length) { beds.push((n[0].s - at(now, d, 0, 0)) / MIN); longs.push(Math.max(...n.map((x) => x.e - x.s))); }
    });
    if (beds.length) avgBed = at(now, 0, 0, 0) + Math.round(avg(beds)) * MIN;
    avgLong = avg(longs);
    avgNap = avg(sleeps.filter((x) => !isNight(x.s) && x.s < at(now, 0, 0, 0) && x.s >= at(now, -6, 0, 0)).map((x) => (x.e - x.s) / MIN));
  }
  const awake = now && !sleepStart && lastEnd ? (now - lastEnd) / MIN : null;
  // Gelernter Rhythmus: Wachphasen der letzten 7 Tage, sortiert nach Reihenfolge am Tag
  let learned = null;
  if (now && !sleepStart && lastEnd) {
    const byIdx = [], napCounts = [];
    const morningWake = (d) => sleeps.filter((x) => isNight(x.s) && x.e >= at(now, d, 4, 0) && x.e <= at(now, d, 10, 30)).sort((p, q) => q.e - p.e)[0];
    for (let d = -7; d <= -1; d++) {
      const wake = morningWake(d);
      if (!wake) continue;
      const naps = sleeps.filter((x) => !isNight(x.s) && x.s > wake.e && x.s < at(now, d, 18, 0)).sort((p, q) => p.s - q.s);
      let prev = wake.e;
      naps.forEach((n, i) => { (byIdx[i] = byIdx[i] || []).push((n.s - prev) / MIN); prev = n.e; });
      napCounts.push(naps.length);
    }
    const wakeToday = morningWake(0);
    if (wakeToday && napCounts.length >= 3) {
      const napsToday = sleeps.filter((x) => !isNight(x.s) && x.s > wakeToday.e && x.e <= now).length;
      const usual = Math.round(avg(napCounts));
      const arr = byIdx[napsToday] || [];
      if (napsToday < usual && arr.length >= 3) learned = { mins: Math.round(avg(arr)), days: napCounts.length };
      else if (napsToday >= usual) learned = { bed: true, days: napCounts.length };
    }
  }
  const [w1, w2] = learned && learned.mins ? [Math.max(20, learned.mins - 20), learned.mins + 20] : A.ww;
  const noSleepLong = awake !== null && awake > 16 * 60;
  const runLong = !!(now && sleepStart && now - sleepStart > 16 * HOUR);
  let hint;
  if (runLong) hint = { c: "calm", t: "Aufwachen vergessen einzutragen?", x: "Der Schlaf-Timer läuft seit über 16 Stunden. Tippe auf „Aufgewacht“ und korrigiere den Eintrag danach unter „Verlauf“." };
  else if (sleepStart) hint = { c: "calm", t: `${babyName} schläft.`, x: "Psst. Nutz die Zeit auch für dich: kurz hinlegen, etwas essen, durchatmen." };
  else if (awake === null) hint = { c: "calm", t: "Noch kein Schlaf eingetragen.", x: `Typisch mit ${ageDat}: ${A.wach} wach am Stück.` };
  else if (noSleepLong) hint = { c: "calm", t: "Schlaf vergessen einzutragen?", x: "Seit über 16 Stunden ist kein Schlaf eingetragen. Unter „Verlauf“ kannst du ihn nachtragen." };
  else if (awake < w1) hint = { c: "ok", t: "Alles im grünen Bereich.", x: learned && learned.mins ? `${babyName} ist meist ${hm(learned.mins * MIN)} wach am Stück. Zeit zum Spielen und Kuscheln.` : `Typisch mit ${ageDat}: ${A.wach} wach am Stück. Zeit zum Spielen und Kuscheln.` };
  else if (awake <= w2) hint = { c: "warn", t: "Bald Zeit für eine Pause.", x: "Achte jetzt auf Müdigkeitszeichen: Gähnen, Augenreiben, Wegschauen, Quengeln." };
  else hint = { c: "alert", t: "Schon länger wach als üblich.", x: "Reize runter, Licht dimmen, Nähe anbieten. Übermüdete Babys brauchen oft mehr Begleitung beim Einschlafen." };
  let forecast = null;
  let nextNap = null; // Zeitpunkt für den Hinweis aufs nächste Schläfchen
  if (now && !sleepStart && lastEnd && !noSleepLong) {
    const ws = lastEnd + w1 * MIN, we = lastEnd + w2 * MIN;
    const evening = (learned && learned.bed) || new Date(now).getHours() >= 17 || new Date(ws).getHours() >= 18;
    if (learned && learned.mins && !evening) {
      nextNap = lastEnd + learned.mins * MIN;
      forecast = { l: "Nächstes Schläfchen", v: `ca. ${clock(nextNap)}`, s: `gelernt aus euren letzten ${learned.days} Tagen` };
    } else if (evening && avgBed && avgBed <= now) forecast = { l: "Sonst eingeschlafen um", v: clock(avgBed), s: "Zeit für die Abendroutine" };
    else if (evening && avgBed) { nextNap = avgBed; forecast = { l: "Schlafenszeit heute", v: `ca. ${clock(avgBed)}`, s: "euer Schnitt der letzten Woche" }; }
    else { nextNap = ws; forecast = { l: "Nächstes Müdigkeitsfenster", v: `${clock(ws)} – ${clock(we)}`, s: "Orientierung nach Alter – Babytakt lernt euren Rhythmus mit jedem Tag" }; }
  }
  // Vorhersage für die Mitteilung "wird bald müde" – der Server schickt sie 10 Minuten vorher
  const napKey = nextNap && lastEnd ? `${Math.floor(nextNap / MIN)}|${forecast && forecast.l === "Schlafenszeit heute" ? "bed" : "nap"}|${lastEnd}` : "";
  S.current.nap = napKey ? { napAt: Math.floor(nextNap / MIN) * MIN, napKind: napKey.split("|")[1], napFor: String(lastEnd) } : null;
  useEffect(() => { if (syncRef.current && napKey) syncRef.current.localChanged(); }, [napKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tipp, der gerade passt
  let nowTip;
  {
    const h = now ? new Date(now).getHours() : 12;
    if (sleepStart) nowTip = isNight(sleepStart) ? "Nachts langweilig bleiben" : "Auf euch achten";
    else if (noSleepLong) nowTip = "Müdigkeitszeichen lesen";
    else if (awake !== null && awake > w2) nowTip = "Dunkel und reizarm";
    else if (awake !== null && awake >= w1) nowTip = "Müdigkeitszeichen lesen";
    else if (ag >= 1 && avgNap && avgNap < 45) nowTip = "Kurze Schläfchen verlängern";
    else if (h < 12) nowTip = "Tageslicht am Morgen";
    else if (h >= 17) nowTip = "Immer derselbe Ablauf";
    else nowTip = "Schläfchen dürfen unterwegs sein";
  }
  const NT = tipByTitle(nowTip);
  const sleepList = now ? sleeps.filter((x) => x.e >= now - DAY).sort((a, b) => b.s - a.s) : [];
  // Die Kennung ergibt sich aus dem Beginn: Beenden beide denselben Timer, bleibt es ein Eintrag
  const timerId = (art, start) => `${art}${start.toString(36)}-${kidId}`;
  const putEntry = (e) => (x) => [...x.filter((y) => y.id !== e.id), e];
  const stopSleep = () => { setSleeps(putEntry({ id: timerId("s", sleepStart), s: sleepStart, e: Date.now(), by })); setSleepStart(null); };
  const parseTime = (v) => { const [h, m] = v.split(":").map(Number); return at(now, 0, h, m); };
  let addStart = null, addEnd = null, addOk = false;
  if (now && addS && addE) {
    addEnd = parseTime(addE); addStart = parseTime(addS);
    if (addStart >= addEnd) addStart -= DAY;
    addOk = addEnd <= now;
  }
  const saveAdd = () => { setSleeps((x) => [...x, { id: uid(), s: addStart, e: addEnd, by }]); setAddOpen(false); };
  const rDone = ROUTINE.filter(([s]) => done[s]).length;
  const maxH = Math.max(16, ...week.map((w) => w.night + w.day));

  // ---------- Essen
  const milk = (f) => f.k !== "B";
  const lastFeed = feeds.filter(milk).reduce((a, f) => (!a || f.t + f.d > a.t + a.d ? f : a), null);
  const lastAny = feeds.reduce((a, f) => (!a || f.t + f.d > a.t + a.d ? f : a), null);
  const lastStill = feeds.filter((f) => f.k === "L" || f.k === "R").sort((a, b) => b.t - a.t)[0];
  const nextSide = !feedRun && lastStill ? (lastStill.k === "L" ? "rechts" : "links") : null;
  let feedsPerDay = 0, avgInt = 0, bottleAvg = 0, wetToday = 0, fullToday = 0, wetAvg = 0, feedDays = 0, wetDays = 0, leftN = 0, rightN = 0;
  const tried = {};
  feeds.filter((f) => f.k === "B").sort((a, b) => a.t - b.t).forEach((f) => { if (!tried[f.food]) tried[f.food] = f.t; });
  if (now) {
    const ints = [], counts = [], wets = [];
    completed.forEach((d) => {
      const a = at(now, d, 0, 0), b = a + DAY;
      const day = feeds.filter((f) => milk(f) && f.t >= a && f.t < b).sort((p, q) => p.t - q.t);
      if (day.length) counts.push(day.length);
      const dayOnly = day.filter((f) => !isNight(f.t));
      for (let i = 1; i < dayOnly.length; i++) ints.push(dayOnly[i].t - dayOnly[i - 1].t);
      const dia = diapers.filter((x) => x.t >= a && x.t < b);
      if (dia.length) wets.push(dia.filter((x) => x.k !== "voll").length);
    });
    feedsPerDay = avg(counts); avgInt = avg(ints); wetAvg = avg(wets); feedDays = counts.length; wetDays = wets.length;
    const week7 = feeds.filter((f) => f.t >= now - 7 * DAY);
    leftN = week7.filter((f) => f.k === "L").length; rightN = week7.filter((f) => f.k === "R").length;
    bottleAvg = avg(week7.filter((f) => f.k === "F").map((f) => f.ml));
    const t0 = at(now, 0, 0, 0);
    wetToday = diapers.filter((x) => x.t >= t0 && x.k !== "voll").length;
    fullToday = diapers.filter((x) => x.t >= t0 && x.k !== "nass").length;
  }
  // ---------- Gesundheit & Abpumpen
  const health = growth.filter((x) => x.h).map((x) => ({ ...x, type: "h" })).sort((a, b) => b.t - a.t);
  const ofKind = (h) => health.filter((x) => x.h === h);
  const pumps = ofKind("pump"), fevers = ofKind("fever"), meds = ofKind("med"), vaxes = ofKind("vax");
  const lastFever = fevers[0], lastMed = meds[0], lastPump = pumps[0];
  const medNames = [...new Set(meds.map((x) => x.name))].slice(0, 6);
  const healthVal = (x) => (x.h === "fever" ? `${temp(x.c)}${x.at ? ` (${x.at})` : ""}` : x.h === "pump" ? `${x.ml} ml${x.side ? ` (${PUMP_SIDE[x.side]})` : ""}` : [x.name, x.h === "med" ? x.dose : x.note].filter(Boolean).join(" · "));
  const healthText = (x) => `${HEALTH[x.h]} · ${healthVal(x)}`;
  const closeHealth = () => { setHf(null); setEditKey(null); setMode(null); };
  const openHealth = (h) => {
    const t = Date.now();
    setEditKey(null);
    setHf({ h, date: isoDate(t), time: clock(t), c: "", at: "", name: "", dose: "", note: "", ml: lastPump ? lastPump.ml : 80, side: "LR" });
  };
  // Impfungen haben nur ein Datum und stehen deshalb auf 12 Uhr mittags
  const hfT = hf && hf.date && (hf.h === "vax" || hf.time) ? new Date(`${hf.date}T${hf.h === "vax" ? "12:00" : hf.time}:00`).getTime() : null;
  const hfC = hf && hf.h === "fever" ? parseFloat(String(hf.c).replace(",", ".")) : null;
  const hfErr = !hf ? "" : !hfT ? "Bitte Datum und Uhrzeit wählen." : (hf.h === "vax" ? hf.date > isoDate(Date.now()) : hfT > Date.now()) ? "Der Zeitpunkt liegt in der Zukunft."
    : hf.h === "fever" && !(hfC >= 30 && hfC <= 45) ? "Temperatur bitte in °C eintragen, zwischen 30 und 45."
    : (hf.h === "med" || hf.h === "vax") && !hf.name.trim() ? "Bitte einen Namen eintragen." : "";
  const saveHealth = () => {
    if (!hf || hfErr) return;
    const d = { h: hf.h, t: hfT };
    if (hf.h === "fever") Object.assign(d, { c: Math.round(hfC * 10) / 10, at: hf.at });
    else if (hf.h === "pump") Object.assign(d, { ml: hf.ml, side: hf.side });
    else if (hf.h === "med") Object.assign(d, { name: hf.name.trim(), dose: hf.dose.trim() });
    else Object.assign(d, { name: hf.name.trim(), note: hf.note.trim() });
    if (hf.id) setGrowth((s) => s.map((i) => (i.id === hf.id ? { ...i, ...d } : i)));
    else setGrowth((s) => [...s, { id: uid(), ...d, by }]);
    setSaved(hf.id ? "Eintrag geändert." : `${healthText(d)} gespeichert.`);
    closeHealth();
  };

  const timeline = now
    ? [...pumps.filter((x) => x.t >= now - DAY), ...feeds.filter((f) => f.t >= now - DAY).map((f) => ({ ...f, type: "f" })), ...diapers.filter((x) => x.t >= now - DAY).map((x) => ({ ...x, type: "w" }))].sort((a, b) => b.t - a.t)
    : [];
  const startStill = (k) => {
    const t = Date.now();
    if (feedRun) setFeeds(putEntry({ id: timerId("f", feedRun.start), k: feedRun.k, t: feedRun.start, d: t - feedRun.start, by }));
    setFeedRun({ k, start: t });
  };
  const stopStill = () => { setFeeds(putEntry({ id: timerId("f", feedRun.start), k: feedRun.k, t: feedRun.start, d: Date.now() - feedRun.start, by })); setFeedRun(null); setSaved(`${FEED[feedRun.k]} gespeichert.`); };
  const saveBottle = () => { setFeeds((x) => [...x, { id: uid(), k: "F", t: Date.now(), d: 0, ml, by }]); setSaved(`Fläschchen mit ${ml} ml gespeichert.`); };
  const saveFood = () => {
    const f = FOODS[food], isNew = !tried[f];
    setFeeds((x) => [...x, { id: uid(), k: "B", t: Date.now(), d: 0, g: gram, food: f, by }]);
    setSaved(isNew ? `${f} zum ersten Mal probiert. Tipp: ein paar Tage dabei bleiben und beobachten.` : `${f} gespeichert.`);
  };
  const saveDiaper = (k) => { setDiapers((x) => [...x, { id: uid(), t: Date.now(), k, by }]); setSaved(`${DIAPER[k]} gespeichert.`); };
  const feedText = (f) => (f.k === "F" ? `${f.ml} ml` : f.k === "B" ? `${f.food} · ${f.g} g` : dur(f.d));

  // ---------- Tipps
  const tAge = tipAge === null ? ag : tipAge;
  const favCount = TIPS.filter((x) => fav[x.t]).length;
  const tips = TIPS.filter((x) => x.a.includes(tAge) && (cat === "alle" || (cat === "fav" ? fav[x.t] : x.c === cat)));
  const toggleFav = (t) => setFav((f) => ({ ...f, [t]: !f[t] }));

  // ---------- To-dos
  const t0 = now ? at(now, 0, 0, 0) : 0;
  const isDone = (x) => !!x.done && (!x.daily || x.done.t >= t0);
  const mine = (x) => x.who === by || x.who === "beide";
  const openTodos = todos.filter((x) => !isDone(x) && (todoFilter !== "meine" || mine(x)));
  const openToday = todos.filter((x) => !isDone(x) && (x.daily || x.when === "heute"));
  const doneTodos = now ? todos.filter((x) => x.done && x.done.t >= now - 7 * DAY).sort((a, b) => b.done.t - a.done.t) : [];
  const weekDone = { papa: doneTodos.filter((x) => x.done.by === "papa").length, mama: doneTodos.filter((x) => x.done.by === "mama").length };
  const suggestions = TODO_SUGGEST.filter(([t]) => !todos.some((x) => (x.daily || !isDone(x)) && x.text.toLowerCase().startsWith(t.toLowerCase()))).slice(0, 4);
  const addTodo = (text, daily = todoDaily) => {
    const tx = text.trim();
    if (!tx) return;
    setTodos((s) => [{ id: uid(), text: tx, who: todoWho, when: daily ? "heute" : todoWhen, daily, done: null }, ...s]);
    setTodoText(""); setTodoDaily(false); setSaved(`„${tx}“ hinzugefügt – für ${WHO[todoWho]}.`);
  };
  const toggleTodo = (id) => setTodos((s) => s.map((x) => (x.id !== id ? x : isDone(x) ? { ...x, done: null } : { ...x, done: { by, t: Date.now() } })));
  const cycleWho = (id) => setTodos((s) => s.map((x) => (x.id !== id ? x : { ...x, who: x.who === "papa" ? "mama" : x.who === "mama" ? "beide" : "papa" })));

  // ---------- Überblick: Kurzüberblick, Verlauf (Tag/Woche/Liste), Wachstum
  const feedShort = (f) => (f.k === "L" || f.k === "R" ? `Gestillt · ${Math.max(1, Math.round(f.d / MIN))} Min` : f.k === "F" ? `Flasche · ${f.ml} ml` : `${f.food} · ${f.g} g`);
  const winFrom = !now ? 0 : blickRange === "seit" ? (lastSeen ? Math.min(lastSeen, now) : now - DAY) : now - Number(blickRange) * HOUR;
  const inWin = (t) => t >= winFrom && t <= (now || 0);
  const wFeeds = feeds.filter((f) => inWin(f.t));
  const wDiapers = diapers.filter((x) => inWin(x.t));
  const wMl = wFeeds.filter((f) => f.k === "F").reduce((a, f) => a + f.ml, 0);
  const wStill = wFeeds.filter((f) => f.k === "L" || f.k === "R").reduce((a, f) => a + f.d, 0);
  const wBrei = wFeeds.filter((f) => f.k === "B").reduce((a, f) => a + f.g, 0);
  const wPipi = wDiapers.filter((x) => x.k !== "voll").length;
  const wStuhl = wDiapers.filter((x) => x.k !== "nass").length;
  const allSleeps = now ? (sleepStart ? [...sleeps, { id: "run", s: sleepStart, e: now, run: true }] : sleeps) : [];
  const wSleepList = allSleeps.filter((x) => overlap(x.s, x.e, winFrom, now || 0) > 0);
  const wSleep = wSleepList.reduce((a, x) => a + overlap(x.s, x.e, winFrom, now), 0);
  const wPumps = pumps.filter((x) => inWin(x.t));
  const wFever = fevers.filter((x) => inWin(x.t));
  const wMeds = meds.filter((x) => inWin(x.t));
  const wVax = vaxes.filter((x) => inWin(Math.min(x.t, now || 0)));
  const pumpSum = `${wPumps.reduce((a, x) => a + x.ml, 0)} ml in ${wPumps.length}× Abpumpen`;
  const dayClock = (t) => `${dateDE(t) === dateDE(now) ? "" : `${dateDE(t)} `}${clock(t)}`;
  const medSum = wMeds.map((x) => `${healthVal(x)} (${dayClock(x.t)})`).join(", ");
  const lastDiaper = diapers.reduce((a, x) => (!a || x.t > a.t ? x : a), null);
  const winLabel = blickRange === "seit" ? (lastSeen ? `neu seit ${dateDE(lastSeen) === dateDE(now || 0) ? "" : dateDE(lastSeen) + " "}${clock(lastSeen)} Uhr` : "letzte 24 Stunden – tippe „Bin auf dem Stand“, dann siehst du hier nur Neues") : `letzte ${blickRange} Stunden`;
  const ago = (t) => (now - t < MIN ? "gerade eben" : `vor ${hm(now - t)}`);
  const feedSum = [`${wFeeds.length} ${wFeeds.length === 1 ? "Mahlzeit" : "Mahlzeiten"}`, wMl ? `${wMl} ml Fläschchen` : "", wStill ? `${Math.round(wStill / MIN)} Min gestillt` : "", wBrei ? `${wBrei} g Beikost` : ""].filter(Boolean).join(" · ");
  const diaperSum = `${wDiapers.length} ${wDiapers.length === 1 ? "Wechsel" : "Wechsel"} · ${wPipi}× Pipi, ${wStuhl}× Stuhl`;
  const sleepSum = `${num(wSleep / HOUR)} Std in ${wSleepList.length} ${wSleepList.length === 1 ? "Phase" : "Phasen"}`;
  const summaryText = now ? [
    `Babytakt · Kurzüberblick für ${babyName} (${winLabel}, Stand ${clock(now)} Uhr)`,
    `Mahlzeiten: ${feedSum}${lastFeed ? ` · zuletzt ${ago(lastFeed.t + lastFeed.d)} (${FEED[lastFeed.k]}, ${feedText(lastFeed)})` : ""}`,
    `Windeln: ${diaperSum}${lastDiaper ? ` · zuletzt ${ago(lastDiaper.t)} (${DIAPER[lastDiaper.k]})` : ""}`,
    `Schlaf: ${sleepSum}`,
    wPumps.length ? `Abgepumpt: ${pumpSum}` : "",
    wFever.length ? `Temperatur: ${wFever.map((x) => `${healthVal(x)} (${dayClock(x.t)})`).join(", ")}` : "",
    wMeds.length ? `Medikamente: ${medSum}` : "",
    wVax.length ? `Impfungen: ${wVax.map(healthVal).join(", ")}` : "",
  ].filter(Boolean).join("\n") : "";
  const copySummary = async () => {
    try { await navigator.clipboard.writeText(summaryText); setCopiedSum(true); setTimeout(() => setCopiedSum(false), 2000); } catch (e) { /* Kopieren nicht erlaubt */ }
  };

  // Tagesansicht
  const PPH = 26;
  const dayA = now ? at(now, dayOff, 0, 0) : 0;
  const dayB = dayA + DAY;
  const dayLabel = dayOff === 0 ? "Heute" : dayOff === -1 ? "Gestern" : `${WDS[new Date(dayA).getDay()]} ${dateDE(dayA)}`;
  const ypos = (t) => ((Math.min(Math.max(t, dayA), dayB) - dayA) / HOUR) * PPH;
  const pack = (items, h) => { let last = -99; return [...items].sort((a, b) => a.top - b.top).map((it) => { const top = Math.max(it.top, last + 2); last = top + h; return { ...it, top }; }); };
  const daySleeps = allSleeps.filter((x) => x.e > dayA && x.s < dayB);
  const inDay = (x) => x.t >= dayA && x.t < dayB;
  // Abpumpen steht in der Spalte beim Essen, Temperatur und Medikamente in der Spalte bei den Windeln
  const dayFeeds = pack([...feeds, ...pumps].filter(inDay).map((f) => ({ f, top: ypos(f.t) })), 20);
  const dayDiapers = pack([...diapers, ...fevers, ...meds].filter(inDay).map((w) => ({ w, top: ypos(w.t) })), 20);
  const dayVax = vaxes.filter(inDay);
  const dayList = now ? [
    ...sleeps.filter((x) => x.e > dayA && x.s < dayB).map((x) => ({ ...x, type: "s", t: x.s })),
    ...feeds.filter((f) => f.t >= dayA && f.t < dayB).map((f) => ({ ...f, type: "f" })),
    ...diapers.filter((x) => x.t >= dayA && x.t < dayB).map((x) => ({ ...x, type: "w" })),
    ...health.filter(inDay),
  ].sort((a, b) => b.t - a.t) : [];

  // Wochenansicht
  const WPPH = 11;
  const weekDays = now ? Array.from({ length: 7 }, (_, i) => { const off = weekOff * 7 - 6 + i; const a = at(now, off, 0, 0); return { off, a, b: a + DAY }; }) : [];

  // Wachstum
  const birthMs = birthTs || (now ? now - 162 * DAY : 0);
  const growthSorted = growth.filter((x) => !x.h).sort((a, b) => a.t - b.t);
  const gPoints = growthSorted.filter((x) => (gMetric === "g" ? x.g : x.cm)).map((x) => ({ x: (x.t - birthMs) / DAY, y: gMetric === "g" ? x.g / 1000 : x.cm, t: x.t }));
  const lastG = [...growthSorted].reverse().find((x) => x.g);
  const lastCm = [...growthSorted].reverse().find((x) => x.cm);
  const prevG = lastG ? [...growthSorted].reverse().find((x) => x.g && x.t < lastG.t) : null;
  const ageAt = (t) => { const dd = Math.max(0, Math.floor((t - birthMs) / DAY)); const mm = Math.floor(dd / 30.44); return dd < 7 ? "Geburt" : mm < 1 ? `${Math.floor(dd / 7)} Wo.` : `${mm} Mon.`; };
  // Einträge in der Liste bearbeiten
  const startEdit = (x) => {
    setEditKey(x.type + x.id);
    if (x.type === "h") {
      setMode(null);
      setHf({ id: x.id, h: x.h, date: isoDate(x.t), time: clock(x.t), c: x.c ? String(x.c).replace(".", ",") : "", at: x.at || "", name: x.name || "", dose: x.dose || "", note: x.note || "", ml: x.ml || 80, side: x.side || "LR" });
      return;
    }
    setHf(null);
    setEd({ time: clock(x.t), end: x.type === "s" ? clock(x.e) : "", k: x.k, min: x.d ? Math.max(1, Math.round(x.d / MIN)) : 10, ml: x.ml || 120, food: x.food || FOODS[0], g: x.g || 50 });
  };
  const hmOf = (v) => v.split(":").map(Number);
  // Uhrzeit dem Tag zuordnen, der am nächsten an der bisherigen Zeit liegt (auch über Mitternacht)
  const near = (ref, v) => {
    const [h, m] = hmOf(v);
    return [-1, 0, 1].map((d) => at(ref, d, h, m)).reduce((a, b) => (Math.abs(b - ref) < Math.abs(a - ref) ? b : a));
  };
  const editTimes = (x) => {
    if (!ed.time) return null;
    const t = near(x.t, ed.time);
    if (x.type !== "s") return { t };
    if (!ed.end) return null;
    let e = near(x.e, ed.end);
    if (e <= t) e += DAY;
    if (e - t > DAY) e -= DAY;
    return { t, e };
  };
  const editErr = (x) => {
    const r = editTimes(x);
    if (!r) return "Bitte eine Uhrzeit wählen.";
    if ((r.e || r.t) > now) return "Die Zeit liegt in der Zukunft.";
    if (r.e && r.e - r.t > 16 * HOUR) return "So lange am Stück? Bitte die Zeiten prüfen.";
    return "";
  };
  // Laufender Schlaf: Einschlafzeit nachträglich korrigieren
  const runStart = sleepStart && ed.time && editKey === "run" ? near(sleepStart, ed.time) : null;
  const runErr = editKey !== "run" ? "" : !runStart ? "Bitte eine Uhrzeit wählen." : runStart > now ? "Die Zeit liegt in der Zukunft." : now - runStart > 16 * HOUR ? "Das ist mehr als 16 Stunden her." : "";
  const startRunEdit = () => { setEditKey("run"); setEd((d) => ({ ...d, time: clock(sleepStart) })); };
  const saveRunEdit = () => { if (runErr || !runStart) return; setSleepStart(runStart); setEditKey(null); setSaved(`Einschlafzeit auf ${clock(runStart)} Uhr geändert.`); };
  const saveEdit = (x) => {
    const r = editTimes(x);
    if (!r || editErr(x)) return;
    const upd = (setter, fn) => setter((list) => list.map((i) => (i.id === x.id ? fn(i) : i)));
    if (x.type === "s") upd(setSleeps, (i) => ({ ...i, s: r.t, e: r.e }));
    else if (x.type === "w") upd(setDiapers, (i) => ({ ...i, t: r.t, k: ed.k }));
    else if (x.k === "L" || x.k === "R") upd(setFeeds, (i) => ({ ...i, t: r.t, k: ed.k, d: ed.min * MIN }));
    else if (x.k === "F") upd(setFeeds, (i) => ({ ...i, t: r.t, ml: ed.ml }));
    else upd(setFeeds, (i) => ({ ...i, t: r.t, food: ed.food, g: ed.g }));
    setEditKey(null); setSaved("Eintrag geändert.");
  };
  // Bearbeiten-Knopf und Formular – in allen Listen gleich (Schlaf, Essen & Windeln, Überblick)
  const editBtn = (x) => (
    <button className={"bt-edbtn" + (editKey === x.type + x.id ? " on" : "")} onClick={() => (editKey === x.type + x.id ? (setEditKey(null), setHf(null)) : startEdit(x))} aria-label="Eintrag bearbeiten">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
    </button>
  );
  const removeEntry = (x) => (x.type === "s" ? setSleeps : x.type === "w" ? setDiapers : x.type === "h" ? setGrowth : setFeeds)((s) => s.filter((i) => i.id !== x.id));
  // Formular für Temperatur, Medikament, Impfung und Abpumpen – zum Eintragen und Bearbeiten
  const healthForm = () => {
    const set = (k) => (v) => setHf((f) => ({ ...f, [k]: v }));
    const inp = (k) => ({ value: hf[k], onChange: (e) => set(k)(e.target.value) });
    const touched = hf.h === "fever" ? hf.c !== "" : hf.h === "pump" || hf.name !== "";
    return (
      <div className={"bt-sheet" + (hf.id ? " bt-edit" : "")}>
        {hf.h === "pump" && (
          <>
            {Step({ value: hf.ml, unit: "ml", step: 10, min: 10, max: 500, onChange: set("ml") })}
            <div className="bt-presets bt-gap">
              {[30, 60, 90, 120, 150, 180].map((v) => <button key={v} className={hf.ml === v ? "on" : ""} onClick={() => set("ml")(v)}>{v}</button>)}
            </div>
            <div className="bt-optgroup">
              {[["L", "Links"], ["R", "Rechts"], ["LR", "Beide"]].map(([k, l]) => <button key={k} className={hf.side === k ? "on" : ""} onClick={() => set("side")(k)}>{l}</button>)}
            </div>
          </>
        )}
        {hf.h === "fever" && (
          <>
            <div className="bt-form3"><label>Temperatur (°C)<input inputMode="decimal" maxLength={5} placeholder="Wert vom Thermometer" {...inp("c")} /></label></div>
            <span className="bt-cap bt-gap">Wo gemessen? (freiwillig)</span>
            <div className="bt-optgroup">
              {FEVER_AT.map((k) => <button key={k} className={hf.at === k ? "on" : ""} onClick={() => set("at")(hf.at === k ? "" : k)}>{k}</button>)}
            </div>
          </>
        )}
        {hf.h === "med" && (
          <>
            {!hf.id && medNames.length > 0 && (
              <div className="bt-foods">
                {medNames.map((n) => <button key={n} className={hf.name === n ? "on" : ""} onClick={() => set("name")(n)}>{n}</button>)}
              </div>
            )}
            <div className="bt-form3">
              <label>Medikament<input maxLength={60} placeholder="Name" {...inp("name")} /></label>
              <label className="bt-full">Gegebene Menge (freiwillig)<input maxLength={40} placeholder="so, wie ihr sie gegeben habt" {...inp("dose")} /></label>
            </div>
          </>
        )}
        {hf.h === "vax" && (
          <div className="bt-form3">
            <label>Impfung<input maxLength={60} placeholder="Name wie im Impfpass" {...inp("name")} /></label>
            <label className="bt-full">Notiz (freiwillig)<input maxLength={80} placeholder="z. B. Praxis" {...inp("note")} /></label>
          </div>
        )}
        <div className="bt-form3 bt-gap">
          <label className={hf.h === "vax" ? "" : "half"}>Datum<input type="date" max={isoDate(now)} {...inp("date")} /></label>
          {hf.h !== "vax" && <label className="half">Uhrzeit<input type="time" {...inp("time")} /></label>}
        </div>
        {hfErr && touched && <p className="bt-hint small">{hfErr}</p>}
        <div className="bt-two bt-gap">
          <button className="bt-act soft" onClick={closeHealth}>Abbrechen</button>
          <button className="bt-act" disabled={!!hfErr} onClick={saveHealth}>Speichern</button>
        </div>
      </div>
    );
  };
  const healthRow = (x) => (
    <div className="bt-row" key={x.id}>
      <span className="bt-rt">{x.h === "vax" ? `${dateDE(x.t)}${new Date(x.t).getFullYear()}` : `${dateDE(x.t)} ${clock(x.t)}`}</span>
      <span className="bt-rw"><b className={"bt-dot " + x.h} />{x.h === "vax" ? healthVal(x) : healthText(x)}</span>
      <Badge who={x.by} />
      {editBtn(x)}
      <button className="bt-del" onClick={() => removeEntry(x)} aria-label="Eintrag löschen">×</button>
      {editSheet(x)}
    </div>
  );
  const editSheet = (x) => editKey === x.type + x.id && (x.type === "h" ? hf && hf.id === x.id && healthForm() : (
    <div className="bt-sheet bt-edit">
      {x.type === "s" ? (
        <div className="bt-form3">
          <label className="half">Eingeschlafen<input type="time" value={ed.time} onChange={(e) => setEd((d) => ({ ...d, time: e.target.value }))} /></label>
          <label className="half">Aufgewacht<input type="time" value={ed.end} onChange={(e) => setEd((d) => ({ ...d, end: e.target.value }))} /></label>
        </div>
      ) : (
        <div className="bt-form3"><label>Uhrzeit<input type="time" value={ed.time} onChange={(e) => setEd((d) => ({ ...d, time: e.target.value }))} /></label></div>
      )}
      {x.type === "f" && (x.k === "L" || x.k === "R") && (
        <>
          <div className="bt-optgroup bt-gap">
            {[["L", "Links"], ["R", "Rechts"]].map(([k, l]) => <button key={k} className={ed.k === k ? "on" : ""} onClick={() => setEd((d) => ({ ...d, k }))}>{l}</button>)}
          </div>
          <Step value={ed.min} unit="Min" step={1} min={1} max={90} onChange={(v) => setEd((d) => ({ ...d, min: v }))} />
        </>
      )}
      {x.type === "f" && x.k === "F" && <Step value={ed.ml} unit="ml" step={10} min={10} max={400} onChange={(v) => setEd((d) => ({ ...d, ml: v }))} />}
      {x.type === "f" && x.k === "B" && (
        <>
          <div className="bt-foods bt-gap">
            {FOODS.map((f) => <button key={f} className={ed.food === f ? "on" : ""} onClick={() => setEd((d) => ({ ...d, food: f }))}>{f}</button>)}
          </div>
          <Step value={ed.g} unit="g" step={10} min={10} max={300} onChange={(v) => setEd((d) => ({ ...d, g: v }))} />
        </>
      )}
      {x.type === "w" && (
        <div className="bt-optgroup bt-gap">
          {[["nass", "Pipi"], ["voll", "Stuhl"], ["beides", "Beides"]].map(([k, l]) => <button key={k} className={ed.k === k ? "on" : ""} onClick={() => setEd((d) => ({ ...d, k }))}>{l}</button>)}
        </div>
      )}
      {editErr(x) && <p className="bt-hint small">{editErr(x)}</p>}
      <div className="bt-two bt-gap">
        <button className="bt-act soft" onClick={() => setEditKey(null)}>Abbrechen</button>
        <button className="bt-act" disabled={!!editErr(x)} onClick={() => saveEdit(x)}>Speichern</button>
      </div>
    </div>
  ));
  const Step = ({ value, unit, onChange, step, min, max }) => (
    <div className="bt-stepbig small">
      <button type="button" onClick={() => onChange(Math.max(min, value - step))} aria-label={`${step} ${unit} weniger`}>–</button>
      <output>{value} {unit}</output>
      <button type="button" onClick={() => onChange(Math.min(max, value + step))} aria-label={`${step} ${unit} mehr`}>+</button>
    </div>
  );

  const parseNum = (v) => { const n = parseFloat(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
  const gKg = parseNum(gInKg), gCmV = parseNum(gInCm);
  const gDateTs = gInDate ? new Date(`${gInDate}T12:00:00`).getTime() : null;
  const gErr = !gDateTs ? "Bitte ein Datum wählen." : now && gDateTs > now + DAY ? "Das Datum liegt in der Zukunft." : gKg === null && gCmV === null ? "Gewicht oder Größe eintragen." : gKg !== null && (gKg < 0.5 || gKg > 25) ? "Gewicht bitte in kg, z. B. 6,85." : gCmV !== null && (gCmV < 30 || gCmV > 130) ? "Größe bitte in cm, z. B. 64,5." : "";
  const saveGrowth = () => {
    if (gErr) return;
    setGrowth((s) => [...s, { id: uid(), t: gDateTs, g: gKg !== null ? Math.round(gKg * 1000) : null, cm: gCmV, by }]);
    setGAdd(false); setGInKg(""); setGInCm(""); setSaved("Messung gespeichert.");
  };
  const chart = (() => {
    const W = 320, H = 160, L = 38, R = 10, T = 12, B = 24;
    if (gPoints.length === 0) return null;
    const xmax = Math.max(30, ...gPoints.map((p) => p.x), now ? (now - birthMs) / DAY : 30);
    const ys = gPoints.map((p) => p.y);
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    const padY = Math.max((y1 - y0) * 0.15, gMetric === "g" ? 0.3 : 1.5);
    y0 = Math.max(0, y0 - padY); y1 += padY;
    const X = (x) => L + (x / xmax) * (W - L - R);
    const Y = (y) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    const months = Math.floor(xmax / 30.44);
    const xt = Array.from({ length: months + 1 }, (_, i) => i).filter((i) => months <= 6 || i % 2 === 0);
    const yt = [y0, (y0 + y1) / 2, y1];
    const d = gPoints.map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(" ");
    return { W, H, L, R, T, B, X, Y, xt, yt, d };
  })();

  // ---------- Erinnerungen
  const todayIso = now ? isoDate(now) : "";
  const dueRems = now ? reminders.filter((r) => {
    if (!r.on || remDone[r.id] === todayIso) return false;
    const [h, m] = r.time.split(":").map(Number);
    return now >= at(now, 0, h, m) && (!snooze[r.id] || now >= snooze[r.id]);
  }) : [];
  const napDue = !!(napHint && nextNap && lastEnd && napSeen !== lastEnd && now >= nextNap - 10 * MIN && now < nextNap + 45 * MIN);
  const addReminder = () => {
    if (!newRem.text.trim() || !newRem.time) return;
    setReminders((r) => [...r, { id: `r${Date.now().toString(36)}`, text: newRem.text.trim(), time: newRem.time, on: true }]);
    setNewRem({ text: "", time: newRem.time }); setSaved("Erinnerung gespeichert.");
  };
  const Banners = (
    <>
      {dueRems.map((r) => (
        <div className="bt-banner" key={r.id} role="status">
          <span className="bt-bell"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{TILE_ICONS.remind}</svg></span>
          <div><strong>{r.text}</strong><em>Erinnerung · {r.time} Uhr</em></div>
          <button onClick={() => setSnooze((x) => ({ ...x, [r.id]: Date.now() + 15 * MIN }))}>15 Min</button>
          <button className="ok" onClick={() => setRemDone((x) => ({ ...x, [r.id]: todayIso }))}>Erledigt</button>
        </div>
      ))}
      {napDue && (
        <div className="bt-banner nap" role="status">
          <span className="bt-bell"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{NAV[0][2]}</svg></span>
          <div><strong>Bald Zeit zum Schlafen</strong><em>{babyName} wird voraussichtlich gegen {clock(nextNap)} müde.</em></div>
          <button className="ok" onClick={() => setNapSeen(lastEnd)}>Okay</button>
        </div>
      )}
    </>
  );

  // ---------- Bericht
  const tage = (n) => `${n} ${n === 1 ? "Tag" : "Tage"} mit Einträgen`;
  const report = now ? [
    `Babytakt-Bericht für ${babyName} (${ageText}) · ${dateDE(at(now, -6, 0, 0))}–${dateDE(at(now, -1, 0, 0))}`,
    "",
    sleepDays
      ? `Schlaf (${tage(sleepDays)}): ${[`Ø ${num(avgTotal)} Std pro Tag`, avgDay ? `davon Ø ${num(avgDay)} Std tagsüber` : "", avgBed ? `abends eingeschlafen Ø ${clock(avgBed)} Uhr` : "", avgLong ? `längste Phase nachts Ø ${hm(avgLong)}` : ""].filter(Boolean).join(", ")}.`
      : `Schlaf: ${sleeps.length ? "noch kein ganzer Tag eingetragen" : "noch keine Einträge"}.`,
    feedDays || leftN + rightN || bottleAvg
      ? `Mahlzeiten${feedDays ? ` (${tage(feedDays)})` : ""}: ${[feedDays ? `Ø ${num(feedsPerDay)} Milchmahlzeiten pro Tag` : "noch kein ganzer Tag eingetragen", avgInt ? `tagsüber etwa alle ${hm(avgInt)}` : "", leftN + rightN ? `gestillt ${leftN}× links, ${rightN}× rechts` : "", bottleAvg ? `Fläschchen Ø ${Math.round(bottleAvg)} ml` : ""].filter(Boolean).join(", ")}.`
      : "Mahlzeiten: noch keine Einträge.",
    `Beikost: ${Object.keys(tried).length ? Object.entries(tried).map(([f, t]) => `${f} (seit ${dateDE(t)})`).join(", ") : "noch nicht begonnen"}.`,
    wetDays ? `Windeln (${tage(wetDays)}): Ø ${num(wetAvg)} Pipi-Windeln pro Tag.` : `Windeln: ${diapers.length ? "noch kein ganzer Tag eingetragen" : "noch keine Einträge"}.`,
    `Wachstum: ${lastG ? `${num(lastG.g / 1000, 2)} kg (${dateDE(lastG.t)})` : lastCm ? "" : "noch keine Messung"}${lastG && lastCm ? ", " : ""}${lastCm ? `${num(lastCm.cm)} cm (${dateDE(lastCm.t)})` : ""}.`,
    ...[["Temperatur", fevers], ["Medikamente", meds]].map(([l, list]) => {
      const w = list.filter((x) => x.t >= at(now, -6, 0, 0));
      return w.length ? `${l} (letzte 7 Tage): ${w.map((x) => `${dateDE(x.t)} ${clock(x.t)} ${healthVal(x)}`).join("; ")}.` : "";
    }).filter(Boolean),
    ...(vaxes.length ? [`Impfungen: ${vaxes.map((x) => `${healthVal(x)} (${dateDE(x.t)}${new Date(x.t).getFullYear()})`).join(", ")}.`] : []),
  ].join("\n") : "";
  const copyReport = async () => {
    try { await navigator.clipboard.writeText(report); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch (e) { /* Kopieren nicht erlaubt */ }
  };

  const Badge = ({ who }) => (who ? <span className={`bt-who ${who}`} title={who === "papa" ? "Papa" : "Mama"}>{who === "papa" ? "P" : "M"}</span> : null);
  const Icon = ({ d, size = 22 }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
  );

  // ---------- Nachtmodus
  const hourNow = now ? new Date(now).getHours() : 12;
  const nightOn = !!now && tab !== "baby" && night;
  const greetList = GREETINGS[greetSlot(hourNow)];
  const [greet, greetSub] = greetList[greetPick % greetList.length].map((x) => x.replace(/\{n\}/g, babyName));
  // Foto: quadratisch zuschneiden und verkleinern, damit es klein im Gerätespeicher liegt
  const onPhoto = (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const size = 320, k = Math.min(img.width, img.height);
      const c = document.createElement("canvas"); c.width = size; c.height = size;
      c.getContext("2d").drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, size, size);
      setPhoto(c.toDataURL("image/jpeg", 0.82)); URL.revokeObjectURL(url);
      setSaved(`Foto von ${babyName} gespeichert – nur auf diesem Handy.`);
    };
    img.onerror = () => { URL.revokeObjectURL(url); setSaved("Das Foto konnte leider nicht geladen werden."); };
    img.src = url;
  };
  const Avatar = ({ size }) => (photo
    ? <img className="bt-ava" src={photo} alt={`Foto von ${babyName}`} width={size} height={size} />
    : <span className="bt-ava empty" style={{ width: size, height: size }}>{babyName.slice(0, 1)}</span>);
  const sinceFeed = lastFeed ? now - lastFeed.t - lastFeed.d : null;

  const SleepButton = ({ big }) => (sleepStart
    ? <button className={"bt-act" + (big ? " big" : "")} onClick={(e) => { boom("wake", e); stopSleep(); }}>{ICON_SUN} Aufgewacht</button>
    : <button className={"bt-act" + (big ? " big" : "")} onClick={(e) => { boom("sleep", e); setSleepStart(Date.now()); }}>{ICON_MOON} Eingeschlafen</button>);

  return (
    <div className={"bt" + (fullscreen ? " full" : "") + (nightOn ? " night" : "")} style={{ "--c": T.c, "--s": T.s, "--t": T.t }}>
      <FxLayer list={fxList} />
      {splash !== "off" && (
        <div className={"bt-splash" + (splash === "out" ? " out" : "")} onClick={() => setSplash("out")} role="presentation">
          <div className="bt-splash-in">
            <span className="bt-splash-ring" aria-hidden="true" />
            <span className="bt-splash-logo"><BabytaktLogo size={104} /></span>
            <strong className="bt-splash-name">Babytakt</strong>
            <span className={"bt-splash-by" + (byText ? "" : " none")}>{byText || " "}</span>
          </div>
        </div>
      )}

      {zu && now && <BabytaktSperre zugang={zugang} cloud={cloud} by={by} invite={invite} onNoInvite={dropInvite} konto={{ fuerName: name, onCreate: startFamily, onJoin: joinFamily, onLeave: leaveCloud }} />}

      {/* ======================= NACHTMODUS ======================= */}
      {!zu && setup && now && (
        <BabytaktStart step={setup} setStep={setSetup} baby={baby} setBaby={setBaby} birth={birth} setBirth={(v) => { setBirth(v); setTipAge(null); }}
          today={isoDate(now)} maxBirth={isoDate(now + 300 * DAY)} by={by} setBy={setBy} cloud={cloud} syncState={syncState} invite={invite}
          konto={{ fuerName: name, onCreate: startFamily, onJoin: joinFamily, onLeave: leaveCloud, zugang }}
          onDone={() => { setSetup(null); go("schlaf"); }} onSample={() => { fillSample(Date.now()); setSetup(null); go("schlaf"); }} />
      )}
      {!zu && !setup && nightOn && (
        <div className="bt-night">
          <div className="bt-ntop">
            {photo ? <Avatar size={34} /> : <BabytaktLogo size={30} />}
            <div className="bt-ntitle"><strong>Nachtmodus</strong><span>{clock(now)} Uhr{byText ? ` · ${byText}` : ""}</span></div>
            <button className="bt-nday" onClick={() => setNight(false)}>{ICON_SUN} Tag</button>
          </div>
          <div className="bt-nbody">
            {Banners}
            <div className="bt-ncard">
              <span className="bt-nlbl">{runLong ? "Schlaf-Timer läuft seit über 16 Std" : sleepStart ? `${babyName} schläft seit ${clock(sleepStart)}` : lastEnd && !noSleepLong ? `${babyName} ist wach seit ${clock(lastEnd)}` : "Schlaf"}</span>
              <strong className="bt-nbig bt-swap" key={sleepStart ? "s" : "w"}>{runLong ? "–" : sleepStart ? stopwatch(now - sleepStart) : lastEnd && !noSleepLong ? hm(now - lastEnd) : "–"}</strong>
              <SleepButton big />
            </div>

            <div className="bt-ncard">
              {feedRun ? (
                <>
                  <span className="bt-nlbl">{feedRun.k === "L" ? "Stillt links" : "Stillt rechts"} seit {clock(feedRun.start)}</span>
                  <strong className="bt-nbig">{stopwatch(now - feedRun.start)}</strong>
                  <div className="bt-two">
                    <button className="bt-act soft big" onClick={() => startStill(feedRun.k === "L" ? "R" : "L")}>Seite wechseln</button>
                    <button className="bt-act big" onClick={() => { stopStill(); }}>Fertig</button>
                  </div>
                </>
              ) : (
                <>
                  <span className="bt-nlbl">{lastFeed ? (sinceFeed < MIN ? "Gerade getrunken" : `Zuletzt getrunken vor ${hm(sinceFeed)}`) : "Trinken"}{nextSide ? ` · jetzt ${nextSide}` : ""}</span>
                  <div className="bt-two">
                    <button className={"bt-act big" + (nextSide === "links" ? "" : " soft")} onClick={() => startStill("L")}>Stillen links</button>
                    <button className={"bt-act big" + (nextSide === "rechts" ? "" : " soft")} onClick={() => startStill("R")}>Stillen rechts</button>
                  </div>
                  {!nightBottle ? (
                    <button className="bt-act soft big" onClick={() => setNightBottle(true)}>Fläschchen</button>
                  ) : (
                    <div className="bt-nbottle">
                      <div className="bt-stepbig">
                        <button onClick={() => setMl((m) => Math.max(10, m - 10))} aria-label="10 ml weniger">–</button>
                        <output>{ml} ml</output>
                        <button onClick={() => setMl((m) => Math.min(400, m + 10))} aria-label="10 ml mehr">+</button>
                      </div>
                      <div className="bt-presets">
                        {[30, 60, 90, 120, 150, 180].map((v) => <button key={v} className={ml === v ? "on" : ""} onClick={() => setMl(v)}>{v}</button>)}
                      </div>
                      <div className="bt-two">
                        <button className="bt-act soft big" onClick={() => setNightBottle(false)}>Abbrechen</button>
                        <button className="bt-act big" onClick={() => { saveBottle(); setNightBottle(false); }}>{ml} ml speichern</button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="bt-ncard">
              <span className="bt-nlbl">Einschlafgeräusche</span>
              <SoundPanel snd={snd} compact />
            </div>

            <div className="bt-ncard">
              <span className="bt-nlbl">Windel</span>
              <div className="bt-three">
                <button className="bt-act soft big" onClick={() => { saveDiaper("nass"); }}>Pipi</button>
                <button className="bt-act soft big" onClick={() => { saveDiaper("voll"); }}>Stuhl</button>
                <button className="bt-act soft big" onClick={() => { saveDiaper("beides"); }}>Beides</button>
              </div>
            </div>

            {saved && <p className="bt-saved" role="status">✓ {saved}</p>}
            <button className="bt-nsos" onClick={() => { setNight(false); go("sos"); }}>Baby beruhigt sich nicht? Zur Soforthilfe →</button>
          </div>
        </div>
      )}

      {!zu && !setup && !nightOn && (
        <>
          <div className="bt-top">
            <div className="bt-brand">
              <span className="bt-mark"><BabytaktLogo size={34} /></span>
              <span className="bt-logo">Babytakt</span>
              <span className="bt-by">{byText || " "}</span>
            </div>
            <div className="bt-topr">
              {now && <button className="bt-moon" onClick={() => { setNight(true); if (tab === "baby") go("schlaf"); }} aria-label="Nachtmodus einschalten">{ICON_MOON}</button>}
              {now && <button className="bt-chip" onClick={() => go("baby")}>{photo && <Avatar size={22} />}<span>{babyName} · {ageText}</span></button>}
            </div>
          </div>

          <div className="bt-body" id="bt-body">
            {!now && tab !== "tipps" && tab !== "sos" && <p className="bt-hint">Wird geladen …</p>}
            {now && fullscreen && isSample && (
              <div className="bt-sample">
                <p>Ihr seht gerade Beispieldaten.</p>
                <button className="bt-act" onClick={startOwn}>Mit eurem Baby starten</button>
              </div>
            )}
            {now && Banners}
            {MEHR_TABS.includes(tab) && (
              <div className="bt-subhead">
                <button onClick={() => go("mehr")} aria-label="Zurück zu Mehr">←</button>
                <strong>{TITLES[tab]}</strong>
              </div>
            )}

            {/* ======================= MEHR ======================= */}
            {now && tab === "mehr" && (
              <>
                <p className="bt-intro">Alles Weitere für euren Alltag mit {babyName}.</p>
                <div className="bt-hub">
                  {[
                    ["gesund", "Gesundheit", "Fieber, Medikamente, Impfungen"],
                    ["todo", "To-dos", `${openToday.length} heute offen`],
                    ["sounds", "Einschlafgeräusche", snd.playing ? soundStatus(snd) : "Rauschen, Herzschlag, Schhh, Schlaflied …"],
                    ["remind", "Erinnerungen", `${reminders.filter((r) => r.on).length} aktiv${napHint ? " · Schlaf-Hinweis an" : ""}`],
                    ["wehen", "Wehentracker", "für die Geburt – auch für Papa"],
                    ["tipps", "Tipps", `passend zu ${ageDat}`],
                    ["sos", "Soforthilfe", "wenn nichts mehr geht"],
                    ["baby", "Kinder & Profil", cloud.member ? `Familie verbunden${others.length ? ` · ${others.length + 1} Kinder` : ""}` : cloud.enabled ? "Gemeinsam tracken, Name, Foto" : others.length ? `${others.length + 1} Kinder` : "Name, Foto, Bericht"],
                  ].map(([k, l, sub]) => (
                    <button key={k} className="bt-hubtile" style={{ "--hc": THEMES[k].c, "--hs": THEMES[k].s, "--ht": THEMES[k].t }} onClick={() => go(k)}>
                      <span className="bt-hubic"><Icon d={TILE_ICONS[k]} /></span>
                      <strong>{l}</strong>
                      <em>{sub}</em>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* ======================= MOMENTE ======================= */}
            {now && tab === "momente" && (
              <BabytaktMomente kidId={kidId} babyName={babyName} birthTs={birthTs || now - 162 * DAY} sample={isSample} now={now} />
            )}

            {/* ======================= GESUNDHEIT ======================= */}
            {now && tab === "gesund" && (
              <>
                <div className="bt-card">
                  <span className="bt-lbl">Zuletzt gemessen</span>
                  <strong className="bt-big">{lastFever ? temp(lastFever.c) : "–"}</strong>
                  <span className="bt-sub">{lastFever ? `${ago(lastFever.t)}${lastFever.at ? ` · ${lastFever.at}` : ""}` : "Noch nichts eingetragen"}</span>
                  {lastMed && <span className="bt-sub bt-lastmed">Letztes Medikament: {lastMed.name} · {ago(lastMed.t)}</span>}
                </div>
                <div className="bt-tiles three">
                  {[["fever", "Temperatur", ICON_THERMO], ["med", "Medikament", ICON_PILL], ["vax", "Impfung", ICON_SYRINGE]].map(([k, l, ic]) => {
                    const on = !!hf && !hf.id && hf.h === k;
                    return (
                      <button key={k} className={on ? "on" : ""} onClick={() => (on ? closeHealth() : openHealth(k))} aria-expanded={on}>
                        <Icon d={ic} size={26} /><span>{l}</span>
                      </button>
                    );
                  })}
                </div>
                {hf && !hf.id && hf.h !== "pump" && healthForm()}
                {saved && <p className="bt-saved" role="status">✓ {saved}</p>}

                <span className="bt-cap sp">Temperatur & Medikamente</span>
                {(() => {
                  const list = health.filter((x) => x.h === "fever" || x.h === "med");
                  return (
                    <>
                      {!list.length && <p className="bt-hint small">Noch keine Einträge.</p>}
                      {(healthAll ? list : list.slice(0, 8)).map(healthRow)}
                      {list.length > 8 && <button className="bt-textbtn" onClick={() => setHealthAll((o) => !o)}>{healthAll ? "Weniger anzeigen" : `Alle ${list.length} anzeigen`}</button>}
                    </>
                  );
                })()}
                <span className="bt-cap sp">Impfungen</span>
                {!vaxes.length && <p className="bt-hint small">Noch keine Einträge.</p>}
                {vaxes.map(healthRow)}
                <p className="bt-hint small">Babytakt hält nur fest, was ihr eintragt. Die App bewertet keine Werte und gibt keine Empfehlungen zu Medikamenten, Mengen oder Impfungen. Bei Fragen hilft eure Kinderarztpraxis.</p>
              </>
            )}

            {/* ======================= EINSCHLAFGERÄUSCHE ======================= */}
            {tab === "sounds" && (
              <>
                <p className="bt-intro">Gleichmäßige Geräusche erinnern viele Babys an den Bauch und helfen beim Einschlafen.</p>
                <SoundPanel snd={snd} />
                <p className="bt-hint small">Bitte leise einstellen und das Handy nicht ins Bett legen, sondern mit etwas Abstand. Die Lautstärke regelst du über die Tasten am Handy. Ob die Geräusche auch bei gesperrtem Bildschirm weiterlaufen, hängt vom Handy ab – am besten einmal ausprobieren.</p>
              </>
            )}

            {/* ======================= ERINNERUNGEN ======================= */}
            {now && tab === "remind" && (
              <>
                {cloud.enabled && <BabytaktPush push={push} onAccount={() => go("baby")} />}
                <label className="bt-switchrow">
                  <span><strong>Hinweis vor dem nächsten Schläfchen</strong><em>Babytakt lernt euren Rhythmus und meldet sich etwa 10 Minuten vorher{push.on ? " – auch als Mitteilung aufs Handy" : ""}.</em></span>
                  <input type="checkbox" className="bt-switch" checked={napHint} onChange={() => setNapHint((v) => !v)} />
                </label>
                <span className="bt-cap sp">Tägliche Erinnerungen</span>
                {reminders.length === 0 && <p className="bt-empty">Noch keine Erinnerungen.</p>}
                {reminders.map((r) => (
                  <div className="bt-remrow" key={r.id}>
                    <input type="checkbox" className="bt-switch" checked={r.on} onChange={() => setReminders((l) => l.map((x) => (x.id === r.id ? { ...x, on: !x.on } : x)))} aria-label={`${r.text} ein oder aus`} />
                    <span className={"bt-remtxt" + (r.on ? "" : " off")}>{r.text}</span>
                    <input type="time" value={r.time} onChange={(e) => setReminders((l) => l.map((x) => (x.id === r.id ? { ...x, time: e.target.value } : x)))} aria-label="Uhrzeit" />
                    <button className="bt-del" onClick={() => setReminders((l) => l.filter((x) => x.id !== r.id))} aria-label="Erinnerung löschen">×</button>
                  </div>
                ))}
                <div className="bt-sheet bt-gap">
                  <div className="bt-remadd">
                    <input value={newRem.text} maxLength={50} placeholder="z. B. Vitamin D geben" onChange={(e) => setNewRem((x) => ({ ...x, text: e.target.value }))} onKeyDown={(e) => { if (e.key === "Enter") addReminder(); }} aria-label="Neue Erinnerung" />
                    <input type="time" value={newRem.time} onChange={(e) => setNewRem((x) => ({ ...x, time: e.target.value }))} aria-label="Uhrzeit" />
                  </div>
                  <button className="bt-act bt-gap" disabled={!newRem.text.trim()} onClick={() => { addReminder(); }}>Erinnerung hinzufügen</button>
                </div>
                {saved && <p className="bt-saved" role="status">✓ {saved}</p>}
                <p className="bt-hint small">{cloud.enabled
                  ? push.on ? "Fällige Erinnerungen und der Schlaf-Hinweis kommen als Mitteilung und stehen zusätzlich oben in der App. Nachts (22–6 Uhr) gibt es keinen Schlaf-Hinweis." : "Ohne Mitteilungen erscheinen Erinnerungen oben in der App, solange Babytakt geöffnet ist."
                  : "Erinnerungen erscheinen oben in der App, solange Babytakt geöffnet ist. Mitteilungen auch bei geschlossener App kommen im fertigen Produkt zusammen mit den Konten."}</p>
              </>
            )}

            {/* ======================= WEHEN ======================= */}
            {tab === "wehen" && <BabytaktWehen probe={probe} />}

            {/* ======================= SCHLAF ======================= */}
            {now && tab === "schlaf" && (
              <>
                <div className="bt-hello">
                  <div><strong>{greet}</strong><span>{greetSub}</span></div>
                  <button className={"bt-hellopic" + (sleepStart && !runLong ? " asleep" : "")} onClick={() => go("baby")} aria-label={photo ? `Foto von ${babyName} ändern` : `Foto von ${babyName} hinzufügen`}>
                    {photo ? <Avatar size={96} /> : <span className="bt-addpic">+ Foto</span>}
                    {sleepStart && !runLong && <span className="bt-zzz" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>}
                  </button>
                </div>
                <div className="bt-card">
                  <span className="bt-lbl">{runLong ? "Schlaf-Timer läuft seit über 16 Std" : sleepStart ? `Schläft seit ${clock(sleepStart)}` : lastEnd && !noSleepLong ? `Wach seit ${clock(lastEnd)}` : "Bereit"}</span>
                  <strong className="bt-big bt-swap" key={sleepStart ? "s" : "w"}>{runLong ? "–" : sleepStart ? stopwatch(now - sleepStart) : lastEnd && !noSleepLong ? hm(now - lastEnd) : "–"}</strong>
                  <SleepButton />
                  {sleepStart && !runLong && editKey !== "run" && <button className="bt-textbtn bt-runedit" onClick={startRunEdit}>Einschlafzeit ändern</button>}
                  {sleepStart && editKey === "run" && (
                    <div className="bt-sheet bt-edit">
                      <div className="bt-form3"><label>Eingeschlafen um<input type="time" value={ed.time} onChange={(e) => setEd((d) => ({ ...d, time: e.target.value }))} /></label></div>
                      {runErr && <p className="bt-hint small">{runErr}</p>}
                      <div className="bt-two bt-gap">
                        <button className="bt-act soft" onClick={() => setEditKey(null)}>Abbrechen</button>
                        <button className="bt-act" disabled={!!runErr} onClick={saveRunEdit}>Speichern</button>
                      </div>
                    </div>
                  )}
                </div>
                <button className={"bt-sndrow" + (snd.playing ? " on" : "")} onClick={() => go("sounds")}>
                  <span>♪</span><b>{snd.playing ? soundStatus(snd) : "Einschlafgeräusche"}</b><i>→</i>
                </button>

                <div className={"bt-info " + hint.c}>
                  <strong>{hint.t}</strong>
                  <p>{forecast ? `${forecast.l}: ${forecast.v}` : hint.x}</p>
                  {forecast && <span className="bt-src">{forecast.s}</span>}
                  {NT && (
                    <button className="bt-tipline" onClick={() => setNowTipOpen((o) => !o)} aria-expanded={nowTipOpen}>
                      <span>Tipp: {NT.t}</span><b>{nowTipOpen ? "–" : "+"}</b>
                    </button>
                  )}
                  {NT && nowTipOpen && <p className="bt-tiptxt">{NT.x}</p>}
                </div>

                <div className="bt-kpis">
                  <div><strong>{num(sleep24 / HOUR)} Std</strong><span>letzte 24 Std</span></div>
                  <div><strong>{sleepDays ? `${num(avgTotal)} Std` : "–"}</strong><span>Ø pro Tag</span></div>
                  <div><strong>{avgBed ? clock(avgBed) : "–"}</strong><span>abends Ø</span></div>
                </div>

                <div className="bt-week" aria-label="Schlaf pro Tag der letzten Woche">
                  {week.map((w) => (
                    <div className={"bt-wk" + (w.today ? " today" : "")} key={w.l}>
                      <div className="bt-wb">
                        <div className="day" style={{ height: Math.round((w.day / maxH) * 70) }} />
                        <div className="night" style={{ height: Math.round((w.night / maxH) * 70) }} />
                      </div>
                      <span className="bt-wl">{w.l}</span>
                    </div>
                  ))}
                </div>

                <div className="bt-links">
                  <button onClick={() => setSleepLog((o) => !o)} aria-expanded={sleepLog}>Verlauf {sleepLog ? "–" : "+"}</button>
                  <button onClick={() => setRoutineOpen((o) => !o)} aria-expanded={routineOpen}>Abendroutine {rDone}/{ROUTINE.length} {routineOpen ? "–" : "+"}</button>
                </div>

                {sleepLog && (
                  <div className="bt-log">
                    {sleepList.map((x) => ({ ...x, type: "s", t: x.s })).map((x) => (
                      <div className="bt-row" key={x.id}>
                        <span className="bt-rt">{clock(x.s)} – {clock(x.e)}</span>
                        <span className="bt-rw">{isNight(x.s) ? "Nacht" : "Schläfchen"} · {dur(x.e - x.s)}</span>
                        <Badge who={x.by} />
                        {editBtn(x)}
                        <button className="bt-del" onClick={() => setSleeps((s) => s.filter((i) => i.id !== x.id))} aria-label="Eintrag löschen">×</button>
                        {editSheet(x)}
                      </div>
                    ))}
                    <button className="bt-textbtn" onClick={() => setAddOpen((o) => !o)}>{addOpen ? "Abbrechen" : "+ Vergessenen Schlaf nachtragen"}</button>
                    {addOpen && (
                      <div className="bt-add">
                        <label>Eingeschlafen<input type="time" value={addS} onChange={(e) => setAddS(e.target.value)} /></label>
                        <label>Aufgewacht<input type="time" value={addE} onChange={(e) => setAddE(e.target.value)} /></label>
                        <button className="bt-act" disabled={!addOk} onClick={saveAdd}>{addOk ? `Speichern · ${dur(addEnd - addStart)}` : "Aufwachzeit liegt in der Zukunft"}</button>
                      </div>
                    )}
                  </div>
                )}

                {routineOpen && (
                  <div className="bt-log">
                    {ROUTINE.map(([s, d]) => (
                      <label className={"bt-item" + (done[s] ? " done" : "")} key={s}>
                        <input type="checkbox" checked={!!done[s]} onChange={() => setDone((x) => ({ ...x, [s]: !x[s] }))} />
                        <span><strong>{s}</strong><em>{d}</em></span>
                      </label>
                    ))}
                    {rDone === ROUTINE.length && <p className="bt-yay">Geschafft. Gute Nacht euch allen!</p>}
                  </div>
                )}
              </>
            )}

            {/* ======================= ESSEN ======================= */}
            {now && tab === "essen" && (
              <>
                <div className="bt-card">
                  {feedRun ? (
                    <>
                      <span className="bt-lbl">{feedRun.k === "L" ? "Stillt links" : "Stillt rechts"} seit {clock(feedRun.start)}</span>
                      <strong className="bt-big">{stopwatch(now - feedRun.start)}</strong>
                      <div className="bt-two">
                        <button className="bt-act soft" onClick={() => startStill(feedRun.k === "L" ? "R" : "L")}>Seite wechseln</button>
                        <button className="bt-act" onClick={() => { stopStill(); }}>Fertig</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="bt-lbl">Zuletzt getrunken</span>
                      <strong className="bt-big">{lastFeed ? (sinceFeed < MIN ? "gerade eben" : `vor ${hm(sinceFeed)}`) : "–"}</strong>
                      <span className="bt-sub">{lastFeed ? `${FEED[lastFeed.k]} · ${feedText(lastFeed)}${nextSide ? ` · nächstes Mal ${nextSide}` : ""}` : "Noch nichts eingetragen"}</span>
                    </>
                  )}
                </div>

                {!feedRun && (
                  <div className="bt-tiles">
                    {[["still", "Stillen", ICON_DROP], ["flasche", "Fläschchen", ICON_BOTTLE], ["brei", "Beikost", ICON_SPOON], ["windel", "Windel", ICON_DIAPER], ["pumpe", "Abpumpen", ICON_PUMP]].map(([k, l, ic]) => (
                      <button key={k} className={(mode === k ? "on" : "") + (k === "pumpe" ? " wide" : "")} onClick={() => { if (mode === k) { closeHealth(); return; } if (k === "pumpe") openHealth("pump"); else setHf(null); setMode(k); }} aria-expanded={mode === k}>
                        <Icon d={ic} size={26} /><span>{l}</span>
                      </button>
                    ))}
                  </div>
                )}

                {!feedRun && mode === "still" && (
                  <div className="bt-sheet">
                    <div className="bt-two">
                      <button className={"bt-act" + (nextSide === "rechts" ? " soft" : "")} onClick={() => { startStill("L"); setMode(null); }}>Links starten</button>
                      <button className={"bt-act" + (nextSide === "rechts" ? "" : " soft")} onClick={() => { startStill("R"); setMode(null); }}>Rechts starten</button>
                    </div>
                    {nextSide && <p className="bt-hint small">Diesmal ist {nextSide} dran.</p>}
                  </div>
                )}
                {!feedRun && mode === "flasche" && (
                  <div className="bt-sheet">
                    <div className="bt-stepbig">
                      <button onClick={() => setMl((m) => Math.max(10, m - 10))} aria-label="10 ml weniger">–</button>
                      <output>{ml} ml</output>
                      <button onClick={() => setMl((m) => Math.min(400, m + 10))} aria-label="10 ml mehr">+</button>
                    </div>
                    <div className="bt-presets">
                      {[30, 60, 90, 120, 150, 180].map((v) => <button key={v} className={ml === v ? "on" : ""} onClick={() => setMl(v)}>{v}</button>)}
                    </div>
                    <button className="bt-act" onClick={() => { saveBottle(); setMode(null); }}>{ml} ml speichern</button>
                  </div>
                )}
                {!feedRun && mode === "brei" && (
                  <div className="bt-sheet">
                    {ag === 0 ? (
                      <p className="bt-hint">Beikost ist meist erst ab dem 5. bis 7. Monat ein Thema.</p>
                    ) : (
                      <>
                        <div className="bt-foods">
                          {FOODS.map((f, i) => <button key={f} className={i === food ? "on" : ""} onClick={() => setFood(i)}>{f}{tried[f] ? "" : <small> neu</small>}</button>)}
                        </div>
                        <div className="bt-presets">
                          {[30, 50, 80, 120].map((v) => <button key={v} className={gram === v ? "on" : ""} onClick={() => setGram(v)}>{v} g</button>)}
                        </div>
                        <button className="bt-act" onClick={() => { saveFood(); setMode(null); }}>{FOODS[food]} speichern</button>
                      </>
                    )}
                  </div>
                )}
                {!feedRun && mode === "pumpe" && hf && !hf.id && hf.h === "pump" && healthForm()}
                {!feedRun && mode === "windel" && (
                  <div className="bt-sheet">
                    <div className="bt-three">
                      <button className="bt-act soft" onClick={() => { saveDiaper("nass"); setMode(null); }}>Pipi</button>
                      <button className="bt-act soft" onClick={() => { saveDiaper("voll"); setMode(null); }}>Stuhl</button>
                      <button className="bt-act soft" onClick={() => { saveDiaper("beides"); setMode(null); }}>Beides</button>
                    </div>
                    <p className="bt-hint small">Heute: {wetToday}× Pipi, {fullToday}× Stuhl. Ab etwa dem 5. Lebenstag sind 5–6 Pipi-Windeln am Tag ein gutes Zeichen, dass dein Baby genug trinkt.</p>
                  </div>
                )}
                {saved && <p className="bt-saved" role="status">✓ {saved}</p>}

                <div className="bt-kpis">
                  <div><strong>{feedDays ? num(feedsPerDay) : "–"}</strong><span>Mahlzeiten pro Tag</span></div>
                  <div><strong>{avgInt ? hm(avgInt) : "–"}</strong><span>Abstand tagsüber</span></div>
                  <div><strong>{wetDays ? num(wetAvg) : "–"}</strong><span>Pipi-Windeln pro Tag</span></div>
                </div>

                <div className="bt-links">
                  <button onClick={() => setFeedLog((o) => !o)} aria-expanded={feedLog}>Verlauf {feedLog ? "–" : "+"}</button>
                  <button onClick={() => { setCat("essen"); go("tipps"); }}>Tipps rund ums Essen →</button>
                </div>
                {feedLog && (
                  <div className="bt-log">
                    {timeline.map((x) => (
                      <div className="bt-row" key={x.id}>
                        <span className="bt-rt">{clock(x.t)}</span>
                        <span className="bt-rw"><b className={"bt-dot " + (x.type === "h" ? x.h : x.type === "w" ? "W" : x.k)} />{x.type === "h" ? healthText(x) : x.type === "w" ? `Windel · ${DIAPER[x.k]}` : `${FEED[x.k]} · ${feedText(x)}`}</span>
                        <Badge who={x.by} />
                        {editBtn(x)}
                        <button className="bt-del" onClick={() => removeEntry(x)} aria-label="Eintrag löschen">×</button>
                        {editSheet(x)}
                      </div>
                    ))}
                    {Object.keys(tried).length > 0 && <p className="bt-hint small">Schon probiert: {Object.keys(tried).join(", ")}</p>}
                  </div>
                )}
              </>
            )}

            {/* ======================= ÜBERBLICK ======================= */}
            {now && tab === "blick" && (
              <>
                <div className="bt-seg bt-segtop" role="tablist">
                  {[["kurz", "Kurzüberblick"], ["verlauf", "Verlauf"], ["wachstum", "Wachstum"]].map(([k, l]) => (
                    <button key={k} role="tab" aria-selected={blickView === k} className={blickView === k ? "on" : ""} onClick={() => setBlickView(k)}>{l}</button>
                  ))}
                </div>

                {blickView === "kurz" && (
                  <>
                    <div className="bt-range">
                      {[["seit", "Seit zuletzt"], ["6", "6 Std"], ["12", "12 Std"], ["24", "24 Std"]].map(([k, l]) => (
                        <button key={k} className={blickRange === k ? "on" : ""} onClick={() => setBlickRange(k)}>{l}</button>
                      ))}
                    </div>
                    <p className="bt-intro">{winLabel[0].toUpperCase() + winLabel.slice(1)}</p>

                    <div className="bt-sum feed">
                      <span className="bt-sumic"><Icon d={ICON_BOTTLE} /></span>
                      <div>
                        <strong>Mahlzeiten</strong>
                        <p><b>Gesamt:</b> {feedSum}</p>
                        <p><b>Zuletzt:</b> {lastFeed ? `${ago(lastFeed.t + lastFeed.d)} · ${FEED[lastFeed.k]} · ${feedText(lastFeed)}` : "–"}</p>
                      </div>
                    </div>
                    <div className="bt-sum diaper">
                      <span className="bt-sumic"><Icon d={ICON_DIAPER} /></span>
                      <div>
                        <strong>Windeln</strong>
                        <p><b>Gesamt:</b> {diaperSum}</p>
                        <p><b>Zuletzt:</b> {lastDiaper ? `${ago(lastDiaper.t)} · ${DIAPER[lastDiaper.k]}` : "–"}</p>
                      </div>
                    </div>
                    <div className="bt-sum sleep">
                      <span className="bt-sumic"><Icon d={NAV[0][2]} /></span>
                      <div>
                        <strong>Schlaf</strong>
                        <p><b>Gesamt:</b> {sleepSum}</p>
                        <p><b>Jetzt:</b> {sleepStart && !runLong ? `schläft seit ${clock(sleepStart)}` : lastEnd && !noSleepLong ? `wach seit ${clock(lastEnd)}` : "–"}</p>
                      </div>
                    </div>

                    {wPumps.length > 0 && (
                      <div className="bt-sum pump">
                        <span className="bt-sumic"><Icon d={ICON_PUMP} /></span>
                        <div>
                          <strong>Abgepumpt</strong>
                          <p><b>Gesamt:</b> {pumpSum}</p>
                          <p><b>Zuletzt:</b> {ago(lastPump.t)} · {healthVal(lastPump)}</p>
                        </div>
                      </div>
                    )}
                    {wFever.length + wMeds.length + wVax.length > 0 && (
                      <div className="bt-sum health">
                        <span className="bt-sumic"><Icon d={ICON_THERMO} /></span>
                        <div>
                          <strong>Gesundheit</strong>
                          {wFever.length > 0 && <p><b>Temperatur:</b> {wFever.length}× gemessen, zuletzt {healthVal(wFever[0])} {ago(wFever[0].t)}</p>}
                          {wMeds.length > 0 && <p><b>Medikamente:</b> {medSum}</p>}
                          {wVax.length > 0 && <p><b>Impfungen:</b> {wVax.map(healthVal).join(", ")}</p>}
                        </div>
                      </div>
                    )}

                    <div className="bt-two bt-gap">
                      <button className="bt-act soft" onClick={() => setBlickView("verlauf")}>Verlauf ansehen</button>
                      <button className="bt-act" onClick={() => { setLastSeen(Date.now()); setBlickRange("seit"); setSaved("Alles klar – ab jetzt zeigt „Seit zuletzt“ nur noch Neues."); }}>Bin auf dem Stand</button>
                    </div>
                    {saved && <p className="bt-saved" role="status">✓ {saved}</p>}
                    <button className="bt-textbtn" onClick={copySummary}>{copiedSum ? "✓ Kopiert" : "Als Text kopieren – z. B. für die Hebamme"}</button>
                  </>
                )}

                {blickView === "verlauf" && (
                  <>
                    <div className="bt-range">
                      {[["tag", "Tag"], ["woche", "Woche"], ["liste", "Liste"]].map(([k, l]) => (
                        <button key={k} className={verlaufView === k ? "on" : ""} onClick={() => setVerlaufView(k)}>{l}</button>
                      ))}
                    </div>

                    {verlaufView !== "woche" ? (
                      <div className="bt-datenav">
                        <button onClick={() => setDayOff((d) => d - 1)} aria-label="Tag zurück">←</button>
                        <strong>{dayLabel}</strong>
                        <button onClick={() => setDayOff((d) => Math.min(0, d + 1))} disabled={dayOff === 0} aria-label="Tag vor">→</button>
                        {dayOff !== 0 && <button className="bt-today" onClick={() => setDayOff(0)}>Heute</button>}
                      </div>
                    ) : (
                      <div className="bt-datenav">
                        <button onClick={() => setWeekOff((w) => w - 1)} aria-label="Woche zurück">←</button>
                        <strong>{dateDE(weekDays[0].a)} – {dateDE(weekDays[6].a)}</strong>
                        <button onClick={() => setWeekOff((w) => Math.min(0, w + 1))} disabled={weekOff === 0} aria-label="Woche vor">→</button>
                        {weekOff !== 0 && <button className="bt-today" onClick={() => setWeekOff(0)}>Heute</button>}
                      </div>
                    )}

                    <div className="bt-legend2">
                      <span><i className="s" /> Schlaf</span><span><i className="f" /> Essen</span><span><i className="w" /> Windel</span><span><i className="p" /> Pumpe</span><span><i className="h" /> Gesundheit</span>
                    </div>
                    {verlaufView === "tag" && dayVax.map((x) => <p className="bt-dayvax" key={x.id}>{healthText(x)}</p>)}

                    {verlaufView === "tag" && (
                      <div className="bt-tl" style={{ height: 24 * PPH + 10 }}>
                        <div className="bt-tl-axis">
                          {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => <span key={h} style={{ top: h * PPH }}>{pad(h)}:00</span>)}
                        </div>
                        <div className="bt-tl-lanes">
                          {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => <i key={h} className="bt-tl-line" style={{ top: h * PPH }} />)}
                          {daySleeps.map((x) => {
                            const top = ypos(x.s), h = Math.max(ypos(x.e) - top, 6);
                            return (
                              <div key={x.id} className={"bt-tl-sleep" + (x.run ? " run" : "")} style={{ top, height: h }} title={`${clock(x.s)} – ${x.run ? "jetzt" : clock(x.e)}`}>
                                {h >= 20 && <span>{isNight(x.s) ? "Nacht" : "Schläfchen"} · {hm((x.run ? now : x.e) - x.s)}</span>}
                              </div>
                            );
                          })}
                          {dayFeeds.map(({ f, top }) => <div key={f.id} className={"bt-tl-pill feed" + (f.h ? " pump" : "")} style={{ top }}>{f.h ? `Pumpe · ${f.ml} ml` : feedShort(f)}</div>)}
                          {dayDiapers.map(({ w, top }) => <div key={w.id} className={"bt-tl-pill diaper" + (w.h ? " health" : "")} style={{ top }} title={w.h ? healthText(w) : undefined}>{w.h ? (w.h === "fever" ? temp(w.c) : w.name) : w.k === "nass" ? "Pipi" : w.k === "voll" ? "Stuhl" : "Beides"}</div>)}
                          {dayOff === 0 && <i className="bt-tl-now" style={{ top: ypos(now) }}><span>{clock(now)}</span></i>}
                        </div>
                      </div>
                    )}

                    {verlaufView === "woche" && (
                      <div className="bt-wv">
                        <div className="bt-wv-head">
                          <span />
                          {weekDays.map((d) => <button key={d.off} className={d.off === 0 ? "today" : ""} onClick={() => { setDayOff(d.off); setVerlaufView("tag"); }} aria-label={`${WDS[new Date(d.a).getDay()]} ${dateDE(d.a)} als Tag ansehen`}>{WDS[new Date(d.a).getDay()]}<b>{new Date(d.a).getDate()}</b></button>)}
                        </div>
                        <div className="bt-wv-grid" style={{ height: 24 * WPPH }}>
                          <div className="bt-wv-axis">{[0, 6, 12, 18, 24].map((h) => <span key={h} style={{ top: h * WPPH }}>{pad(h)}</span>)}</div>
                          {weekDays.map((d) => {
                            const yy = (t) => ((Math.min(Math.max(t, d.a), d.b) - d.a) / HOUR) * WPPH;
                            return (
                              <div key={d.off} className={"bt-wv-col" + (d.off === 0 ? " today" : "")} onClick={() => { setDayOff(d.off); setVerlaufView("tag"); }} role="button" tabIndex={0} aria-label={`${dateDE(d.a)} als Tag ansehen`}>
                                {allSleeps.filter((x) => x.e > d.a && x.s < d.b).map((x) => <i key={x.id} className="s" style={{ top: yy(x.s), height: Math.max(yy(x.e) - yy(x.s), 3) }} />)}
                                {feeds.filter((f) => f.t >= d.a && f.t < d.b).map((f) => <i key={f.id} className="f" style={{ top: yy(f.t) }} />)}
                                {diapers.filter((x) => x.t >= d.a && x.t < d.b).map((x) => <i key={x.id} className="w" style={{ top: yy(x.t) }} />)}
                                {pumps.filter((x) => x.t >= d.a && x.t < d.b).map((x) => <i key={x.id} className="p" style={{ top: yy(x.t) }} />)}
                                {[...fevers, ...meds].filter((x) => x.t >= d.a && x.t < d.b).map((x) => <i key={x.id} className="h" style={{ top: yy(x.t) }} />)}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {verlaufView === "liste" && (
                      <div className="bt-log">
                        {dayList.length === 0 && <p className="bt-empty">Für diesen Tag gibt es noch keine Einträge.</p>}
                        {dayList.map((x) => (
                          <div className="bt-row" key={x.type + x.id}>
                            <span className="bt-rt">{x.h === "vax" ? "–" : clock(x.t)}</span>
                            <span className="bt-rw">
                              <b className={"bt-dot " + (x.type === "h" ? x.h : x.type === "s" ? "S" : x.type === "w" ? "W" : x.k)} />
                              {x.type === "h" ? healthText(x) : x.type === "s" ? `${isNight(x.s) ? "Nacht" : "Schläfchen"} bis ${clock(x.e)} · ${dur(x.e - x.s)}` : x.type === "w" ? `Windel · ${DIAPER[x.k]}` : `${FEED[x.k]} · ${feedText(x)}`}
                            </span>
                            <Badge who={x.by} />
                            {editBtn(x)}
                            <button className="bt-del" onClick={() => removeEntry(x)} aria-label="Eintrag löschen">×</button>
                            {editSheet(x)}
                          </div>
                        ))}
                        {saved && <p className="bt-saved" role="status">✓ {saved}</p>}
                      </div>
                    )}
                  </>
                )}

                {blickView === "wachstum" && (
                  <>
                    <div className="bt-growcards">
                      <div>
                        <span>Gewicht</span>
                        <strong>{lastG ? `${num(lastG.g / 1000, 2)} kg` : "–"}</strong>
                        <em>{lastG ? (prevG ? `${lastG.g - prevG.g >= 0 ? "+" : "–"} ${Math.abs(lastG.g - prevG.g)} g seit ${dateDE(prevG.t)}` : `am ${dateDE(lastG.t)}`) : "noch nicht eingetragen"}</em>
                      </div>
                      <div>
                        <span>Größe</span>
                        <strong>{lastCm ? `${num(lastCm.cm)} cm` : "–"}</strong>
                        <em>{lastCm ? `am ${dateDE(lastCm.t)}` : "noch nicht eingetragen"}</em>
                      </div>
                    </div>

                    <div className="bt-range">
                      {[["g", "Gewicht"], ["cm", "Größe"]].map(([k, l]) => <button key={k} className={gMetric === k ? "on" : ""} onClick={() => setGMetric(k)}>{l}</button>)}
                    </div>
                    {chart ? (
                      <svg className="bt-chart" viewBox={`0 0 ${chart.W} ${chart.H}`} role="img" aria-label={gMetric === "g" ? "Gewichtskurve" : "Größenkurve"}>
                        {chart.yt.map((y, i) => (
                          <g key={i}>
                            <line x1={chart.L} x2={chart.W - chart.R} y1={chart.Y(y)} y2={chart.Y(y)} className="grid" />
                            <text x={chart.L - 6} y={chart.Y(y) + 4} textAnchor="end">{num(y, gMetric === "g" ? 1 : 0)}</text>
                          </g>
                        ))}
                        {chart.xt.map((m) => <text key={m} x={chart.X(m * 30.44)} y={chart.H - 6} textAnchor="middle">{m === 0 ? "Geb." : `${m} M`}</text>)}
                        <path d={chart.d} className="line" />
                        {gPoints.map((p, i) => <circle key={i} cx={chart.X(p.x)} cy={chart.Y(p.y)} r={i === gPoints.length - 1 ? 5 : 3.5} className={i === gPoints.length - 1 ? "dot last" : "dot"} />)}
                      </svg>
                    ) : <p className="bt-empty">Noch keine Messung. Trag die erste ein – zum Beispiel die Werte aus dem gelben Heft.</p>}
                    <p className="bt-hint small center">{gMetric === "g" ? "Gewicht in kg" : "Größe in cm"} nach Alter in Monaten</p>

                    {!gAdd ? (
                      <button className="bt-act bt-gap" onClick={() => { setGAdd(true); setGInDate(isoDate(now)); }}>+ Neue Messung</button>
                    ) : (
                      <div className="bt-sheet">
                        <div className="bt-form3">
                          <label>Datum<input type="date" value={gInDate} max={isoDate(now)} onChange={(e) => setGInDate(e.target.value)} /></label>
                          <label>Gewicht (kg)<input inputMode="decimal" placeholder="z. B. 6,85" value={gInKg} onChange={(e) => setGInKg(e.target.value)} /></label>
                          <label>Größe (cm)<input inputMode="decimal" placeholder="z. B. 64,5" value={gInCm} onChange={(e) => setGInCm(e.target.value)} /></label>
                        </div>
                        {gErr && (gInKg || gInCm) && <p className="bt-hint small">{gErr}</p>}
                        <div className="bt-two bt-gap">
                          <button className="bt-act soft" onClick={() => setGAdd(false)}>Abbrechen</button>
                          <button className="bt-act" disabled={!!gErr} onClick={() => { saveGrowth(); }}>Speichern</button>
                        </div>
                      </div>
                    )}
                    {saved && <p className="bt-saved" role="status">✓ {saved}</p>}

                    {growthSorted.length > 0 && <button className="bt-textbtn" onClick={() => setGAll((o) => !o)}>Alle Messungen ({growthSorted.length}) {gAll ? "–" : "+"}</button>}
                    {gAll && (
                      <div className="bt-log">
                        {[...growthSorted].reverse().map((x) => (
                          <div className="bt-row" key={x.id}>
                            <span className="bt-rt">{dateDE(x.t)}</span>
                            <span className="bt-rw">{ageAt(x.t)} · {[x.g ? `${num(x.g / 1000, 2)} kg` : "", x.cm ? `${num(x.cm)} cm` : ""].filter(Boolean).join(" · ")}</span>
                            <button className="bt-del" onClick={() => setGrowth((s) => s.filter((i) => i.id !== x.id))} aria-label="Messung löschen">×</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </>
            )}

            {/* ======================= TO-DOS ======================= */}
            {now && tab === "todo" && (
              <>
                <div className="bt-inrow">
                  <input value={todoText} maxLength={60} placeholder="Was steht an?" onChange={(e) => setTodoText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addTodo(todoText); }} aria-label="Neues To-do" />
                  <button className="bt-act" disabled={!todoText.trim()} onClick={() => addTodo(todoText)} aria-label="To-do hinzufügen">+</button>
                </div>
                <div className="bt-links small">
                  <button onClick={() => setTodoOpts((o) => !o)} aria-expanded={todoOpts}>Für {WHO[todoWho]} · {todoDaily ? "täglich" : todoWhen === "heute" ? "heute" : "später"} {todoOpts ? "–" : "+"}</button>
                  {suggestions.length > 0 && <button onClick={() => setTodoIdeas((o) => !o)} aria-expanded={todoIdeas}>Ideen {todoIdeas ? "–" : "+"}</button>}
                </div>
                {todoOpts && (
                  <div className="bt-sheet">
                    <div className="bt-optgroup">
                      {[["papa", "Papa"], ["mama", "Mama"], ["beide", "Beide"]].map(([k, l]) => <button key={k} className={todoWho === k ? "on" : ""} onClick={() => setTodoWho(k)}>{l}</button>)}
                    </div>
                    <div className="bt-optgroup">
                      {[["heute", "Heute"], ["woche", "Später"], ["taeglich", "Täglich"]].map(([k, l]) => (
                        <button key={k} className={(k === "taeglich" ? todoDaily : !todoDaily && (k === "heute" ? todoWhen === "heute" : todoWhen !== "heute")) ? "on" : ""}
                          onClick={() => { if (k === "taeglich") setTodoDaily(true); else { setTodoDaily(false); setTodoWhen(k); } }}>{l}</button>
                      ))}
                    </div>
                  </div>
                )}
                {todoIdeas && (
                  <div className="bt-sugg">
                    {suggestions.map(([t, daily]) => <button key={t} onClick={() => addTodo(t, daily)}>+ {t}</button>)}
                  </div>
                )}
                {saved && <p className="bt-saved" role="status">✓ {saved}</p>}

                {[["heute", "Heute"], ["spaeter", "Später"]].map(([g, label]) => {
                  const items = openTodos.filter((x) => (g === "heute" ? x.daily || x.when === "heute" : !x.daily && x.when !== "heute"));
                  if (!items.length) return null;
                  return (
                    <div key={g}>
                      <div className="bt-grouphead">
                        <span className="bt-cap">{label}</span>
                        {g === "heute" && <button className="bt-textbtn" onClick={() => setTodoEdit((e) => !e)}>{todoEdit ? "Fertig" : "Bearbeiten"}</button>}
                      </div>
                      {items.map((x) => (
                        <div className="bt-todo" key={x.id}>
                          <button className="bt-check" onClick={() => toggleTodo(x.id)} aria-label={`${x.text} erledigen`} />
                          <span className="bt-tdtxt"><span className="bt-tdt">{x.text}</span>{x.daily && <em>täglich</em>}</span>
                          {todoEdit
                            ? <><button className={`bt-whobtn ${x.who}`} onClick={() => cycleWho(x.id)} title="Zuständig ändern">{WHO[x.who]}</button>
                                <button className="bt-del" onClick={() => setTodos((s) => s.filter((i) => i.id !== x.id))} aria-label="To-do löschen">×</button></>
                            : <span className={`bt-whodot ${x.who}`} title={WHO[x.who]}>{x.who === "beide" ? "P+M" : x.who === "papa" ? "P" : "M"}</span>}
                        </div>
                      ))}
                    </div>
                  );
                })}
                {openTodos.length === 0 && <p className="bt-empty">Nichts offen. Genießt die Pause!</p>}

                {doneTodos.length > 0 && (
                  <button className="bt-textbtn" onClick={() => setTodoDone((o) => !o)}>Erledigt ({doneTodos.length}) {todoDone ? "–" : "+"}</button>
                )}
                {todoDone && doneTodos.map((x) => (
                  <div className="bt-todo done" key={x.id}>
                    <button className="bt-check on" onClick={() => toggleTodo(x.id)} aria-label={`${x.text} wieder öffnen`}>✓</button>
                    <span className="bt-tdtxt"><span className="bt-tdt">{x.text}</span><em>{x.done.by === "papa" ? "Papa" : "Mama"} · {x.done.t >= at(now, 0, 0, 0) ? `${clock(x.done.t)} Uhr` : dateDE(x.done.t)}</em></span>
                  </div>
                ))}

                <div className="bt-split" aria-label="Wer hat diese Woche was übernommen">
                  <div className="papa" style={{ flex: Math.max(weekDone.papa, 0.3) }}>Papa {weekDone.papa}</div>
                  <div className="mama" style={{ flex: Math.max(weekDone.mama, 0.3) }}>Mama {weekDone.mama}</div>
                </div>
                <p className="bt-hint small center">Diese Woche erledigt – kein Wettbewerb, nur ein ehrlicher Blick.</p>
              </>
            )}

            {/* ======================= TIPPS ======================= */}
            {tab === "tipps" && (
              <>
                <p className="bt-intro">Passend für {babyName} mit {ageDat}.</p>
                <div className="bt-cats">
                  {CATS.map(([k, l]) => <button key={k} className={cat === k ? "on" : ""} onClick={() => setCat(k)}>{l}</button>)}
                  <button className={cat === "fav" ? "on" : ""} onClick={() => setCat("fav")}>♥ Gemerkt</button>
                </div>
                {tips.length === 0 && <p className="bt-empty">{cat === "fav" ? "Noch nichts gemerkt. Öffne einen Tipp und tippe auf das Herz." : "Für dieses Alter gibt es hier noch keine Tipps."}</p>}
                {tips.map((x) => (
                  <div className={"bt-tip" + (open === x.t ? " open" : "")} key={x.t}>
                    <button className="bt-tipmain" onClick={() => setOpen(open === x.t ? null : x.t)} aria-expanded={open === x.t}>
                      <strong>{x.t}{fav[x.t] && <span className="bt-favdot"> ♥</span>}</strong><em>{x.s}</em>
                    </button>
                    {open === x.t && (
                      <>
                        <p className="bt-tiptxt">{x.x}</p>
                        <button className="bt-textbtn" onClick={() => toggleFav(x.t)}>{fav[x.t] ? "♥ Gemerkt" : "♡ Merken"}</button>
                      </>
                    )}
                  </div>
                ))}
                <button className="bt-textbtn" onClick={() => setSafe((s) => !s)} aria-expanded={safe}>Sicher schlafen: die 5 Grundregeln {safe ? "–" : "+"}</button>
                {safe && <ul className="bt-safe">{SAFE.map((s) => <li key={s}>{s}</li>)}</ul>}
                <p className="bt-hint small center">Kein Schlaftraining, kein Schreienlassen – wir begleiten, statt zu trainieren.</p>
              </>
            )}

            {/* ======================= SOS ======================= */}
            {tab === "sos" && (
              <>
                <p className="bt-intro">Was ist gerade los?</p>
                <div className="bt-scen">
                  {SCENARIOS.map((s, i) => <button key={s.t} className={i === scen ? "on" : ""} onClick={() => { setScen(i); setStep(0); }}>{s.t}</button>)}
                </div>
                <div className={"bt-sos" + (SCENARIOS[scen].steps[step][0] === "Niemals schütteln" ? " stop" : "")}>
                  <span className="bt-cap">Schritt {step + 1} von {SCENARIOS[scen].steps.length}</span>
                  <h4>{SCENARIOS[scen].steps[step][0]}</h4>
                  <p>{SCENARIOS[scen].steps[step][1]}</p>
                </div>
                <div className="bt-two">
                  <button className="bt-act soft" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Zurück</button>
                  {step < SCENARIOS[scen].steps.length - 1
                    ? <button className="bt-act" onClick={() => setStep((s) => s + 1)}>Weiter</button>
                    : <button className="bt-act" onClick={() => setStep(0)}>Von vorn</button>}
                </div>
                <p className="bt-help">Fieber, Trinkschwäche oder ungewöhnliches Schreien: Kinderarztpraxis oder Hebamme anrufen. Nachts: <b>116 117</b>. Im Notfall: <b>112</b>.</p>
              </>
            )}

            {/* ======================= BABY (Profil, über den Namen oben) ======================= */}
            {now && tab === "baby" && (
              <>
                <button className="bt-textbtn back" onClick={() => go("schlaf")}>← Zurück</button>
                {cloud.enabled && (
                  <>
                    <span className="bt-cap">Gemeinsam tracken</span>
                    <BabytaktKonto cloud={cloud} syncState={syncState} by={by} invite={invite} fuerName={name} zugang={zugang} onCreate={startFamily} onJoin={joinFamily} onLeave={leaveCloud} />
                  </>
                )}
                <span className={"bt-cap" + (cloud.enabled ? " sp" : "")}>Eure Kinder</span>
                <div className="bt-kids">
                  {[kidSnap(), ...others].map((k) => (
                    <div className={"bt-kid" + (k.id === kidId ? " on" : "")} key={k.id}>
                      <button className="bt-kidmain" onClick={() => k.id !== kidId && switchKid(k.id)} disabled={k.id === kidId}>
                        {k.photo ? <img src={k.photo} alt="" /> : <span className="bt-kidini">{(k.baby || "?").slice(0, 1)}</span>}
                        <span><strong>{k.baby || "Ohne Namen"}</strong><em>{k.id === kidId ? "gerade ausgewählt" : "antippen zum Wechseln"}</em></span>
                      </button>
                      {others.length > 0 && <button className="bt-del" onClick={() => setKidConfirm(k.id)} aria-label="Kind entfernen">×</button>}
                    </div>
                  ))}
                  {kidConfirm && (
                    <div className="bt-sheet">
                      <p className="bt-hint">{([kidSnap(), ...others].find((k) => k.id === kidConfirm) || {}).baby || "Dieses Kind"} mit allen Einträgen und Momenten löschen?</p>
                      <div className="bt-two bt-gap">
                        <button className="bt-act soft" onClick={() => setKidConfirm(null)}>Abbrechen</button>
                        <button className="bt-act" onClick={() => removeKid(kidConfirm)}>Ja, löschen</button>
                      </div>
                    </div>
                  )}
                  <button className="bt-act soft bt-gap" onClick={addKid}>+ Weiteres Kind</button>
                </div>
                <span className="bt-cap sp">{babyName || "Euer Baby"}</span>
                <div className="bt-picrow">
                  <Avatar size={84} />
                  <div>
                    <label className="bt-act soft bt-picbtn">
                      {photo ? "Foto ändern" : "Foto hinzufügen"}
                      <input type="file" accept="image/*" onChange={onPhoto} />
                    </label>
                    {photo && <button className="bt-textbtn" onClick={() => setPhoto(null)}>Foto entfernen</button>}
                    <p className="bt-hint small">{cloud.member ? "Wird mit eurer Familie geteilt." : "Bleibt nur auf diesem Handy."}</p>
                  </div>
                </div>
                <div className="bt-form">
                  <label>Name<input value={baby} maxLength={20} onChange={(e) => setBaby(e.target.value)} /></label>
                  <label>Geburtstag<input type="date" value={birth} max={isoDate(now + 300 * DAY)} onChange={(e) => { setBirth(e.target.value); setTipAge(null); }} /></label>
                </div>
                <p className="bt-hint small">{!birthTs ? "Bitte tragt den Geburtstag ein." : unborn ? `${babyName} ist bald da. Passt das Datum nach der Geburt an.` : `${babyName} ist ${ageText} alt.`} Hinweise und Tipps passen sich automatisch an.</p>

                {!cloud.member && (
                  <>
                    <span className="bt-cap sp">Wer trägt ein?</span>
                    <div className="bt-optgroup">
                      {[["papa", "Papa"], ["mama", "Mama"]].map(([k, l]) => <button key={k} className={by === k ? "on" : ""} onClick={() => setBy(k)}>{l}</button>)}
                    </div>
                  </>
                )}

                <span className="bt-cap sp">Nachtmodus</span>
                <p className="bt-hint small">Dunkel, ruhig und nur das Nötigste – Schlaf, Trinken, Windel. Ihr entscheidet selbst: über den Mond oben ein- und über „Tag“ wieder ausschalten. Babytakt merkt sich eure Wahl.</p>

                <span className="bt-cap sp">Bericht für Hebamme & Kinderarzt</span>
                <pre className="bt-report">{report}</pre>
                <button className="bt-act soft" onClick={copyReport}>{copied ? "✓ Kopiert" : "Bericht kopieren"}</button>

                <span className="bt-cap sp">Eure Daten</span>
                <p className="bt-hint small">
                  {cloud.member
                    ? "Eure Einträge werden verschlüsselt übertragen, auf einem Server in Frankfurt gespeichert und mit eurer Familie geteilt. Eine Kopie liegt auf diesem Handy, damit ihr auch ohne Internet eintragen könnt. Wehen, Einschlafgeräusche und eure Einstellungen bleiben nur auf diesem Handy."
                    : probe ? "Das hier ist ein Muster zum Ausprobieren. Was ihr eintragt, ist nach dem Neuladen der Seite wieder weg."
                    : persist ? "Alles wird automatisch auf diesem Handy gespeichert – ohne Konto wird nichts übertragen." : "Speichern ist in diesem Browser gerade nicht möglich (z. B. im privaten Modus)."}
                  {isSample ? " Gerade seht ihr eine Beispielwoche." : ""}
                </p>
                {confirm ? (
                  <div className="bt-sheet">
                    <p className="bt-hint">{confirm === "leer"
                      ? <>Schlaf, Essen, Windeln, Abpumpen, Gesundheit und Wachstum von {babyName} sowie alle To-dos löschen? {cloud.member && <strong>{cloud.members.length > 1 ? "Das löscht sie für die ganze Familie, auch auf den anderen Handys. " : "Das löscht sie auch auf dem Server. "}</strong>}Das lässt sich nicht rückgängig machen. Momente, Erinnerungen und Profil bleiben.</>
                      : "Eure Einträge durch die Beispielwoche ersetzen?"}</p>
                    <div className="bt-two">
                      <button className="bt-act soft" onClick={() => setConfirm(null)}>Abbrechen</button>
                      <button className="bt-act" onClick={() => resetTo(confirm)}>{confirm !== "leer" ? "Ja, ersetzen" : cloud.member && cloud.members.length > 1 ? "Für alle löschen" : "Ja, löschen"}</button>
                    </div>
                  </div>
                ) : fullscreen ? (
                  <button className="bt-act soft bt-gap" onClick={isSample ? startOwn : () => setConfirm("leer")}>{isSample ? "Mit eurem Baby starten" : "Alle Einträge löschen"}</button>
                ) : probe ? (
                  <button className="bt-act soft bt-gap" onClick={() => setConfirm("beispiel")}>Beispielwoche neu laden</button>
                ) : (
                  <div className="bt-two">
                    <button className="bt-act" onClick={() => setConfirm("leer")}>Leer starten</button>
                    <button className="bt-act soft" onClick={() => setConfirm("beispiel")}>Beispielwoche</button>
                  </div>
                )}
                {saved && <p className="bt-saved" role="status">✓ {saved}</p>}

                <p className="bt-legal">
                  {!fullscreen && <>Muster von <a href="/muster/babytakt">Code nach Maß</a> · </>}Orientierungswerte, kein medizinischer Rat ·{" "}
                  <a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a>
                </p>
              </>
            )}
          </div>

          <nav className="bt-nav" aria-label="Bereiche">
            {NAV.map(([k, l, icon]) => (
              <button key={k} className={(MEHR_TABS.includes(tab) ? "mehr" : tab) === k ? "on" : ""} style={{ "--ic": THEMES[k].t, "--ib": THEMES[k].s }} onClick={() => go(k)} aria-current={tab === k ? "page" : undefined}>
                <span className="bt-navic"><Icon d={icon} /></span>
                <span>{l}</span>
              </button>
            ))}
          </nav>
        </>
      )}

      <style jsx global>{`
        .bt{--ink:#3A3346;--muted:#8A8296;--line:#EFEAF2;--lineSoft:#F5F1F7;width:100%;max-width:380px;margin:0 auto;background:#FFFDFC;border:8px solid #3A3346;border-radius:36px;overflow:hidden;box-shadow:0 30px 60px rgba(58,51,70,.18);font-family:var(--sans);color:var(--ink);display:flex;flex-direction:column;position:relative}
        .bt button{font-family:var(--sans);color:var(--ink)}
        .bt-top{background:linear-gradient(170deg,var(--s) 0%,#FFFDFC 100%);padding:16px 16px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;transition:background .3s}
        .bt-brand{min-width:0;display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:center}
        .bt-mark{grid-row:1/3;border-radius:10px}
        .bt-logo{display:block;font-family:var(--disp);font-size:20px;font-weight:700;letter-spacing:-0.02em;line-height:1.1;color:var(--ink)}
        .bt-by{display:block;font-size:12.5px;color:var(--t);font-weight:600;overflow-wrap:anywhere}
        .bt-topr{display:flex;align-items:center;gap:6px;flex-shrink:0;min-width:0}
        .bt .bt-moon{width:34px;height:34px;border-radius:50%;border:0;background:#fff;color:var(--t);display:grid;place-items:center;cursor:pointer;box-shadow:0 1px 4px rgba(58,51,70,.08)}
        .bt .bt-chip{border:0;background:#fff;color:var(--t);border-radius:999px;font-weight:600;font-size:12px;padding:8px 12px;cursor:pointer;max-width:150px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 1px 4px rgba(58,51,70,.08)}
        .bt-body{padding:8px 18px 22px;height:560px;overflow-y:auto}
        .bt-cap{display:block;font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--t);margin:0 0 8px}
        .bt-cap.sp{margin-top:22px}
        .bt-hint{font-size:13px;color:var(--muted);margin-top:10px;line-height:1.5}
        .bt-hint.small{font-size:12px;margin-top:8px}
        .bt-hint.center,.bt-intro{text-align:center}
        .bt-intro{font-size:14px;color:var(--muted);margin:6px 0 14px}
        .bt-empty{text-align:center;color:var(--muted);font-size:14px;padding:22px 0}

        .bt-hello{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:2px 0 12px}
        .bt-hello strong{display:block;font-family:var(--disp);font-size:21px;line-height:1.2}
        .bt-hello>div>span{display:block;font-size:13.5px;color:var(--muted);margin-top:2px}
        .bt .bt-hellopic{flex-shrink:0;border:0;background:none;padding:0;cursor:pointer;border-radius:50%}
        .bt-addpic{display:flex;align-items:center;justify-content:center;text-align:center;width:96px;height:96px;border-radius:50%;border:2px dashed var(--c);font-size:12px;font-weight:700;color:var(--t);background:#fff}
        .bt-ava{display:grid;place-items:center;flex-shrink:0;border-radius:50%;object-fit:cover;box-shadow:0 0 0 3px #fff,0 4px 12px rgba(58,51,70,.15)}
        .bt-ava.empty{background:var(--s);color:var(--t);font-family:var(--disp);font-weight:700;font-size:28px}
        .bt-chip .bt-ava{box-shadow:none;margin:-3px 6px -3px -6px;display:inline-block;vertical-align:middle}
        .bt .bt-chip{display:inline-flex;align-items:center}
        .bt-picrow{display:flex;align-items:center;gap:16px;margin-bottom:16px}
        .bt-picrow .bt-hint{margin-top:4px}
        .bt-picrow .bt-textbtn{margin:6px 0 0;padding:2px 0;font-size:12.5px}
        .bt .bt-picbtn{position:relative;overflow:hidden;width:auto;padding:11px 16px;font-size:14px}
        .bt-picbtn input{position:absolute;inset:0;opacity:0;cursor:pointer}
        .bt-stepbig{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
        .bt .bt-stepbig button{width:52px;height:52px;border-radius:50%;border:0;background:#fff;font-size:24px;font-weight:600;color:var(--t);cursor:pointer;box-shadow:inset 0 0 0 1.5px var(--c)}
        .bt-stepbig output{flex:1;text-align:center;font-family:var(--disp);font-size:30px;font-weight:600;font-variant-numeric:tabular-nums}
        .bt-nbottle{margin-top:10px}
        .bt.night .bt-stepbig button{background:#3A3249;color:#F1E1D3;box-shadow:none}
        .bt.night .bt-stepbig output{color:#FBE9DC}
        .bt.night .bt-presets button{background:#3A3249;color:#F1E1D3}
        .bt.night .bt-presets button.on{background:#F2C3A7;color:#3A2418}
        .bt-ntop .bt-ava{box-shadow:0 0 0 2px #3A3249}
        .bt-card{background:var(--s);border-radius:26px;padding:20px 18px 18px;text-align:center;margin-top:4px}
        .bt-lbl{display:block;font-size:13.5px;font-weight:600;color:var(--muted)}
        .bt-big{display:block;font-family:var(--disp);font-size:40px;font-weight:600;letter-spacing:-0.02em;line-height:1.15;margin:4px 0 14px;font-variant-numeric:tabular-nums;color:var(--ink)}
        .bt-sub{display:block;font-size:13px;color:var(--muted);margin-top:-8px}
        .bt .bt-act{width:100%;border:0;border-radius:18px;background:var(--c);color:var(--t);font-weight:700;font-size:15.5px;padding:15px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px}
        .bt .bt-act.soft{background:#fff;color:var(--t);box-shadow:inset 0 0 0 1.5px var(--c)}
        .bt .bt-act:disabled{opacity:.4;cursor:default}
        .bt .bt-act.big{padding:19px;font-size:17px;border-radius:20px}
        .bt-two,.bt-three{display:flex;gap:10px}
        .bt-two>*,.bt-three>*{flex:1;min-width:0}

        .bt-info{margin-top:14px;border-radius:22px;padding:14px 16px;background:#fff;border:1.5px solid var(--line)}
        .bt-info.ok{border-color:#CDEBDD}
        .bt-info.warn{border-color:#F6DDB2}
        .bt-info.alert{border-color:#F4C9CF}
        .bt-info strong{font-size:15px}
        .bt-info p{font-size:13.5px;line-height:1.5;margin-top:3px;color:var(--muted)}
        .bt .bt-tipline{width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;padding:10px 12px;border:0;border-radius:14px;background:var(--s);font-size:13.5px;font-weight:600;color:var(--t);cursor:pointer;text-align:left}
        .bt-tiptxt{font-size:14px;line-height:1.6;padding:10px 2px 4px;color:var(--ink)}

        .bt-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}
        .bt-kpis div{border-radius:18px;padding:12px 4px;text-align:center;background:#fff;border:1.5px solid var(--line)}
        .bt-kpis strong{display:block;font-family:var(--disp);font-size:16.5px}
        .bt-kpis span{display:block;font-size:11px;color:var(--muted);line-height:1.25;margin-top:2px}

        .bt-week{display:flex;gap:8px;align-items:flex-end;margin-top:18px;padding:0 2px}
        .bt-wk{flex:1;display:flex;flex-direction:column;align-items:center}
        .bt-wb{height:70px;width:100%;display:flex;flex-direction:column;justify-content:flex-end}
        .bt-wb div:first-child{border-radius:8px 8px 0 0}
        .bt-wb div:last-child{border-radius:0 0 6px 6px}
        .bt-wb .night{background:var(--c)}
        .bt-wb .day{background:var(--s)}
        .bt-wk:not(.today) .bt-wb{opacity:.7}
        .bt-wl{font-size:11px;font-weight:600;color:var(--muted);margin-top:5px}
        .bt-wk.today .bt-wl{color:var(--t)}

        .bt-links{display:flex;justify-content:center;gap:8px;margin-top:18px;flex-wrap:wrap}
        .bt .bt-links button{border:0;background:var(--s);color:var(--t);border-radius:999px;font-weight:600;font-size:13px;padding:9px 14px;cursor:pointer}
        .bt-links.small{margin-top:10px;justify-content:flex-start}
        .bt .bt-links.small button{font-size:12.5px;padding:7px 12px}
        .bt .bt-textbtn{display:block;margin:14px auto 0;background:none;border:0;color:var(--t);font-weight:600;font-size:13.5px;cursor:pointer;padding:6px}
        .bt .bt-textbtn.back{margin:4px 0 10px;padding:6px 0}
        .bt-log{margin-top:10px}
        .bt-row{display:flex;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid var(--lineSoft);font-size:14px}
        .bt-rt{flex:0 0 auto;font-weight:700;font-variant-numeric:tabular-nums;min-width:46px}
        .bt-rw{flex:1;min-width:0;color:var(--muted);font-size:13px}
        .bt-who{flex-shrink:0;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-size:10.5px;font-weight:700}
        .bt-who.papa,.bt-whodot.papa{background:#DCE6F7;color:#3D5A88}
        .bt-who.mama,.bt-whodot.mama{background:#F8DDE6;color:#8E4560}
        .bt-whodot.beide{background:#EDE4F6;color:#6A4F94}
        .bt .bt-del{flex-shrink:0;width:26px;height:26px;border-radius:50%;border:0;background:var(--lineSoft);color:var(--muted);font-size:15px;line-height:1;cursor:pointer}
        .bt-dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:1px}
        .bt-dot.L,.bt-dot.R{background:#F5B39C}
        .bt-dot.F{background:#9AA6E6}
        .bt-dot.B{background:#F7C58F}
        .bt-dot.W{background:#C9C2D3}
        .bt-dot.pump{background:#C3A9E6}
        .bt-dot.fever,.bt-dot.med,.bt-dot.vax{background:#7FC1C7}
        .bt-add{background:var(--s);border-radius:18px;padding:12px;margin:10px 0;display:grid;grid-template-columns:1fr 1fr;gap:8px}
        .bt-add label,.bt-form label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--muted)}
        .bt-add input,.bt-form input,.bt-inrow input{font:500 15px var(--sans);color:var(--ink);border:1.5px solid var(--line);border-radius:14px;padding:11px 12px;background:#fff;width:100%}
        .bt-add .bt-act{grid-column:1/-1}
        .bt-item{display:flex;gap:11px;align-items:flex-start;padding:10px 2px;border-bottom:1px solid var(--lineSoft);cursor:pointer}
        .bt-item input{width:19px;height:19px;accent-color:var(--c);margin:2px 0 0;flex-shrink:0}
        .bt-item strong{display:block;font-size:14.5px;line-height:1.3}
        .bt-item em{display:block;font-style:normal;font-size:12.5px;color:var(--muted)}
        .bt-item.done strong{text-decoration:line-through;color:var(--muted)}
        .bt-yay{margin-top:12px;text-align:center;font-weight:600;color:var(--t)}

        .bt-tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
        .bt .bt-tiles button{border:1.5px solid var(--line);background:#fff;border-radius:22px;padding:16px 8px;display:flex;flex-direction:column;align-items:center;gap:6px;font-weight:700;font-size:14.5px;color:var(--t);cursor:pointer}
        .bt .bt-tiles button.on{background:var(--s);border-color:var(--c)}
        .bt-sheet{margin-top:12px;background:var(--s);border-radius:22px;padding:14px}
        .bt-presets,.bt-foods{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
        .bt .bt-presets button,.bt .bt-foods button{flex:1 1 0;min-width:0;border:0;background:#fff;border-radius:12px;font-weight:600;font-size:13px;padding:10px 4px;cursor:pointer}
        .bt .bt-foods button{flex-basis:30%}
        .bt .bt-presets button.on,.bt .bt-foods button.on{background:var(--c);color:var(--t)}
        .bt-foods small{font-size:10px;font-weight:700;color:var(--t)}
        .bt-saved{margin-top:12px;background:#EEF8F3;border-radius:14px;padding:10px 12px;font-size:13px;color:#2F6B55}

        .bt-inrow{display:flex;gap:8px;margin-top:6px}
        .bt-inrow input{flex:1;min-width:0}
        .bt .bt-inrow .bt-act{width:50px;flex:0 0 50px;font-size:24px;padding:0;line-height:1}
        .bt-optgroup{display:flex;background:#fff;border-radius:14px;padding:3px;gap:3px}
        .bt-sheet .bt-optgroup+.bt-optgroup{margin-top:8px}
        .bt .bt-optgroup button{flex:1;border:0;background:none;border-radius:11px;font-weight:600;font-size:13px;padding:9px 0;cursor:pointer;color:var(--muted)}
        .bt .bt-optgroup button.on{background:var(--c);color:var(--t)}
        .bt-sugg{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
        .bt .bt-sugg button{border:0;background:var(--s);border-radius:999px;font-weight:600;font-size:12.5px;color:var(--t);padding:7px 11px;cursor:pointer}
        .bt-grouphead{display:flex;justify-content:space-between;align-items:center;margin-top:20px}
        .bt-grouphead .bt-cap{margin:0}
        .bt-grouphead .bt-textbtn{margin:0;padding:0;font-size:12.5px}
        .bt-todo{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--lineSoft)}
        .bt .bt-check{flex-shrink:0;width:26px;height:26px;border-radius:50%;border:2px solid var(--c);background:#fff;cursor:pointer;color:var(--t);font-weight:700;font-size:13px;line-height:1}
        .bt .bt-check.on{background:var(--c)}
        .bt-tdtxt{flex:1;min-width:0;font-size:15px;line-height:1.3}
        .bt-tdtxt em{display:block;font-style:normal;font-size:11.5px;color:var(--muted)}
        .bt-todo.done .bt-tdt{color:var(--muted);text-decoration:line-through}
        .bt-whodot{flex-shrink:0;border-radius:999px;font-size:10.5px;font-weight:700;padding:3px 7px}
        .bt .bt-whobtn{flex-shrink:0;border:0;border-radius:999px;font-weight:700;font-size:11px;padding:5px 10px;cursor:pointer}
        .bt .bt-whobtn.papa{background:#DCE6F7;color:#3D5A88}
        .bt .bt-whobtn.mama{background:#F8DDE6;color:#8E4560}
        .bt .bt-whobtn.beide{background:#EDE4F6;color:#6A4F94}
        .bt-split{display:flex;gap:4px;border-radius:14px;overflow:hidden;margin-top:24px}
        .bt-split div{padding:9px 12px;font-size:12.5px;font-weight:700;white-space:nowrap;min-width:max-content}
        .bt-split .papa{background:#DCE6F7;color:#3D5A88}
        .bt-split .mama{background:#F8DDE6;color:#8E4560;text-align:right}

        .bt-cats{display:flex;gap:6px;overflow-x:auto;margin:0 -18px 8px;padding:0 18px 4px;scrollbar-width:none}
        .bt-cats::-webkit-scrollbar{display:none}
        .bt .bt-cats button{flex-shrink:0;border:0;background:var(--lineSoft);border-radius:999px;font-weight:600;font-size:13px;padding:8px 13px;cursor:pointer;color:var(--muted)}
        .bt .bt-cats button.on{background:var(--c);color:var(--t)}
        .bt-tip{border-radius:20px;margin-top:8px;background:#fff;border:1.5px solid var(--line);padding:0 14px}
        .bt-tip.open{background:var(--s);border-color:var(--s)}
        .bt .bt-tipmain{display:block;width:100%;text-align:left;background:none;border:0;padding:13px 0;cursor:pointer}
        .bt-tipmain strong{display:block;font-size:15px;line-height:1.3}
        .bt-tipmain em{display:block;font-style:normal;font-size:12.5px;color:var(--muted);margin-top:2px}
        .bt-favdot{color:#E58AA8}
        .bt-tip .bt-tiptxt{padding:0 0 4px}
        .bt-tip .bt-textbtn{margin:4px 0 10px;padding:4px 0}
        .bt-safe{list-style:none;margin:6px 0 0;padding:0}
        .bt-safe li{position:relative;padding:8px 0 8px 24px;font-size:14px;border-bottom:1px solid var(--lineSoft)}
        .bt-safe li::before{content:"✓";position:absolute;left:2px;color:var(--t);font-weight:700}

        .bt-scen{display:flex;flex-direction:column;gap:8px}
        .bt .bt-scen button{border:1.5px solid var(--line);background:#fff;border-radius:18px;font-weight:600;font-size:15px;padding:14px 16px;cursor:pointer;text-align:left}
        .bt .bt-scen button.on{background:var(--s);border-color:var(--c);color:var(--t)}
        .bt-sos{background:var(--s);border-radius:24px;padding:18px;margin:14px 0 12px;min-height:170px}
        .bt-sos.stop{background:#FDEEF0}
        .bt-sos h4{font-family:var(--disp);font-size:21px;font-weight:600;margin:0;letter-spacing:-0.01em}
        .bt-sos p{margin-top:8px;font-size:15px;line-height:1.55}
        .bt-help{margin-top:16px;font-size:12.5px;line-height:1.5;color:var(--muted);text-align:center}
        .bt-help b{color:var(--ink)}

        .bt-form{display:grid;grid-template-columns:1fr 1fr;gap:8px}
        .bt-report{white-space:pre-wrap;font:12.5px/1.5 var(--sans);background:var(--s);border-radius:18px;padding:12px;margin:0 0 10px;color:var(--ink)}
        .bt-sample{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--s);border-radius:18px;padding:10px 12px;margin:2px 0 14px}
        .bt-sample p{font-size:13px;line-height:1.4;color:var(--ink);margin:0}
        .bt .bt-sample .bt-act{width:auto;flex-shrink:0;padding:10px 14px;font-size:13px}
        .bt-legal{margin-top:18px;font-size:11px;line-height:1.5;color:var(--muted);text-align:center}
        .bt-legal a{color:var(--muted);text-decoration:underline;text-underline-offset:2px}

        .bt-segtop{margin-top:4px}
        .bt-seg{display:flex;gap:3px;background:var(--s);border-radius:16px;padding:4px}
        .bt .bt-seg button{flex:1;border:0;background:none;border-radius:12px;font-weight:600;font-size:13px;padding:9px 0;cursor:pointer;color:var(--muted)}
        .bt .bt-seg button.on{background:#fff;color:var(--t);box-shadow:0 1px 3px rgba(58,51,70,.08)}
        .bt-range{display:flex;gap:6px;margin-top:12px}
        .bt .bt-range button{flex:1;border:1.5px solid var(--line);background:#fff;border-radius:999px;font-weight:600;font-size:12.5px;padding:8px 2px;cursor:pointer;color:var(--muted);white-space:nowrap}
        .bt .bt-range button.on{background:var(--c);border-color:var(--c);color:var(--t)}
        .bt-gap{margin-top:14px}
        .bt-sum{display:flex;gap:12px;align-items:flex-start;border-radius:20px;padding:14px;margin-top:10px}
        .bt-sum strong{display:block;font-size:15.5px;margin-bottom:3px}
        .bt-sum p{font-size:13px;line-height:1.5;color:var(--ink)}
        .bt-sum p b{font-weight:600;color:var(--muted)}
        .bt-sumic{flex-shrink:0;width:42px;height:42px;border-radius:50%;display:grid;place-items:center}
        .bt-sum.feed{background:#FFF3EE}.bt-sum.feed .bt-sumic{background:#F8C6B4;color:#8A4430}
        .bt-sum.diaper{background:#FFF7EC}.bt-sum.diaper .bt-sumic{background:#F9D3A6;color:#86531C}
        .bt-sum.sleep{background:#F1F3FD}.bt-sum.sleep .bt-sumic{background:#B9C1F0;color:#3B4380}
        .bt-sum.pump{background:#F7F2FC}.bt-sum.pump .bt-sumic{background:#D5C6EE;color:#5E4687}
        .bt-sum.health{background:#EEF8F9}.bt-sum.health .bt-sumic{background:#B5DDE0;color:#24606A}
        .bt-datenav{display:flex;align-items:center;gap:10px;margin-top:14px}
        .bt .bt-datenav button{width:36px;height:36px;border-radius:50%;border:0;background:var(--s);color:var(--t);font-size:17px;cursor:pointer}
        .bt .bt-datenav button:disabled{opacity:.35;cursor:default}
        .bt-datenav strong{flex:1;text-align:center;font-size:15px}
        .bt .bt-datenav .bt-today{width:auto;border-radius:999px;padding:0 12px;font-size:12.5px;font-weight:700}
        .bt-legend2{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 14px;margin:12px 0 6px;font-size:11.5px;color:var(--muted)}
        .bt-legend2 i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}
        .bt-legend2 i.s,.bt-wv-col i.s{background:#C9D0F4}
        .bt-legend2 i.f,.bt-wv-col i.f{background:#F4AE96}
        .bt-legend2 i.w,.bt-wv-col i.w{background:#EFC07E}
        .bt-legend2 i.p,.bt-wv-col i.p{background:#C3A9E6}
        .bt-legend2 i.h,.bt-wv-col i.h{background:#7FC1C7}
        .bt-tl{position:relative;margin-top:8px}
        .bt-tl-axis{position:absolute;left:0;top:0;bottom:0;width:40px}
        .bt-tl-axis span{position:absolute;left:0;transform:translateY(-50%);font-size:10.5px;color:var(--muted);font-variant-numeric:tabular-nums}
        .bt-tl-lanes{position:absolute;left:44px;right:0;top:0;bottom:0}
        .bt-tl-line{position:absolute;left:0;right:0;height:1px;background:var(--lineSoft)}
        .bt-tl-sleep{position:absolute;left:0;width:38%;border-radius:10px;background:#E3E7FB;border:1.5px solid #C9D0F4;overflow:hidden;display:flex;align-items:center;padding:0 7px}
        .bt-tl-sleep.run{border-style:dashed}
        .bt-tl-sleep span{font-size:10.5px;font-weight:600;color:#3B4380;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .bt-tl-pill{position:absolute;height:20px;border-radius:999px;font-size:10.5px;font-weight:600;display:flex;align-items:center;padding:0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .bt-tl-pill.feed{left:40%;width:34%;background:#FFE7DE;color:#8A4430;border:1.5px solid #F4AE96}
        .bt-tl-pill.diaper{left:76%;width:24%;background:#FFF1DC;color:#86531C;border:1.5px solid #EFC07E}
        .bt-tl-pill.pump{background:#F1E9FB;color:#5E4687;border-color:#C3A9E6}
        .bt-tl-pill.health{background:#E3F3F5;color:#24606A;border-color:#7FC1C7}
        .bt-tl-now{position:absolute;left:-6px;right:0;height:2px;background:#E58AA8;border-radius:2px}
        .bt-tl-now span{position:absolute;left:-40px;top:-7px;width:38px;text-align:right;font-size:10px;font-weight:700;color:#C25B7E;background:#FFFDFC;line-height:16px}
        .bt-wv{margin-top:6px}
        .bt-wv-head,.bt-wv-grid{display:grid;grid-template-columns:28px repeat(7,1fr);gap:4px}
        .bt .bt-wv-head button{border:0;background:none;cursor:pointer;font-family:var(--sans);text-align:center;font-size:11px;font-weight:600;color:var(--muted);line-height:1.2;border-radius:10px;padding:4px 0}
        .bt .bt-wv-head button b{display:block;font-size:13px;color:var(--ink)}
        .bt .bt-wv-head button.today{background:var(--s);color:var(--t)}
        .bt .bt-wv-head button:hover{background:var(--s)}
        .bt-wv-col{cursor:pointer}
        .bt-wv-head span{text-align:center;font-size:11px;font-weight:600;color:var(--muted);line-height:1.2;border-radius:10px;padding:4px 0}
        .bt-wv-head span b{display:block;font-size:13px;color:var(--ink)}
        .bt-wv-head span.today{background:var(--s);color:var(--t)}
        .bt-wv-grid{position:relative;margin-top:6px}
        .bt-wv-axis{position:relative}
        .bt-wv-axis span{position:absolute;left:0;transform:translateY(-50%);font-size:10px;color:var(--muted)}
        .bt-wv-col{position:relative;background:#FBF9FC;border-radius:8px}
        .bt-wv-col.today{background:var(--s)}
        .bt-wv-col i{position:absolute;display:block}
        .bt-wv-col i.s{left:0;right:0;border-radius:6px}
        .bt-wv-col i.f{left:2px;width:55%;height:3px;border-radius:2px}
        .bt-wv-col i.w{right:2px;width:35%;height:3px;border-radius:2px}
        .bt-wv-col i.p{left:2px;width:55%;height:3px;border-radius:2px}
        .bt-wv-col i.h{right:2px;width:35%;height:3px;border-radius:2px}
        .bt-dot.S{background:#C9D0F4}
        .bt-growcards{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
        .bt-growcards div{background:var(--s);border-radius:20px;padding:14px}
        .bt-growcards span{display:block;font-size:12px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--t)}
        .bt-growcards strong{display:block;font-family:var(--disp);font-size:24px;margin-top:4px}
        .bt-growcards em{display:block;font-style:normal;font-size:11.5px;color:var(--muted);margin-top:2px}
        .bt-chart{width:100%;height:auto;margin-top:10px;display:block}
        .bt-chart .grid{stroke:var(--lineSoft);stroke-width:1}
        .bt-chart text{font:10.5px var(--sans);fill:var(--muted)}
        .bt-chart .line{fill:none;stroke:var(--t);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;opacity:.75}
        .bt-chart .dot{fill:#fff;stroke:var(--t);stroke-width:2}
        .bt-chart .dot.last{fill:var(--c)}
        .bt-form3{display:grid;grid-template-columns:1fr 1fr;gap:8px}
        .bt-form3 label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--muted)}
        .bt-form3 label:first-child{grid-column:1/-1}
        .bt-form3 label.half{grid-column:auto}
        .bt-form3 label.bt-full{grid-column:1/-1}
        .bt .bt-tiles button.wide{grid-column:1/-1;flex-direction:row;justify-content:center;padding:13px 8px}
        .bt-tiles.three{grid-template-columns:repeat(3,1fr)}
        .bt .bt-tiles.three button{font-size:13px;padding:16px 4px}
        .bt-sub.bt-lastmed{margin-top:6px;overflow-wrap:anywhere}
        .bt-dayvax{background:#EEF8F9;color:#24606A;border-radius:12px;padding:8px 12px;margin:8px 0;font-size:12.5px;font-weight:600}
        .bt-sum>div{min-width:0;overflow-wrap:anywhere}
        .bt-row{flex-wrap:wrap}
        .bt-edit{flex-basis:100%;margin:10px 0 4px}
        .bt .bt-textbtn.bt-runedit{margin:8px auto 0;padding:4px;font-size:12.5px}
        .bt .bt-edbtn{flex-shrink:0;width:26px;height:26px;border-radius:50%;border:0;background:var(--s);color:var(--t);display:grid;place-items:center;cursor:pointer}
        .bt .bt-edbtn.on{background:var(--c)}
        .bt-stepbig.small{margin:12px 0 0}
        .bt-stepbig.small button{width:42px;height:42px;font-size:20px}
        .bt-stepbig.small output{font-size:22px}
        .bt-form3 input{font:500 15px var(--sans);color:var(--ink);border:1.5px solid var(--line);border-radius:14px;padding:11px 12px;background:#fff;width:100%;min-width:0}
        .bt-src{display:block;font-size:11.5px;color:var(--muted);margin-top:2px}
        .bt .bt-sndrow{width:100%;display:flex;align-items:center;gap:10px;margin-top:10px;border:1.5px solid var(--line);background:#fff;border-radius:18px;padding:11px 14px;cursor:pointer;text-align:left}
        .bt .bt-sndrow span{width:28px;height:28px;border-radius:50%;background:var(--s);color:var(--t);display:grid;place-items:center;font-size:14px}
        .bt .bt-sndrow b{flex:1;font-size:14px;font-weight:600;color:var(--t)}
        .bt .bt-sndrow i{font-style:normal;color:var(--muted)}
        .bt .bt-sndrow.on{background:var(--s);border-color:var(--c)}
        .bt-subhead{display:flex;align-items:center;gap:10px;margin:4px 0 12px}
        .bt .bt-subhead button{width:36px;height:36px;border-radius:50%;border:0;background:var(--s);color:var(--t);font-size:17px;cursor:pointer}
        .bt-subhead strong{font-family:var(--disp);font-size:19px}
        .bt-hub{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .bt .bt-hubtile{display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;border:0;background:var(--hs);border-radius:22px;padding:14px;cursor:pointer;min-height:118px}
        .bt-hubic{width:40px;height:40px;border-radius:50%;background:var(--hc);color:var(--ht);display:grid;place-items:center;margin-bottom:6px}
        .bt-hubtile strong{font-size:14.5px;color:var(--ht)}
        .bt-hubtile em{font-style:normal;font-size:11.5px;color:var(--muted);line-height:1.35}
        .bt-banner{display:flex;align-items:center;gap:10px;background:#FFFAEA;border:1.5px solid #F4DFA0;border-radius:18px;padding:10px 12px;margin:6px 0 8px}
        .bt-banner.nap{background:#F1F3FD;border-color:#B9C1F0}
        .bt-bell{flex-shrink:0;width:32px;height:32px;border-radius:50%;background:#F4DFA0;color:#765811;display:grid;place-items:center}
        .bt-banner.nap .bt-bell{background:#B9C1F0;color:#3B4380}
        .bt-banner div{flex:1;min-width:0}
        .bt-banner strong{display:block;font-size:14px}
        .bt-banner em{display:block;font-style:normal;font-size:11.5px;color:var(--muted)}
        .bt .bt-banner button{flex-shrink:0;border:0;background:#fff;border-radius:999px;font-weight:600;font-size:12px;padding:7px 10px;cursor:pointer;color:var(--muted)}
        .bt .bt-banner button.ok{background:#3A3346;color:#fff}
        .bt.night .bt-banner{background:#2A2436;border-color:#3A3249;color:#F1E1D3}
        .bt.night .bt-banner strong{color:#F1E1D3}
        .bt.night .bt-banner button{background:#3A3249;color:#F1E1D3}
        .bt.night .bt-banner button.ok{background:#F2C3A7;color:#3A2418}
        .bt-switchrow{display:flex;gap:12px;align-items:center;background:var(--s);border-radius:18px;padding:14px;cursor:pointer}
        .bt-switchrow span{flex:1}
        .bt-switchrow strong{display:block;font-size:14.5px}
        .bt-switchrow em{display:block;font-style:normal;font-size:12px;color:var(--muted);margin-top:2px}
        .bt-switch{appearance:none;-webkit-appearance:none;flex-shrink:0;width:46px;height:28px;border-radius:999px;background:#E2DCE8;position:relative;cursor:pointer;transition:background .2s;margin:0}
        .bt-switch::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.15);transition:left .2s}
        .bt-switch:checked{background:var(--t)}
        .bt-switch:checked::after{left:21px}
        .bt-remrow{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--lineSoft)}
        .bt-remtxt{flex:1;min-width:0;font-size:14.5px}
        .bt-remtxt.off{color:var(--muted)}
        .bt-remrow input[type=time],.bt-remadd input{font:600 14px var(--sans);color:var(--ink);border:1.5px solid var(--line);border-radius:12px;padding:7px 8px;background:#fff}
        .bt-remadd{display:flex;gap:8px}
        .bt-remadd input:first-child{flex:1;min-width:0;font-weight:500}
        .bt.full .bt-remrow input,.bt.full .bt-remadd input{font-size:16px}
        .bt-kids{display:flex;flex-direction:column;gap:8px;margin-bottom:6px}
        .bt-kid{display:flex;align-items:center;gap:8px;border:1.5px solid var(--line);border-radius:18px;padding:8px 10px;background:#fff}
        .bt-kid.on{border-color:var(--c);background:var(--s)}
        .bt .bt-kidmain{flex:1;display:flex;align-items:center;gap:10px;border:0;background:none;cursor:pointer;text-align:left;padding:0}
        .bt .bt-kidmain:disabled{cursor:default;opacity:1}
        .bt-kidmain img,.bt-kidini{width:40px;height:40px;border-radius:50%;object-fit:cover;flex-shrink:0}
        .bt-kidini{display:grid;place-items:center;background:var(--c);color:var(--t);font-family:var(--disp);font-weight:700;font-size:18px}
        .bt-kidmain strong{display:block;font-size:14.5px}
        .bt-kidmain em{display:block;font-style:normal;font-size:11.5px;color:var(--muted)}
        .bt-nav{display:flex;border-top:1px solid var(--line);background:#FFFDFC;padding:8px 6px 10px}
        .bt .bt-nav button{flex:1;min-width:0;background:none;border:0;display:flex;flex-direction:column;align-items:center;gap:3px;padding:2px 0;cursor:pointer;color:#A69FB0;font-size:10.5px;font-weight:600;white-space:nowrap}
        .bt-navic{display:grid;place-items:center;width:42px;height:30px;border-radius:999px;transition:background .2s}
        .bt .bt-nav button.on{color:var(--ic)}
        .bt-nav button.on .bt-navic{background:var(--ib)}

        /* ---------- Nachtmodus: dunkel, warm, nur das Nötigste ---------- */
        .bt.night{background:#1D1928;border-color:#1D1928}
        .bt-night{display:flex;flex-direction:column;flex:1;min-height:0;color:#F1E1D3}
        .bt-ntop{display:flex;align-items:center;gap:10px;padding:16px 16px 10px}
        .bt-ntop svg{opacity:.85}
        .bt-ntitle{flex:1;min-width:0}
        .bt-ntitle strong{display:block;font-family:var(--disp);font-size:18px}
        .bt-ntitle span{display:block;font-size:12.5px;color:#B5A6A0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .bt .bt-nday{border:0;background:#2C2539;color:#F1E1D3;border-radius:999px;font-weight:600;font-size:13px;padding:8px 12px;display:flex;align-items:center;gap:6px;cursor:pointer}
        .bt-nbody{padding:4px 16px 20px;height:640px;overflow-y:auto}
        .bt-ncard{background:#2A2436;border-radius:26px;padding:16px;margin-top:12px;text-align:center}
        .bt-ncard .bt-two+.bt-act{margin-top:10px}
        .bt-nlbl{display:block;font-size:14px;color:#C9B8AE;margin-bottom:12px}
        .bt-nbig{display:block;font-family:var(--disp);font-size:44px;font-weight:600;line-height:1.1;margin:-4px 0 14px;font-variant-numeric:tabular-nums;color:#FBE9DC}
        .bt.night .bt-act{background:#F2C3A7;color:#3A2418}
        .bt.night .bt-act.soft{background:#3A3249;color:#F1E1D3;box-shadow:none}
        .bt.night .bt-saved{background:#24372F;color:#BFE3D1}
        .bt .bt-nsos{display:block;width:100%;margin-top:16px;background:none;border:0;color:#C9B8AE;font-size:14px;font-weight:600;padding:10px;cursor:pointer}

        .bt-splash{position:fixed;inset:0;z-index:100;display:grid;place-items:center;color:#3A3346;cursor:pointer;
          background:linear-gradient(150deg,#FFE0CF 0%,#FBCFDD 50%,#D6DBF7 100%);background-size:160% 160%;
          animation:bt-sky 1.9s ease-out both;transition:opacity .45s ease}
        .bt-splash.out{opacity:0;pointer-events:none}
        .bt-splash-in{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;padding-bottom:6vh}
        .bt-splash-logo{border-radius:26px;box-shadow:0 18px 40px rgba(120,90,130,.25);animation:bt-pop .7s cubic-bezier(.2,1.4,.4,1) both,bt-beat .5s ease-in-out .85s 1}
        .bt-splash-ring{position:absolute;top:52px;left:50%;width:104px;height:104px;margin:-52px 0 0 -52px;border-radius:30px;border:2px solid rgba(255,255,255,.9);animation:bt-ring 1.1s ease-out .55s both}
        .bt-splash-name{margin-top:22px;font-family:var(--disp);font-size:36px;font-weight:700;letter-spacing:-0.02em;line-height:1.1;animation:bt-up .55s ease-out .3s both}
        .bt-splash-by{margin-top:12px;min-height:34px;padding:6px 16px;border-radius:999px;background:rgba(255,255,255,.7);font-size:17px;font-weight:700;letter-spacing:.01em;color:#6A4F94;animation:bt-up .55s ease-out .5s both}
        .bt-splash-by.none{background:none}
        @keyframes bt-sky{from{background-position:0% 0%}to{background-position:100% 100%}}
        @keyframes bt-pop{0%{opacity:0;transform:scale(.5) rotate(-12deg)}100%{opacity:1;transform:none}}
        @keyframes bt-beat{0%,100%{transform:scale(1)}35%{transform:scale(1.08)}65%{transform:scale(.98)}}
        @keyframes bt-ring{0%{opacity:0;transform:scale(1)}20%{opacity:.9}100%{opacity:0;transform:scale(1.9)}}
        @keyframes bt-up{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
        @media (prefers-reduced-motion:reduce){.bt-splash,.bt-splash *{animation:none!important}}

        /* ---------- Schlafen: Zahl springt beim Wechsel, Zzz über dem Babyfoto ---------- */
        .bt-swap{animation:btSwap .5s cubic-bezier(.3,1.5,.5,1)}
        .bt .bt-hellopic{position:relative}
        .bt-hellopic.asleep .bt-ava,.bt-hellopic.asleep .bt-addpic{animation:btBreath 4.2s ease-in-out infinite}
        .bt-zzz{position:absolute;right:4px;top:22px;width:44px;height:44px;pointer-events:none}
        .bt-zzz i{position:absolute;bottom:0;left:2px;font:800 15px var(--disp,var(--sans));font-style:normal;line-height:1;color:#4C54B6;opacity:0;text-shadow:0 0 3px #fff,0 0 6px #fff,0 2px 6px rgba(40,40,90,.3);animation:btZzz 3.6s ease-in-out infinite}
        .bt-zzz i:nth-child(2){animation-delay:1.2s;font-size:19px}
        .bt-zzz i:nth-child(3){animation-delay:2.4s;font-size:24px}
        @keyframes btSwap{0%{opacity:0;transform:scale(.85)}100%{opacity:1;transform:none}}
        @keyframes btZzz{0%{opacity:0;transform:translate(0,0) scale(.6)}20%{opacity:1}100%{opacity:0;transform:translate(14px,-38px) scale(1.1) rotate(-8deg)}}
        @keyframes btBreath{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}
        @media (prefers-reduced-motion:reduce){.bt-swap,.bt-hellopic.asleep .bt-ava,.bt-hellopic.asleep .bt-addpic{animation:none!important}.bt-zzz{display:none}}

        /* Eigenständige App-Ansicht (/babytakt): füllt den Bildschirm wie eine echte App */
        .bt.full{max-width:none;height:100vh;height:100dvh;border:0;border-radius:0;box-shadow:none}
        .bt.full .bt-top,.bt.full .bt-ntop{padding-top:calc(14px + env(safe-area-inset-top));padding-left:calc(16px + env(safe-area-inset-left));padding-right:calc(16px + env(safe-area-inset-right))}
        .bt.full .bt-body,.bt.full .bt-nbody{flex:1;height:auto;min-height:0;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
        .bt.full .bt-nbody{padding-bottom:calc(20px + env(safe-area-inset-bottom))}
        .bt.full .bt-nav{padding-bottom:calc(10px + env(safe-area-inset-bottom))}
        .bt.full input,.bt.full select{font-size:16px}
        @media (min-width:600px){
          .bt.full{max-width:430px;height:calc(100dvh - 48px);margin:24px auto;border-radius:28px;box-shadow:0 24px 60px rgba(58,51,70,.15);border:1px solid var(--line)}
        }
      `}</style>
    </div>
  );
}
