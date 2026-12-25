import Link from "next/link";

export const metadata = { title: "Datenschutzerklärung — Code nach Maß", robots: { index: false, follow: true } };

const H2 = { fontSize: 20, marginTop: 34 };
const H3 = { fontSize: 16, marginTop: 20 };
const P = { marginTop: 10, color: "var(--muted)", fontSize: 15, lineHeight: 1.7 };

export default function Datenschutz() {
  return (
    <main style={{ minHeight: "100vh", background: "var(--paper)" }}>
      <div className="wrap" style={{ maxWidth: 780, paddingTop: 64, paddingBottom: 90 }}>
        <Link href="/" style={{ fontFamily: "var(--mono)", fontSize: 14, color: "var(--accent)" }}>← zurück</Link>
        <h1 style={{ fontSize: 34, marginTop: 22 }}>Datenschutzerklärung</h1>
        <p style={{ ...P, marginTop: 14 }}>
          Der Schutz Ihrer personenbezogenen Daten ist mir wichtig. Nachfolgend informiere ich Sie
          über die Verarbeitung personenbezogener Daten beim Besuch dieser Website.
        </p>

        <h2 style={H2}>1. Verantwortlicher</h2>
        <p style={P}>
          Lukas Schmitz<br />
          Flinger Straße 41, 40213 Düsseldorf, Deutschland<br />
          E-Mail: <a href="mailto:lukas@codenachmass.de" style={{ color: "var(--accent)" }}>lukas@codenachmass.de</a>
        </p>

        <h2 style={H2}>2. Hosting</h2>
        <p style={P}>
          Diese Website wird bei der Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789, USA,
          gehostet. Beim Aufruf der Website verarbeitet Vercel als Auftragsverarbeiter technisch
          erforderliche Daten (siehe Server-Logfiles). Mit Vercel besteht ein Auftragsverarbeitungs­vertrag.
          Da Vercel Daten auch in den USA verarbeiten kann, erfolgt eine Übermittlung in ein Drittland;
          Grundlage hierfür sind die Standardvertragsklauseln der EU-Kommission bzw. ein vergleichbarer
          Angemessenheitsmechanismus. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes
          Interesse an einem sicheren und effizienten Betrieb der Website).
        </p>

        <h2 style={H2}>3. Server-Logfiles</h2>
        <p style={P}>
          Beim Aufruf der Website werden automatisch Informationen erfasst, die Ihr Browser übermittelt:
          IP-Adresse, Datum und Uhrzeit des Zugriffs, aufgerufene Seite, verwendeter Browser und
          Betriebssystem sowie die zuvor besuchte Seite (Referrer). Diese Daten sind technisch
          erforderlich, um die Website auszuliefern und ihre Stabilität und Sicherheit zu gewährleisten.
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Eine Zusammenführung dieser Daten mit anderen
          Datenquellen findet nicht statt.
        </p>

        <h2 style={H2}>4. Schriftarten (lokal gehostet)</h2>
        <p style={P}>
          Diese Website verwendet Schriftarten, die <strong>lokal auf dem Server eingebunden</strong> sind.
          Es besteht dabei <strong>keine Verbindung zu Servern Dritter</strong> (insbesondere nicht zu
          Google Fonts). Beim Laden der Schriften werden keine Daten an Dritte übermittelt.
        </p>

        <h2 style={H2}>5. Cookies & Tracking</h2>
        <p style={P}>
          Diese Website setzt <strong>keine Cookies</strong> zu Analyse- oder Marketingzwecken und
          verwendet <strong>keine Tracking- oder Analyse-Dienste</strong> (z. B. kein Google Analytics).
        </p>

        <h2 style={H2}>6. Beispielrechner und Muster-Produkte</h2>
        <p style={P}>
          Der Beispielrechner und das Muster-Produkt (Meal-Prep-Planer) auf der Startseite laufen
          vollständig in Ihrem Browser. Die dort gemachten Eingaben werden <strong>weder gespeichert
          noch an mich oder Dritte übertragen</strong>.
        </p>
        <p style={P}>
          Das Muster-Produkt „Babytakt“ (unter /muster/babytakt) zeigt eine Beispielwoche. Was Sie dort
          eingeben, wird <strong>weder gespeichert noch an mich oder Dritte übertragen</strong>. Haben Sie das
          Muster schon früher mit eigenen Einträgen genutzt, bleiben diese lokal im Speicher Ihres Browsers.
        </p>
        <p style={P}>
          Die Babytakt-App (unter /babytakt) speichert Ihre Eingaben, etwa
          Schlaf-, Mahlzeiten- und Windeleinträge, Abpumpmengen, Körpertemperatur, Medikamente und Impfungen, To-dos, Erinnerungen, Gewicht und Größe, Meilensteine, Tagebucheinträge und Zähne, aufgezeichnete Wehen, Name, Geburtsdatum und auf Wunsch Fotos des Babys – bei mehreren Kindern für jedes Kind,
          im Speicher Ihres Browsers (localStorage), damit sie beim nächsten Öffnen noch da sind. Ohne Konto
          werden diese Einträge <strong>nicht an mich oder Dritte übertragen</strong>. Sie können sie in der App unter
          „Kinder &amp; Profil“ löschen oder über die Einstellungen Ihres Browsers entfernen.
        </p>
        <p style={P}>
          <strong>Optionales Konto in der Babytakt-App (unter /babytakt).</strong> Wenn Sie sich in der
          App anmelden, um Einträge gemeinsam mit anderen Familienmitgliedern zu nutzen, verarbeite ich
          Ihre E-Mail-Adresse (für die Anmeldung per Code), Ihre Rolle in der Familie (z. B. Mama oder
          Papa) sowie die oben genannten Einträge zu Ihrem Kind einschließlich Fotos. Wehen,
          Einschlafgeräusche und persönliche Einstellungen bleiben auch mit Konto nur auf Ihrem Gerät.
          Damit die App auch ohne Internet startet, legt sie außerdem ihre Programmdateien und
          Einschlafgeräusche auf Ihrem Gerät ab.
          Die Einträge sehen ausschließlich die Personen, die Sie über Ihren Einladungslink in Ihre
          Familie aufnehmen.
        </p>
        <p style={P}>
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Bereitstellung der von Ihnen gewünschten
          Funktion). Soweit Einträge Rückschlüsse auf die Gesundheit Ihres Kindes zulassen (z. B. Schlaf,
          Trinkmengen, Gewicht, Körpertemperatur, Medikamente, Impfungen), verarbeite ich sie auf Grundlage Ihrer ausdrücklichen Einwilligung
          (Art. 9 Abs. 2 lit. a DSGVO), die Sie vor der Anmeldung erteilen. Sie können die Einwilligung
          jederzeit mit Wirkung für die Zukunft widerrufen, indem Sie in der App unter „Kinder &amp;
          Profil“ Ihr Konto löschen.
        </p>
        <p style={P}>
          Für Anmeldung und Speicherung nutze ich Supabase (Supabase Inc.) als Auftragsverarbeiter.
          Die Daten werden in einem Rechenzentrum in Frankfurt am Main (EU) gespeichert und
          verschlüsselt übertragen. Mit Supabase besteht ein Vertrag zur Auftragsverarbeitung nach
          Art. 28 DSGVO; für einen etwaigen Zugriff aus den USA gelten die EU-Standardvertragsklauseln.
          Die Anmeldecodes werden per E-Mail über den Versanddienst von Supabase bzw. einen von mir
          beauftragten E-Mail-Versanddienst verschickt.
        </p>
        <p style={P}>
          Die Daten werden gespeichert, bis Sie Ihr Konto löschen oder die Familie verlassen. Verlässt
          die letzte Person eine Familie, werden alle Einträge dieser Familie gelöscht. Eine Kopie
          bleibt auf Ihrem Gerät, bis Sie sie in der App oder über die Browsereinstellungen entfernen.
        </p>
        <p style={P}>
          <strong>Kauf von Babytakt.</strong> Der Verkauf läuft über Digistore24 (Digistore24 GmbH), dort
          geben Sie Ihre Zahlungsdaten ein. Digistore24 meldet mir Ihre E-Mail-Adresse, die Bestellnummer,
          die Produktnummer, die Nummer der Zahlung und ob der Kauf bezahlt, zurückgegeben oder
          zurückgebucht wurde. Damit schalte ich den Zugang für Ihre Familie frei. Diese Angaben speichere
          ich bei Supabase; sie bleiben auch nach dem Löschen des Kontos gespeichert, damit Sie Ihren Kauf
          weiter nutzen können. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Erfüllung des Vertrags).
        </p>
        <p style={P}>
          <strong>Mitteilungen aufs Handy (optional, nur mit Konto).</strong> Wenn Sie unter
          „Erinnerungen“ Mitteilungen einschalten, meldet sich Ihr Browser beim Mitteilungsdienst Ihres
          Geräteherstellers an (z. B. Apple, Google oder Mozilla). Die dabei erzeugte Geräteadresse,
          die zugehörigen Schlüssel und Ihre Zeitzone speichere ich bei Supabase, um Ihnen fällige
          Erinnerungen zu schicken. Der Versand läuft über meinen Hoster Vercel. Inhalt der Mitteilung
          sind nur der Text und die Uhrzeit Ihrer Erinnerung bzw. beim Schlaf-Hinweis der Vorname Ihres
          Kindes und die vorhergesagte Uhrzeit; er wird verschlüsselt übertragen und kann
          vom Mitteilungsdienst nicht gelesen werden. Rechtsgrundlage ist Art. 6 Abs. 1 lit. a DSGVO
          (Einwilligung über die Abfrage des Geräts). Sie können Mitteilungen jederzeit in der App oder
          in den Geräteeinstellungen ausschalten; beim Ausschalten, Abmelden oder Löschen des Kontos
          wird die Geräteadresse gelöscht. Der Nachweis, welche Erinnerung schon verschickt wurde,
          wird nach drei Tagen gelöscht.
        </p>

        <h2 style={H2}>7. Kontaktaufnahme per E-Mail</h2>
        <p style={P}>
          Wenn Sie mir per E-Mail schreiben, verarbeite ich Ihre Angaben (Name, E-Mail-Adresse, Inhalt
          der Nachricht) zur Bearbeitung Ihrer Anfrage. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO
          (Anbahnung/Durchführung eines Vertrags) bzw. lit. f DSGVO (berechtigtes Interesse an der
          Beantwortung Ihrer Anfrage). Die Daten werden gelöscht, sobald sie für die Zweckerreichung
          nicht mehr erforderlich sind und keine gesetzlichen Aufbewahrungspflichten entgegenstehen.
        </p>
        <p style={P}>
          Der E-Mail-Dienst wird über Zoho (Zoho Corporation) bereitgestellt.
        </p>

        <h2 style={H2}>8. Kontaktaufnahme per WhatsApp</h2>
        <p style={P}>
          Auf dieser Website finden Sie Schaltflächen, über die Sie mich per WhatsApp anschreiben
          können. Erst wenn Sie eine solche Schaltfläche anklicken, werden Sie zu WhatsApp
          weitergeleitet; beim bloßen Besuch dieser Website werden keine Daten an WhatsApp übertragen.
          Wenn Sie mir über WhatsApp schreiben, verarbeite ich Ihre Telefonnummer, Ihren Profilnamen
          und den Inhalt Ihrer Nachrichten zur Bearbeitung Ihrer Anfrage. Rechtsgrundlage ist Art. 6
          Abs. 1 lit. b DSGVO bzw. lit. f DSGVO.
        </p>
        <p style={P}>
          Anbieter des Dienstes ist die WhatsApp Ireland Limited, 4 Grand Canal Square, Dublin 2,
          Irland. WhatsApp verarbeitet dabei Daten in eigener Verantwortung, unter Umständen auch
          außerhalb der EU. Näheres finden Sie in der Datenschutzrichtlinie von WhatsApp. Wenn Sie
          WhatsApp nicht nutzen möchten, erreichen Sie mich jederzeit per E-Mail.
        </p>

        <h2 style={H2}>9. Ihre Rechte</h2>
        <p style={P}>
          Sie haben das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17),
          Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) sowie Widerspruch
          gegen die Verarbeitung (Art. 21). Zur Ausübung genügt eine formlose Nachricht an die oben
          genannte Adresse.
        </p>
        <p style={P}>
          Ihnen steht zudem ein Beschwerderecht bei einer Datenschutz-Aufsichtsbehörde zu. Zuständig ist
          u. a. die Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen.
        </p>

        <h2 style={H2}>10. SSL/TLS-Verschlüsselung</h2>
        <p style={P}>
          Diese Website nutzt aus Sicherheitsgründen eine TLS-Verschlüsselung. Eine verschlüsselte
          Verbindung erkennen Sie am „https://" in der Adresszeile Ihres Browsers.
        </p>

        <p style={{ marginTop: 40, fontFamily: "var(--mono)", fontSize: 12.5, color: "var(--muted)", borderTop: "1px solid var(--line)", paddingTop: 16 }}>
          Stand: {new Date().toLocaleDateString("de-DE", { month: "long", year: "numeric" })} · <Link href="/impressum" style={{ color: "var(--accent)" }}>Impressum</Link>
        </p>
      </div>
    </main>
  );
}
