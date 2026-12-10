"use client";
import { useEffect, useState } from "react";
import { useFx, FxLayer } from "./BabytaktFx";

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

// Gebiss-Grafik (Blick von oben): Zahnbreiten je Position, Bogen als Halbellipse, Zähne nach Bogenlänge verteilt
const GW = 340, GH = 320, GCX = 170;
const ARCH = { o: { cy: 150, s: -1 }, u: { cy: 182, s: 1 } };
const ARX = 120, ARY = 104, A0 = 0.07 * Math.PI, A1 = 0.93 * Math.PI;
const archPt = (jaw, a) => ({ x: GCX - ARX * Math.cos(a), y: ARCH[jaw].cy + ARCH[jaw].s * ARY * Math.sin(a) });
const WIDTHS = [27, 25, 21, 19, 21, 21, 19, 21, 25, 27]; // Backenzähne breit, Schneidezähne schmal
const KIND = (i) => (i === 0 || i === 9 || i === 1 || i === 8 ? "molar" : i === 2 || i === 7 ? "canine" : "incisor");
const GEO = (() => {
  const n = 600, pts = [], cum = [0];
  for (let k = 0; k <= n; k++) pts.push(A0 + (A1 - A0) * (k / n));
  const P = pts.map((a) => archPt("o", a));
  for (let k = 1; k <= n; k++) cum.push(cum[k - 1] + Math.hypot(P[k].x - P[k - 1].x, P[k].y - P[k - 1].y));
  const total = cum[n], sum = WIDTHS.reduce((x, y) => x + y, 0), gap = 2.5;
  const k = (total - gap * 11) / sum;
  const out = {};
  ["o", "u"].forEach((jaw) => {
    let acc = 0;
    WIDTHS.forEach((w0, i) => {
      const w = w0 * k, target = (total - (sum * k + gap * 9)) / 2 + acc + w / 2;
      acc += w + gap;
      let j = cum.findIndex((c) => c >= target); if (j < 0) j = n;
      const a = pts[j], pt = archPt(jaw, a);
      // Zahn entlang der Tangente des Bogens drehen
      const rot = (Math.atan2(ARCH[jaw].s * ARY * Math.cos(a), ARX * Math.sin(a)) * 180) / Math.PI;
      const kind = KIND(i);
      out[`${jaw}${i}`] = { ...pt, rot, w, d: kind === "incisor" ? w * 0.86 : w * 0.96, kind };
    });
  });
  return out;
})();
const gumPath = (jaw) => {
  let d = "";
  for (let k = 0; k <= 40; k++) { const p = archPt(jaw, A0 + (A1 - A0) * (k / 40)); d += `${k ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`; }
  return d;
};
// Übliche Reihenfolge des Durchbruchs (Richtwerte, jedes Kind ist anders)
const ORDER = [
  [["u4", "u5"], "unten die mittleren Schneidezähne", "etwa 6–10 Monate"],
  [["o4", "o5"], "oben die mittleren Schneidezähne", "etwa 8–12 Monate"],
  [["o3", "o6"], "oben die seitlichen Schneidezähne", "etwa 9–13 Monate"],
  [["u3", "u6"], "unten die seitlichen Schneidezähne", "etwa 10–16 Monate"],
  [["o1", "o8", "u1", "u8"], "die ersten Backenzähne", "etwa 13–19 Monate"],
  [["o2", "o7", "u2", "u7"], "die Eckzähne", "etwa 16–23 Monate"],
  [["o0", "o9", "u0", "u9"], "die zweiten Backenzähne", "etwa 23–33 Monate"],
];
const SPARKS = [[-26, -20], [24, -22], [30, 10], [-30, 12], [0, 30], [2, -32]];

function Tooth({ g }) {
  const { w, d, kind } = g;
  return (
    <>
      <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={kind === "molar" ? w * 0.3 : kind === "canine" ? w * 0.46 : d * 0.46} className="enamel" />
      {kind === "molar" && <path d={`M${-w * 0.26},${-d * 0.02} Q0,${d * 0.14} ${w * 0.26},${-d * 0.02} M0,${-d * 0.28} L0,${d * 0.06}`} className="groove" />}
      {kind === "canine" && <path d={`M${-w * 0.22},${d * 0.12} L0,${-d * 0.14} L${w * 0.22},${d * 0.12}`} className="groove" />}
      {kind === "incisor" && <path d={`M${-w * 0.3},0 L${w * 0.3},0`} className="groove" />}
      <ellipse cx={-w * 0.17} cy={-d * 0.17} rx={w * 0.13} ry={d * 0.1} className="shine" />
    </>
  );
}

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
  const [fxList, boom] = useFx();
  const [pop, setPop] = useState(null); // { id, k } – gerade gewachsener Zahn (Funkeln)
  const [leaving, setLeaving] = useState(null); // Zahn, der gerade wieder verschwindet
  const [intro, setIntro] = useState(false); // Gebiss baut sich beim Öffnen Zahn für Zahn auf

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
  useEffect(() => { if (view !== "zaehne") return; setIntro(true); const t = setTimeout(() => setIntro(false), 2200); return () => clearTimeout(t); }, [view, kidId]);
  useEffect(() => { if (!pop) return; const t = setTimeout(() => setPop(null), 1100); return () => clearTimeout(t); }, [pop]);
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
        <button className="bt-act" disabled={!!formErr} onClick={(e) => { if (!formErr && !form.id) boom(form.kind === "m" ? "star" : "heart", e); saveForm(); }}>Speichern</button>
      </div>
      {form.id && <button className="bt-textbtn" onClick={removeItem}>Eintrag löschen</button>}
    </div>
  );

  // Zahngrafik: Antippen lässt den Zahn sofort wachsen (Datum heute, danach änderbar)
  const growTooth = (id) => {
    const first = Object.keys(data.teeth).length === 0;
    setData((d) => ({ ...d, teeth: { ...d.teeth, [id]: new Date(`${isoDate(now)}T12:00:00`).getTime() } }));
    setTooth(id); setToothDate(isoDate(now)); setPop({ id, k: Date.now() });
    const n = Object.keys(data.teeth).length + 1;
    setMsg(first ? "Der erste Zahn – herzlichen Glückwunsch!" : n === 20 ? "Alle 20 Milchzähne sind da!" : `Zahn Nummer ${n} ist da.`);
  };
  const tapTooth = (id) => {
    if (leaving) return;
    if (data.teeth[id]) { setTooth(tooth === id ? null : id); setToothDate(isoDate(data.teeth[id])); }
    else growTooth(id);
  };
  const removeTooth = (id) => {
    setTooth(null); setLeaving(id);
    setTimeout(() => { setData((d) => { const tt = { ...d.teeth }; delete tt[id]; return { ...d, teeth: tt }; }); setLeaving(null); }, 380);
  };
  const setToothDay = (v) => {
    setToothDate(v);
    const ts = v ? new Date(`${v}T12:00:00`).getTime() : null;
    if (ts && ts <= now + DAY && tooth) setData((d) => ({ ...d, teeth: { ...d.teeth, [tooth]: ts } }));
  };
  const rank = Object.fromEntries(teethDone.map(([id], i) => [id, i]));
  const nextGroup = ORDER.find(([ids]) => ids.some((id) => !data.teeth[id]));
  const nextIds = new Set(nextGroup ? nextGroup[0].filter((id) => !data.teeth[id]) : []);

  return (
    <>
      <FxLayer list={fxList} />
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
          <div className="bt-gebiss">
            <svg className="bt-teeth" viewBox={`0 0 ${GW} ${GH}`} role="img" aria-label={`Gebiss: ${teethDone.length} von 20 Milchzähnen`}>
              <defs>
                <radialGradient id="bt-enamel" cx="38%" cy="32%" r="75%"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#F1EAF6" /></radialGradient>
              </defs>
              {["o", "u"].map((jaw) => (
                <g key={jaw}>
                  <path d={gumPath(jaw)} className="gum1" />
                  <path d={gumPath(jaw)} className="gum2" />
                </g>
              ))}
              <text x={GCX} y={104} textAnchor="middle" className="jaw">Oberkiefer</text>
              <text x={GCX} y={240} textAnchor="middle" className="jaw">Unterkiefer</text>
              <text x={GCX} y={172} textAnchor="middle" className={"count" + (pop ? " bump" : "")} key={teethDone.length}>{teethDone.length}<tspan className="of" dx="3">/ 20</tspan></text>
              <text x={6} y={170} className="side">rechts</text>
              <text x={GW - 6} y={170} textAnchor="end" className="side">links</text>
              {TEETH.map((t) => {
                const g = GEO[t.id], on = !!data.teeth[t.id], out = leaving === t.id;
                const delay = intro && on && !(pop && pop.id === t.id) ? 120 + (rank[t.id] || 0) * 70 : 0;
                return (
                  <g key={t.id} transform={`translate(${g.x.toFixed(1)} ${g.y.toFixed(1)}) rotate(${g.rot.toFixed(1)})`} className={"tooth" + (tooth === t.id ? " sel" : "")} onClick={() => tapTooth(t.id)} role="button" aria-label={`${t.name}${on ? " – ist da" : " – antippen, wenn er da ist"}`}>
                    {!on && <ellipse rx={g.w * 0.36} ry={g.d * 0.32} className={"bud" + (nextIds.has(t.id) ? " next" : "")} />}
                    {on && <g className={"tw" + (out ? " out" : "")} style={delay ? { animationDelay: `${delay}ms` } : undefined}><Tooth g={g} /></g>}
                    <circle r={Math.max(g.w, g.d) / 2 + 3} className="hit" />
                  </g>
                );
              })}
              {pop && GEO[pop.id] && (
                <g key={pop.k} transform={`translate(${GEO[pop.id].x.toFixed(1)} ${GEO[pop.id].y.toFixed(1)})`} className="sparks">
                  {SPARKS.map(([dx, dy], k) => (
                    <path key={k} d="M0,-4.5 L1.2,-1.2 L4.5,0 L1.2,1.2 L0,4.5 L-1.2,1.2 L-4.5,0 L-1.2,-1.2Z" className={"spark s" + (k % 3)} style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${120 + k * 40}ms` }} />
                  ))}
                </g>
              )}
            </svg>
          </div>
          <div className="bt-tbar" aria-hidden="true"><span style={{ width: `${(teethDone.length / 20) * 100}%` }} /></div>
          <p className="bt-hint small center">{teethDone.length === 0 ? "Tippe auf die Stelle, an der der erste Zahn durchgebrochen ist." : teethDone.length === 20 ? "Das Milchgebiss ist komplett." : "Tippe auf eine Stelle, wenn dort ein Zahn durchgebrochen ist. Aus der Sicht des Babys."}</p>
          {nextGroup && !tooth && (
            <div className="bt-tnext"><span className="bt-tdot" /><p>Als Nächstes kommen meist <strong>{nextGroup[1]}</strong> ({nextGroup[2]}). Jedes Kind ist anders – die Reihenfolge darf auch abweichen.</p></div>
          )}
          {tooth && data.teeth[tooth] && (
            <div className="bt-sheet">
              <strong className="bt-tname">{TEETH.find((t) => t.id === tooth).name}</strong>
              <div className="bt-form3"><label>Durchgebrochen am<input type="date" value={toothDate} max={isoDate(now)} onChange={(e) => setToothDay(e.target.value)} /></label></div>
              <div className="bt-two bt-gap">
                <button className="bt-act soft" onClick={() => removeTooth(tooth)}>Zahn entfernen</button>
                <button className="bt-act" onClick={() => setTooth(null)}>Fertig</button>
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
        .bt-gebiss{margin-top:10px;background:linear-gradient(180deg,#FFF7FA,#FDF1F6);border:1.5px solid #F6DCE6;border-radius:26px;padding:6px 4px 2px}
        .bt-teeth{width:100%;height:auto;display:block;-webkit-tap-highlight-color:transparent;user-select:none}
        .bt-teeth .gum1{fill:none;stroke:#F5BFCE;stroke-width:42;stroke-linecap:round;stroke-linejoin:round}
        .bt-teeth .gum2{fill:none;stroke:#FAD4DF;stroke-width:31;stroke-linecap:round;stroke-linejoin:round}
        .bt-teeth .tooth{cursor:pointer}
        .bt-teeth .hit{fill:transparent}
        .bt-teeth .bud{fill:#F2A9BD;opacity:.55;transition:opacity .2s}
        .bt-teeth .bud.next{fill:#EE97B0;opacity:.9;transform-box:fill-box;transform-origin:center;animation:btBud 1.8s ease-in-out infinite}
        .bt-teeth .tooth:active .bud{opacity:1}
        .bt-teeth .tw{transform-box:fill-box;transform-origin:center;animation:btGrow .75s cubic-bezier(.3,1.5,.5,1) both}
        .bt-teeth .tw.out{animation:btShrink .38s ease-in both}
        .bt-teeth .enamel{fill:url(#bt-enamel);stroke:#DCCBE6;stroke-width:1.3}
        .bt-teeth .groove{fill:none;stroke:#E4D6EA;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round}
        .bt-teeth .shine{fill:#fff;opacity:.95}
        .bt-teeth .tooth.sel .enamel{stroke:var(--t);stroke-width:1.8}
        .bt-teeth .tooth.sel .bud{opacity:1}
        .bt-teeth .spark{transform-box:fill-box;transform-origin:center;opacity:0;animation:btSpark .8s ease-out forwards}
        .bt-teeth .spark.s0{fill:#F6C453}.bt-teeth .spark.s1{fill:#EE97B0}.bt-teeth .spark.s2{fill:#B9A6F0}
        .bt-teeth text{font:11px var(--sans);fill:var(--muted)}
        .bt-teeth text.jaw{font-weight:700;fill:var(--t);font-size:11.5px;letter-spacing:.02em}
        .bt-teeth text.count{font:700 30px var(--serif, var(--sans));fill:var(--ink)}
        .bt-teeth text.count.bump{transform-box:fill-box;transform-origin:center;animation:btCount .5s ease-out}
        .bt-teeth text.count .of{font:600 13px var(--sans);fill:var(--muted)}
        .bt-tbar{height:8px;border-radius:99px;background:#F6E6EE;margin:12px 6px 0;overflow:hidden}
        .bt-tbar span{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#F5BFCE,var(--c));transition:width .6s cubic-bezier(.3,1.3,.5,1)}
        .bt-tnext{display:flex;gap:10px;align-items:flex-start;background:#fff;border:1.5px solid var(--line);border-radius:18px;padding:11px 12px;margin-top:10px}
        .bt-tnext p{font-size:13px;line-height:1.45;color:var(--muted)}
        .bt-tnext strong{color:var(--ink)}
        .bt-tdot{flex-shrink:0;width:12px;height:12px;border-radius:50%;background:#EE97B0;margin-top:3px;animation:btBud 1.8s ease-in-out infinite}
        @keyframes btGrow{0%{transform:scale(0) rotate(-12deg);opacity:0}45%{opacity:1}70%{transform:scale(1.18) rotate(4deg)}85%{transform:scale(.95) rotate(-1deg)}100%{transform:scale(1) rotate(0);opacity:1}}
        @keyframes btShrink{0%{transform:scale(1);opacity:1}100%{transform:scale(0);opacity:0}}
        @keyframes btBud{0%,100%{transform:scale(1)}50%{transform:scale(1.25)}}
        @keyframes btSpark{0%{opacity:0;transform:translate(0,0) scale(.3)}30%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1.1) rotate(90deg)}}
        @keyframes btCount{0%{transform:scale(1)}40%{transform:scale(1.25)}100%{transform:scale(1)}}
        @media (prefers-reduced-motion:reduce){.bt-teeth .tw,.bt-teeth .bud.next,.bt-teeth .spark,.bt-teeth text.count.bump,.bt-tdot{animation:none!important;opacity:1}.bt-teeth .spark{display:none}}
        .bt-tname{display:block;font-size:14.5px;margin-bottom:8px}
        .bt.full .bt-mform input,.bt.full .bt-mform textarea{font-size:16px}
      `}</style>
    </>
  );
}
