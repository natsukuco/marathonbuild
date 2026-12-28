/* Offline use, so the app opens at 05:30 with no signal. Every file is stored together
   under one name and an update replaces them all at once, so old and new never mix.
   Raise the number in CACHE after changing any file, or installed copies won't update. */

const CACHE = "marathon-2027-v1";
const SHELL = [
  "./",
  "index.html",
  "widget.html",
  "assets/style.css",
  "assets/plan-2026.js",
  "assets/plan.js",
  "assets/fitness.js",
  "assets/core.js",
  "assets/app.js",
  "assets/goal.js",
  "assets/quest.js",
  "assets/perf.js",
  "assets/import.js",
  "assets/widget.js",
  "icon.svg",
  "manifest.webmanifest"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(SHELL.map((url) => new Request(url, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Only this version's cache is read. Anything not in it, such as the web fonts, goes to the network.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(e.request, { ignoreSearch: true }))
    .then((hit) => hit || fetch(e.request)));
});
