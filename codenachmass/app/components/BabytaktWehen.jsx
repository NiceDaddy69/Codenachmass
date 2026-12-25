"use client";
import { useEffect, useState } from "react";

// Wehentracker: Beginn und Ende jeder Wehe festhalten, Dauer und Abstand werden berechnet.
// Gedacht auch für den Partner, damit die Gebärende nicht selbst tippen muss.
// Speichert nur auf dem Gerät (eigener Schlüssel, unabhängig vom Kind).
const KEY = "babytakt-wehen";
let probeStand = {}; // im Muster: nur bis zum Neuladen gemerkt
const pad = (n) => String(n).padStart(2, "0");
const clock = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

export default function BabytaktWehen({ probe = false }) {
  const [list, setList] = useState([]); // { id, s, e }
  const [run, setRun] = useState(null); // Start der laufenden Wehe
  const [now, setNow] = useState(null);
  const [ready, setReady] = useState(false);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    try { const v = probe ? probeStand : JSON.parse(window.localStorage.getItem(KEY) || "{}"); if (Array.isArray(v.list)) setList(v.list); if (v.run) setRun(v.run); } catch (e) { /* egal */ }
    setNow(Date.now()); setReady(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready && probe) probeStand = { list, run }; else if (ready) { try { window.localStorage.setItem(KEY, JSON.stringify({ list, run })); } catch (e) { /* egal */ } } }, [ready, list, run, probe]);
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), run ? 1000 : 15000); return () => clearInterval(iv); }, [run]);

  if (!now) return <p className="bt-hint">Wird geladen …</p>;
  const sorted = [...list].sort((a, b) => b.s - a.s);
  const last = sorted[0];
  const hourAgo = now - 60 * 60000;
  const recent = sorted.filter((x) => x.s >= hourAgo);
  const gaps = sorted.slice(0, -1).map((x, i) => x.s - sorted[i + 1].s).filter((g, i) => sorted[i].s >= hourAgo);
  const start = () => { setRun(Date.now()); setNow(Date.now()); };
  const end = () => { setList((l) => [...l, { id: `w${Date.now().toString(36)}`, s: run, e: Date.now() }]); setRun(null); };

  return (
    <>
      <div className={"bt-card" + (run ? " bt-wehe-run" : "")}>
        <span className="bt-lbl">{run ? `Wehe läuft seit ${clock(run)}` : last ? `Letzte Wehe vor ${mmss(now - last.s)} Min` : "Bereit"}</span>
        <strong className="bt-big">{run ? mmss(now - run) : last ? mmss(last.e - last.s) : "–"}</strong>
        {!run && last && <span className="bt-sub">Dauer der letzten Wehe</span>}
        {run
          ? <button className="bt-act big" onClick={end}>Wehe vorbei</button>
          : <button className="bt-act big" onClick={start}>Wehe beginnt</button>}
      </div>

      <div className="bt-kpis">
        <div><strong>{recent.length}</strong><span>Wehen in 60 Min</span></div>
        <div><strong>{recent.length ? mmss(avg(recent.map((x) => x.e - x.s))) : "–"}</strong><span>Ø Dauer</span></div>
        <div><strong>{gaps.length ? mmss(avg(gaps)) : "–"}</strong><span>Ø Abstand</span></div>
      </div>
      <p className="bt-hint small center">Abstand = von Beginn zu Beginn. Ø über die letzte Stunde.</p>

      {sorted.length > 0 && (
        <div className="bt-log">
          <div className="bt-row head"><span className="bt-rt">Beginn</span><span className="bt-rw">Dauer · Abstand</span></div>
          {sorted.map((x, i) => (
            <div className="bt-row" key={x.id}>
              <span className="bt-rt">{clock(x.s)}</span>
              <span className="bt-rw">{mmss(x.e - x.s)} Min{sorted[i + 1] ? ` · ${mmss(x.s - sorted[i + 1].s)} Min` : ""}</span>
              <button className="bt-del" onClick={() => setList((l) => l.filter((w) => w.id !== x.id))} aria-label="Wehe löschen">×</button>
            </div>
          ))}
          {confirm ? (
            <div className="bt-two bt-gap">
              <button className="bt-act soft" onClick={() => setConfirm(false)}>Abbrechen</button>
              <button className="bt-act" onClick={() => { setList([]); setRun(null); setConfirm(false); }}>Ja, alle löschen</button>
            </div>
          ) : <button className="bt-textbtn" onClick={() => setConfirm(true)}>Alle Wehen löschen</button>}
        </div>
      )}

      <div className="bt-info">
        <strong>Wann losfahren?</strong>
        <p>Besprecht vorher mit eurer Hebamme oder Klinik, ab welchem Abstand ihr losfahren sollt – die Zahlen hier helfen euch beim Anruf.</p>
        <p>Bei Blutungen, Fruchtwasserabgang, starken Dauerschmerzen oder wenn sich das Baby weniger bewegt: sofort in der Klinik anrufen, im Notfall <b>112</b>.</p>
      </div>
      <style jsx global>{`
        .bt-card.bt-wehe-run{background:linear-gradient(160deg,var(--s),#fff)}
        .bt-row.head{color:var(--muted);font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;padding-top:4px}
        .bt-row.head .bt-rt,.bt-row.head .bt-rw{font-size:11.5px;color:var(--muted);font-weight:700}
      `}</style>
    </>
  );
}
