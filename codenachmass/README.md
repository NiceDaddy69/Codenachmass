# codenachmass.de — Landingpage

Next.js 14 (App Router). Eine Seite für Mikro-Influencer (10k–100k Follower): digitale Produkte nach Maß für die eigene Community, 0 € Kosten, Gewinn 50/50. Dazu Impressum und Datenschutz.

## Vor dem Livegang
1. **Impressum ausfüllen:** In `app/impressum/page.js` die `[Platzhalter]` (Anschrift, ggf. Telefon/USt) ersetzen. Ladungsfähige Anschrift ist Pflicht.
2. **EY-Vertrag:** Öffentliche Nebentätigkeit berührt Ziffer 2.3 (Zustimmung in Textform). Vor Livegang kurz mit RA Selhorst abstimmen — besonders während der laufenden Exit-Verhandlung.

## Deploy (wie bei Hybridstate)
1. Ordner komplett auf GitHub hochladen (ganzes Verzeichnis in einem Rutsch).
2. In Vercel: neues Projekt → Repo wählen → Framework "Next.js" (automatisch) → Deploy.
3. Domain `codenachmass.de` in Vercel unter Settings → Domains verbinden.

## Lokal testen
    npm install
    npm run dev      # http://localhost:3000

## Babytakt testen
    npm test         # etwa 25 Sekunden, ohne Internet und ohne echte Datenbank

Die Tests öffnen zwei simulierte Handys mit der echten App und einem nachgebauten Server (`tests/hilfe/`) und prüfen den Abgleich zwischen beiden Eltern. Tests mit „BEKANNTER FEHLER“ halten gefundene, noch offene Fehler fest: Sie werden rot, sobald der Fehler behoben ist, und werden dann zu normalen Tests.
Nicht abgedeckt sind das SQL in `supabase/`, der Offline-Start über `public/babytakt-sw.js` und das Verhalten auf echten iPhones. Dafür gibt es die Checkliste `docs/babytakt-iphone-test.md`.

## Anpassen
- Texte/Design: `app/page.js` (+ `app/globals.css`)
- Muster-Produkt (Meal-Prep-Planer): `app/components/MealPrepDemo.jsx`
- Foto: `public/lukas.jpg` · WhatsApp-Nummer: Konstante `WA` oben in `app/page.js`
- Produktbeispiele, „Das übernehme ich“ und FAQ: Listen `NICHES`, `TAKEOVER`, `FAQ` oben in `app/page.js`

## Babytakt: Zugang nur mit Kauf (Digistore24)
Ablauf: Digistore24 meldet den Kauf an `/api/babytakt-kauf`, die Datenbank ordnet ihn über die E-Mail-Adresse einer Familie zu. Ein Kauf gilt für die ganze Familie. Rückgabe und Rückbuchung beenden den Zugang, Einträge werden dabei nicht gelöscht.

1. **Supabase, SQL Editor:** `supabase/babytakt-kauf.sql` ausführen. Es gibt am Ende das `BABYTAKT_KAUF_SECRET` aus. Die Kaufpflicht ist danach noch aus.
2. **Supabase, Authentication:** „Confirm email“ muss an sein, sonst könnte sich jemand mit der Adresse eines Käufers anmelden. Für viele Anmeldecodes braucht es einen eigenen SMTP-Dienst.
3. **Vercel, Environment Variables** (danach neu deployen):
   - `BABYTAKT_KAUF_SECRET`: aus Schritt 1
   - `BABYTAKT_DIGISTORE_PASSWORT`: selbst ausdenken, lang und zufällig
   - `BABYTAKT_DIGISTORE_PRODUKTE`: Produkt-Nummer bei Digistore24, mehrere mit Komma
   - `BABYTAKT_DIGISTORE_TEST=1`: nur zum Ausprobieren, vor dem Verkaufsstart entfernen
4. **Digistore24, Einstellungen > Integrationen (IPN):** neue Verbindung „Generic“, Adresse `https://www.codenachmass.de/api/babytakt-kauf`, dasselbe Passwort wie oben, Produkt Babytakt, Ereignisse Zahlung, Rückgabe und Rückbuchung, Zeitpunkt vor der Weiterleitung zur Danke-Seite. „Verbindung testen“ muss „OK“ melden.
5. **Digistore24, Produkt:** Als Zugangslink `https://www.codenachmass.de/babytakt` hinterlegen.
6. **Testkauf machen**, danach Testkäufe löschen: `delete from public.babytakt_kaeufe where test;`
7. **Verkaufsseite:** Link zur Kasse in `app/herrgeis/angebot.js` eintragen und Entwurf ausschalten.
8. **Einschalten:** `update public.babytakt_kauf_config set pflicht = true where id = 1;` (mit `false` wieder aus). Familien, die es bis dahin gibt, behalten ihren Zugang.

Zugang von Hand vergeben: `update public.families set bestand = true where id = '…';`
