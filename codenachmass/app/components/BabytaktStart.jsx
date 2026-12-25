"use client";
import BabytaktLogo from "./BabytaktLogo";
import BabytaktKonto from "./BabytaktKonto";

// Einrichtung beim ersten Öffnen: Baby → Mama/Papa → gemeinsam nutzen (freiwillig).
// Der Schritt wird mitgespeichert – wer für den Code in die E-Mail wechselt, macht danach hier weiter.
const STEPS = ["kind", "wer", "konto"];

export default function BabytaktStart({ step, setStep, baby, setBaby, birth, setBirth, maxBirth, today, by, setBy, cloud, syncState, invite, konto, onDone, onSample }) {
  const nr = STEPS.indexOf(step);
  const kidOk = !!birth && birth <= maxBirth;
  const name = baby.trim() || "euer Baby";
  // Nach dem Beitritt kommen Name und Geburtstag von der Familie – kurz abwarten
  const waiting = !!cloud.member && !birth && (syncState === "laedt" || syncState === "aus");
  const finish = () => (kidOk ? onDone() : setStep("kind"));
  return (
    <div className="bt-start">
      <div className="bt-startin">
        <span className="bt-startlogo"><BabytaktLogo size={56} /></span>
        {kidOk || !invite ? <span className="bt-startnr">Schritt {nr + 1} von {STEPS.length}</span> : null}

        {step === "kind" && (
          <>
            <h2>Willkommen bei Babytakt</h2>
            <p className="bt-hint">Für wen dürfen wir mitzählen? Hinweise und Tipps passen sich dem Alter an.</p>
            <div className="bt-form">
              <label>Name<input value={baby} maxLength={20} placeholder="Vorname" autoComplete="off" onChange={(e) => setBaby(e.target.value)} /></label>
              <label>Geburtstag<input type="date" value={birth} max={maxBirth} onChange={(e) => setBirth(e.target.value)} /></label>
            </div>
            <p className="bt-hint small">{birth > today ? "Noch unterwegs – schön! Nach der Geburt könnt ihr das Datum unter „Kinder & Profil“ anpassen." : "Noch nicht da? Tragt einfach den errechneten Termin ein."}</p>
            <button className="bt-act big bt-gap" disabled={!kidOk || !baby.trim()} onClick={() => (cloud.member ? onDone() : setStep("wer"))}>Weiter</button>
            <div className="bt-startlinks">
              {cloud.enabled && !cloud.member && <button className="bt-textbtn" onClick={() => setStep("konto")}>Ich habe schon ein Konto oder eine Einladung</button>}
              {!cloud.user && !invite && <button className="bt-textbtn" onClick={onSample}>Erst mit Beispieldaten umsehen</button>}
            </div>
          </>
        )}

        {step === "wer" && (
          <>
            <h2>Wer bist du?</h2>
            <p className="bt-hint">So seht ihr später, wer was eingetragen hat.</p>
            <div className="bt-optgroup">
              {[["papa", "Papa"], ["mama", "Mama"]].map(([k, l]) => <button key={k} className={by === k ? "on" : ""} onClick={() => setBy(k)}>{l}</button>)}
            </div>
            <button className="bt-act big bt-gap" onClick={() => (cloud.enabled ? setStep("konto") : onDone())}>Weiter</button>
            <div className="bt-startlinks"><button className="bt-textbtn" onClick={() => setStep("kind")}>← Zurück</button></div>
          </>
        )}

        {step === "konto" && (
          <>
            <h2>{cloud.member ? "Ihr seid verbunden" : invite ? "Du wurdest eingeladen" : "Zu zweit eintragen"}</h2>
            <BabytaktKonto cloud={cloud} syncState={syncState} by={by} invite={invite} {...konto} />
            {cloud.member ? (
              <button className="bt-act big bt-gap" disabled={waiting} onClick={finish}>{waiting ? "Einträge werden geladen …" : "Los geht’s"}</button>
            ) : (
              <div className="bt-startlinks">
                {kidOk && <button className="bt-act soft" onClick={onDone}>Später – erst mal ohne Konto</button>}
                <button className="bt-textbtn" onClick={() => setStep(kidOk ? "wer" : "kind")}>{kidOk ? "← Zurück" : "Ohne Einladung oder Konto starten"}</button>
                {kidOk && <p className="bt-hint small">Ohne Konto bleiben die Einträge von {name} nur auf diesem Handy. Du kannst euch jederzeit unter „Kinder & Profil“ verbinden.</p>}
              </div>
            )}
          </>
        )}
        <p className="bt-legal">Orientierungswerte, kein medizinischer Rat · <a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a></p>
      </div>
      <StartStil />
    </div>
  );
}

// Auch für die Sperrseite (BabytaktSperre)
export function StartStil() {
  return (
    <>
    <style jsx global>{`
      .bt-start{overflow-y:auto;padding:calc(28px + env(safe-area-inset-top)) 22px calc(28px + env(safe-area-inset-bottom));flex:1;min-height:0}
      .bt-startin{max-width:420px;margin:0 auto}
      .bt-startlogo{display:block;margin-bottom:18px}
      .bt-startnr{display:block;font-size:12.5px;font-weight:600;color:var(--muted);margin-bottom:4px}
      .bt-start h2{font-family:var(--disp);font-size:26px;line-height:1.2;margin:0 0 6px;color:var(--ink)}
      .bt-start .bt-form,.bt-start .bt-optgroup{margin-top:16px}
      .bt-startlinks{display:flex;flex-direction:column;align-items:flex-start;gap:4px;margin-top:12px}
      .bt-startlinks .bt-textbtn{margin:0;padding:10px 0}
      .bt .bt-act:disabled{opacity:.5;cursor:default}
    `}</style>
    </>
  );
}
