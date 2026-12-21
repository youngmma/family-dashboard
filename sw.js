/* 가족 대시보드 서비스워커: 앱 셸 캐시 + 오프라인 페이지
   데이터(Supabase REST, 날씨 API)는 캐시하지 않고 네트워크 우선입니다. */
const CACHE = "family-dashboard-v121";
const SHELL = [
  "./",
  "./index.html",
  "./offline.html",
  "./css/style.css",
  "./js/config.js",
  "./js/photos.js",
  "./js/app.js",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-maskable.svg",
  "./supabase/seed.sql",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // 데이터 요청은 네트워크 우선 (실패 시 캐시도 없음)
  if (url.hostname.endsWith("supabase.co") || url.hostname.includes("open-meteo.com")) return;
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put("./index.html", copy)); return res; })
        .catch(() => caches.match("./index.html").then(r => r || caches.match("./offline.html")))
    );
    return;
  }
  // 정적 파일도 네트워크 우선: 새 배포가 옛 캐시에 막히지 않게 합니다.
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res;
    }).catch(() => caches.match(e.request).then(hit => hit || caches.match("./offline.html")))
  );
});
