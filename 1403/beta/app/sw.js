// The service worker of a product's installed app, scope: dist/app/. Precaches the app page and everything the
// product needs offline -- its code and WASM, the files of files.json (the
// ROMs, the bundled presets and media) and its images -- so the installed
// app starts and runs every model without a network.
//
// library/web/build/dist.js stampServiceWorker() fills in the product's id,
// the list (every path relative to this script, each checked to exist) and
// a hash of the files. The scope is part of the cache's name: the origin
// may be shared with the host site or another product.
//
// A new release: the first install takes over at once;
// a later one waits until no window of the app is open, so a running app
// never mixes the files of two releases, or until a page asks it to take
// over (`skip-waiting`, the page's Reload), and then every page reloads. Its activate removes the older
// caches of this app; the fetch handler answers from this release's cache
// only. The persistent file system is IndexedDB and is never touched here.
const CACHE_PREFIX = `calc-u-1403-app ${self.registration.scope} `;
const CACHE_NAME = CACHE_PREFIX + "dd9ba50e648be83d";

const ASSETS = [
  "./",
  "index.html",
  "app.js",
  "app.css",
  "engine-worker.js",
  "manifest.json",
  "icon.png",
  "../vendor/react-dom.production.min.js",
  "../vendor/react.production.min.js",
  "../wasm/calcu1403-core.js",
  "../wasm/calcu1403-core.wasm",
  "../img/pc1401-power-off.png",
  "../img/pc1401-segments.png",
  "../img/pc1401.png",
  "../img/pc1402.png",
  "../img/pc1403-segments.png",
  "../img/pc1403.png",
  "../img/pc1403h-power-off.png",
  "../img/pc1403h.png",
  "../fonts/JetBrainsMono-OFL.txt",
  "../fonts/JetBrainsMonoNL-Bold.woff2",
  "../fonts/JetBrainsMonoNL-Regular.woff2",
  "../calc.js",
  "../calc.css",
  "../calc-engine-worker.js",
  "../library-worker.js",
  "../audio-worklet.js",
  "../files.json",
  "../bundle/PC1401-BASIC.bin",
  "../bundle/PC1401-CPU.bin",
  "../bundle/PC1403-BANK08.bin",
  "../bundle/PC1403-BANK09.bin",
  "../bundle/PC1403-BANK0A.bin",
  "../bundle/PC1403-BANK0B.bin",
  "../bundle/PC1403-INTROM.bin",
  "../bundle/PC1421-BASIC.bin",
  "../bundle/PC1421-CPU.bin",
  "../bundle/cassettes/blank.cassette.yaml",
  "../bundle/cassettes/blank.wav",
  "../bundle/floppies/blank.floppy.yaml",
  "../bundle/floppies/formatted.floppy.yaml",
  "../presets/bundle.yaml",
  "../presets/printer/calendar-1401.bas",
  "../presets/printer/calendar.bas",
  "../presets/printer/calendar.pc1401",
  "../presets/printer/calendar.pc1403h",
  "../presets/printer/ce126p-charset.pc1401",
  "../presets/printer/ce126p-charset.pc1403h"
];

let firstInstall = false;
let askedToTakeOver = false;

self.addEventListener("install", (event) => {
  firstInstall = !self.registration.active;
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .catch((e) => {
        console.warn(`[Calc-U] The app is not kept for offline use: its files could not be cached: ${e.name}: ${e.message}`);
        throw e;   // the install fails, the release before stays
      })
      .then(() => (firstInstall ? self.skipWaiting() : undefined))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => (firstInstall || askedToTakeOver ? self.clients.claim() : undefined))
  );
});

self.addEventListener("message", (event) => {
  if (!event.data || event.data.type !== "skip-waiting") return;
  askedToTakeOver = true;
  self.skipWaiting();
});

// Cache-first from this release's cache: the files are versioned by
// CACHE_NAME, not by URL.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.open(CACHE_NAME)
      .then((cache) => cache.match(event.request, { ignoreSearch: true }))
      .then((cached) => cached || fetch(event.request))
  );
});
