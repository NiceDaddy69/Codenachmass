"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// Kleine Effekte beim Antippen (Zzz beim Einschlafen, Sonne beim Aufwachen, Herzen, Blasen …).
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
    try { if (navigator.vibrate) navigator.vibrate(kind === "sleep" || kind === "wake" ? [10, 40, 10] : 10); } catch (err) { /* egal */ }
  }, []);
  return [list, boom];
}

const ring = (n, r0, r1, start = 0) => Array.from({ length: n }, (_, i) => {
  const a = start + (i / n) * Math.PI * 2, r = i % 2 ? r0 : r1;
  return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)];
});
const STAR = "M0,-6 L1.6,-1.6 L6,0 L1.6,1.6 L0,6 L-1.6,1.6 L-6,0 L-1.6,-1.6Z";
const Star = ({ size = 12 }) => <svg width={size} height={size} viewBox="-6 -6 12 12" aria-hidden="true"><path d={STAR} fill="currentColor" /></svg>;
const Heart = ({ size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.4-9.3C1.3 8.4 3.4 5 6.8 5c2.1 0 3.6 1.2 4.4 2.6h1.6C13.6 6.2 15.1 5 17.2 5c3.4 0 5.5 3.4 4.2 6.7C19.5 16.4 12 21 12 21z" fill="currentColor" /></svg>;
const Drop = ({ size = 14 }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5S5 10.2 5 14.6A7 7 0 0 0 19 14.6C19 10.2 12 2.5 12 2.5z" fill="currentColor" /></svg>;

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
  if (kind === "heart" || kind === "bottle") {
    const items = [[-40, -100, 24, 0], [6, -140, 32, 0.12], [44, -96, 22, 0.22], [-16, -175, 18, 0.34], [28, -185, 16, 0.44], [-48, -150, 14, 0.52]];
    return items.map(([dx, dy, s, d], i) => (
      <i key={i} className={"fx-float" + (kind === "bottle" && i % 2 ? " milk" : " love")} style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${d}s` }}>
        {kind === "bottle" && i % 2 ? <Drop size={s - 2} /> : <Heart size={s} />}
      </i>
    ));
  }
  if (kind === "food") {
    const cols = ["#F4A259", "#8CC084", "#F6D365", "#E88AA6", "#F4A259", "#8CC084", "#B9A6F0"];
    return cols.map((c, i) => {
      const dx = (i - 3) * 22 + (i % 2 ? 6 : -6), dy = -70 - (i % 3) * 22;
      return <i key={i} className="fx-hop" style={{ background: c, "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${i * 0.04}s`, width: 9 + (i % 3) * 2, height: 9 + (i % 3) * 2 }} />;
    });
  }
  if (kind === "diaper") {
    return [[-34, -90, 24, 0], [4, -130, 34, 0.1], [38, -86, 20, 0.18], [-12, -165, 16, 0.28], [26, -160, 26, 0.36], [-40, -140, 14, 0.44]].map(([dx, dy, s, d], i) => (
      <i key={i} className="fx-bubble" style={{ width: s, height: s, "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${d}s` }} />
    ));
  }
  if (kind === "check") {
    return (
      <>
        <span className="fx-check"><svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#7CC5A1" /><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
        {ring(10, 34, 50, 0.2).map(([dx, dy], i) => (
          <i key={i} className={"fx-confetti c" + (i % 4)} style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, "--r": `${i * 47}deg`, animationDelay: `${0.08 + (i % 3) * 0.03}s` }} />
        ))}
      </>
    );
  }
  // "star": allgemeines Feiern (Meilenstein, Messung, Erinnerung)
  return ring(10, 40, 62, 0.3).map(([dx, dy], i) => (
    <i key={i} className={"fx-spark s" + (i % 3)} style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${0.05 + i * 0.035}s` }}><Star size={i % 2 ? 10 : 14} /></i>
  ));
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
        .fx-spark.warm{color:#F6C453}.fx-spark.s0{color:#F6C453}.fx-spark.s1{color:#EE97B0}.fx-spark.s2{color:#B9A6F0}
        .fx-float{margin:-14px 0 0 -14px;opacity:0;animation:fxFloat 1.9s ease-out both;filter:drop-shadow(0 0 4px #fff)}
        .fx-float.love{color:#EC83A3}.fx-float.milk{color:#8DB6EA}
        .fx-hop{border-radius:50%;margin:-5px 0 0 -5px;box-shadow:0 0 0 2px #fff;opacity:0;animation:fxHop 1.1s cubic-bezier(.25,.6,.4,1) both}
        .fx-bubble{border-radius:50%;border:2.5px solid rgba(105,155,225,.95);background:radial-gradient(circle at 35% 30%,#fff 0 18%,rgba(200,225,250,.35) 40%,transparent 70%);margin:-8px 0 0 -8px;opacity:0;animation:fxBubble 1.8s ease-out both}
        .fx-check{margin:-17px 0 0 -17px;animation:fxCheck 1.3s cubic-bezier(.3,1.5,.5,1) both}
        .fx-confetti{width:7px;height:11px;border-radius:2px;margin:-5px 0 0 -3px;opacity:0;animation:fxConf 1s ease-out both}
        .fx-confetti.c0{background:#F6C453}.fx-confetti.c1{background:#EE97B0}.fx-confetti.c2{background:#9ED2B7}.fx-confetti.c3{background:#B9A6F0}
        .bt.night .fx-tint{opacity:.5}
        .bt.night .fx-sun{filter:none;opacity:.75}
        @keyframes fxTint{0%{opacity:0}25%{opacity:1}100%{opacity:0}}
        @keyframes fxMoon{0%{opacity:0;transform:scale(.2) rotate(-40deg)}30%{opacity:1;transform:scale(1.1) rotate(8deg)}55%{transform:scale(1) rotate(0)}100%{opacity:0;transform:translate(-10px,-56px) scale(.9) rotate(-6deg)}}
        @keyframes fxZ{0%{opacity:0;transform:translate(0,0) scale(.3) rotate(-10deg)}25%{opacity:1}55%{transform:translate(calc(var(--dx)*.6),calc(var(--dy)*.6)) scale(1) rotate(8deg)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1.15) rotate(-6deg)}}
        @keyframes fxTwinkle{0%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(0)}40%{opacity:1;transform:translate(var(--dx),var(--dy)) scale(1.2) rotate(45deg)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.4) rotate(90deg)}}
        @keyframes fxSun{0%{opacity:0;transform:translateY(24px) scale(.3)}35%{opacity:1;transform:translateY(-6px) scale(1.08)}60%{transform:translateY(-10px) scale(1)}100%{opacity:0;transform:translateY(-40px) scale(.9)}}
        @keyframes fxRays{0%{transform:rotate(-30deg) scale(.5)}100%{transform:rotate(60deg) scale(1.1)}}
        @keyframes fxBurst{0%{opacity:0;transform:translate(0,0) scale(.2)}35%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1) rotate(120deg)}}
        @keyframes fxFloat{0%{opacity:0;transform:translate(0,0) scale(.3)}20%{opacity:1;transform:translate(calc(var(--dx)*.2),calc(var(--dy)*.2)) scale(1.1)}50%{transform:translate(calc(var(--dx)*.6 + 8px),calc(var(--dy)*.55)) scale(1)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.9)}}
        @keyframes fxHop{0%{opacity:0;transform:translate(0,0) scale(.4)}15%{opacity:1}55%{transform:translate(calc(var(--dx)*.7),var(--dy)) scale(1)}100%{opacity:0;transform:translate(var(--dx),calc(var(--dy) + 70px)) scale(.8)}}
        @keyframes fxBubble{0%{opacity:0;transform:translate(0,0) scale(.3)}20%{opacity:1}70%{opacity:1;transform:translate(calc(var(--dx)*.8),calc(var(--dy)*.8)) scale(1)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1.5)}}
        @keyframes fxCheck{0%{opacity:0;transform:scale(.2)}30%{opacity:1;transform:scale(1.15)}50%{transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:translateY(-16px) scale(.9)}}
        @keyframes fxConf{0%{opacity:0;transform:translate(0,0) rotate(0)}25%{opacity:1}100%{opacity:0;transform:translate(var(--dx),calc(var(--dy) + 24px)) rotate(var(--r))}}
        @media (prefers-reduced-motion:reduce){.bt-fx{display:none}}
      `}</style>
    </div>
  );
}
