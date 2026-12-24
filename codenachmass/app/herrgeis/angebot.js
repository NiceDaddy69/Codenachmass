// Alles, was sich an der Verkaufsseite noch ändert, steht hier.
//
// Solange ENTWURF an ist (oder der Link zur Kasse fehlt), zeigt die Seite die Hinweise für Jan,
// der Kaufen-Knopf führt nirgendwohin und Suchmaschinen bleiben draußen.
// Vorgaben von Digistore24: Preis muss sichtbar sein und zum Produkt dort passen, die Rückgabefrist
// muss ausgeschrieben sein, und "lebenslanger Zugang" darf nicht versprochen werden.
const KASSE = ""; // Link zum Bestellformular von Digistore24
export const ENTWURF = true || !KASSE;

export const ANGEBOT = {
  name: "HerrGeis",
  kasse: KASSE,
  preis: "24,99 €",
  rueckgabe: "14 Tage",
  foto: "", // z. B. "/babytakt-seite/jan.webp"
  text: [], // Absätze in seinen eigenen Worten
};

const WA = "https://wa.me/4917663250203?text=";
export const WA_JA = WA + encodeURIComponent("Hi Lukas, die Babytakt-Seite passt so. Mein Foto und meine Sätze schicke ich dir hier: ");
export const WA_AENDERN = WA + encodeURIComponent("Hi Lukas, ich hab mir die Babytakt-Seite angesehen. Das würde ich gern ändern: ");
