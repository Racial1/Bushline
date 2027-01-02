/* Keeps the website itself in the browser, so that it opens with no signal. Maps and trails are not its business: store.js keeps those.
   build.py fills in FILES: each file of the site with a fingerprint of what is in it. The page asks for its files with that fingerprint behind the name, so an old page never gets a new file or the other way round, and only what changed is fetched after an update. */
'use strict';
const FILES={};
const HOME=new URL('./',self.location).href,CACHE='bushline-site',LISTS='bushline-lists',WAIT=3000;
const at=f=>HOME+f+'?v='+FILES[f],PAGE=at('index.html');
const print=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('').slice(0,12);
/* A server can go on handing out the old file for some minutes after an update. That must not be kept as the new one, so it is asked again, and otherwise this version waits for the next visit. */
const take=async f=>{for(const cache of['no-cache','reload']){const r=await fetch(f==='index.html'?HOME:at(f),{cache});if(!r.ok)continue;const b=await r.arrayBuffer();if(await print(b)===FILES[f])return new Response(b,{headers:{'Content-Type':r.headers.get('Content-Type')||''}})}throw Error(f+' is not the right version')};
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE),have=new Set((await c.keys()).map(r=>r.url)),l=Object.keys(FILES).filter(f=>!have.has(at(f)));
  await Promise.all([0,1,2,3].map(async()=>{for(let f;f=l.shift();)await c.put(at(f),await take(f))}));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE),now=new Set(Object.keys(FILES).map(at));for(const r of await c.keys())if(!now.has(r.url))await c.delete(r);await self.clients.claim()})()));

const later=ms=>new Promise(ok=>setTimeout(ok,ms));
/* The newest from the server if it answers soon, else what is kept. */
const fresh=async(r,kept,put)=>{const net=fetch(r.url,{cache:'no-cache'}).then(async x=>{if(x.ok&&put)await put(x.clone()).catch(()=>{});return x}),soon=self.navigator.onLine===false?null:await Promise.race([net.catch(()=>null),later(WAIT)]);net.catch(()=>{});
  return soon&&soon.ok?soon:await kept()||soon||net};
const file=async(r,f,exact)=>{const c=await caches.open(CACHE);if(exact){const k=await c.match(r.url);if(k)return k}try{return await fetch(r)}catch(e){const k=await c.match(HOME+f,{ignoreSearch:true});if(k)return k;throw e}};
/* Another app shared something with the installed site. It never leaves the browser: text goes on behind the # of the address, files are put aside for the page (open.js). */
const shared=async r=>{let to='#share';try{const d=await r.formData(),l=d.getAll('files').filter(f=>f&&f.size).slice(0,10);if(l.length){await caches.delete('bushline-share');const c=await caches.open('bushline-share');await Promise.all(l.map((f,i)=>c.put(HOME+'share/'+i,new Response(f,{headers:{'X-Name':encodeURIComponent(f.name)}}))))}
    else{const t=['title','text','url'].map(k=>String(d.get(k)||'').trim()).filter((x,i,a)=>x&&a.indexOf(x)===i).join('\n').slice(0,4000);if(t)to='#open='+encodeURIComponent(t);else to=''}}catch(e){}return Response.redirect(HOME+to,303)};
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method==='POST'&&u.origin+u.pathname===HOME+'share')return e.respondWith(shared(r));if(r.method!=='GET'||u.origin!==self.location.origin)return;const path=u.origin+u.pathname,f=path.startsWith(HOME)?path.slice(HOME.length):null;
  if(r.mode==='navigate'){if(f===''||f==='index.html')e.respondWith(fresh(r,async()=>(await caches.open(CACHE)).match(PAGE)))}
  /* The lists of regions change without the rest of the site. The second site's list comes through here too. */
  else if(/\/(packs|catalog|maps)\.json$/.test(u.pathname))e.respondWith(caches.open(LISTS).then(c=>fresh(r,()=>c.match(path),x=>c.put(path,x))));
  else if(f&&FILES[f])e.respondWith(file(r,f,u.searchParams.get('v')===FILES[f]))});
