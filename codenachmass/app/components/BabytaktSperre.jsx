"use client";
import { useState } from "react";
import BabytaktLogo from "./BabytaktLogo";
import BabytaktKonto from "./BabytaktKonto";
import { StartStil } from "./BabytaktStart";
import { ANGEBOT } from "../herrgeis/angebot";

const KAUFEN = ANGEBOT.kasse || "/herrgeis#angebot";

// Steht vor der App, solange kein Zugang da ist: anmelden, Kauf finden oder Einladung annehmen.
export default function BabytaktSperre({ zugang, cloud, by, invite, onNoInvite, konto }) {
  const [busy, setBusy] = useState(false);
  const { stand } = zugang;
  const again = async () => { setBusy(true); await zugang.pruefen(); setBusy(false); };
  return (
    <div className="bt-start">
      <div className="bt-startin">
        <span className="bt-startlogo"><BabytaktLogo size={56} /></span>
        {stand === "prueft" && <p className="bt-hint" role="status">Einen Moment …</p>}
        {stand === "offline" && (
          <>
            <h2>Keine Verbindung</h2>
            <p className="bt-hint">Beim ersten Start braucht Babytakt Internet. Danach läuft es auch ohne.</p>
            <button className="bt-act big bt-gap" disabled={busy} onClick={again}>{busy ? "Einen Moment …" : "Noch einmal versuchen"}</button>
          </>
        )}
        {stand === "gesperrt" && (
          <>
            {cloud.member ? (
              <>
                <h2>Euer Zugang ist beendet</h2>
                <p className="bt-hint">Der Kauf zu eurer Familie wurde zurückgegeben oder zurückgebucht. Eure Einträge sind weiter gespeichert. Mit einem neuen Kauf geht es genau da weiter, wo ihr aufgehört habt.</p>
              </>
            ) : (
              <>
                <h2>{invite ? "Du wurdest eingeladen" : "Schon gekauft?"}</h2>
                {!invite && !cloud.user && <p className="bt-hint">Dann melde dich mit der E-Mail-Adresse vom Kauf an. Wenn dein Partner schon dabei ist, lass dir den Einladungslink schicken. Ein Kauf reicht für die ganze Familie.</p>}
              </>
            )}
            <BabytaktKonto cloud={cloud} syncState="aus" by={by} invite={invite} zugang={zugang} gesperrt {...konto} />
            <div className="bt-startlinks">
              {invite && !cloud.member
                ? <button className="bt-textbtn" onClick={onNoInvite}>Ohne Einladung weiter</button>
                : <a className="bt-textbtn" href={KAUFEN}>Babytakt kaufen</a>}
            </div>
          </>
        )}
        <p className="bt-legal">Fragen zum Zugang? <a href="mailto:lukas@codenachmass.de">lukas@codenachmass.de</a> · <a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a></p>
      </div>
      <StartStil />
    </div>
  );
}
