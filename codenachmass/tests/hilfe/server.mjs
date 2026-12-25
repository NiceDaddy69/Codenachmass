// Nachgebauter Supabase-Server für die Tests: nur das, was Babytakt für den Abgleich benutzt.
// Er bildet nach, was supabase/babytakt.sql festlegt: Zeitstempel setzt der Server, Zugriff nur für
// Mitglieder, ohne Zugriff eine leere Liste statt eines Fehlers. Das SQL selbst wird hier NICHT geprüft.

// Postgres (jsonb) ordnet Schlüssel um: erst nach Länge, dann alphabetisch
const jsonb = (v) => {
  if (Array.isArray(v)) return v.map(jsonb);
  if (v === null || typeof v !== "object") return v;
  return Object.fromEntries(Object.keys(v).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map((k) => [k, jsonb(v[k])]));
};
const kopie = (v) => JSON.parse(JSON.stringify(v));

export class Server {
  constructor(zeit) {
    this.zeit = zeit; // () => aktuelle Zeit in ms
    this.items = new Map(); this.familien = []; this.mitglieder = [];
    this.kanaele = new Set(); this.warten = []; this.nr = 0;
    this.schreibzugriffe = []; // Protokoll aller angekommenen Zeilen
    this.pflicht = false; this.bezahlt = new Set(); // Kaufpflicht (babytakt-kauf.sql) und Familien mit Kauf
  }

  // ---------- Zeit
  nach(ms, fn) { this.warten.push({ t: this.zeit() + ms, nr: ++this.nr, fn }); }
  tick() {
    const faellig = this.warten.filter((w) => w.t <= this.zeit()).sort((a, b) => a.t - b.t || a.nr - b.nr);
    this.warten = this.warten.filter((w) => !faellig.includes(w));
    faellig.forEach((w) => w.fn());
  }
  stempel() { this.mikro = ((this.mikro || 0) + 1) % 1000; return new Date(this.zeit()).toISOString().replace("Z", `${String(this.mikro).padStart(3, "0")}+00:00`); }

  // ---------- Daten
  familie(id, code = "abc123def456") { this.familien.push({ id, invite_code: code, created_at: this.stempel() }); return id; }
  beitreten(family_id, user_id, who) { if (!this.istMitglied(family_id, user_id)) this.mitglieder.push({ family_id, user_id, who, joined_at: this.stempel() }); }
  istMitglied(fid, uid) { return this.mitglieder.some((m) => m.family_id === fid && m.user_id === uid); }
  frei(fid) { return !this.pflicht || this.bezahlt.has(fid); }
  zeile(coll, id) { return this.items.get(`${coll}|${id}`); }
  // Alle nicht gelöschten Einträge einer Art
  liste(coll) { return [...this.items.values()].filter((r) => r.coll === coll && !r.deleted).map((r) => kopie(r.data)); }
  // rows wie beim Upsert; eine Anfrage ist eine Transaktion und bekommt einen gemeinsamen Zeitstempel
  schreiben(rows, von = null) {
    const updated_at = this.stempel();
    rows.forEach((r) => {
      const row = { ...kopie(r), data: jsonb(kopie(r.data)), updated_at };
      this.items.set(`${row.coll}|${row.id}`, row);
      this.schreibzugriffe.push({ von, ...row });
      this.kanaele.forEach((k) => k.melden("items", row));
    });
  }

  // ---------- Verbindung eines Handys. netz = { online, dauer (ms je Richtung), live (ms), halten }
  verbinden(user, netz) {
    const server = this;
    let angemeldet = !!user;
    const horcher = new Set(), kanaele = new Set();
    const FEHLER = { data: null, error: { message: "TypeError: Failed to fetch" } };
    const anfrage = (fn) => new Promise((ok) => {
      if (!netz.online) { server.nach(5, () => ok(FEHLER)); return; }
      server.nach(netz.dauer, () => {
        const antwort = fn();
        server.nach(netz.antwort ?? netz.dauer, () => ok(netz.online ? antwort : FEHLER));
      });
    });
    const uid = () => (angemeldet ? user.id : null);

    const lesen = (tabelle) => {
      const eq = [], q = { ab: null, von: 0, bis: 999, limit: null };
      const los = () => anfrage(() => {
        let rows;
        if (tabelle === "items") {
          rows = [...server.items.values()].filter((r) => server.istMitglied(r.family_id, uid()));
          if (q.ab) rows = rows.filter((r) => new Date(r.updated_at) > new Date(q.ab) || (r.updated_at > q.ab && r.updated_at.slice(0, 23) === q.ab.slice(0, 23)));
          rows.sort((a, b) => (a.updated_at < b.updated_at ? -1 : a.updated_at > b.updated_at ? 1 : 0));
        } else if (tabelle === "family_members") {
          rows = server.mitglieder.filter((m) => server.istMitglied(m.family_id, uid()))
            .map((m) => ({ ...m, families: server.familien.find((f) => f.id === m.family_id) }));
        } else rows = [];
        rows = rows.filter((r) => eq.every(([k, v]) => r[k] === v)).slice(q.von, q.bis + 1);
        if (q.limit) rows = rows.slice(0, q.limit);
        return { data: kopie(rows), error: null };
      });
      const b = {
        select: () => b, eq: (k, v) => { eq.push([k, v]); return b; }, order: () => b,
        range: (von, bis) => { q.von = von; q.bis = Math.min(bis, von + 999); return b; },
        gt: (_k, v) => { q.ab = v; return b; }, limit: (n) => { q.limit = n; return b; },
        then: (ok, nein) => los().then(ok, nein),
      };
      return b;
    };

    const sb = {
      from: (tabelle) => ({
        select: () => lesen(tabelle),
        upsert: (rows) => {
          const liste = kopie([].concat(rows));
          return anfrage(() => {
            if (tabelle !== "items") return { error: null };
            if (liste.some((r) => !server.istMitglied(r.family_id, uid()) || !server.frei(r.family_id))) return { error: { code: "42501", message: "new row violates row-level security policy" } };
            server.schreiben(liste, user.id);
            return { error: null };
          });
        },
      }),
      rpc: (name, p) => anfrage(() => {
        if (name === "join_family") {
          const f = server.familien.find((x) => x.invite_code === p.p_code.toLowerCase());
          if (!f) return { error: { message: "invite_not_found" } };
          server.beitreten(f.id, uid(), p.p_who);
          return { data: f.id, error: null };
        }
        if (name === "create_family") {
          const id = server.familie(`fam-${server.familien.length + 1}`);
          server.beitreten(id, uid(), p.p_who);
          return { data: id, error: null };
        }
        if (name === "babytakt_zugang") {
          const m = server.mitglieder.find((x) => x.user_id === uid());
          return { data: { pflicht: server.pflicht, user: uid(), frei: !server.pflicht || (!!m && server.frei(m.family_id)), bestand: false }, error: null };
        }
        return { error: { message: `nicht nachgebaut: ${name}` } };
      }),
      auth: {
        getSession: async () => ({ data: { session: angemeldet ? { user } : null } }),
        onAuthStateChange: (f) => { horcher.add(f); return { data: { subscription: { unsubscribe: () => horcher.delete(f) } } }; },
        signOut: async () => { angemeldet = false; horcher.forEach((f) => f("SIGNED_OUT", null)); return { error: null }; },
      },
      channel: () => {
        const k = {
          abos: [], status: null, verbunden: false,
          on(_art, filter, fn) { k.abos.push({ filter, fn }); return k; },
          subscribe(f) { k.status = f; kanaele.add(k); server.kanaele.add(k); k.anmelden(); return k; },
          anmelden() { server.nach(netz.dauer * 2, () => { if (netz.online && server.kanaele.has(k)) { k.verbunden = true; if (k.status) k.status("SUBSCRIBED"); } }); },
          // Was während einer Unterbrechung passiert, kommt über den Live-Kanal nie nach
          melden(tabelle, row) {
            if (!k.verbunden || netz.stumm) return;
            server.nach(netz.live, () => { if (netz.online && server.kanaele.has(k)) k.abos.forEach((a) => { if (a.filter.table === tabelle) a.fn({ new: kopie(row) }); }); });
          },
        };
        return k;
      },
      removeChannel: (k) => { kanaele.delete(k); server.kanaele.delete(k); },
    };
    return {
      sb,
      netzWeg: () => kanaele.forEach((k) => { k.verbunden = false; }),
      netzDa: () => kanaele.forEach((k) => k.anmelden()),
      trennen: () => kanaele.forEach((k) => server.kanaele.delete(k)),
      sitzungWeg: () => { angemeldet = false; },
    };
  }
}
