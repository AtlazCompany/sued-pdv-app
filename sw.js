// Service worker do PDV: funciona offline após a primeira abertura.
// - Navegação (HTML): rede primeiro (sempre a versão mais nova), cache como fallback offline.
// - Demais arquivos (JS/CSS/fontes têm hash no nome): cache primeiro, preenchido sob demanda.
const CACHE = 'sued-pdv-v4'
const BASE = new URL('./', self.location).pathname // '/' no computador, '/<repositório>/' na versão online

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      // pré-carrega a página e TODOS os arquivos que ela referencia, para o primeiro uso offline já funcionar
      const html = await (await fetch(BASE, { cache: 'no-store' })).text()
      const assets = [...new Set([...html.matchAll(/["'(]([^"'()\s]*assets\/[^"')\s]+)/g)].map((m) => m[1]))]
      await cache.addAll([BASE, ...['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'favicon.png', 'brand/simbolo-branco.png', 'brand/simbolo-roxo.png'].map((f) => BASE + f), ...assets])
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(BASE, copy)) }
          return res
        })
        .catch(async () => (await caches.match(BASE)) || Response.error()),
    )
    return
  }

  e.respondWith(
    caches.match(req).then(async (hit) => {
      if (hit) return hit
      const res = await fetch(req)
      const type = res.headers.get('content-type') || ''
      if (res.ok && !type.includes('text/html')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)) }
      return res
    }),
  )
})
