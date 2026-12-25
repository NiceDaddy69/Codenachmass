// Simulierte Handys: Jedes Handy ist ein eigenes Browserfenster (jsdom) mit eigenem Speicher, eigener
// Internetverbindung und dem echten Code aus app/components. Alle teilen sich eine künstliche Uhr,
// deshalb laufen auch Minuten und Stunden in Sekundenbruchteilen und immer gleich ab.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import FakeTimers from "@sinonjs/fake-timers";
import { JSDOM, VirtualConsole } from "jsdom";
import { Server } from "./server.mjs";

process.env.TZ = "Europe/Berlin"; // Tag und Nacht sollen überall gleich fallen
const WURZEL = fileURLToPath(new URL("../..", import.meta.url));
const SCHRITT = 10; // ms je Zeitschritt

let paket;
const programm = () => (paket ||= build({
  stdin: {
    resolveDir: WURZEL,
    contents: `
      import { createElement } from "react";
      import { createRoot } from "react-dom/client";
      import Babytakt from "./app/components/Babytakt.jsx";
      import * as cloud from "./app/components/babytaktCloud.js";
      window.bt = { ...cloud, start: (el) => { const r = createRoot(el); r.render(createElement(Babytakt, { fullscreen: true })); return r; } };
    `,
  },
  bundle: true, write: false, format: "iife", jsx: "automatic", platform: "browser", logLevel: "error",
  define: { "process.env.NODE_ENV": '"test"', "process.env": "{}" },
  plugins: [{
    name: "babytakt-test",
    setup(b) {
      // Statt der echten Bibliothek spricht die App mit dem nachgebauten Server
      b.onResolve({ filter: /^@supabase\/supabase-js$/ }, () => ({ path: "supabase", namespace: "nachbau" }));
      b.onLoad({ filter: /.*/, namespace: "nachbau" }, () => ({ contents: "export const createClient = () => window.__supabase;" }));
      // Aussehen spielt hier keine Rolle
      b.onLoad({ filter: /components\/.*\.jsx$/ }, async (a) => ({
        loader: "jsx", contents: (await readFile(a.path, "utf8")).replace(/<style jsx global>\{`[\s\S]*?`\}<\/style>/g, "{null}"),
      }));
    },
  }],
}).then((r) => r.outputFiles[0].text));

const ruhe = () => new Promise((ok) => setImmediate(ok));

export class Welt {
  constructor(start = "2026-03-10T10:00:00") {
    this.jetzt = new Date(start).getTime();
    this.server = new Server(() => this.jetzt);
    this.handys = [];
  }

  // Zeit vergehen lassen
  async warte(ms) {
    const ende = this.jetzt + ms;
    await ruhe();
    while (this.jetzt < ende) {
      const s = Math.min(SCHRITT, ende - this.jetzt);
      this.jetzt += s;
      this.server.tick();
      this.handys.forEach((h) => h.uhr && h.uhr.tick(s));
      await ruhe();
    }
  }

  // Zeit überspringen, in der alle Handys zu sind
  springe(ms) {
    if (this.handys.some((h) => h.offen)) throw new Error("springe() geht nur, wenn alle Handys zu sind");
    this.jetzt += ms;
  }

  handy(name, opt = {}) { const h = new Handy(this, name, opt); this.handys.push(h); return h; }
  async ende() { for (const h of this.handys) if (h.offen) await h.zu(); }
}

export class Handy {
  constructor(welt, name, { netz = {}, speicher = {} } = {}) {
    this.welt = welt; this.name = name; this.user = { id: `user-${name}`, email: `${name}@example.com` };
    this.speicher = { ...speicher };
    this.netz = { online: true, dauer: 40, live: 30, ...netz };
    this.fehler = [];
  }

  get offen() { return !!this.dom; }

  // App öffnen. Der Gerätespeicher bleibt zwischen zwei Öffnungen erhalten.
  async auf() {
    const code = await programm();
    const vc = new VirtualConsole();
    vc.on("jsdomError", (e) => { if (e.type !== "not implemented") this.fehler.push(e); });
    this.dom = new JSDOM('<!doctype html><div id="app"></div>', { url: "https://babytakt.test/babytakt", runScripts: "outside-only", virtualConsole: vc });
    const w = this.w = this.dom.window;
    Object.entries(this.speicher).forEach(([k, v]) => w.localStorage.setItem(k, v));
    this.uhr = FakeTimers.withGlobal(w).install({ now: this.welt.jetzt, toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    Object.defineProperty(w.navigator, "onLine", { get: () => this.netz.online });
    this.sichtbar = true;
    Object.defineProperty(w.document, "visibilityState", { get: () => (this.sichtbar ? "visible" : "hidden") });
    w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    this.leitung = this.welt.server.verbinden(this.user, this.netz);
    w.__supabase = this.leitung.sb;
    w.eval(code);
    return this;
  }

  // App schließen (wie „weggewischt“): nichts läuft weiter, nur der Gerätespeicher bleibt
  async zu() {
    this.speicher = Object.fromEntries(Object.keys(this.w.localStorage).map((k) => [k, this.w.localStorage.getItem(k)]));
    if (this.sync) this.sync.stop();
    this.leitung.trennen(); this.uhr.uninstall(); this.dom.window.close();
    this.dom = null; this.uhr = null; this.sync = null;
  }

  offline() { this.netz.online = false; this.leitung.netzWeg(); this.w.dispatchEvent(new this.w.Event("offline")); }
  online() { this.netz.online = true; this.leitung.netzDa(); this.w.dispatchEvent(new this.w.Event("online")); }

  // ---------- Nur der Abgleich, ohne Oberfläche. this.stand = { "coll|id": { coll, id, kid, data } }
  async abgleich(fid, stand = {}, opt = {}) {
    this.stand = stand; this.status = [];
    await this.auf();
    this.sync = new this.w.bt.CloudSync(this.leitung.sb, fid, {
      getItems: () => this.stand,
      applyItems: (m) => { this.stand = m; this.sync.localChanged(); }, // so macht es auch die App
      onStatus: (s) => this.status.push(s),
    });
    this.sync.start(opt);
    return this;
  }
  setze(coll, id, data, kid = "k1") { this.stand = { ...this.stand, [`${coll}|${id}`]: { coll, id, kid, data } }; this.sync.localChanged(); }
  loesche(coll, id) { const s = { ...this.stand }; delete s[`${coll}|${id}`]; this.stand = s; this.sync.localChanged(); }
  wert(coll, id) { const x = this.stand[`${coll}|${id}`]; return x ? JSON.parse(JSON.stringify(x.data)) : undefined; }
  schluessel() { return Object.keys(this.stand).sort(); }

  // ---------- Die ganze App
  async app() { await this.auf(); this.wurzel = this.w.bt.start(this.w.document.getElementById("app")); return this; }
  // So, als wäre das Handy schon eingerichtet und angemeldet
  eingerichtet(app = {}) {
    this.speicher["babytakt-auth"] = "angemeldet";
    this.speicher["babytakt-v1"] = JSON.stringify({ setup: null, baby: "Mila", birth: "2025-10-01", by: "papa", sleeps: [], sleepStart: null, feeds: [], diapers: [], feedRun: null, todos: [], growth: [], reminders: [], kidId: "k1", others: [], isSample: false, ...app });
    return this;
  }
  gespeichert() { return JSON.parse(this.w.localStorage.getItem("babytakt-v1")); }
  text() { return this.w.document.body.textContent; }
  knopf(text) {
    const alle = [...this.w.document.querySelectorAll("button")];
    const b = alle.find((x) => x.textContent.trim() === text) || alle.find((x) => x.textContent.trim().startsWith(text));
    if (!b) throw new Error(`${this.name}: Knopf „${text}“ nicht gefunden. Da sind: ${alle.map((x) => x.textContent.trim()).join(" | ")}`);
    return b;
  }
  async tippe(text) { this.knopf(text).click(); await this.welt.warte(20); }
}
