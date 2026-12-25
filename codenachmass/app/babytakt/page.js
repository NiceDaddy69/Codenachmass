import AppClient from "./AppClient";

// Babytakt als eigenständige App – ohne Einleitung, bildschirmfüllend.
// Personalisierung über ?fuer=kanalname; die App-Beschreibung für den
// Startbildschirm übernimmt den Namen in ihre Startadresse.
const clean = (v) => (typeof v === "string" ? v.replace(/[^A-Za-z0-9ÄÖÜäöüß ._-]/g, "").replace(/\s+/g, " ").trim().slice(0, 30) : "");

// Vorschau beim Teilen (WhatsApp & Co.): komplett als Babytakt, ohne Code nach Maß.
const SHARE_IMG = { url: "/babytakt-teilen.jpg", width: 1200, height: 630, alt: "Babytakt" };

export async function generateMetadata({ searchParams }) {
  const sp = await searchParams;
  const fuer = clean(sp?.fuer);
  const invite = typeof sp?.einladung === "string" && sp.einladung.length > 0;
  const title = invite ? "Einladung zu Babytakt" : "Babytakt";
  const description = invite
    ? "Tritt unserer Familie bei – dann sehen wir beide, wann geschlafen, getrunken und gewickelt wurde."
    : "Schlaf, Trinken, Windeln und To-dos im ersten Jahr – für beide Eltern im Blick.";
  return {
    manifest: fuer ? `/babytakt-manifest?fuer=${encodeURIComponent(fuer)}` : "/babytakt-manifest",
    description,
    openGraph: { title, description, siteName: "Babytakt", type: "website", locale: "de_DE", images: [SHARE_IMG] },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMG.url] },
  };
}

export default async function BabytaktApp({ searchParams }) {
  const fuer = clean((await searchParams)?.fuer) || null;
  return <AppClient fuer={fuer} />;
}
