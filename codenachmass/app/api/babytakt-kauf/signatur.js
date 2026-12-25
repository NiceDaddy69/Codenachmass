import { createHash, timingSafeEqual } from "node:crypto";

// Signatur der Digistore24-Meldungen (IPN), nachgebaut nach deren Beispiel "sha_sign.php":
// alle Felder außer sha_sign nach Namen sortieren, leere auslassen, je Feld "name=wert" plus Passwort
// aneinanderhängen, SHA-512, Großbuchstaben.
const hash = (list, passphrase) => createHash("sha512").update(list.map(([k, v]) => `${k}=${v}${passphrase}`).join(""), "utf8").digest("hex").toUpperCase();
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function signaturOk(fields, passphrase) {
  if (!passphrase) return false;
  const got = Buffer.from(String(fields.sha_sign || "").toUpperCase());
  const list = Object.entries(fields).filter(([k, v]) => k !== "sha_sign" && k !== "SHASIGN" && v !== "");
  // Das Beispiel sortiert mit, der Hilfetext ohne Groß-/Kleinschreibung. Beides ist gleich sicher, also gilt beides.
  return [
    [...list].sort(([a], [b]) => cmp(a, b)),
    [...list].sort(([a], [b]) => cmp(a.toUpperCase(), b.toUpperCase())),
  ].some((l) => { const want = Buffer.from(hash(l, passphrase)); return want.length === got.length && timingSafeEqual(want, got); });
}
