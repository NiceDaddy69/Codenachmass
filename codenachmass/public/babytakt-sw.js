// Babytakt – Hintergrund-Teil: Start ohne Internet und Mitteilungen bei geschlossener App.
//
// Seite:       immer zuerst frisch aus dem Netz; nur ohne (oder bei sehr langsamem) Internet die Kopie.
// Programm:    /_next/static/… ist unveränderlich (Prüfsumme im Namen) und kommt aus der Kopie.
// Geräusche:   werden für den Fall ohne Internet mitgespeichert.
//              Ändert sich eine Datei in public/sounds, hier die Nummer bei SOUNDS erhöhen.
const APP = "babytakt-app-v1";
const SOUNDS = "babytakt-sounds-v1";
const PAGE = "/babytakt";
const SOUND_FILES = ["rauschen", "herzschlag", "schhh", "schlaflied", "regen", "tief"].map((n) => `/sounds/${n}.mp3`);
const ANY = { ignoreSearch: true, ignoreVary: true };
const WAIT = 4000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter((n) => n.startsWith("babytakt-") && n !== APP && n !== SOUNDS).map((n) => caches.delete(n)));
  await self.clients.claim();
})()));

const assetsOf = (html) => [...new Set(html.match(/\/_next\/static\/[^"'\\\s)<>?]+/g) || [])];
const addMissing = async (cache, urls) => Promise.all(urls.map(async (u) => {
  if (await cache.match(u, ANY)) return;
  const r = await fetch(u);
  if (!r.ok) throw new Error(u);
  await cache.put(u, r);
}));
// Erst alle Programmteile sichern, dann die Seite – so passt die Kopie immer zusammen
const savePage = async (res) => {
  const cache = await caches.open(APP);
  const html = await res.clone().text();
  await addMissing(cache, assetsOf(html));
  await cache.put(PAGE, res);
};

async function openPage(e) {
  const net = fetch(e.request).then((res) => {
    if (res.ok && !res.redirected && res.type === "basic") e.waitUntil(savePage(res.clone()).catch(() => {}));
    return res;
  });
  const copy = await (await caches.open(APP)).match(PAGE, ANY);
  if (!copy) return net;
  e.waitUntil(net.catch(() => {}));
  const slow = new Promise((ok) => setTimeout(() => ok(copy), WAIT));
  const fresh = net.then((res) => (res.status >= 500 ? copy : res), () => copy);
  return Promise.race([fresh, slow]);
}

async function asset(req) {
  const cache = await caches.open(APP);
  const hit = await cache.match(req, ANY);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === "basic") await cache.put(req, res.clone()).catch(() => {});
  return res;
}

// Audio wird in Abschnitten angefragt (Range), besonders auf dem iPhone
async function sound(req) {
  const hit = await (await caches.open(SOUNDS)).match(req, ANY);
  if (!hit) return fetch(req);
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (!m || (!m[1] && !m[2])) return hit;
  const buf = await hit.arrayBuffer(), size = buf.byteLength;
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  return new Response(buf.slice(from, to + 1), { status: 206, headers: {
    "content-type": "audio/mpeg", "accept-ranges": "bytes", "content-length": String(to - from + 1), "content-range": `bytes ${from}-${to}/${size}`,
  } });
}

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (req.mode === "navigate") { if (url.pathname === PAGE) e.respondWith(openPage(e)); return; }
  if (url.pathname.startsWith("/_next/static/")) { e.respondWith(asset(req)); return; }
  // Mit Internet spielt der Browser die Geräusche wie gewohnt direkt ab
  if (url.pathname.startsWith("/sounds/") && !self.navigator.onLine) e.respondWith(sound(req));
});

// Die App meldet nach dem Start, welche Teile sie geladen hat: sichern und Altes aufräumen
self.addEventListener("message", (e) => {
  if (!e.data || e.data.type !== "sichern") return;
  e.waitUntil((async () => {
    const cache = await caches.open(APP);
    const used = (e.data.urls || []).filter((u) => typeof u === "string" && u.startsWith("/_next/static/"));
    await addMissing(cache, used);
    if (!(await cache.match(PAGE, ANY))) {
      const r = await fetch(e.data.page || PAGE);
      if (r.ok && !r.redirected) await savePage(r);
    }
    const page = await cache.match(PAGE, ANY);
    if (page) {
      const keep = new Set([...used, ...assetsOf(await page.text())]);
      const all = await cache.keys();
      await Promise.all(all.filter((q) => { const p = new URL(q.url).pathname; return p !== PAGE && !keep.has(p); }).map((q) => cache.delete(q)));
    }
    if (!e.data.sparen) {
      const s = await caches.open(SOUNDS);
      for (const f of SOUND_FILES) await addMissing(s, [f]);
    }
  })().catch(() => {}));
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Babytakt", {
    body: d.body || "",
    icon: "/babytakt-192.png",
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || "/babytakt" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/babytakt";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.includes("/babytakt") && "focus" in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
