// Gerado por build.mjs a partir de tools/sw.template.js. Não edite app/sw.js.
const CACHE = 'treino-2df4bcb5de'
const FILES = ["./","app.js","boot.js","core.wasm","fonts/archivo.woff2","icons/icon-180.png","icons/icon-192.png","manifest.webmanifest","style.css"]

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))))
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('treino-') && k !== CACHE) await caches.delete(k)
    await self.clients.claim()
  })())
})

// A página pede a troca quando a pessoa toca em "Atualizar".
self.addEventListener('message', (e) => { if (e.data === 'atualizar') self.skipWaiting() })

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const hit = await cache.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })
    return hit || fetch(e.request)
  })())
})
