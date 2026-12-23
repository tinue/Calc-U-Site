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
const CACHE_PREFIX = `calc-u-1600-app ${self.registration.scope} `;
const CACHE_NAME = CACHE_PREFIX + "02f132e9baefd46f";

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
  "../wasm/calcu1600-core.js",
  "../wasm/calcu1600-core.wasm",
  "../img/pc1360-power-off.png",
  "../img/pc1360-segments.png",
  "../img/pc1360.png",
  "../img/pc1401-power-off.png",
  "../img/pc1401-segments.png",
  "../img/pc1401.png",
  "../img/pc1402.png",
  "../img/pc1403-segments.png",
  "../img/pc1403.png",
  "../img/pc1403h-power-off.png",
  "../img/pc1403h.png",
  "../img/pc1500.png",
  "../img/pc1500A.png",
  "../img/pc1600.png",
  "../fonts/JetBrainsMono-OFL.txt",
  "../fonts/JetBrainsMonoNL-Bold.woff2",
  "../fonts/JetBrainsMonoNL-Regular.woff2",
  "../calc.js",
  "../calc.css",
  "../calc-engine-worker.js",
  "../library-worker.js",
  "../audio-worklet.js",
  "../files.json",
  "../bundle/256k-custom.module.yaml",
  "../bundle/CE-150.ROM",
  "../bundle/CE-158.ROM",
  "../bundle/CE-502B.module.yaml",
  "../bundle/PC-1500_A01.ROM",
  "../bundle/PC-1500_A03.ROM",
  "../bundle/PC-1500_A04.ROM",
  "../bundle/PC1360-BANK0.bin",
  "../bundle/PC1360-BANK1.bin",
  "../bundle/PC1360-BANK2.bin",
  "../bundle/PC1360-BANK3.bin",
  "../bundle/PC1360-BANK4.bin",
  "../bundle/PC1360-BANK5.bin",
  "../bundle/PC1360-BANK6.bin",
  "../bundle/PC1360-BANK7.bin",
  "../bundle/PC1360-CPU.bin",
  "../bundle/PC1401-BASIC.bin",
  "../bundle/PC1401-CPU.bin",
  "../bundle/PC1403-BANK08.bin",
  "../bundle/PC1403-BANK09.bin",
  "../bundle/PC1403-BANK0A.bin",
  "../bundle/PC1403-BANK0B.bin",
  "../bundle/PC1403-INTROM.bin",
  "../bundle/PC1600-LH5803-C000-FFFF-new.bin",
  "../bundle/PC1600-LH5803-C000-FFFF-old.bin",
  "../bundle/PC1600-P0-B0-new.bin",
  "../bundle/PC1600-P0-B0-old.bin",
  "../bundle/PC1600-P1-B0-new.bin",
  "../bundle/PC1600-P1-B0-old.bin",
  "../bundle/PC1600-P1-B3-new.bin",
  "../bundle/PC1600-P1-B3-old.bin",
  "../bundle/PC1600-P1-B3B-new.bin",
  "../bundle/PC1600-P1-B3B-old.bin",
  "../bundle/PC1600-P1-B4-CE1600P-new.bin",
  "../bundle/PC1600-P1-B4-CE1600P-old.bin",
  "../bundle/PC1600-P1-B5-CE1600P-OR-F-new.bin",
  "../bundle/PC1600-P1-B5-CE1600P-OR-F-old.bin",
  "../bundle/PC1600-P2-B6-new.bin",
  "../bundle/PC1600-P2-B6-old.bin",
  "../bundle/cassettes/blank.cassette.yaml",
  "../bundle/cassettes/blank.wav",
  "../bundle/ce151.module.yaml",
  "../bundle/ce155.module.yaml",
  "../bundle/ce1600m.module.yaml",
  "../bundle/ce1601m.module.yaml",
  "../bundle/ce161.module.yaml",
  "../bundle/ce1638.module.yaml",
  "../bundle/ce163f.module.yaml",
  "../bundle/floppies/blank.floppy.yaml",
  "../bundle/floppies/formatted.floppy.yaml",
  "../bundle/ram02k.ramcard.yaml",
  "../bundle/ram04k.ramcard.yaml",
  "../bundle/ram08k.ramcard.yaml",
  "../bundle/ram16k.ramcard.yaml",
  "../bundle/ram32k.ramcard.yaml",
  "../bundle/superRAMr4.module.yaml",
  "../presets/bundle.yaml",
  "../presets/pc1360/printer/calendar-1360.bas",
  "../presets/pc1360/printer/calendar.pc1360",
  "../presets/pc1360/startup/default-pc1360.pc1360",
  "../presets/pc1401/printer/calendar-1401.bas",
  "../presets/pc1401/printer/calendar.pc1401",
  "../presets/pc1401/printer/ce126p-charset.pc1401",
  "../presets/pc1403/printer/calendar.bas",
  "../presets/pc1403/printer/calendar.pc1403",
  "../presets/pc1403/printer/ce126p-charset.pc1403",
  "../presets/pc1403/startup/default-pc1403.pc1403",
  "../presets/pc1500/machine-code/memtest.asm",
  "../presets/pc1500/machine-code/memtest_1500a.pc1500a",
  "../presets/pc1500/plotter/lissajou-1500.bas",
  "../presets/pc1500/plotter/lissajou-1500.pc1500",
  "../presets/pc1500/startup/default-pc1500.pc1500",
  "../presets/pc1600/basic/hanoi.bas",
  "../presets/pc1600/basic/hanoi.pc1600",
  "../presets/pc1600/plotter/ascii.bas",
  "../presets/pc1600/plotter/ascii.pc1600",
  "../presets/pc1600/plotter/biorhythmus_1600.bas",
  "../presets/pc1600/plotter/biorhythmus_1600.pc1600",
  "../presets/pc1600/plotter/globus.bas",
  "../presets/pc1600/plotter/globus.pc1600",
  "../presets/pc1600/plotter/lissajou-1600.bas",
  "../presets/pc1600/plotter/lissajou-1600.pc1600",
  "../presets/pc1600/plotter/rectangles-1600.bas",
  "../presets/pc1600/plotter/rectangles-1600.pc1600",
  "../presets/pc1600/startup/default-pc1600.pc1600"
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
