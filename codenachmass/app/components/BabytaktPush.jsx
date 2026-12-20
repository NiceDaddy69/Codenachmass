"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { VAPID_PUBLIC } from "./babytaktPushKey";

// Mitteilungen aufs Handy, auch wenn Babytakt geschlossen ist.
// Das Handy meldet sich beim Mitteilungsdienst an (Apple, Google, Mozilla); die Adresse
// landet in push_subs. Supabase schaut jede Minute nach fälligen Erinnerungen und
// lässt sie über /api/babytakt-push verschicken.
const FLAG = "babytakt-push";
const b64 = (s) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const keyOf = (sub, k) => {
  const j = sub.toJSON();
  return j && j.keys ? j.keys[k] : "";
};
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin"; } catch (e) { return "Europe/Berlin"; } };
const getFlag = () => { try { return window.localStorage.getItem(FLAG); } catch (e) { return null; } };
const setFlag = (v) => { try { if (v) window.localStorage.setItem(FLAG, v); else window.localStorage.removeItem(FLAG); } catch (e) { /* egal */ } };

const detect = () => {
  if (typeof window === "undefined") return "no";
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (ok) return "ok";
  return ios && !standalone ? "ios-install" : "no";
};

export function usePush(cloud, napHint = true) {
  const [support, setSupport] = useState(null);
  const [perm, setPerm] = useState("default");
  const [on, setOn] = useState(false);
  const regRef = useRef(null);
  const member = cloud.member;
  const familyId = member ? member.family_id : null;

  const reg = useCallback(async () => {
    if (!regRef.current) {
      await navigator.serviceWorker.register("/babytakt-sw.js", { scope: "/babytakt" });
      regRef.current = await navigator.serviceWorker.ready;
    }
    return regRef.current;
  }, []);

  const save = useCallback(async (sub) => {
    const { error } = await cloud.sb.from("push_subs").upsert({
      endpoint: sub.endpoint, family_id: familyId, p256dh: keyOf(sub, "p256dh"), auth: keyOf(sub, "auth"), tz: tz(), nap: !!napHint,
    }, { onConflict: "endpoint" });
    if (error) {
      // Datenbank noch ohne Spalte "nap" (Update-Skript nicht ausgeführt): ohne sie speichern
      if (/nap/.test(error.message || "")) {
        const r = await cloud.sb.from("push_subs").upsert({ endpoint: sub.endpoint, family_id: familyId, p256dh: keyOf(sub, "p256dh"), auth: keyOf(sub, "auth"), tz: tz() }, { onConflict: "endpoint" });
        if (r.error) throw r.error;
        return;
      }
      throw error;
    }
  }, [cloud.sb, familyId, napHint]);

  useEffect(() => {
    const s = detect();
    setSupport(s);
    if (s === "ok") setPerm(Notification.permission);
  }, []);

  // Beim Start: eingeschaltete Mitteilungen auffrischen (Zeitzone, neue Adresse, verlorene Einträge)
  useEffect(() => {
    if (support !== "ok" || !familyId || !cloud.sb) return;
    const flag = getFlag();
    if (!flag || Notification.permission !== "granted") { setOn(false); return; }
    let alive = true;
    (async () => {
      try {
        const r = await reg();
        const sub = await r.pushManager.getSubscription();
        if (!alive) return;
        if (!sub) { setFlag(null); setOn(false); return; }
        await save(sub);
        setFlag(sub.endpoint);
        if (alive) setOn(true);
      } catch (e) { if (alive) setOn(!!getFlag()); }
    })();
    return () => { alive = false; };
  }, [support, familyId, cloud.sb, reg, save]);

  const enable = async () => {
    // Die Frage nach der Erlaubnis muss direkt auf das Tippen folgen (iPhone)
    const p = await Notification.requestPermission();
    setPerm(p);
    if (p !== "granted") throw new Error(p === "denied" ? "blocked" : "dismissed");
    const r = await reg();
    const old = await r.pushManager.getSubscription();
    if (old) { try { await old.unsubscribe(); } catch (e) { /* egal */ } }
    const sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) });
    await save(sub);
    setFlag(sub.endpoint);
    setOn(true);
  };

  // Ausschalten – auch beim Abmelden und Konto löschen, solange die Anmeldung noch gilt
  const disable = useCallback(async () => {
    const flag = getFlag();
    setFlag(null);
    setOn(false);
    if (support !== "ok") return;
    try {
      const r = regRef.current || (await navigator.serviceWorker.getRegistration("/babytakt"));
      const sub = r ? await r.pushManager.getSubscription() : null;
      const ep = (sub && sub.endpoint) || flag;
      if (ep && cloud.sb) await cloud.sb.from("push_subs").delete().eq("endpoint", ep);
      if (sub) await sub.unsubscribe();
    } catch (e) { /* egal */ }
  }, [support, cloud.sb]);

  return { support, perm, on, enable, disable, connected: !!member };
}

export default function BabytaktPush({ push, onAccount }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const { support, perm, on, connected } = push;
  if (support === null) return null;

  const toggle = async () => {
    setBusy(true); setErr(""); setNote("");
    try {
      if (on) await push.disable();
      else { await push.enable(); setNote("Mitteilungen sind an. Erinnerungen und der Schlaf-Hinweis kommen jetzt auch bei geschlossener App."); }
    } catch (e) {
      const m = e && e.message;
      setErr(m === "blocked" ? "Mitteilungen sind für Babytakt in den Einstellungen des Handys ausgeschaltet. Dort kannst du sie wieder erlauben."
        : m === "dismissed" ? "Ohne deine Erlaubnis kann Babytakt keine Mitteilungen schicken."
        : "Das hat leider nicht geklappt. Bitte versuch es gleich noch einmal.");
    }
    setBusy(false);
  };
  let hint = "Erinnerungen und der Schlaf-Hinweis kommen auch, wenn Babytakt geschlossen ist – auf jedes Handy eurer Familie, auf dem das an ist.";
  let can = true;
  if (support === "ios-install") { can = false; hint = "Auf dem iPhone geht das nur, wenn Babytakt auf dem Home-Bildschirm liegt: unten auf Teilen tippen, dann „Zum Home-Bildschirm“ – und Babytakt von dort öffnen."; }
  else if (support === "no") { can = false; hint = "Dieser Browser kann leider keine Mitteilungen anzeigen."; }
  else if (!connected) { can = false; hint = "Dafür braucht ihr ein Konto – dann kommen Erinnerungen und der Schlaf-Hinweis auch bei geschlossener App."; }
  else if (perm === "denied" && !on) { hint = "Mitteilungen sind für Babytakt in den Einstellungen des Handys ausgeschaltet."; }

  return (
    <div className="bt-push">
      <label className={"bt-switchrow" + (can ? "" : " off")}>
        <span><strong>Mitteilungen aufs Handy</strong><em>{hint}</em></span>
        <input type="checkbox" className="bt-switch" checked={on} disabled={!can || busy} onChange={toggle} />
      </label>
      {!connected && support === "ok" && <button className="bt-textbtn" onClick={onAccount}>Konto einrichten</button>}
      {note && <p className="bt-saved" role="status">✓ {note}</p>}
      {err && <p className="bt-accerr" role="alert">{err}</p>}
      <style jsx global>{`
        .bt-push{margin-bottom:12px}
        .bt-push .bt-switchrow.off{cursor:default}
        .bt-push .bt-switch:disabled{opacity:.45;cursor:default}
        .bt-push .bt-textbtn{margin:8px 0 0;padding:4px 0;font-size:13px}
        .bt-push .bt-accerr{margin-top:10px;background:#FBEDEE;border-radius:14px;padding:10px 12px;font-size:13px;color:#9B3B45}
      `}</style>
    </div>
  );
}
