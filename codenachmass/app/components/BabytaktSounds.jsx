"use client";
import { useEffect, useRef, useState } from "react";

// Einschlafgeräusche: selbst erzeugte, endlos laufende Audiodateien (public/sounds),
// erzeugt mit scripts/babytakt-sounds.py – alle auf gleiche Lautstärke am Handy eingepegelt.
// Abgespielt über ein <audio>-Element, damit sie möglichst auch bei gesperrtem Bildschirm weiterlaufen.
export const SOUNDS = [
  ["rauschen", "Rauschen", "gleichmäßig, wie ein Ventilator"],
  ["herzschlag", "Herzschlag", "ruhig, wie im Bauch"],
  ["schhh", "Schhh", "wie beim Beruhigen auf dem Arm"],
  ["schlaflied", "Schlaflied", "„Guten Abend, gut’ Nacht“, ganz leise"],
  ["regen", "Regen", "sanft und gleichmäßig"],
  ["tief", "Tiefes Rauschen", "dunkel und ruhig, wie im Flugzeug"],
];
const TIMERS = [[15, "15 Min"], [30, "30 Min"], [60, "60 Min"], [0, "Ohne Ende"]];
const label = (id) => (SOUNDS.find((s) => s[0] === id) || [])[1] || "";

export function useBabySounds() {
  const audio = useRef(null);
  const [id, setId] = useState(null); // gerade gewählter Klang
  const [playing, setPlaying] = useState(false);
  const [timer, setTimer] = useState(30); // Minuten, 0 = ohne Ende
  const [endsAt, setEndsAt] = useState(null);
  const [left, setLeft] = useState(null);

  useEffect(() => {
    try { const v = JSON.parse(window.localStorage.getItem("babytakt-sound") || "{}"); if (v.id && SOUNDS.some((x) => x[0] === v.id)) setId(v.id); if (typeof v.timer === "number") setTimer(v.timer); } catch (e) { /* egal */ }
    return () => { if (audio.current) audio.current.pause(); };
  }, []);
  useEffect(() => { try { window.localStorage.setItem("babytakt-sound", JSON.stringify({ id, timer })); } catch (e) { /* egal */ } }, [id, timer]);

  const stop = () => { if (audio.current) { audio.current.pause(); audio.current.volume = 1; } setPlaying(false); setEndsAt(null); setLeft(null); };
  const play = (sid = id || "rauschen", minutes = timer) => {
    if (!audio.current) { audio.current = new Audio(); audio.current.loop = true; audio.current.preload = "auto"; }
    const a = audio.current;
    if (!a.src.endsWith(`/sounds/${sid}.mp3`)) a.src = `/sounds/${sid}.mp3`;
    a.volume = 1;
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    setId(sid);
    setEndsAt(minutes ? Date.now() + minutes * 60000 : null);
    if ("mediaSession" in navigator && typeof window.MediaMetadata === "function") {
      try { navigator.mediaSession.metadata = new window.MediaMetadata({ title: label(sid), artist: "Babytakt", album: "Einschlafgeräusche" }); } catch (e) { /* egal */ }
    }
  };
  const toggle = (sid) => (playing && sid === id ? stop() : play(sid));
  const chooseTimer = (m) => { setTimer(m); if (playing) setEndsAt(m ? Date.now() + m * 60000 : null); };

  // Timer: am Ende 10 Sekunden ausblenden (wo das Handy Lautstärke per App erlaubt), dann stoppen
  useEffect(() => {
    if (!playing || !endsAt) { setLeft(null); return; }
    const iv = setInterval(() => {
      const rest = endsAt - Date.now();
      setLeft(rest);
      const a = audio.current;
      if (a && rest < 10000 && rest > 0) { try { a.volume = Math.max(0, rest / 10000); } catch (e) { /* iPhone: Lautstärke nur über Tasten */ } }
      if (rest <= 0) stop();
    }, 1000);
    return () => clearInterval(iv);
  }, [playing, endsAt]);

  return { id, playing, timer, left, play, stop, toggle, chooseTimer, label: label(id) };
}

const fmtLeft = (ms) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} Std` : `${m} Min`; };
export const soundStatus = (snd) => (snd.playing ? `${snd.label} läuft${snd.left ? ` · noch ${fmtLeft(snd.left)}` : ""}` : "");

export function SoundPanel({ snd, compact = false }) {
  return (
    <div className={"bt-snd" + (compact ? " compact" : "")}>
      <div className="bt-sndgrid">
        {SOUNDS.map(([k, l, d]) => (
          <button key={k} className={snd.id === k && snd.playing ? "on" : ""} onClick={() => snd.toggle(k)} aria-pressed={snd.id === k && snd.playing}>
            <span className="bt-sndic" aria-hidden="true">{snd.id === k && snd.playing ? "❚❚" : "▶"}</span>
            <strong>{l}</strong>
            {!compact && <em>{d}</em>}
          </button>
        ))}
      </div>
      <div className="bt-sndtimer" role="group" aria-label="Ausschalten nach">
        {TIMERS.map(([m, l]) => <button key={m} className={snd.timer === m ? "on" : ""} onClick={() => snd.chooseTimer(m)}>{l}</button>)}
      </div>
      {snd.playing && (
        <div className="bt-sndnow">
          <span>{soundStatus(snd)}</span>
          <button onClick={snd.stop}>Stopp</button>
        </div>
      )}
      <style jsx global>{`
        .bt-sndgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
        .bt-snd.compact .bt-sndgrid{grid-template-columns:1fr 1fr 1fr}
        .bt .bt-sndgrid button{border:1.5px solid var(--line);background:#fff;border-radius:18px;padding:12px 10px;text-align:left;cursor:pointer;display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:center}
        .bt-snd.compact .bt-sndgrid button{grid-template-columns:1fr;text-align:center;padding:10px 4px;row-gap:2px}
        .bt .bt-sndgrid button.on{background:var(--s);border-color:var(--c)}
        .bt-sndic{grid-row:1/3;width:32px;height:32px;border-radius:50%;background:var(--s);color:var(--t);display:grid;place-items:center;font-size:11px}
        .bt-snd.compact .bt-sndic{grid-row:auto;margin:0 auto}
        .bt-sndgrid button.on .bt-sndic{background:var(--c)}
        .bt-sndgrid strong{font-size:14px}
        .bt-sndgrid em{font-style:normal;font-size:11.5px;color:var(--muted)}
        .bt-sndtimer{display:flex;gap:6px;margin-top:12px}
        .bt .bt-sndtimer button{flex:1;border:0;background:var(--lineSoft);border-radius:999px;font-weight:600;font-size:12.5px;padding:8px 2px;cursor:pointer;color:var(--muted);white-space:nowrap}
        .bt .bt-sndtimer button.on{background:var(--c);color:var(--t)}
        .bt-sndnow{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;background:var(--s);border-radius:14px;padding:10px 12px;font-size:13.5px;font-weight:600;color:var(--t)}
        .bt .bt-sndnow button{border:0;background:#fff;border-radius:999px;font-weight:700;font-size:13px;padding:7px 14px;cursor:pointer;color:var(--t)}
        .bt.night .bt-sndgrid button{background:#3A3249;border-color:#3A3249;color:#F1E1D3}
        .bt.night .bt-sndgrid button.on{background:#4A3F5C;border-color:#F2C3A7}
        .bt.night .bt-sndgrid button strong{color:#F1E1D3}
        .bt.night .bt-sndic{background:#2A2436;color:#F2C3A7}
        .bt.night .bt-sndgrid button.on .bt-sndic{background:#F2C3A7;color:#3A2418}
        .bt.night .bt-sndtimer button{background:#3A3249;color:#C9B8AE}
        .bt.night .bt-sndtimer button.on{background:#F2C3A7;color:#3A2418}
        .bt.night .bt-sndnow{background:#3A3249;color:#F1E1D3}
        .bt.night .bt-sndnow button{background:#F2C3A7;color:#3A2418}
      `}</style>
    </div>
  );
}
