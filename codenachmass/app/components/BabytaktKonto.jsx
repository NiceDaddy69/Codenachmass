"use client";
import { useState } from "react";
import { errText } from "./babytaktCloud";

// Konto & Familie: Anmeldung per Code aus der E-Mail, Familie anlegen oder beitreten, Partner einladen.
const WHO = [["papa", "Papa"], ["mama", "Mama"]];
const STATUS = {
  ok: ["ok", "Verbunden · alles abgeglichen"],
  sendet: ["busy", "Wird gespeichert …"],
  laedt: ["busy", "Wird geladen …"],
  offline: ["off", "Offline · wird nachgeholt, sobald wieder Internet da ist"],
  fehler: ["off", "Abgleich gestört · bitte ab- und wieder anmelden"],
  aus: ["busy", "Verbindet …"],
};

export default function BabytaktKonto(props) {
  if (!props.cloud.enabled) return null;
  return (
    <>
      <KontoBody {...props} />
      <style jsx global>{`
        .bt-acc{display:flex;flex-direction:column;gap:2px}
        .bt-acc .bt-form{margin-top:8px;grid-template-columns:1fr}
        .bt-acclbl{display:block;font-size:12px;color:var(--muted);margin:10px 0 6px}
        .bt-agree{display:flex;gap:10px;align-items:flex-start;margin-top:12px;font-size:12px;line-height:1.45;color:var(--muted)}
        .bt-agree input{width:20px;height:20px;flex-shrink:0;margin:1px 0 0;accent-color:var(--t)}
        .bt-agree a{color:var(--t)}
        .bt-accinv{background:var(--s);border-radius:14px;padding:10px 12px;font-size:13px;line-height:1.45;margin:4px 0 6px;color:var(--ink)}
        .bt-accerr{margin-top:10px;background:#FBEDEE;border-radius:14px;padding:10px 12px;font-size:13px;color:#9B3B45}
        .bt-acclinks{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:4px}
        .bt-acclinks .bt-textbtn,.bt-acc>.bt-textbtn{margin:8px 0 0;padding:4px 0;font-size:13px}
        .bt .bt-textbtn.danger{color:#9B3B45}
        .bt-accstate{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--ink);margin:2px 0 8px}
        .bt-accstate span{width:9px;height:9px;border-radius:50%;background:#C9C2D3;flex-shrink:0}
        .bt-accstate.ok span{background:#6FBF97}
        .bt-accstate.busy span{background:#E8C26A}
        .bt-accstate.off span{background:#E39AA3}
        .bt-members{display:flex;flex-direction:column;gap:6px}
        .bt-member{display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:center;background:#fff;border:1.5px solid var(--line);border-radius:16px;padding:9px 12px}
        .bt-member .bt-mini{grid-row:1/3;width:30px;height:30px;border-radius:50%;background:var(--s);color:var(--t);display:grid;place-items:center;font-weight:700;font-size:13px}
        .bt-member strong{font-size:14px}
        .bt-member em{font-style:normal;font-size:12px;color:var(--muted);overflow-wrap:anywhere}
        .bt-code{font-family:var(--mono, monospace);letter-spacing:.04em;color:var(--ink)}
      `}</style>
    </>
  );
}

// Kauf nicht gefunden: noch einmal nachsehen oder mit Bestellnummer einlösen (andere E-Mail beim Kauf)
function KaufSuchen({ zugang, email, busy, run }) {
  const [open, setOpen] = useState(false);
  const [order, setOrder] = useState("");
  const [mail, setMail] = useState("");
  const [leer, setLeer] = useState(false);
  return (
    <>
      <p className="bt-accinv">Zu <strong>{email}</strong> haben wir noch keinen Kauf gefunden. Direkt nach der Zahlung kann es einen Moment dauern.</p>
      <button className="bt-act bt-gap" disabled={busy} onClick={() => run(async () => { const r = await zugang.pruefen(); setLeer(!r || !r.frei); })}>{busy ? "Einen Moment …" : "Noch einmal nachsehen"}</button>
      {leer && !busy && <p className="bt-hint small" role="status">Noch nichts da. Hast du mit einer anderen E-Mail-Adresse gekauft?</p>}
      {!open ? (
        <button className="bt-textbtn" onClick={() => setOpen(true)}>Ich habe mit einer anderen E-Mail gekauft</button>
      ) : (
        <div className="bt-sheet">
          <div className="bt-form">
            <label>Bestellnummer<input value={order} maxLength={60} autoCapitalize="characters" autoComplete="off" onChange={(e) => setOrder(e.target.value)} /></label>
            <label>E-Mail vom Kauf<input type="email" inputMode="email" value={mail} onChange={(e) => setMail(e.target.value)} /></label>
          </div>
          <p className="bt-hint small">Beides steht in der Bestellbestätigung von Digistore24.</p>
          <button className="bt-act bt-gap" disabled={busy || !order.trim() || !mail.trim()} onClick={() => run(() => zugang.einloesen(order, mail))}>Kauf einlösen</button>
        </div>
      )}
    </>
  );
}

// gesperrt: Anzeige auf der Sperrseite – ohne Zugang gibt es dort nur Anmelden, Kauf finden, Beitreten, Abmelden und Löschen
function KontoBody({ cloud, syncState, by, invite, fuerName, onCreate, onJoin, onLeave, zugang, gesperrt }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("mail"); // mail | code
  const [agree, setAgree] = useState(false);
  const [who, setWho] = useState(by === "mama" ? "mama" : "papa");
  const [joinCode, setJoinCode] = useState("");
  const [joinOpen, setJoinOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState(false); // Konto löschen?
  const [copied, setCopied] = useState(false);

  const run = async (fn) => {
    setBusy(true); setErr(""); setNote("");
    try { await fn(); } catch (e) { setErr(errText(e)); }
    setBusy(false);
  };
  const mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  // ---------- Wird geprüft
  if (cloud.user === undefined || (cloud.user && (cloud.member === undefined || (zugang && zugang.laeuft)))) {
    return <div className="bt-acc"><p className="bt-hint small">Konto wird geprüft …</p></div>;
  }

  // ---------- Abgemeldet: Anmeldung per Code
  if (!cloud.user) {
    return (
      <div className="bt-acc">
        {invite && <p className="bt-accinv">Du wurdest zu einer Familie eingeladen. Melde dich an, dann seht ihr beide dieselben Einträge.</p>}
        {!gesperrt && <p className="bt-hint small">Mit einem Konto tragt ihr zu zweit ein: Was Mama einträgt, sieht Papa sofort auf seinem Handy – und umgekehrt. Kein Passwort nötig, du bekommst einen Code per E-Mail.</p>}
        {step === "mail" ? (
          <>
            <div className="bt-form">
              <label>E-Mail<input type="email" inputMode="email" autoComplete="email" value={email} placeholder="name@beispiel.de" onChange={(e) => setEmail(e.target.value)} /></label>
            </div>
            <label className="bt-agree">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>Ich bin einverstanden, dass meine E-Mail-Adresse und die Einträge zu unserem Kind auf Servern in Frankfurt gespeichert und mit meiner Familie geteilt werden. Mehr dazu in der <a href="/datenschutz" target="_blank" rel="noreferrer">Datenschutzerklärung</a>.</span>
            </label>
            <button className="bt-act bt-gap" disabled={!mailOk || !agree || busy} onClick={() => run(async () => { await cloud.sendCode(email); setStep("code"); setNote(`Wir haben dir einen Code an ${email.trim()} geschickt. Schau auch im Spam-Ordner nach.`); })}>
              {busy ? "Wird gesendet …" : "Code per E-Mail schicken"}
            </button>
          </>
        ) : (
          <>
            <div className="bt-form">
              <label>Code aus der E-Mail<input inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} placeholder="123456" onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ""))} /></label>
            </div>
            <button className="bt-act bt-gap" disabled={code.length < 6 || busy} onClick={() => run(() => cloud.verifyCode(email, code))}>{busy ? "Wird geprüft …" : "Anmelden"}</button>
            <div className="bt-acclinks">
              <button className="bt-textbtn" onClick={() => run(async () => { await cloud.sendCode(email); setNote("Neuer Code ist unterwegs."); })} disabled={busy}>Code erneut schicken</button>
              <button className="bt-textbtn" onClick={() => { setStep("mail"); setCode(""); setNote(""); setErr(""); }}>Andere E-Mail</button>
            </div>
          </>
        )}
        {note && <p className="bt-saved" role="status">✓ {note}</p>}
        {err && <p className="bt-accerr" role="alert">{err}</p>}
      </div>
    );
  }

  // ---------- Angemeldet, noch keine Familie
  if (!cloud.member) {
    return (
      <div className="bt-acc">
        <p className="bt-hint small">Angemeldet als <strong>{cloud.user.email}</strong>.</p>
        <span className="bt-acclbl">Wer bist du?</span>
        <div className="bt-optgroup">
          {WHO.map(([k, l]) => <button key={k} className={who === k ? "on" : ""} onClick={() => setWho(k)}>{l}</button>)}
        </div>
        {invite ? (
          <>
            <p className="bt-accinv">Du wurdest zu einer Familie eingeladen. Nach dem Beitritt seht ihr beide dieselben Einträge. Was bisher auf diesem Handy stand, wird durch die Einträge der Familie ersetzt.</p>
            <button className="bt-act bt-gap" disabled={busy} onClick={() => run(() => onJoin(invite, who))}>{busy ? "Einen Moment …" : "Einladung annehmen"}</button>
          </>
        ) : (
          <>
            {zugang && zugang.kaufFehlt ? <KaufSuchen zugang={zugang} email={cloud.user.email} busy={busy} run={run} /> : (
              <>
                <p className="bt-hint small">Leg eine Familie an und lade danach deinen Partner ein. Deine bisherigen Einträge auf diesem Handy werden übernommen (die Beispielwoche nicht).</p>
                <button className="bt-act bt-gap" disabled={busy} onClick={() => run(() => onCreate(who))}>{busy ? "Einen Moment …" : "Familie anlegen"}</button>
              </>
            )}
            {!joinOpen ? (
              <button className="bt-textbtn" onClick={() => setJoinOpen(true)}>Ich habe einen Einladungscode</button>
            ) : (
              <div className="bt-sheet">
                <div className="bt-form"><label>Einladungscode<input value={joinCode} maxLength={20} autoCapitalize="none" onChange={(e) => setJoinCode(e.target.value.replace(/[^a-z0-9]/gi, ""))} placeholder="z. B. 3f9a1c7b2e4d" /></label></div>
                <p className="bt-hint small">Die Einträge auf diesem Handy werden durch die der Familie ersetzt.</p>
                <button className="bt-act bt-gap" disabled={joinCode.length < 6 || busy} onClick={() => run(() => onJoin(joinCode, who))}>Beitreten</button>
              </div>
            )}
          </>
        )}
        {err && <p className="bt-accerr" role="alert">{err}</p>}
        <button className="bt-textbtn" onClick={() => run(() => onLeave("signout"))}>Abmelden</button>
      </div>
    );
  }

  // ---------- Verbunden
  const [cls, label] = STATUS[syncState] || STATUS.aus;
  const inviteCode = cloud.member.families && cloud.member.families.invite_code;
  const link = typeof window !== "undefined" && inviteCode
    ? `${window.location.origin}/babytakt?${fuerName ? `fuer=${encodeURIComponent(fuerName)}&` : ""}einladung=${inviteCode}`
    : "";
  const msg = `Lass uns Babytakt zusammen nutzen – dann sehen wir beide, wann geschlafen, getrunken und gewickelt wurde. Hier ist deine Einladung: ${link}`;
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: "Babytakt", text: msg }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch (e) { /* egal */ } };
  const me = cloud.user.id;
  const label2 = (w) => (w === "mama" ? "Mama" : w === "papa" ? "Papa" : "Familie");

  return (
    <div className="bt-acc">
      {gesperrt ? <KaufSuchen zugang={zugang} email={cloud.user.email} busy={busy} run={run} /> : <p className={"bt-accstate " + cls}><span />{label}</p>}
      {!gesperrt && <><div className="bt-members">
        {cloud.members.map((m) => (
          <div key={m.user_id} className="bt-member">
            <span className="bt-mini">{label2(m.who).slice(0, 1)}</span>
            <strong>{label2(m.who)}{m.user_id === me ? " (du)" : ""}</strong>
            {m.user_id === me && <em>{cloud.user.email}</em>}
          </div>
        ))}
      </div>
      {cloud.members.length < 2 && <p className="bt-hint small">Noch bist du allein in der Familie. Lade deinen Partner ein – danach seht ihr beide alles live.</p>}
      <div className="bt-two bt-gap">
        <button className="bt-act" onClick={share} disabled={!link}>Partner einladen</button>
        <button className="bt-act soft" onClick={copy} disabled={!link}>{copied ? "✓ Kopiert" : "Link kopieren"}</button>
      </div>
      <p className="bt-hint small">Wer den Link öffnet und sich anmeldet, tritt eurer Familie bei. Code: <strong className="bt-code">{inviteCode}</strong></p></>}
      {note && <p className="bt-saved" role="status">✓ {note}</p>}
      {err && <p className="bt-accerr" role="alert">{err}</p>}
      {confirm ? (
        <div className="bt-sheet">
          <p className="bt-hint">Konto endgültig löschen? Deine Anmeldung wird gelöscht. Bist du die letzte Person in der Familie, werden auch alle Daten der Familie gelöscht. Auf diesem Handy bleibt eine Kopie, bis du sie unten löschst.</p>
          <div className="bt-two bt-gap">
            <button className="bt-act soft" onClick={() => setConfirm(false)}>Abbrechen</button>
            <button className="bt-act" disabled={busy} onClick={() => run(async () => { await onLeave("delete"); setConfirm(false); })}>Endgültig löschen</button>
          </div>
        </div>
      ) : (
        <div className="bt-acclinks">
          <button className="bt-textbtn" onClick={() => run(() => onLeave("signout"))} disabled={busy}>Abmelden</button>
          <button className="bt-textbtn danger" onClick={() => setConfirm(true)}>Konto löschen</button>
        </div>
      )}
    </div>
  );
}
