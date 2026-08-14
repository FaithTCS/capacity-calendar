/* Capacity Calendar service worker
   Network first, so a push to GitHub reaches everyone on the next load.
   The cache is only a fallback for when the connection drops. */
var CACHE = 'capacity-cal-v1';
var SHELL = ['./', './index.html', './icon-192.png', './icon-512.png', './manifest.webmanifest'];

self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL).catch(function(){}); }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){ if(k !== CACHE) return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;
  var url = new URL(req.url);
  if(url.origin !== location.origin) return;          /* never touch Supabase calls */

  e.respondWith(
    fetch(req).then(function(res){
      var copy = res.clone();
      caches.open(CACHE).then(function(c){ c.put(req, copy); });
      return res;
    }).catch(function(){
      return caches.match(req).then(function(hit){
        return hit || caches.match('./index.html');
      });
    })
  );
});

self.addEventListener('notificationclick', function(e){
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type:'window', includeUncontrolled:true }).then(function(list){
      for(var i=0;i<list.length;i++){
        if('focus' in list[i]) return list[i].focus();
      }
      if(clients.openWindow) return clients.openWindow('./');
    })
  );
});

/* a push arrived from the server, even with the app closed */
self.addEventListener('push', function(e){
  var payload = { title: 'Capacity Calendar', body: 'A job was booked.' };
  try{ if(e.data) payload = e.data.json(); }catch(err){
    try{ payload.body = e.data.text(); }catch(e2){}
  }
  e.waitUntil(
    self.registration.showNotification(payload.title || 'Capacity Calendar', {
      body: payload.body || '',
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      vibrate: [80, 40, 80],
      data: { url: './' }
    })
  );
});
