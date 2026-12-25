"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSb } from "./babytaktCloud";

// Zugang nur mit Kauf (siehe supabase/babytakt-kauf.sql). Entschieden wird in der Datenbank;
// hier wird die Antwort nur angezeigt und für den Start ohne Internet gemerkt.
//
// stand: "offen" | "gesperrt" | "prueft" (erster Start, Antwort steht aus) | "offline" (erster Start, keine Antwort)
const MERK = "babytakt-zugang", BESTAND = "babytakt-bestand";
const read = (k) => { try { return JSON.parse(window.localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const write = (k, v) => { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } };

// hatEigenes(): Gibt es auf diesem Handy schon eine eingerichtete App mit eigenen Einträgen?
export function useZugang(cloud, hatEigenes) {
  const { enabled, user, member } = cloud;
  const uid = user ? user.id : user; // undefined = Anmeldung wird noch geprüft
  const [info, setInfo] = useState(null); // letzte Antwort { pflicht, user, frei, bestand }
  const [err, setErr] = useState(false);
  const [bestand, setBestand] = useState(false); // Handy wurde schon vor der Kaufpflicht ohne Konto genutzt
  const [bekannt, setBekannt] = useState(true);
  const uidRef = useRef(uid);
  uidRef.current = uid;

  useEffect(() => {
    if (!enabled) return;
    const m = read(MERK);
    if (m) setInfo((o) => o || m);
    setBestand(read(BESTAND) === true);
    setBekannt(hatEigenes());
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const pruefen = useCallback(async () => {
    if (!enabled || uidRef.current === undefined) return null;
    const fuer = uidRef.current;
    try {
      const sb = await getSb();
      const { data, error } = await sb.rpc("babytakt_zugang");
      if (uidRef.current !== fuer) return null; // inzwischen an- oder abgemeldet
      let r = data;
      if (error) {
        // Datenbank noch ohne babytakt-kauf.sql: keine Kaufpflicht
        if (error.code !== "PGRST202") throw error;
        r = { pflicht: false, user: fuer, frei: true, bestand: false };
      }
      // Abgelaufene Anmeldung: Der Server kennt uns gerade nicht – das ist keine Absage
      if ((r.user || null) !== (fuer || null)) throw new Error("keine Anmeldung");
      if (r.pflicht && read(BESTAND) === null) { // einmalig beim ersten Mal mit Kaufpflicht entscheiden
        const alt = hatEigenes() && !(r.frei && !r.bestand);
        write(BESTAND, alt); setBestand(alt);
      }
      write(MERK, r); setInfo(r); setErr(false);
      return r;
    } catch (e) { if (uidRef.current === fuer) setErr(true); return null; }
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const fid = member ? member.family_id : null;
  useEffect(() => { pruefen(); }, [pruefen, uid, fid]);
  // Zurück von der Kasse oder wieder online: gleich noch einmal nachsehen
  useEffect(() => {
    if (!enabled) return undefined;
    const again = () => { if (document.visibilityState === "visible") pruefen(); };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("online", again);
    return () => { document.removeEventListener("visibilitychange", again); window.removeEventListener("online", again); };
  }, [enabled, pruefen]);

  const einloesen = async (order, email) => {
    const { data, error } = await cloud.sb.rpc("babytakt_kauf_einloesen", { p_order: order, p_email: email });
    if (error) throw error;
    if (data !== "ok") throw new Error(`kauf_${data}`);
    return pruefen();
  };

  let stand = "offen";
  if (enabled) {
    if (info) stand = !info.pflicht || info.frei || (bestand && !member) ? "offen" : "gesperrt";
    else if (!bekannt) stand = err ? "offline" : "prueft";
  }
  return {
    stand, pruefen, einloesen,
    // Antwort gilt noch für die vorige Anmeldung, die neue ist unterwegs
    laeuft: !!info && !err && (info.user || null) !== (uid || null), kaufFehlt: !!(info && info.pflicht && !info.frei),
  };
}
