import BabytaktLogo from "../components/BabytaktLogo";
import { ANGEBOT as A, ENTWURF, WA_AENDERN, WA_JA } from "./angebot";
import { Hoerprobe, Kaufleiste } from "./Extras";
import css from "./seite.module.css";

const beschreibung = "Schlaf, Trinken und Windeln im Blick, auf beiden Handys. Die App fürs erste Jahr mit Baby.";
const bild = { url: "/babytakt-teilen.jpg", width: 1200, height: 630, alt: "Babytakt" };
export const metadata = {
  title: `Babytakt mit ${A.name}`,
  description: beschreibung,
  robots: { index: !ENTWURF, follow: !ENTWURF },
  icons: { icon: "/babytakt-icon.svg", apple: "/babytakt-180.png" },
  openGraph: { title: `Babytakt mit ${A.name}`, description: beschreibung, siteName: "Babytakt", type: "website", locale: "de_DE", images: [bild] },
  twitter: { card: "summary_large_image", title: `Babytakt mit ${A.name}`, description: beschreibung, images: [bild.url] },
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#1D1928" };

const DRIN = [
  ["Nachtmodus", "Dunkel und nur mit dem Nötigsten."],
  ["To-dos für beide", "Wer macht was, und was ist heute noch offen."],
  ["Erinnerungen", "Zum Beispiel ans Vitamin D, auch als Mitteilung aufs Handy."],
  ["Über 20 Tipps", "Zu Schlaf, Essen und Papa-Alltag, passend zum Alter."],
  ["Wachstumskurve", "Gewicht und Größe aus dem gelben Heft."],
  ["Bericht", "Eine Zusammenfassung als Text für Hebamme und Kinderarzt."],
  ["Wehentracker", "Schon vor der Geburt nützlich."],
  ["Mehrere Kinder", "Alle in einer App, ohne Aufpreis."],
  ["Auch ohne Netz", "Einträge werden nachgeholt, sobald ihr wieder online seid."],
];

const FRAGEN = [
  ["Finde ich Babytakt im App Store?", "Nein. Babytakt öffnest du über einen Link und legst es dir über „Zum Home-Bildschirm“ aufs Handy. Danach startet es mit eigenem Symbol wie jede andere App."],
  ["Auf welchen Handys läuft es?", "Auf iPhones und Android-Handys mit aktuellem Browser. Mitteilungen gehen auf dem iPhone ab iOS 16.4, wenn Babytakt auf dem Home-Bildschirm liegt."],
  ["Müssen wir zweimal kaufen?", "Nein. Ein Kauf reicht für eure Familie. Du lädst die anderen einfach per Link ein."],
  ["Wer sieht unsere Einträge?", "Nur du und die Personen, die du selbst einlädst. Die Daten werden verschlüsselt übertragen und in Frankfurt gespeichert. Dein Konto kannst du jederzeit in der App löschen."],
  ["Wie genau ist die Schlaf-Vorhersage?", "Am Anfang richtet sie sich nach dem Alter. Nach ein paar Tagen mit Einträgen lernt Babytakt euren eigenen Rhythmus. Es bleibt ein Richtwert, dein Blick aufs Baby zählt mehr."],
  ["Ersetzt das die Hebamme oder den Kinderarzt?", "Nein. Babytakt gibt Orientierung und ist kein medizinischer Rat. Wenn dir etwas Sorgen macht, ruf dort an."],
  ["Und wenn es nichts für uns ist?", `Du kannst Babytakt innerhalb von ${A.rueckgabe.replace("Tage", "Tagen")} nach dem Kauf zurückgeben und bekommst dein Geld zurück. Die Rückgabe läuft über Digistore24.`],
];

function Handy({ bild: b, alt, vorrang }) {
  return (
    <div className={css.handy}>
      <img src={`/babytakt-seite/${b}.webp`} alt={alt} width={640} height={1280} loading={vorrang ? "eager" : "lazy"} fetchPriority={vorrang ? "high" : undefined} />
    </div>
  );
}

function Moment({ zeit, titel, bild: b, alt, children, dazu }) {
  return (
    <section className={css.moment}>
      <div className={css.worte}>
        {zeit && <p className={css.zeit}>{zeit}<span> Uhr</span></p>}
        <h2>{titel}</h2>
        {children}
      </div>
      <div className={css.bild}>{dazu}<Handy bild={b} alt={alt} /></div>
    </section>
  );
}

export default function Verkaufsseite() {
  return (
    <main className={css.seite}>
      {ENTWURF && <p className={css.entwurf}><strong>Entwurf für Jan.</strong> Noch nicht veröffentlicht. <a href="#jan">Was ich von dir brauche</a></p>}

      <header className={css.nacht}>
        <div className={css.kopf}>
          <div className={css.worte}>
            <div className={css.marke}><BabytaktLogo size={44} /><div><strong>Babytakt</strong><span>mit {A.name}</span></div></div>
            <p className={css.zeit}>02:20<span> Uhr</span></p>
            <h1>Wann hat sie zuletzt getrunken?</h1>
            <p className={css.vor}>Babytakt ist die App fürs erste Jahr mit Baby. Ihr tippt Schlaf, Trinken und Windeln kurz ein. Dann wisst ihr beide, was zuletzt war und was als Nächstes kommt.</p>
            <div data-kauf><a href="#angebot" className={css.knopf}>Babytakt holen für {A.preis}</a></div>
            <p className={css.klein}>Einmal zahlen, kein Abo. {A.rueckgabe} Rückgaberecht.</p>
          </div>
          <div className={css.bild}><Handy bild="nacht" vorrang alt="Babytakt im Nachtmodus: Mila ist wach seit 02:19 Uhr, zuletzt getrunken vor 2 Stunden 50, jetzt ist die rechte Seite dran." /></div>
        </div>
      </header>
      <div className={css.daemmerung} aria-hidden="true" />

      <div className={css.tag}>
        <Moment zeit="07:10" titel="Papa übernimmt, Mama schläft weiter." bild="morgen" alt="Kurzüberblick in Babytakt mit Mahlzeiten, Windeln und Schlaf der letzten 24 Stunden.">
          <p>Der Überblick zeigt, was in der Nacht los war: wann getrunken, gewickelt und geschlafen wurde. Dafür muss niemand geweckt werden.</p>
          <p>Jeder trägt auf dem eigenen Handy ein, der andere sieht es sofort.</p>
        </Moment>

        <Moment zeit="09:28" titel="Gleich wird sie müde." bild="schlaf" alt="Schlaf-Ansicht in Babytakt: wach seit 06:46 Uhr, nächstes Schläfchen ungefähr um 09:38 Uhr."
          dazu={(
            <div className={css.mitteilung} role="img" aria-label="Mitteilung auf dem Handy: Mila wird bald müde. Nächstes Schläfchen voraussichtlich gegen 09:38 Uhr.">
              <BabytaktLogo size={36} />
              <div><strong>Mila wird bald müde</strong><span>Nächstes Schläfchen voraussichtlich gegen 09:38 Uhr.</span></div>
            </div>
          )}>
          <p>Babytakt lernt aus euren Einträgen, wann das nächste Schläfchen ansteht. Zehn Minuten vorher kommt eine Mitteilung aufs Handy.</p>
          <p>So bleibt Zeit, den Raum abzudunkeln, bevor sie übermüdet ist.</p>
        </Moment>

        <Moment zeit="14:40" titel="Links oder rechts?" bild="essen" alt="Essen-Ansicht in Babytakt: zuletzt getrunken vor 22 Minuten, nächstes Mal links.">
          <p>Stillen mit Timer und Seitenwechsel, Fläschchen mit Millilitern, der erste Brei, die Windeln: alles in ein paar Sekunden eingetragen.</p>
          <p>Vertippt? Jeder Eintrag lässt sich später ändern.</p>
        </Moment>

        <Moment zeit="19:20" titel="Sie will einfach nicht einschlafen." bild="abend" alt="Soforthilfe in Babytakt, Schritt 1 von 7: Hunger?">
          <p>Die Soforthilfe geht mit dir Schritt für Schritt durch, was jetzt helfen kann. Dazu gibt es sechs Einschlafgeräusche mit Timer. Hör ruhig mal rein:</p>
          <Hoerprobe />
        </Moment>

        <Moment titel="Und dann ist da der erste Zahn." bild="momente" alt="Meilensteine in Babytakt: erster Brei, dreht sich auf den Bauch, greift nach Spielzeug, erstes Lachen.">
          <p>Das erste Lachen, der erste Brei, der erste Zahn: Meilensteine mit Foto, ein kleines Tagebuch und eine Zahnkarte halten fest, was ihr nicht vergessen wollt.</p>
        </Moment>
      </div>

      <section className={css.block}>
        <h2>Auch mit drin</h2>
        <dl className={css.drin}>
          {DRIN.map(([t, x]) => <div key={t}><dt>{t}</dt><dd>{x}</dd></div>)}
        </dl>
      </section>

      {(ENTWURF || A.text.length > 0) && (
        <section className={`${css.block} ${css.jan}`}>
          {A.foto ? <img src={A.foto} alt={A.name} className={css.foto} /> : <div className={`${css.foto} ${css.platz}`}>Hier kommt dein Foto hin, am besten mit Baby oder Trage</div>}
          <div>
            <h2>Warum es Babytakt gibt</h2>
            {A.text.length > 0
              ? A.text.map((x) => <p key={x}>{x}</p>)
              : <p className={css.platz}>Hier kommen drei, vier Sätze von dir, in deinen Worten. Zum Beispiel: Was war in den ersten Monaten am anstrengendsten? Was hättest du da gern gehabt? Was benutzt du in Babytakt am meisten?</p>}
            <p className={css.name}>{A.name}</p>
          </div>
        </section>
      )}

      <section className={css.angebot} id="angebot">
        <div className={css.karte} data-kauf>
          <BabytaktLogo size={52} />
          <h2>Babytakt fürs erste Jahr</h2>
          <p className={css.preis}>{A.preis}</p>
          <p className={css.klein}>einmalig, inkl. MwSt.</p>
          <ul>
            <li>Alles, was du auf dieser Seite siehst</li>
            <li>Ein Kauf für die ganze Familie</li>
            <li>Für iPhone und Android</li>
            <li>Kein Abo, keine Werbung</li>
          </ul>
          <a href={ENTWURF ? "#kasse" : A.kasse} className={css.knopf}>Jetzt kaufen</a>
          {ENTWURF && <p className={css.platz} id="kasse">Im Entwurf noch ohne Funktion. Später öffnet sich hier die Kasse von Digistore24.</p>}
          <p className={css.klein}>{A.rueckgabe} Rückgaberecht: Passt Babytakt nicht zu euch, bekommst du dein Geld zurück. Bezahlung, Rechnung und Rückgabe laufen über Digistore24.</p>
        </div>
        <div className={css.danach}>
          <h2>So geht es nach dem Kauf weiter</h2>
          <ol>
            <li><strong>Mail öffnen.</strong> Dein Zugang kommt direkt nach der Zahlung.</li>
            <li><strong>Anmelden.</strong> Mit der E-Mail-Adresse vom Kauf. Du bekommst einen Code und brauchst kein Passwort.</li>
            <li><strong>Loslegen.</strong> Name und Geburtstag eintragen, Babytakt auf den Home-Bildschirm legen, Partner einladen.</li>
          </ol>
        </div>
      </section>

      <section className={css.block}>
        <h2>Fragen vor dem Kauf</h2>
        <div className={css.fragen}>
          {FRAGEN.map(([f, a]) => <details key={f}><summary>{f}</summary><p>{a}</p></details>)}
        </div>
      </section>

      {ENTWURF && (
        <section className={css.freigabe} id="jan">
          <div>
            <p className={css.nur}>Nur für dich, Jan. Dieser Teil verschwindet vor dem Start.</p>
            <h2>Passt das so für dich?</h2>
            <ol>
              <li><strong>Dein Name.</strong> Darf „mit {A.name}“ auf dieser Seite und in der App stehen?</li>
              <li><strong>Dein Foto und deine Sätze.</strong> Oben ist der Platz dafür. Eine Sprachnachricht reicht, ich schreibe sie ab und du liest noch mal drüber.</li>
              <li><strong>Der Preis.</strong> {A.preis} einmalig ist mein Vorschlag. Was würde deine Community zahlen?</li>
              <li><strong>Alles andere.</strong> Klingt etwas nicht nach dir oder fehlt etwas? Sag es einfach.</li>
            </ol>
            <div className={css.antwort}>
              <a href={WA_JA} target="_blank" rel="noopener noreferrer" className={css.knopf}>Passt so</a>
              <a href={WA_AENDERN} target="_blank" rel="noopener noreferrer" className={`${css.knopf} ${css.leise}`}>Ich möchte etwas ändern</a>
            </div>
          </div>
        </section>
      )}

      <footer className={css.fuss}>
        <p>Babytakt gibt Orientierung und ist kein medizinischer Rat. Die Bilder zeigen die App mit Beispieldaten.</p>
        <p><a href="/impressum">Impressum</a><a href="/datenschutz">Datenschutz</a></p>
      </footer>
      <Kaufleiste preis={A.preis} />
    </main>
  );
}
