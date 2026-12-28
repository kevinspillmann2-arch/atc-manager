const C='atc-v31';const FILES=['./','index.html','asr.js','stimme.js','map.svg','data.json','three.min.js','licht.js','lackierung.js','view3d.js','grafik.js','models/himmel/wolken.gz','models3d.js','world3d.json','GLTFLoader.js','aircraft-glb.js','airport3d.js','boden3d.js','fahrzeuge3d.js','version.json','meshopt_decoder.js','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// network first (so updates arrive), cache as fallback (offline)
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
 if(u.origin!==location.origin||u.pathname.includes('/desktop/'))return;// Whisper and its model keep their own cache
 // no-cache: ask the server whether the file changed, so an update never mixes old and new files
 e.respondWith(fetch(u.href,{cache:'no-cache'}).then(r=>{if(r.ok&&r.status===200){const cp=r.clone();caches.open(C).then(c=>c.put(u.href,cp))}return r}).catch(()=>caches.match(u.href,{ignoreSearch:true})))});
