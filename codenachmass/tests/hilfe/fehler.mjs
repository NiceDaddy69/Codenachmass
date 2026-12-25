import { test } from "node:test";

class Soll extends Error {}

// Prüfung innerhalb eines bekannten Fehlers: beschreibt, wie es richtig wäre
export const soll = (ok, text) => { if (!ok) throw new Soll(text); };

// Test für einen gefundenen, noch nicht behobenen Fehler. Er ist grün, solange der Fehler da ist, und
// wird rot, sobald er behoben ist – dann „bekannterFehler“ durch „test“ und „soll“ durch „assert.ok“ ersetzen.
// Scheitert etwas anderes als die soll-Prüfung (zum Beispiel ein fehlender Knopf), ist der Test ebenfalls rot.
export const bekannterFehler = (name, fn) => test(`BEKANNTER FEHLER: ${name}`, async (t) => {
  try { await fn(t); } catch (e) {
    if (!(e instanceof Soll)) throw e;
    t.diagnostic(`noch offen: ${e.message}`);
    return;
  }
  throw new Error("Dieser Fehler scheint behoben zu sein. Bitte in einen normalen Test umwandeln (siehe tests/hilfe/fehler.mjs).");
});
