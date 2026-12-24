"use client";
import { useEffect, useRef, useState } from "react";
import { SOUNDS } from "../components/BabytaktSounds";
import css from "./seite.module.css";

// Einschlafgeräusche direkt auf der Seite anhören
export function Hoerprobe() {
  const audio = useRef(null);
  const [an, setAn] = useState(null);
  useEffect(() => () => { if (audio.current) audio.current.pause(); }, []);
  const tippen = (id) => {
    if (!audio.current) { audio.current = new Audio(); audio.current.loop = true; }
    const a = audio.current;
    if (an === id) { a.pause(); setAn(null); return; }
    a.src = `/sounds/${id}.mp3`;
    a.play().then(() => setAn(id)).catch(() => setAn(null));
  };
  return (
    <div className={css.probe} role="group" aria-label="Einschlafgeräusche anhören">
      {SOUNDS.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={an === id} className={an === id ? css.probeAn : ""} onClick={() => tippen(id)}>
          <svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor" aria-hidden="true">{an === id ? <path d="M2.5 2h2.4v8H2.5zM7.1 2h2.4v8H7.1z" /> : <path d="M3 1.6v8.8L10.4 6z" />}</svg>
          {name}
        </button>
      ))}
    </div>
  );
}

// Kaufleiste am Handy: erst sichtbar, wenn weder der erste Knopf noch das Angebot im Bild ist
export function Kaufleiste({ preis }) {
  const [zeigen, setZeigen] = useState(false);
  useEffect(() => {
    const ziele = [...document.querySelectorAll("[data-kauf]")];
    const imBild = new Set();
    const io = new IntersectionObserver((list) => {
      list.forEach((e) => (e.isIntersecting ? imBild.add(e.target) : imBild.delete(e.target)));
      setZeigen(imBild.size === 0);
    });
    ziele.forEach((z) => io.observe(z));
    return () => io.disconnect();
  }, []);
  return (
    <div className={`${css.leiste} ${zeigen ? css.leisteAn : ""}`} inert={zeigen ? undefined : ""}>
      <span><strong>{preis}</strong> einmalig</span>
      <a href="#angebot" className={css.knopf}>Zum Angebot</a>
    </div>
  );
}
