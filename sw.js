"use strict";
/* MY TIER service worker
   - HTML: ネットワーク優先（更新がすぐ反映される。オフライン時はキャッシュ）
   - アイコン等の静的ファイル: キャッシュ優先
   - 検索APIや表紙画像など他オリジンへの通信には一切関与しない */
var CACHE_NAME = "my-tier-v0.7.2";
var CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", function(event){
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function(cache){ return cache.addAll(CORE_ASSETS); })
      .then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(event){
  event.waitUntil(
    caches.keys().then(function(names){
      return Promise.all(names.map(function(name){
        /* 同じGitHub Pagesオリジンの他アプリのキャッシュは消さない */
        if((name.indexOf("my-tier-") === 0 || name.indexOf("tier-log-") === 0) && name !== CACHE_NAME){
          return caches.delete(name);
        }
        return null;
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

function isHtmlRequest(request, url){
  return request.mode === "navigate" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith(".html");
}

self.addEventListener("fetch", function(event){
  var request = event.request;
  if(request.method !== "GET") return;
  var url;
  try{ url = new URL(request.url); }catch(e){ return; }
  if(url.origin !== self.location.origin) return;

  if(isHtmlRequest(request, url)){
    /* ネットワーク優先: 最新のHTMLを取りに行き、成功したらキャッシュも更新 */
    event.respondWith(
      fetch(request).then(function(response){
        if(response && response.ok){
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function(cache){
            cache.put("./index.html", copy);
          });
        }
        return response;
      }).catch(function(){
        return caches.match("./index.html", {ignoreSearch: true})
          .then(function(cached){ return cached || caches.match("./", {ignoreSearch: true}); });
      })
    );
    return;
  }

  /* 静的ファイル: キャッシュ優先、なければネットワークから取ってキャッシュ */
  event.respondWith(
    caches.match(request, {ignoreSearch: true}).then(function(cached){
      if(cached) return cached;
      return fetch(request).then(function(response){
        if(response && response.ok){
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function(cache){
            cache.put(request, copy);
          });
        }
        return response;
      });
    })
  );
});
