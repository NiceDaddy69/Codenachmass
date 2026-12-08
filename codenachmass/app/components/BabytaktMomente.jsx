"use client";
import { useEffect, useState } from "react";

// Momente: Meilensteine, Tagebuch und Zahngrafik – je Kind gespeichert, nur auf dem Gerät.
const DAY = 86400000;
const pad = (n) => String(n).padStart(2, "0");
const isoDate = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dateLong = (ts) => new Date(ts).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
const uid = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const keyFor = (kidId) => `babytakt-momente-${kidId}`;

export const MILESTONES = [
  "Erstes Lächeln", "Hebt das Köpfchen", "Erstes Lachen", "Greift nach Spielzeug", "Dreht sich auf den Bauch",
  "Dreht sich auf den Rücken", "Erster Brei", "Sitzt ohne Hilfe", "Krabbelt", "Zieht sich hoch",
  "Erstes Wort", "Erste Schritte", "Erste Nacht durchgeschlafen",
];
// 20 Milchzähne, je Kiefer von rechts (aus Sicht des Babys) nach links
const TYPES = ["zweiter Backenzahn", "erster Backenzahn", "Eckzahn", "seitlicher Schneidezahn", "mittlerer Schneidezahn"];
const TEETH = ["o", "u"].flatMap((jaw) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
  const side = i < 5 ? "rechts" : "links";
  const type = i < 5 ? TYPES[i] : TYPES[9 - i];
  return { id: `${jaw}${i}`, jaw, i, name: `${jaw === "o" ? "Oben" : "Unten"} ${side}: ${type}`, big: type.includes("Backenzahn") };
}));

function sampleMomente(birthTs, now) {
  const at = (d) => Math.min(birthTs + d * DAY + 15 * 3600000, now - DAY);
  return {
    miles: [
      { id: uid(), t: at(42), title: "Erstes Lächeln", note: "Beim Wickeln – einfach so. Wir sind dahingeschmolzen." },
      { id: uid(), t: at(62), title: "Hebt das Köpfchen", note: "" },
      { id: uid(), t: at(105), title: "Erstes Lachen", note: "Papa hat Grimassen geschnitten." },
      { id: uid(), t: at(124), title: "Greift nach Spielzeug", note: "Die Rassel lässt sie nicht mehr los." },
      { id: uid(), t: at(152), title: "Dreht sich auf den Bauch", note: "" },
      { id: uid(), t: at(157), title: "Erster Brei", note: "Karotte. Die Hälfte landete auf dem Lätzchen." },
    ],
    diary: [
      { id: uid(), t: now - 2 * DAY, text: "Heute zum ersten Mal im Kinderwagen ohne Liegeschale gesessen und alles neugierig angeschaut." },
      { id: uid(), t: now - 9 * DAY, text: "Babyschwimmen: erst skeptisch, dann ganz entspannt auf Papas Arm." },
    ],
    teeth: {},
  };
}

// Foto verkleinern (längste Seite 520 px), damit es im Gerätespeicher klein bleibt
const shrink = (file, cb) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 520 / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); cb(c.toDataURL("image/jpeg", 0.78));
  };
  img.onerror = () => { URL.revokeObjectURL(url); cb(null); };
  img.src = url;
};

export default function BabytaktMomente({ kidId, babyName, birthTs, sample, now }) {
  const [view, setView] = useState("meilensteine");
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null); // { kind: "m" | "d", id?, title, date, note, photo }
  const [tooth, setTooth] = useState(null);
  const [toothDate, setToothDate] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let v = null;
    try { v = JSON.parse(window.localStorage.getItem(keyFor(kidId)) || "null"); } catch (e) { v = null; }
    setData(v && v.miles ? v : sample ? sampleMomente(birthTs, now) : { miles: [], diary: [], teeth: {} });
    setForm(null); setTooth(null);
  }, [kidId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!data) return;
    try { window.localStorage.setItem(keyFor(kidId), JSON.stringify(data)); }
    catch (e) { setMsg("Der Speicher ist voll – bitte ein paar Fotos entfernen."); }
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(""), 4000); return () => clearTimeout(t); }, [msg]);

  if (!data) return <p className="bt-hint">Wird geladen …</p>;
  const ageAt = (t) => {
    const d = Math.max(0, Math.floor((t - birthTs) / DAY)), m = Math.floor(d / 30.44);
    return d < 14 ? `mit ${d} ${d === 1 ? "Tag" : "Tagen"}` : m < 2 ? `mit ${Math.floor(d / 7)} Wochen` : `mit ${m} Monaten`;
  };
  const teethDone = Object.entries(data.teeth).sort((a, b) => a[1] - b[1]);
  const firstTooth = teethDone[0];
  const milesSorted = [...data.miles].sort((a, b) => b.t - a.t);
  const doneTitles = new Set(data.miles.map((m) => m.title));
  const open = MILESTONES.filter((m) => !doneTitles.has(m));
  const diary = [...data.diary].sort((a, b) => b.t - a.t);

  const openForm = (kind, item = null, title = "") => setForm({
    kind, id: item?.id || null, title: item?.title || title, date: isoDate(item?.t || now), note: item ? (kind === "m" ? item.note : item.text) : "", photo: item?.photo || null,
  });
  const formTs = form && form.date ? new Date(`${form.date}T12:00:00`).getTime() : null;
  const formErr = !form ? "" : !formTs ? "Bitte ein Datum wählen." : formTs > now + DAY ? "Das Datum liegt in der Zukunft." : form.kind === "m" && !form.title.trim() ? "Wie heißt der Meilenstein?" : form.kind === "d" && !form.note.trim() && !form.photo ? "Schreib ein paar Worte oder füg ein Foto hinzu." : "";
  const saveForm = () => {
    if (formErr) return;
    const item = form.kind === "m"
      ? { id: form.id || uid(), t: formTs, title: form.title.trim(), note: form.note.trim(), photo: form.photo }
      : { id: form.id || uid(), t: formTs, text: form.note.trim(), photo: form.photo };
    const listKey = form.kind === "m" ? "miles" : "diary";
    setData((d) => ({ ...d, [listKey]: form.id ? d[listKey].map((x) => (x.id === form.id ? item : x)) : [...d[listKey], item] }));
    setMsg(form.kind === "m" ? `„${item.title}“ gespeichert.` : "Eintrag gespeichert.");
    setForm(null);
  };
  const removeItem = () => {
    const listKey = form.kind === "m" ? "miles" : "diary";
    setData((d) => ({ ...d, [listKey]: d[listKey].filter((x) => x.id !== form.id) }));
    setForm(null);
  };
  const onPhoto = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) shrink(f, (p) => (p ? setForm((x) => ({ ...x, photo: p })) : setMsg("Das Foto konnte nicht geladen werden."))); };

  const FormSheet = form && (
    <div className="bt-sheet bt-mform">
      {form.kind === "m" && <label>Meilenstein<input value={form.title} maxLength={40} onChange={(e) => setForm((x) => ({ ...x, title: e.target.value }))} placeholder="z. B. Erstes Mal Papa gesagt" /></label>}
      <label>Datum<input type="date" value={form.date} max={isoDate(now)} onChange={(e) => setForm((x) => ({ ...x, date: e.target.value }))} /></label>
      <label>{form.kind === "m" ? "Notiz (optional)" : "Was ist passiert?"}<textarea rows={3} maxLength={400} value={form.note} onChange={(e) => setForm((x) => ({ ...x, note: e.target.value }))} placeholder={form.kind === "m" ? "Wie war es?" : `Ein schöner Moment mit ${babyName} …`} /></label>
      <div className="bt-mphoto">
        {form.photo ? <img src={form.photo} alt="Foto zum Eintrag" /> : <span>Kein Foto</span>}
        <div>
          <label className="bt-act soft bt-picbtn">{form.photo ? "Foto ändern" : "Foto hinzufügen"}<input type="file" accept="image/*" onChange={onPhoto} /></label>
          {form.photo && <button className="bt-textbtn" onClick={() => setForm((x) => ({ ...x, photo: null }))}>Foto entfernen</button>}
        </div>
      </div>
      {formErr && <p className="bt-hint small">{formErr}</p>}
      <div className="bt-two bt-gap">
        <button className="bt-act soft" onClick={() => setForm(null)}>Abbrechen</button>
        <button className="bt-act" disabled={!!formErr} onClick={saveForm}>Speichern</button>
      </div>
      {form.id && <button className="bt-textbtn" onClick={removeItem}>Eintrag löschen</button>}
    </div>
  );

  // Zahngrafik: zwei Bögen mit je 10 Zähnen
  const W = 320, H = 296, cx = 160;
  const pos = (t) => {
    const a = Math.PI * (0.08 + 0.84 * (t.i / 9));
    const x = cx - 118 * Math.cos(a);
    const y = t.jaw === "o" ? 128 - 84 * Math.sin(a) : 166 + 84 * Math.sin(a);
    return { x, y };
  };

  return (
    <>
      <div className="bt-seg bt-segtop" role="tablist">
        {[["meilensteine", "Meilensteine"], ["tagebuch", "Tagebuch"], ["zaehne", "Zähne"]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={view === k} className={view === k ? "on" : ""} onClick={() => { setView(k); setForm(null); }}>{l}</button>
        ))}
      </div>

      {view === "meilensteine" && (
        <>
          {!form && <button className="bt-act bt-gap" onClick={() => openForm("m")}>+ Meilenstein festhalten</button>}
          {form && !form.id && FormSheet}
          {msg && <p className="bt-saved" role="status">✓ {msg}</p>}
          {open.length > 0 && !form && (
            <>
              <span className="bt-cap sp">Noch vor euch – antippen, wenn es so weit ist</span>
              <div className="bt-sugg">{open.map((m) => <button key={m} onClick={() => openForm("m", null, m)}>+ {m}</button>)}</div>
            </>
          )}
          <span className="bt-cap sp">{babyName}s Meilensteine</span>
          {firstTooth && !doneTitles.has("Erster Zahn") && (
            <div className="bt-mile"><span className="bt-mdot" /><div><strong>Erster Zahn</strong><em>{dateLong(firstTooth[1])} · {ageAt(firstTooth[1])} · aus der Zahngrafik</em></div></div>
          )}
          {milesSorted.length === 0 && !firstTooth && <p className="bt-empty">Noch keine Meilensteine. Der erste kommt bestimmt bald!</p>}
          {milesSorted.map((m) => (
            <div key={m.id}>
              <button className="bt-mile" onClick={() => (form && form.id === m.id ? setForm(null) : openForm("m", m))}>
                {m.photo ? <img src={m.photo} alt="" /> : <span className="bt-mdot" />}
                <div><strong>{m.title}</strong><em>{dateLong(m.t)} · {ageAt(m.t)}</em>{m.note && <p>{m.note}</p>}</div>
              </button>
              {form && form.id === m.id && FormSheet}
            </div>
          ))}
        </>
      )}

      {view === "tagebuch" && (
        <>
          {!form && <button className="bt-act bt-gap" onClick={() => openForm("d")}>+ Neuer Eintrag</button>}
          {form && !form.id && FormSheet}
          {msg && <p className="bt-saved" role="status">✓ {msg}</p>}
          {diary.length === 0 && <p className="bt-empty">Hier sammelt ihr die kleinen Momente, die man sonst vergisst.</p>}
          {diary.map((x) => (
            <div key={x.id}>
              <button className="bt-diary" onClick={() => (form && form.id === x.id ? setForm(null) : openForm("d", x))}>
                {x.photo && <img src={x.photo} alt="" />}
                <em>{dateLong(x.t)} · {ageAt(x.t)}</em>
                {x.text && <p>{x.text}</p>}
              </button>
              {form && form.id === x.id && FormSheet}
            </div>
          ))}
        </>
      )}

      {view === "zaehne" && (
        <>
          <p className="bt-intro">{teethDone.length} von 20 Milchzähnen{teethDone.length ? ` · zuletzt ${dateLong(teethDone[teethDone.length - 1][1])}` : ""}</p>
          <svg className="bt-teeth" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Zahngrafik">
            <text x={cx} y={16} textAnchor="middle" className="jaw">Oberkiefer</text>
            <text x={cx} y={H - 4} textAnchor="middle" className="jaw">Unterkiefer</text>
            <text x={6} y={151} className="side">rechts</text>
            <text x={W - 6} y={151} textAnchor="end" className="side">links</text>
            {TEETH.map((t) => {
              const p = pos(t), r = t.big ? 14 : 11, on = !!data.teeth[t.id];
              return (
                <g key={t.id} onClick={() => { setTooth(t.id); setToothDate(isoDate(data.teeth[t.id] || now)); }} className={"tooth" + (on ? " on" : "") + (tooth === t.id ? " sel" : "")} role="button" aria-label={t.name}>
                  <rect x={p.x - r} y={p.y - r} width={r * 2} height={r * 2} rx={r * 0.75} />
                </g>
              );
            })}
          </svg>
          <p className="bt-hint small center">Aus der Sicht des Babys. Tippe auf einen Zahn, wenn er da ist.</p>
          {tooth && (
            <div className="bt-sheet">
              <strong className="bt-tname">{TEETH.find((t) => t.id === tooth).name}</strong>
              <div className="bt-form3"><label>Durchgebrochen am<input type="date" value={toothDate} max={isoDate(now)} onChange={(e) => setToothDate(e.target.value)} /></label></div>
              <div className="bt-two bt-gap">
                {data.teeth[tooth]
                  ? <button className="bt-act soft" onClick={() => { setData((d) => { const tt = { ...d.teeth }; delete tt[tooth]; return { ...d, teeth: tt }; }); setTooth(null); }}>Entfernen</button>
                  : <button className="bt-act soft" onClick={() => setTooth(null)}>Abbrechen</button>}
                <button className="bt-act" disabled={!toothDate} onClick={() => { setData((d) => ({ ...d, teeth: { ...d.teeth, [tooth]: new Date(`${toothDate}T12:00:00`).getTime() } })); setTooth(null); setMsg(Object.keys(data.teeth).length === 0 ? "Der erste Zahn – herzlichen Glückwunsch!" : "Zahn gespeichert."); }}>Speichern</button>
              </div>
            </div>
          )}
          {msg && <p className="bt-saved" role="status">✓ {msg}</p>}
          {teethDone.length > 0 && (
            <div className="bt-log">
              {[...teethDone].reverse().map(([id, t]) => (
                <div className="bt-row" key={id}><span className="bt-rt">{new Date(t).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" })}</span><span className="bt-rw">{TEETH.find((x) => x.id === id).name} · {ageAt(t)}</span></div>
              ))}
            </div>
          )}
        </>
      )}

      <style jsx global>{`
        .bt-mile{display:flex;gap:12px;align-items:flex-start;width:100%;text-align:left;background:#fff;border:1.5px solid var(--line);border-radius:20px;padding:12px;margin-top:8px;cursor:pointer;font-family:var(--sans);color:var(--ink)}
        .bt-mile img{width:64px;height:64px;border-radius:14px;object-fit:cover;flex-shrink:0}
        .bt-mdot{flex-shrink:0;width:14px;height:14px;border-radius:50%;background:var(--c);margin:4px 4px 0}
        .bt-mile strong{display:block;font-size:15px}
        .bt-mile em{display:block;font-style:normal;font-size:12px;color:var(--muted);margin-top:2px}
        .bt-mile p{font-size:13.5px;margin-top:6px;line-height:1.45}
        .bt-diary{display:block;width:100%;text-align:left;background:#fff;border:1.5px solid var(--line);border-radius:20px;padding:12px;margin-top:10px;cursor:pointer;font-family:var(--sans);color:var(--ink)}
        .bt-diary img{width:100%;max-height:240px;object-fit:cover;border-radius:14px;margin-bottom:8px}
        .bt-diary em{display:block;font-style:normal;font-size:12px;font-weight:600;color:var(--t)}
        .bt-diary p{font-size:14.5px;line-height:1.5;margin-top:4px}
        .bt-mform{margin-top:10px;display:flex;flex-direction:column;gap:10px}
        .bt-mform label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--muted)}
        .bt-mform input,.bt-mform textarea{font:500 15px var(--sans);color:var(--ink);border:1.5px solid var(--line);border-radius:14px;padding:11px 12px;background:#fff;width:100%;resize:vertical}
        .bt-mphoto{display:flex;gap:12px;align-items:center}
        .bt-mphoto img,.bt-mphoto>span{width:72px;height:72px;border-radius:14px;object-fit:cover;flex-shrink:0}
        .bt-mphoto>span{display:grid;place-items:center;background:#fff;border:1.5px dashed var(--c);font-size:11.5px;color:var(--muted);text-align:center}
        .bt-mphoto .bt-textbtn{margin:6px 0 0;padding:2px 0;font-size:12.5px}
        .bt-teeth{width:100%;height:auto;display:block;margin-top:4px}
        .bt-teeth .tooth{cursor:pointer}
        .bt-teeth .tooth rect{fill:#fff;stroke:#D8CFE3;stroke-width:2}
        .bt-teeth .tooth.on rect{fill:var(--c);stroke:var(--t)}
        .bt-teeth .tooth.sel rect{stroke:var(--t);stroke-width:3}
        .bt-teeth text{font:11px var(--sans);fill:var(--muted)}
        .bt-teeth text.jaw{font-weight:700;fill:var(--t)}
        .bt-tname{display:block;font-size:14.5px;margin-bottom:8px}
        .bt.full .bt-mform input,.bt.full .bt-mform textarea{font-size:16px}
      `}</style>
    </>
  );
}
