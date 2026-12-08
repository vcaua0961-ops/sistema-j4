// Service worker básico: guarda a casca do app para abrir rápido/instalado.
// Dados da API nunca são guardados aqui (sempre rede), para não mostrar informação velha.
const CACHE = 'obraclara-shell-v12';
const SHELL = ['/app', '/index.html', '/landing.html', '/styles.css', '/app.js', '/manifest.webmanifest', '/icon.svg', '/logo.js'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) return; // sempre rede
  e.respondWith(
    fetch(e.request).then((resp) => {
      const copy = resp.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return resp;
    }).catch(() => caches.match(e.request))
  );
});
