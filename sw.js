// Every file is stored under one version, so a half-finished update can never mix with the running game.
const VERSION='07c304c106', NAME='kav-'+VERSION, FILES=["./", "alydata.js", "app.css", "app.js", "boss2data.js", "bossdata.js", "catdata.js", "data.js", "foedata.js", "fonts/heebo-hebrew.woff2", "fonts/heebo-latin.woff2", "fonts/karantina-hebrew.woff2", "fonts/karantina-latin.woff2", "fx.js", "game.js", "hamdata.js", "icon-180.png", "icon-192.png", "icon-512.png", "manifest.webmanifest", "maps.js", "maps2.js", "models.js", "padtex.js", "rbdata.js", "rig.js", "save.js", "shddata.js", "skin3.js", "skin4.js", "skin5.js", "skin6.js", "skin7.js", "skin8.js", "skin9.js", "sound.js", "spdata.js", "three.min.js"];
addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'}))))));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('kav-')&&n!==NAME).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('message',e=>{ if(e.data==='take-over') skipWaiting(); });
addEventListener('fetch',e=>{ const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin) return;
  const key=e.request.mode==='navigate'?'./':e.request; e.respondWith(caches.open(NAME).then(c=>c.match(key,{ignoreSearch:true})).then(r=>r||fetch(e.request))); });
