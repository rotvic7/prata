'use strict';
// Guarda o app no aparelho para abrir sem internet. Os dados não passam por aqui.
const VERSAO = 'prata-4781642217b4';
const ARQUIVOS = ["./","styles.css","calculo.js","lojas.js","extrato.js","metas.js","fusao.js","nuvem.js","demo.js","base.js","telas.js","formularios.js","importacao.js","app.js","manifest.webmanifest","icone-180.png","icone-192.png","icone-512.png","icone-cheio-512.png","geist.woff2","config.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO)
  .then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(l => Promise.all(l.filter(k => k.startsWith('prata-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSAO).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
