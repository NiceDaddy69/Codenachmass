// Alles, was sich an der Verkaufsseite noch ändert, steht hier.
//
// Solange der Link zur Kasse fehlt, steht statt des Kaufen-Knopfs "Bald erhältlich" und Suchmaschinen
// bleiben draußen. Sobald er eingetragen ist, ist die Seite im Verkauf.
// Der Abschnitt "Warum es Babytakt gibt" erscheint erst, wenn unten Text steht. Die Seite sehen Käufer,
// Notizen und Rückfragen gehören deshalb nicht hierher.
// Vorgaben von Digistore24: Preis muss sichtbar sein und zum Produkt dort passen, die Rückgabefrist
// muss ausgeschrieben sein, und "lebenslanger Zugang" darf nicht versprochen werden.
const KASSE = ""; // Link zum Bestellformular von Digistore24
export const IM_VERKAUF = !!KASSE;

export const ANGEBOT = {
  name: "HerrGeis",
  kasse: KASSE,
  preis: "24,99 €",
  rueckgabe: "14 Tage",
  foto: "", // z. B. "/babytakt-seite/jan.webp"
  text: [], // Absätze in seinen eigenen Worten
};
