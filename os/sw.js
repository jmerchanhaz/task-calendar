// JMH · OS — guarda la app en el dispositivo para que abra sin conexión.
// Las ediciones no pasan por aquí: las conserva la app en su propio almacenamiento.
const VERSION = "jmh-os-10";
const BASE = [
  "./", "app.css", "app.js", "manifest.webmanifest",
  "iconos/icono-180.png", "iconos/icono-192.png", "iconos/icono-512.png",
  "fuentes/newsreader-latin-300-normal.woff2", "fuentes/newsreader-latin-400-normal.woff2",
  "fuentes/jost-latin-300-normal.woff2", "fuentes/jost-latin-400-normal.woff2", "fuentes/jost-latin-500-normal.woff2",
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith("jmh-os-") && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const clave = e.request.mode === "navigate" ? "./" : e.request;
  // Responde con lo guardado y actualiza en segundo plano para la próxima apertura
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const hay = await c.match(clave, { ignoreSearch: true });
    const red = fetch(e.request).then((r) => { if (r.ok) c.put(clave, r.clone()); return r; });
    if (hay) { e.waitUntil(red.catch(() => {})); return hay; }
    return red;
  }));
});
