// Service worker: deixa o site abrir sem internet depois da primeira visita.
// Estratégia: tenta a rede primeiro (para pegar a versão mais nova) e usa a cópia guardada se a rede falhar.
// Ao mudar os arquivos do site, não é preciso mexer aqui: a rede sempre tem prioridade.

const CACHE = "anime-season-v1";
const SHELL = [
  "./", "index.html", "sobre.html", "manifest.webmanifest", "favicon.svg",
  "css/style.css",
  "js/app.js", "js/anilist.js", "js/data.js", "js/config.js", "js/calendar.js", "js/share.js", "js/sobre.js",
  "fonts/Geist-Variable.woff2", "fonts/GeistMono-Variable.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Só arquivos do próprio site; o AniList e os links externos passam direto.
  if (req.method !== "GET" || url.origin !== location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await Promise.race([
        fetch(req),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000)),
      ]);
      if (fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    } catch {
      return (await cache.match(req, { ignoreSearch: true }))
        || (req.mode === "navigate" ? await cache.match("index.html") : undefined)
        || Response.error();
    }
  })());
});
