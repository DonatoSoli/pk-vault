/* Vault, cache sul telefono. L'app e i cataloghi si aprono subito dalla copia salvata e si aggiornano in sottofondo;
   le novità arrivano dalla rete; delle copertine restano solo le ultime MAX. */
const APP='vault-app-1',COPERTINE='vault-copertine',MAX=400;
const BASE=['./','app.js','manifest.webmanifest','icona.svg','font/condensed-800.woff2','font/condensed-800i.woff2','font/condensed-700.woff2','font/barlow-400.woff2','font/barlow-600.woff2',
 'dati/pk.json','dati/dylan.json','dati/xmickey.json','dati/wizards.json','dati/spada.json','dati/pk-auto.json','dati/pk-uscite.json','dati/dylan-uscite.json'];
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k.startsWith('vault-')&&k!==APP&&k!==COPERTINE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));

let sfoltisco=false;
async function sfoltisci(c){if(sfoltisco)return;sfoltisco=true;try{const l=await c.keys();if(l.length>MAX)for(const r of l.slice(0,l.length-MAX+40))await c.delete(r)}finally{sfoltisco=false}}
async function copertina(e){
 const c=await caches.open(COPERTINE),u=e.request.url,h=await c.match(u);if(h)return h;
 /* in modalità cors: una risposta "opaca" verrebbe conteggiata come diversi MB l'una */
 const r=await fetch(u,{mode:'cors',credentials:'omit'});if(r.ok){const k=r.clone();e.waitUntil(c.put(u,k).then(()=>sfoltisci(c)).catch(()=>{}))}return r;
}
async function subito(e,chiave){
 const c=await caches.open(APP),h=await c.match(chiave),n=fetch(e.request.mode==='navigate'?chiave:e.request,{cache:'no-cache'}).then(async r=>{if(r.ok)await c.put(chiave,r.clone());return r});
 if(h){e.waitUntil(n.catch(()=>{}));return h}return n;
}
async function dallaRete(e,chiave){const c=await caches.open(APP);try{const r=await fetch(e.request);if(r.ok)e.waitUntil(c.put(chiave,r.clone()));return r}catch(x){return await c.match(chiave)||Response.error()}}
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
 if(u.hostname==='wsrv.nl'){if(r.destination==='image'&&+(u.searchParams.get('w')||9999)<=640&&!u.searchParams.has('sharp'))e.respondWith(copertina(e).catch(()=>fetch(r)));return}
 const base=new URL('./',self.location);if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return;
 const p=u.pathname.slice(base.pathname.length);
 if(r.mode==='navigate')return e.respondWith(p===''||p==='index.html'?subito(e,'./'):fetch(r));
 if(/^dati\/.*-(auto|uscite)\.json$/.test(p))return e.respondWith(dallaRete(e,p));
 if(BASE.includes(p))e.respondWith(subito(e,p));
});
