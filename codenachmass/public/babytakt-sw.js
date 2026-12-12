// Babytakt – Hintergrund-Teil für Mitteilungen bei geschlossener App.
// Bewusst ohne Zwischenspeicher für Seiten: die App lädt immer frisch.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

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
