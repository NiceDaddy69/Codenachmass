"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// Kleine Effekte beim Einschlafen (Mond und Zzz) und Aufwachen (Sonne).
// Sie liegen über der App, blockieren keine Klicks und entfallen bei „Bewegung reduzieren“.
const LIFE = 2700;

export function useFx() {
  const [list, setList] = useState([]);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const boom = useCallback((kind, e) => {
    if (typeof window === "undefined") return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let x = window.innerWidth / 2, y = window.innerHeight / 2;
    const el = e && e.currentTarget;
    if (el && el.getBoundingClientRect) {
      const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2;
      // Mond und Sonne rechts über dem Knopf, neben der großen Uhrzeit – dort ist Platz
      if (kind === "sleep" || kind === "wake") { x = r.left + r.width * 0.82; y = r.top - 34; }
    }
    const id = `${Date.now()}${Math.random().toString(36).slice(2, 5)}`;
    setList((l) => [...l.slice(-3), { id, kind, x, y }]);
    timers.current.push(setTimeout(() => setList((l) => l.filter((f) => f.id !== id)), LIFE));
    try { if (navigator.vibrate) navigator.vibrate([10, 40, 10]); } catch (err) { /* egal */ }
  }, []);
  return [list, boom];
}

const ring = (n, r0, r1, start = 0) => Array.from({ length: n }, (_, i) => {
  const a = start + (i / n) * Math.PI * 2, r = i % 2 ? r0 : r1;
  return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)];
});
const STAR = "M0,-6 L1.6,-1.6 L6,0 L1.6,1.6 L0,6 L-1.6,1.6 L-6,0 L-1.6,-1.6Z";
const Star = ({ size = 12 }) => <svg width={size} height={size} viewBox="-6 -6 12 12" aria-hidden="true"><path d={STAR} fill="currentColor" /></svg>;

function Piece({ kind }) {
  if (kind === "sleep") {
    return (
      <>
        <span className="fx-tint dusk" />
        <span className="fx-moon"><svg width="58" height="58" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor" /></svg></span>
        {[["z", 22, 22, -58, 0], ["Z", 30, 40, -104, 0.28], ["Z", 40, 54, -156, 0.56]].map(([t, s, dx, dy, d], i) => (
          <b key={i} className="fx-z" style={{ fontSize: s, "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${d + 0.15}s` }}>{t}</b>
        ))}
        {ring(7, 52, 78, 0.4).map(([dx, dy], i) => (
          <i key={i} className="fx-twinkle" style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${0.1 + i * 0.09}s` }}><Star size={i % 2 ? 12 : 16} /></i>
        ))}
      </>
    );
  }
  if (kind === "wake") {
    return (
      <>
        <span className="fx-tint dawn" />
        <span className="fx-sun">
          <svg width="92" height="92" viewBox="-37 -37 74 74" aria-hidden="true">
            <g className="fx-rays">{Array.from({ length: 10 }, (_, i) => <rect key={i} x="-2" y="-34" width="4" height="10" rx="2" transform={`rotate(${i * 36})`} />)}</g>
            <circle r="17" />
          </svg>
        </span>
        {ring(8, 50, 66).map(([dx, dy], i) => (
          <i key={i} className="fx-spark warm" style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${0.12 + i * 0.04}s` }}><Star size={i % 2 ? 9 : 12} /></i>
        ))}
      </>
    );
  }
  return null;
}

export function FxLayer({ list }) {
  if (!list.length) return null;
  return (
    <div className="bt-fx" aria-hidden="true">
      {list.map((f) => (
        <div key={f.id} className={"fx fx-" + f.kind} style={{ left: f.x, top: f.y, "--fx-x": `${f.x}px`, "--fx-y": `${f.y}px` }}>
          <Piece kind={f.kind} />
        </div>
      ))}
      <style jsx global>{`
        .bt-fx{position:fixed;inset:0;pointer-events:none;z-index:90;overflow:hidden}
        .bt-fx .fx{position:absolute;width:0;height:0}
        .bt-fx .fx>*{position:absolute;left:0;top:0;display:block}
        .bt-fx i{font-style:normal}
        .fx-tint{position:fixed!important;left:0!important;top:0!important;width:100vw;height:100vh;animation:fxTint 1.7s ease-out both}
        .fx-tint.dusk{background:radial-gradient(circle at var(--fx-x,50%) var(--fx-y,50%),rgba(108,118,200,.26),rgba(108,118,200,.08) 45%,transparent 75%)}
        .fx-tint.dawn{background:radial-gradient(circle at var(--fx-x,50%) var(--fx-y,50%),rgba(255,206,120,.3),rgba(255,206,120,.08) 45%,transparent 75%)}
        .fx-moon{color:#F5C24F;margin:-29px 0 0 -29px;animation:fxMoon 2.3s cubic-bezier(.3,1.4,.5,1) both;filter:drop-shadow(0 0 8px #fff) drop-shadow(0 6px 14px rgba(230,170,60,.45))}
        .fx-z{color:#5961C2;font:800 20px var(--disp,var(--sans));line-height:1;margin:-28px 0 0 8px;opacity:0;animation:fxZ 2.1s ease-out both;text-shadow:0 0 6px #fff,0 0 12px #fff,0 3px 10px rgba(89,97,194,.35)}
        .fx-twinkle{color:#9AA2E8;margin:-6px 0 0 -6px;opacity:0;animation:fxTwinkle 1.3s ease-out both}
        .fx-sun{margin:-46px 0 0 -46px;animation:fxSun 1.8s cubic-bezier(.3,1.4,.5,1) both;filter:drop-shadow(0 4px 14px rgba(246,180,70,.45))}
        .fx-sun circle{fill:#F8C95A}
        .fx-sun .fx-rays{fill:#F8C95A;transform-origin:0 0;animation:fxRays 1.8s ease-out both}
        .fx-spark{margin:-7px 0 0 -7px;opacity:0;animation:fxBurst .9s ease-out both}
        .fx-spark.warm{color:#F6C453}
        .bt.night .fx-tint{opacity:.5}
        .bt.night .fx-sun{filter:none;opacity:.75}
        @keyframes fxTint{0%{opacity:0}25%{opacity:1}100%{opacity:0}}
        @keyframes fxMoon{0%{opacity:0;transform:scale(.2) rotate(-40deg)}30%{opacity:1;transform:scale(1.1) rotate(8deg)}55%{transform:scale(1) rotate(0)}100%{opacity:0;transform:translate(-10px,-56px) scale(.9) rotate(-6deg)}}
        @keyframes fxZ{0%{opacity:0;transform:translate(0,0) scale(.3) rotate(-10deg)}25%{opacity:1}55%{transform:translate(calc(var(--dx)*.6),calc(var(--dy)*.6)) scale(1) rotate(8deg)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1.15) rotate(-6deg)}}
        @keyframes fxTwinkle{0%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(0)}40%{opacity:1;transform:translate(var(--dx),var(--dy)) scale(1.2) rotate(45deg)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.4) rotate(90deg)}}
        @keyframes fxSun{0%{opacity:0;transform:translateY(24px) scale(.3)}35%{opacity:1;transform:translateY(-6px) scale(1.08)}60%{transform:translateY(-10px) scale(1)}100%{opacity:0;transform:translateY(-40px) scale(.9)}}
        @keyframes fxRays{0%{transform:rotate(-30deg) scale(.5)}100%{transform:rotate(60deg) scale(1.1)}}
        @keyframes fxBurst{0%{opacity:0;transform:translate(0,0) scale(.2)}35%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1) rotate(120deg)}}
        @media (prefers-reduced-motion:reduce){.bt-fx{display:none}}
      `}</style>
    </div>
  );
}
