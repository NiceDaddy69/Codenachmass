"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// Konten & gemeinsamer Abgleich über Supabase (Rechenzentrum Frankfurt).
// URL und Publishable Key sind für den Browser gedacht und dürfen öffentlich sein;
// geschützt werden die Daten durch die Schutzregeln in supabase/babytakt.sql.
export const SUPA_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://inaysicyxeqxaocgyvsn.supabase.co";
export const SUPA_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_q5KN71eMBedO0LNz_7TODQ_ya2GB5ld";

let clientP = null;
export const getSb = () => {
  if (!clientP) {
    clientP = import("@supabase/supabase-js").then(({ createClient }) => createClient(SUPA_URL, SUPA_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "babytakt-auth" },
    }));
    clientP.catch(() => { clientP = null; }); // ohne Internet nicht geladen: beim nächsten Mal neu versuchen
  }
  return clientP;
};

// JSON mit sortierten Schlüsseln – der Server ordnet Schlüssel um, so bleiben Vergleiche stabil
export const stable = (v) => {
  if (v === null || typeof v !== "object") return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(",")}}`;
};
const GONE = "~";
export const itemKey = (coll, id) => `${coll}|${id}`;
// Der Eintrag "live" enthält zwei Timer (Schlaf, Stillen) und die Schlaf-Vorhersage (napAt …).
// - Zu jedem Timer merkt sich das Handy, wann er zuletzt geändert wurde. Treffen zwei Stände aufeinander,
//   gilt je Timer die spätere Änderung – so überschreibt „Stillen gestartet“ nicht „Schlaf gestartet“.
// - Die Vorhersage ändert sich von allein mit der Uhrzeit und zählt nicht als Änderung auf diesem Handy.
// Bewusst kein eigener Eintrag je Timer: Ältere, noch offene App-Versionen würden unbekannte Arten löschen.
const TIMERS = [["sleepStart", "sleepAt"], ["feedRun", "feedAt"]];
const isLive = (key) => key.startsWith("live|");
const without = (h, fields) => { const d = JSON.parse(h); fields.forEach((f) => delete d[f]); return stable(d); };
const TIMES = TIMERS.map(([, at]) => at);
// Was gesendet werden muss: Nur ein anderer Änderungszeitpunkt ist kein Grund, zu senden
const sendPart = (key, h) => (h === GONE || !isLive(key) ? h : without(h, TIMES));
const ownPart = (key, h) => (h === GONE || !isLive(key) ? h : without(h, [...TIMES, "napAt", "napKind", "napFor"]));
const mergeLive = (local, remote, known) => {
  const base = known && known !== GONE ? JSON.parse(known) : {}, out = { ...remote };
  TIMERS.forEach(([f, at]) => {
    const la = local[at] || 0, ra = remote[at];
    const changed = stable(local[f]) !== stable(base[f]);
    // Ohne Zeitpunkt (ältere App-Version) gewinnt nur eine eigene, noch nicht gesendete Änderung
    const mine = ra === undefined || ra === la ? changed : la > ra;
    out[f] = (mine ? local[f] : remote[f]) ?? null;
    out[at] = Math.max(la, ra || 0);
  });
  return out;
};
const isPending = (key, local, known) => ownPart(key, local) !== ownPart(key, known ?? GONE);

// Abgleich-Stand auf diesem Handy vergessen: Nach dem nächsten Anmelden gilt dann der Stand der Familie.
// Nötig, wenn Einträge nur auf dem Handy gelöscht wurden – sonst würden sie auch bei der Familie gelöscht.
export const forgetSync = () => {
  try { Object.keys(window.localStorage).filter((k) => k.startsWith("babytakt-sync-")).forEach((k) => window.localStorage.removeItem(k)); } catch (e) { /* egal */ }
};

// Zuletzt bekannte Anmeldung und Familie, damit die App auch ohne Internet als verbunden startet
const FAM = "babytakt-familie", AUTH = "babytakt-auth";
const fam = {
  get() { try { return window.localStorage.getItem(AUTH) ? JSON.parse(window.localStorage.getItem(FAM) || "null") : null; } catch (e) { return null; } },
  set(user, member) { try { if (user && member) window.localStorage.setItem(FAM, JSON.stringify({ user: { id: user.id, email: user.email }, member })); else window.localStorage.removeItem(FAM); } catch (e) { /* egal */ } },
};

// ---------------------------------------------------------------- Momente-Speicher
// Momente (Meilensteine, Tagebuch, Zähne) liegen je Kind im Gerätespeicher. Dieser kleine
// Speicher meldet Änderungen, damit Abgleich und Anzeige voneinander erfahren.
const mkey = (kid) => `babytakt-momente-${kid}`;
const msubs = new Set();
let mprobe = null; // im Muster: nur im Arbeitsspeicher, nach dem Neuladen wieder weg
export const momenteStore = {
  probe(an) { mprobe = an ? {} : null; },
  get(kid) { if (mprobe) return mprobe[kid] || null; try { return JSON.parse(window.localStorage.getItem(mkey(kid)) || "null"); } catch (e) { return null; } },
  set(kid, data, from = "ui") {
    let ok = true;
    if (mprobe) mprobe[kid] = data;
    else try { window.localStorage.setItem(mkey(kid), JSON.stringify(data)); } catch (e) { ok = false; }
    msubs.forEach((f) => f(kid, data, from));
    return ok;
  },
  remove(kid) { if (mprobe) delete mprobe[kid]; else try { window.localStorage.removeItem(mkey(kid)); } catch (e) { /* egal */ } msubs.forEach((f) => f(kid, null, "ui")); },
  subscribe(f) { msubs.add(f); return () => msubs.delete(f); },
};

// ---------------------------------------------------------------- Abgleich
// getItems() liefert den aktuellen Stand auf dem Handy als { schlüssel: { coll, id, kid, data } }.
// applyItems(map) übernimmt einen neuen Gesamtstand in die App.
// synced merkt sich, was der Server zuletzt bekannt hatte (als Prüfsumme je Eintrag).
export class CloudSync {
  constructor(sb, familyId, { getItems, applyItems, onStatus }) {
    this.sb = sb; this.fid = familyId; this.getItemsRaw = getItems; this.applyRaw = applyItems; this.onStatus = onStatus || (() => {});
    this.store = `babytakt-sync-${familyId}`;
    this.synced = {}; this.lastPull = null; this.override = null;
    this.timer = null; this.busy = false; this.again = false; this.queue = []; this.qTimer = null; this.stopped = false; this.loaded = false; this.pulling = null; this.seen = {};
    this.times = {}; // je "live"-Eintrag: Timer und Zeitpunkt ihrer letzten Änderung
    this.base = null; // Stand auf dem Handy beim Beitritt, bis der erste Abgleich geklappt hat
    try { const v = JSON.parse(window.localStorage.getItem(this.store) || "null"); if (v && v.synced) { this.synced = v.synced; this.lastPull = v.lastPull || null; this.times = v.times || {}; this.base = v.base || null; } } catch (e) { /* neu */ }
  }

  get known() { return Object.keys(this.synced).length > 0; }
  save() { try { window.localStorage.setItem(this.store, JSON.stringify({ synced: this.synced, lastPull: this.lastPull, times: this.times, base: this.base || undefined })); } catch (e) { /* voll */ } }
  getItems() { return this.override || this.stamp(this.getItemsRaw()); }
  // Timer mit dem Zeitpunkt ihrer letzten Änderung versehen
  stamp(map) {
    const out = { ...map };
    let changed = false;
    Object.keys(map).filter(isLive).forEach((key) => {
      const d = map[key].data, known = this.synced[key];
      const old = this.times[key] || (known && known !== GONE ? JSON.parse(known) : d), t = {};
      TIMERS.forEach(([f, at]) => {
        const same = stable(d[f]) === stable(old[f]);
        t[f] = d[f] ?? null;
        t[at] = same ? old[at] || 0 : Math.max(Date.now(), (old[at] || 0) + 1); // auch bei falsch gehender Uhr nie zurück
        if (!same) changed = true;
      });
      this.times[key] = t;
      out[key] = { ...map[key], data: { ...d, ...t } };
    });
    if (changed) this.save();
    return out;
  }
  apply(map) {
    Object.keys(map).filter(isLive).forEach((key) => {
      const d = map[key].data;
      this.times[key] = Object.fromEntries(TIMERS.flatMap(([f, at]) => [[f, d[f] ?? null], [at, d[at] || 0]]));
    });
    this.override = map; this.applyRaw(map);
  }
  // Die App ruft das nach jeder Änderung ihres Zustands auf
  localChanged() { this.override = null; this.getItems(); this.schedule(); }
  status(s, extra) { this.state = s; this.onStatus(s, extra); }

  async fetchSince(since) {
    // Ohne gültige Anmeldung liefert der Server eine leere Liste statt eines Fehlers – das darf nie als "alles gelöscht" gelten
    const { data: auth } = await this.sb.auth.getSession();
    if (!auth || !auth.session) throw new Error("keine Anmeldung");
    const out = [];
    for (let from = 0; ; from += 1000) {
      let q = this.sb.from("items").select("coll,id,kid_id,data,deleted,updated_at").eq("family_id", this.fid).order("updated_at", { ascending: true }).range(from, from + 999);
      if (since) q = q.gt("updated_at", since);
      const { data, error } = await q;
      if (error) throw error;
      out.push(...data);
      if (data.length < 1000) break;
    }
    return out;
  }

  // Beitritt: Was seitdem auf diesem Handy eingetragen wurde, kommt zum Stand der Familie dazu.
  // Gibt es denselben Eintrag schon in der Familie (Name, Foto, Erinnerung …), gilt der der Familie.
  addSinceJoin(next) {
    const local = this.getItems();
    const kids = Object.values(next).filter((x) => x.coll === "kid");
    Object.keys(local).forEach((key) => {
      const it = local[key];
      if (next[key] || it.coll === "kid" || it.coll === "live" || stable(it.data) === this.base[key]) return;
      let kid = it.kid;
      if (kid && !next[itemKey("kid", kid)]) {
        // Das Kind heißt in der Familie anders: bei einem Kind ist es eindeutig, sonst das Kind mit übernehmen
        const own = local[itemKey("kid", kid)];
        if (kids.length === 1) kid = kids[0].id; else if (own) next[itemKey("kid", kid)] = own;
      }
      next[key] = { ...it, kid };
    });
    // Ein seitdem gestarteter Timer läuft weiter, wenn in der Familie keiner läuft
    Object.keys(local).filter(isLive).forEach((key) => {
      const target = next[key] ? key : kids.length === 1 ? itemKey("live", kids[0].id) : key;
      const was = this.base[key] ? JSON.parse(this.base[key]) : {}, d = local[key].data;
      if (!next[target]) { if (next[itemKey("kid", local[key].id)]) next[target] = local[key]; return; }
      const data = { ...next[target].data };
      TIMERS.forEach(([f, at]) => { if (d[f] && !data[f] && stable(d[f]) !== stable(was[f])) { data[f] = d[f]; data[at] = Math.max(d[at], (data[at] || 0) + 1); } });
      next[target] = { ...next[target], data };
    });
  }

  // fresh: Stand auf dem Handy verwerfen und alles von der Familie übernehmen (Beitritt, neues Handy)
  async start({ fresh = false } = {}) {
    this.startOpts = { fresh };
    if (!fresh) this.base = null;
    else if (!this.base) {
      const now = this.getItems();
      this.base = Object.fromEntries(Object.keys(now).map((k) => [k, stable(now[k].data)]));
      this.save();
    }
    if (navigator.onLine === false) { this.status("offline"); this.retry(); return; }
    this.status("laedt");
    let rows;
    try { rows = await this.fetchSince(null); } catch (e) { this.status("offline"); this.retry(); return; }
    if (this.stopped) return;
    const before = fresh ? {} : { ...this.synced };
    const local = fresh ? {} : this.getItems();
    const next = { ...local };
    this.synced = {};
    rows.forEach((r) => {
      const key = itemKey(r.coll, r.id), h = r.deleted ? GONE : stable(r.data);
      this.synced[key] = h; this.seen[key] = r.updated_at;
      const lh = local[key] ? stable(local[key].data) : GONE;
      if (isLive(key) && local[key] && h !== GONE) { next[key] = { ...local[key], data: mergeLive(local[key].data, r.data, before[key]) }; return; }
      const pending = isPending(key, lh, before[key]);
      if (pending) return; // Änderung auf diesem Handy, die noch nicht beim Server ist – sie gewinnt
      if (h === GONE) delete next[key]; else next[key] = { coll: r.coll, id: r.id, kid: r.kid_id, data: r.data };
    });
    // Einträge, die der Server nicht mehr kennt, obwohl wir sie schon einmal abgeglichen hatten
    Object.keys(before).forEach((key) => { if (!(key in this.synced) && local[key] && stable(local[key].data) === before[key]) delete next[key]; });
    if (fresh) { this.addSinceJoin(next); this.base = null; }
    this.lastPull = rows.length ? rows[rows.length - 1].updated_at : this.lastPull || new Date().toISOString();
    this.apply(next);
    this.save();
    this.loaded = true;
    this.listen();
    this.status("ok");
    this.schedule(50);
  }

  listen() {
    if (this.channel) return;
    this.channel = this.sb.channel(`bt-${this.fid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "items", filter: `family_id=eq.${this.fid}` }, (p) => { if (p.new && p.new.coll) this.enqueue([p.new]); })
      .subscribe((s) => { if (s === "SUBSCRIBED") this.pull(); });
    this.onVis = () => { if (document.visibilityState === "visible") { this.pull(); this.schedule(50); } };
    document.addEventListener("visibilitychange", this.onVis);
    window.addEventListener("online", this.onVis);
    this.poll = setInterval(() => { if (document.visibilityState === "visible") this.pull(); }, 60000);
  }

  pull() {
    const p = this.fetchNew().finally(() => { if (this.pulling === p) this.pulling = null; });
    this.pulling = p;
    return p;
  }

  async fetchNew() {
    if (this.stopped) return;
    try {
      const since = this.lastPull ? new Date(new Date(this.lastPull).getTime() - 15000).toISOString() : null;
      const rows = await this.fetchSince(since);
      if (rows.length) this.enqueue(rows);
      if (this.state !== "ok" && !this.busy) this.status("ok");
    } catch (e) { this.status("offline"); }
  }

  enqueue(rows) {
    this.queue.push(...rows);
    clearTimeout(this.qTimer);
    this.qTimer = setTimeout(() => this.flushRemote(), 60);
  }

  flushRemote() {
    if (this.stopped) return;
    const rows = this.queue; this.queue = [];
    const local = this.getItems();
    let next = null, push = false;
    rows.forEach((r) => {
      if (r.updated_at && (!this.lastPull || r.updated_at > this.lastPull)) this.lastPull = r.updated_at;
      const key = itemKey(r.coll, r.id), h = r.deleted ? GONE : stable(r.data);
      // Antworten können sich überholen: Ein älterer Stand darf einen neueren nicht ersetzen
      if (r.updated_at && this.seen[key] && r.updated_at < this.seen[key]) return;
      this.seen[key] = r.updated_at || this.seen[key];
      if (this.synced[key] === h) return; // eigenes Echo oder schon bekannt
      const cur = (next || local)[key];
      const lh = cur ? stable(cur.data) : GONE;
      if (isLive(key) && cur && h !== GONE) {
        const data = mergeLive(cur.data, r.data, this.synced[key]), mh = stable(data);
        this.synced[key] = h;
        if (mh !== lh) { if (!next) next = { ...local }; next[key] = { ...cur, data }; }
        if (sendPart(key, mh) !== sendPart(key, h)) push = true;
        return;
      }
      const pending = isPending(key, lh, this.synced[key]);
      this.synced[key] = h;
      if (pending) { if (lh !== h) push = true; return; }
      if (lh === h) return;
      if (!next) next = { ...local };
      if (h === GONE) delete next[key]; else next[key] = { coll: r.coll, id: r.id, kid: r.kid_id, data: r.data };
    });
    if (next) this.apply(next);
    this.save();
    if (push) this.schedule();
  }

  schedule(ms = 700) {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), ms);
  }

  retry() { clearTimeout(this.rTimer); this.rTimer = setTimeout(() => { if (!this.channel) this.start(this.startOpts); else this.push(); }, 15000); }

  // Hat sich nur die Vorhersage geändert? Die Timer daneben könnten dann veraltet sein
  onlyForecast() {
    const local = this.getItems();
    return Object.keys(local).some((key) => {
      if (!isLive(key)) return false;
      const lh = stable(local[key].data);
      return sendPart(key, lh) !== sendPart(key, this.synced[key] ?? GONE) && !isPending(key, lh, this.synced[key]);
    });
  }

  async push() {
    // Vor dem ersten Abgleich nichts senden: Ein neues Handy würde sonst die Familie mit leeren Angaben überschreiben
    if (this.stopped || !this.loaded) return;
    // Erst übernehmen, was der andere eingetragen hat, dann senden
    if (!this.pulling && this.onlyForecast()) this.pull();
    if (this.pulling) {
      while (this.pulling) await this.pulling;
      this.flushRemote();
      if (this.stopped) return;
    }
    if (this.busy) { this.again = true; return; }
    const local = this.getItems();
    const keys = new Set([...Object.keys(local), ...Object.keys(this.synced).filter((k) => this.synced[k] !== GONE)]);
    const rows = [], hashes = {};
    keys.forEach((key) => {
      const it = local[key], lh = it ? stable(it.data) : GONE;
      if (sendPart(key, lh) === sendPart(key, this.synced[key] ?? GONE)) return;
      const [coll, ...rest] = key.split("|");
      hashes[key] = lh;
      rows.push(it
        ? { family_id: this.fid, coll: it.coll, id: it.id, kid_id: it.kid ?? null, data: it.data, deleted: false }
        : { family_id: this.fid, coll, id: rest.join("|"), kid_id: null, data: {}, deleted: true });
    });
    if (!rows.length) { if (this.state === "sendet") this.status("ok"); return; }
    this.busy = true; this.status("sendet");
    try {
      for (let i = 0; i < rows.length; i += 200) {
        const part = rows.slice(i, i + 200);
        const { error } = await this.sb.from("items").upsert(part, { onConflict: "family_id,coll,id" });
        if (error) throw error;
        part.forEach((r) => { const k = itemKey(r.coll, r.id); this.synced[k] = hashes[k]; });
        this.save();
      }
      this.busy = false; this.status("ok");
      if (this.again) { this.again = false; this.schedule(50); }
    } catch (e) {
      this.busy = false; this.again = false;
      this.status(e && /JWT|auth|permission|policy|42501/i.test(`${e.message} ${e.code}`) ? "fehler" : "offline", e && e.message);
      this.retry();
    }
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer); clearTimeout(this.qTimer); clearTimeout(this.rTimer); clearInterval(this.poll);
    if (this.onVis) { document.removeEventListener("visibilitychange", this.onVis); window.removeEventListener("online", this.onVis); }
    if (this.channel) this.sb.removeChannel(this.channel);
  }

  forget() { try { window.localStorage.removeItem(this.store); } catch (e) { /* egal */ } }
}

// ---------------------------------------------------------------- Konto & Familie
const ERR = {
  invite_not_found: "Diesen Einladungscode gibt es nicht (mehr). Bitte lass dir einen neuen Link schicken.",
  family_full: "In dieser Familie sind schon 6 Personen.",
  not_signed_in: "Bitte melde dich zuerst an.",
  kein_kauf: "Zu deiner E-Mail-Adresse haben wir noch keinen Kauf gefunden.",
  kauf_unbekannt: "Bestellnummer und E-Mail passen zu keinem Kauf. Beides steht in der Bestellbestätigung von Digistore24.",
  kauf_vergeben: "Dieser Kauf wird schon genutzt. Lass dir von deiner Familie den Einladungslink schicken.",
  kauf_zu_viele: "Zu viele Versuche. Bitte warte eine Stunde und probiere es dann noch einmal.",
};
export const errText = (e) => {
  const m = (e && (e.message || e.error_description || String(e))) || "";
  const hit = Object.keys(ERR).find((k) => m.includes(k));
  if (hit) return ERR[hit];
  if (/rate limit|too many|security purposes/i.test(m)) return "Zu viele Versuche. Bitte warte kurz und probiere es dann noch einmal.";
  if (/expired|invalid/i.test(m) && /otp|token|code/i.test(m)) return "Der Code stimmt nicht oder ist abgelaufen. Fordere am besten einen neuen an.";
  if (/fetch|network|Failed/i.test(m)) return "Keine Verbindung. Bitte prüfe das Internet und versuche es noch einmal.";
  return "Das hat leider nicht geklappt. Bitte versuche es noch einmal.";
};

export function useCloudAccount(enabled) {
  const [sb, setSb] = useState(null);
  const [user, setUser] = useState(undefined); // undefined = wird geprüft, null = abgemeldet
  const [member, setMember] = useState(undefined); // { family_id, who, families: { invite_code } } | null
  const [members, setMembers] = useState([]);
  const userRef = useRef(null);
  const loadRef = useRef(null);
  const againRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let off = null, alive = true;
    // Ohne Internet lässt sich eine abgelaufene Anmeldung nicht erneuern. Solange sie noch auf dem
    // Handy liegt, gilt die zuletzt bekannte weiter; beim echten Abmelden wird sie gelöscht.
    const known = (s) => { if (s) return s.user; const f = fam.get(); return f ? f.user : null; };
    const same = (u) => (o) => (o && u && o.id === u.id ? o : u);
    const f0 = fam.get();
    if (f0) { setUser(f0.user); setMember(f0.member); } // sofort verbunden zeigen, geprüft wird im Hintergrund
    const connect = () => getSb().then((c) => {
      if (!alive || off) return;
      setSb(c);
      c.auth.getSession().then(({ data }) => { if (alive) setUser(same(known(data.session))); });
      const { data } = c.auth.onAuthStateChange((ev, s) => setUser(same(ev === "SIGNED_OUT" ? null : known(s))));
      off = () => data.subscription.unsubscribe();
    }).catch(() => { if (alive) setUser(same(known(null))); });
    connect();
    const online = () => { if (!off) connect(); };
    window.addEventListener("online", online);
    return () => { alive = false; window.removeEventListener("online", online); if (off) off(); };
  }, [enabled]);

  const loadMember = useCallback(async () => {
    if (!sb && userRef.current) return null; // Verbindung wird noch aufgebaut
    if (!sb || !userRef.current) { setMember(null); setMembers([]); return null; }
    const { data, error } = await sb.from("family_members").select("family_id, who, families(invite_code, created_at)").eq("user_id", userRef.current.id).order("joined_at", { ascending: true }).limit(1);
    const { data: auth } = await sb.auth.getSession();
    if (error || !auth || !auth.session) {
      // Kein Internet: mit der zuletzt bekannten Familie weitermachen und es gleich noch einmal versuchen
      const f = fam.get();
      setMember((m) => m || (f && userRef.current && f.user.id === userRef.current.id ? f.member : null));
      clearTimeout(againRef.current);
      againRef.current = setTimeout(() => { if (userRef.current) loadRef.current(); }, 15000);
      return null;
    }
    const m = data && data[0] ? data[0] : null;
    setMember((o) => (o && m && stable(o) === stable(m) ? o : m));
    fam.set(userRef.current, m);
    if (m) {
      const r = await sb.from("family_members").select("user_id, who, joined_at").eq("family_id", m.family_id).order("joined_at", { ascending: true });
      setMembers(r.data || []);
    } else setMembers([]);
    return m;
  }, [sb]);
  loadRef.current = loadMember;
  useEffect(() => () => clearTimeout(againRef.current), []);

  useEffect(() => {
    userRef.current = user || null;
    if (user === undefined) return;
    if (!user) { setMember(null); setMembers([]); return; }
    loadMember();
  }, [user, loadMember]);

  // Neue Mitglieder live anzeigen
  useEffect(() => {
    if (!sb || !member) return undefined;
    const ch = sb.channel(`btm-${member.family_id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "family_members", filter: `family_id=eq.${member.family_id}` }, () => loadMember())
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [sb, member && member.family_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendCode = async (email) => {
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    if (error) throw error;
  };
  const verifyCode = async (email, token) => {
    const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: token.replace(/\s/g, ""), type: "email" });
    if (error) throw error;
  };
  const createFamily = async (who) => {
    const { error } = await sb.rpc("create_family", { p_who: who });
    if (error) throw error;
    return loadMember();
  };
  const joinFamily = async (code, who) => {
    const { error } = await sb.rpc("join_family", { p_code: code.trim(), p_who: who });
    if (error) throw error;
    return loadMember();
  };
  const setWho = async (who) => {
    if (!member) return;
    await sb.from("family_members").update({ who }).eq("family_id", member.family_id).eq("user_id", user.id);
    loadMember();
  };
  const signOut = async () => { await sb.auth.signOut(); fam.set(null); setMember(null); setMembers([]); };
  const deleteAccount = async () => {
    const { error } = await sb.rpc("delete_my_account");
    if (error) throw error;
    await sb.auth.signOut();
    fam.set(null);
    setMember(null); setMembers([]);
  };

  return { enabled, sb, user, member, members, sendCode, verifyCode, createFamily, joinFamily, setWho, signOut, deleteAccount, reload: loadMember };
}
