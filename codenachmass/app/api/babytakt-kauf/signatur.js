import { createHash, timingSafeEqual } from "node:crypto";

// Signatur der Digistore24-Meldungen (IPN), nachgebaut nach deren Beispiel
// https://www.digistore24.com/download/ipn/examples/ipn/sha_sign.php:
// alle Felder außer sha_sign nach Namen sortieren, leere auslassen, je Feld "name=wert" plus Passwort
// aneinanderhängen, SHA-512, Großbuchstaben.
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const hash = (list, passphrase) => createHash("sha512").update(list.map((x) => `${x.name}=${x.value}${passphrase}`).join(""), "utf8").digest("hex").toUpperCase();

// felder: URLSearchParams. Listen (name[]=…, name[0]=…) zählen wie in PHP als ein Feld "name".
export function signaturOk(felder, passphrase) {
  if (!passphrase) return false;
  const got = Buffer.from(String(felder.get("sha_sign") || ""));
  const nr = {};
  const list = [];
  for (const [k, value] of felder) {
    const key = k.split("[")[0];
    if (key === "sha_sign" || key === "SHASIGN" || (value === "" && key === k)) continue;
    const name = k.endsWith("[]") ? `${k.slice(0, -2)}[${(nr[k] = (nr[k] ?? -1) + 1)}]` : k;
    list.push({ key, name, value });
  }
  // Das Beispiel sortiert mit, die Anleitung ohne Groß-/Kleinschreibung. Beides ist gleich sicher, also gilt beides.
  return [(x) => x, (x) => x.toUpperCase()].some((art) => {
    const want = Buffer.from(hash([...list].sort((a, b) => cmp(art(a.key), art(b.key))), passphrase));
    return want.length === got.length && timingSafeEqual(want, got);
  });
}
