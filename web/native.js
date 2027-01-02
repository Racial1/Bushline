/* The website's stand-in for the Android side (src/). The app's screens ask for the same things in the same way:
   window.Native for actions, and addresses such as /tile/…, /cell/… and /kv for data. Here they are answered by the browser.
   Loaded before everything else. Its own files are found next to this one, so the site works in any folder. */
(()=>{'use strict';
const BASE=new URL('.',document.currentScript.src).href,web=window.fetch.bind(window),none=(s=404)=>new Response('',{status:s}),json=t=>new Response(t,{headers:{'Content-Type':'application/json'}});

/* ---- storage: waypoints, routes, tracks and settings, in this browser ---- */
/* The names are kept in memory because the app asks for them without waiting. mem holds what is still being written, or all of it when the browser refuses to store anything. */
const names=new Set,mem=new Map,local=new Map;let db=null,told=false;
const ask=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const store=(s,m='readonly')=>db.transaction(s,m).objectStore(s);
const ready=(async()=>{try{const r=indexedDB.open('bushline',1);r.onupgradeneeded=()=>{r.result.createObjectStore('kv');r.result.createObjectStore('packs')};db=await ask(r);db.onversionchange=()=>db.close();
  for(const k of await ask(store('kv').getAllKeys()))names.add(k);
  for(const f of await ask(store('packs').getAll()))try{const p=await head(f);local.set(p.id,p)}catch(e){}}catch(e){db=null}})();
const lost=()=>{if(told)return;told=true;if(window.toast)toast('This browser isn\'t keeping what you save. Export it before you close the page.')};
/* Other open tabs hear about changes, so an old list there doesn't hide or bring back something. */
const others=window.BroadcastChannel?new BroadcastChannel('bushline'):null;if(others)others.onmessage=e=>{const[k,on]=e.data;on?names.add(k):names.delete(k)};
/* What the person wrote themselves, so that site.js never changes a word of it. */
const note=(k,v)=>{if(/^(wp|rte|trk|rep|area)\//.test(k)&&v)try{const o=JSON.parse(v);for(const t of[o.name,o.note,o.n])if(typeof t==='string'&&t.length>4)act.mine.add(t)}catch(e){}return v};
const keep=(k,v)=>{note(k,v);const own=/^(wp|rte|trk|rep)\//.test(k);if(v==null){names.delete(k);mem.delete(k)}else{names.add(k);mem.set(k,v)}if(!db)return own&&lost();
  try{const t=db.transaction('kv','readwrite');v==null?t.objectStore('kv').delete(k):t.objectStore('kv').put(v,k);t.oncomplete=()=>{if(mem.get(k)===v)mem.delete(k);if(others)others.postMessage([k,v!=null])};t.onabort=lost}catch(e){lost()}
  if(own&&!keep.asked&&navigator.storage&&navigator.storage.persist){keep.asked=1;navigator.storage.persist().catch(()=>{})}};
const kv=async k=>{await ready;return note(k,mem.has(k)?mem.get(k):db&&names.has(k)?await ask(store('kv').get(k)).catch(()=>null):null)};

/* ---- trail regions: read a square at a time out of the .blp files on this site, or out of one opened from the computer ---- */
const unzip=async b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
/* Part of a file on this site. A server that ignores the range would send the whole region, so that is refused. */
const part=async(u,at,n)=>{const r=await web(u,{headers:{Range:`bytes=${at}-${at+n-1}`}});if(r.status!==206){if(r.body)r.body.cancel();throw Error('No part of '+u)}const b=await r.arrayBuffer();if(b.byteLength!==n)throw Error('Short answer');return b};
async function head(f){const b=await f.slice(0,8).arrayBuffer(),v=new DataView(b);if(b.byteLength<8||v.getUint32(0)!==0x424C5033)throw Error('not a trail region');const n=v.getUint32(4);if(!n||n>5e7||n>f.size)throw Error('damaged');
  const h=JSON.parse(await unzip(await f.slice(8,8+n).arrayBuffer()));if(!/^[a-z0-9-]{1,40}$/.test(h.id)||8+n+h.names[0]+h.names[1]!==f.size)throw Error('incomplete');
  const t=v=>String(v).slice(0,80);if(!/^\d{4}-\d\d-\d\d$/.test(h.date)||!Array.isArray(h.bbox)||h.bbox.length!==4||!h.bbox.every(Number.isFinite))throw Error('damaged'); // some of these go into the page as they are
  return{...h,name:t(h.name),country:t(h.country),ways:+h.ways||0,who:(h.who||[]).map(t),missing:(h.missing||[]).map(t),bytes:f.size,read:(at,l)=>f.slice(8+n+at,8+n+at+l).arrayBuffer()}}
/* GitHub allows a site 1 GB, so the regions are spread over this site and a second one next to it, which holds only regions. Some are on both: the newer copy wins. Until the second site exists its list is a 404, which is fine. */
const lots=new Map,lot=at=>{if(!lots.has(at))lots.set(at,(async()=>{for(let n=0;;n++)try{const r=await web(at+'packs.json',{signal:AbortSignal.timeout(1e4)});if(r.status===404&&at!==BASE)return[];if(!r.ok)throw Error('HTTP '+r.status);return(await r.json()).map(({base,file,...p})=>({...p,file,url:at+'trails/'+file,read:(a,l)=>part(at+'trails/'+file,base+a,l)}))}
  catch(e){if(n)throw e}})().catch(()=>{if(at===BASE)lots.delete(at);else toast('Some trail regions couldn\'t be loaded. Reload the page to try again.');return[]}));return lots.get(at)};
const site=async()=>{const m=new Map;for(const l of await Promise.all([BASE,...(SITE.more?[new URL(SITE.more,BASE).href]:[])].map(lot)))for(const p of l)if(!m.has(p.id)||p.date>m.get(p.id).date)m.set(p.id,p);return m};
/* A region opened from the computer is used unless the site has a newer copy: old closures shouldn't win. */
const packs=async()=>{await ready;if(navigator.onLine===false)return new Map(local);const s=await site();return new Map([...s,...[...local].filter(([id,p])=>!s.has(id)||p.date>=s.get(id).date)])};
/* The site's newer copy can't be read: the older one kept here is better than none. */
const older=p=>{const l=local.get(p.id);return l&&l!==p?l:null};
let gapAt=0;/* site.js sees `missed` and has the squares asked for again the next time the map moves. */
const gap=()=>{act.missed=true;if(Date.now()-gapAt>8e3){gapAt=Date.now();toast('Some trails couldn\'t be loaded. Move the map to try again, or reload the page.')}};
const cell=async id=>{const o=[],own=await kv('cell/'+id),one=async p=>p.cells[id]?`{"id":"${p.id}","c":${await unzip(await p.read(...p.cells[id]))}}`:'';if(own)o.push(`{"id":"","c":${own}}`);
  try{o.push(...(await Promise.all([...(await packs()).values()].filter(p=>p.cells[id]).map(p=>one(p).catch(e=>{const l=older(p);if(!l)throw e;return one(l)})))).filter(Boolean))}catch(e){gap();return none()}
  return o.length?json('['+o.join()+']'):none()};

/* ---- searching the names in region files, by the rules of Pack.java ---- */
/* A list stays one long text, with where each line starts, its kind, and its letters for Core.sift. That is far smaller and quicker than a list of lists. */
const lists=new Map;let turn=0,rest=0;
/* Lets the page draw and hear typing in between. */
const pause=async()=>{if(performance.now()-rest>25){await new Promise(r=>setTimeout(r));rest=performance.now()}};
const index=async t=>{let n=0;for(let i=t.indexOf('\n');i>=0;i=t.indexOf('\n',i+1))n++;const o={t,n,at:new Uint32Array(n+1),k:new Uint8Array(n),a:new Int32Array(n),f:new Int32Array(n),kinds:[]},ids=new Map;
  for(let i=0,p=0;i<n;i++){if(!(i&1023))await pause();o.at[i]=p;const a=t.indexOf('\t',p),b=t.indexOf('\t',a+1)+1,k=t.slice(b,t.indexOf('\t',b));if(!ids.has(k))ids.set(k,o.kinds.push(k)-1);o.k[i]=ids.get(k);Core.marks(t,o,i,p,a);p=t.indexOf('\n',b)+1;o.at[i+1]=p}return o};
const listOf=p=>{let l=lists.get(p.id);if(l)lists.delete(p.id);else{l=p.read(...p.names).then(unzip).then(index);l.catch(()=>{if(lists.get(p.id)===l)lists.delete(p.id)})}lists.set(p.id,l);while(lists.size>6)lists.delete(lists.keys().next().value);return l};
/* Kilometres from a place to the nearest square a region has. */
const away=(p,x,y)=>{let b=1e9;const k=Math.cos(y*Math.PI/180);if(!p.at)p.at=Object.keys(p.cells).map(c=>c.split('_').map(v=>+v/4));for(const[a,c]of p.at){const d=Math.hypot(Math.max(a-x,0,x-a-.25)*k,Math.max(c-y,0,y-c-.25));if(d<b)b=d}return b*111.2};
/* Every region's names together are tens of megabytes, so only the regions around the place are read, or the closest of those asked for. */
const find=async(q,x,y,kinds,has,ids,max)=>{const t=++turn,C=Core,ks=kinds.split(',').filter(Boolean),gs=ids.split(',').filter(Boolean),re=has?RegExp(has):null,w=C.words(q),near=!w.length,may=C.sift(w),h=[],k=Math.cos(y*Math.PI/180);
  const L=[...(await packs()).values()].filter(p=>!gs.length||gs.includes(p.id)).map(p=>({p,d:away(p,x,y)})).filter(e=>gs.length||e.d<120).sort((a,b)=>a.d-b.d).slice(0,4);
  for(const l of await Promise.all(L.map(e=>listOf(e.p).catch(()=>older(e.p)?listOf(older(e.p)).catch(()=>null):null)))){if(!l)continue;const want=l.kinds.map(k=>!ks.length||ks.includes(k));
    for(let i=0;i<l.n;i++){if(!(i&1023)){await pause();if(t!==turn)return[]}if(!want[l.k[i]]||!near&&!may(l.a[i],l.f[i]))continue;const n=l.t.slice(l.at[i],l.at[i+1]-1).split('\t');
      if(re&&!re.test(n[0]))continue;const d=Math.hypot((n[3]/1e5-x)*k,n[4]/1e5-y)*111.2;let r=d;if(!near){const m=C.match(w,n[0]);if(!m)continue;r=m.cost+C.far(d*1e3)}h.push([r,n])}}
  return h.sort((a,b)=>a[0]-b[0]).slice(0,Math.min(500,max)).map(([,n])=>[n[1],n[2],+n[3],+n[4]])};

/* ---- map pictures, straight from the public servers named in Net.java ---- */
let plan=null;const planet=()=>plan=plan||(async()=>{try{const t=(await(await web('https://tiles.openfreemap.org/planet',{signal:limit()})).json()).tiles[0];keep('sys/base',JSON.stringify(t));return t}catch(e){const o=await kv('sys/base');setTimeout(()=>plan=null,6e4);if(o)return JSON.parse(o);throw e}})().catch(e=>{plan=null;throw e});
const LIDAR='https://datacube.services.geo.ca/wrapper/ogc/elevation-hrdem-mosaic?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=dtm-hillshade&STYLES=&CRS=EPSG:3857&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=TRUE&BBOX='; // the address in Net.java forwards to this one, but without the permission a web page needs
const box=(z,x,y)=>{const w=40075016.68557849/2**z,l=-20037508.342789244+x*w,t=20037508.342789244-y*w;return[l,t-w,l+w,t].map(v=>v.toFixed(3)).join()};
/* A browser waits minutes for a server that says nothing. Twenty seconds is plenty for a picture. */
const limit=s=>AbortSignal.any?AbortSignal.any([AbortSignal.timeout(2e4),...(s?[s]:[])]):s;
/* The same wait can serve many pictures, so giving up on one only ends its own. */
const until=(p,s)=>s?Promise.race([p,new Promise((_,no)=>{const f=()=>no(new DOMException('Not needed','AbortError'));s.aborted?f():s.addEventListener('abort',f,{once:true})})]):p;
/* Photos and hills hardly ever change, but most servers let a browser keep them for a day only. Those that may be saved for offline use are kept here for a month instead. The rest (OpenStreetMap, OpenFreeMap, Switzerland, and NASA's recent images, which are filled in over the day) stay with the browser's own rules.
   A browser short of space can throw out everything a site has, waypoints too, so this never takes more than a tenth of what it offers. */
const shelf={DAYS:30,MAX:3e8,n:0,may:s=>/^(sat|dem|weld|ustopo)$/.test(s)||!!Core.PHOTOS[s]&&!Core.PHOTOS[s].web,
  /* Looking in the store takes a moment, so what is in it is remembered, and a photo it doesn't have is asked for straight away. */
  has:null,open:()=>shelf.p=shelf.p||(window.caches?caches.open('photos'):Promise.reject()).then(async c=>{shelf.has=new Set((await c.keys()).map(q=>q.url));return c}).catch(()=>{shelf.has=new Set;return null}),
  async get(u){if(shelf.has&&!shelf.has.has(new URL(u).href))return null;try{const c=await shelf.open(),r=c&&await c.match(u);return r?{r,old:!(Date.now()-r.headers.get('x-kept')<shelf.DAYS*864e5)}:null}catch(e){return null}},
  async put(u,r){try{const c=await shelf.open(),b=await r.blob();if(!c)return;await c.put(u,new Response(b,{headers:{'x-kept':Date.now(),'Content-Type':b.type}}));shelf.has.add(new URL(u).href);if(shelf.n++%200===0)await shelf.trim(c)}catch(e){}},
  /* The longest kept go first. Browsers don't tell the size of each, so it is worked out from a few dozen spread over them all. */
  async trim(c){const e=navigator.storage&&navigator.storage.estimate?await navigator.storage.estimate():{},k=await c.keys();if(!k.length)return;let sum=0,n=0;for(let i=0;i<k.length;i+=Math.ceil(k.length/40)){const r=await c.match(k[i]);if(r){sum+=(await r.arrayBuffer()).byteLength;n++}}const max=Math.floor(Math.min(shelf.MAX,(e.quota||2e9)*.1)/Math.max(1,sum/Math.max(1,n)));if(k.length>max)for(const q of k.slice(0,k.length-Math.floor(max*.9))){shelf.has.delete(q.url);await c.delete(q)}}};
shelf.open();
/* What was saved for offline use comes first, and last of all when the server doesn't answer (store.js). */
const tile=async(s,z,x,y,o,fresh)=>{const d=act.store;if(!d||fresh)return piece(s,z,x,y,o,fresh);const h=d.tile(s,z,x,y),had=h&&await h;if(had)return had;
  try{const r=await piece(s,z,x,y,o);return r.status>=500&&await d.last(s,z,x,y)||r}catch(e){if(o&&o.signal&&o.signal.aborted)throw e;const l=await d.last(s,z,x,y);if(l)return l;throw e}};
/* Straight from its server. pin: it is being saved for good, so it isn't put on the shelf as well. */
const piece=async(s,z,x,y,o,fresh)=>{let u;if(s==='base')u=await until(planet(),o&&o.signal);else if(s==='osm')u='https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  else if(s==='lidar')u=LIDAR+box(z,x,y);
  else if(/^nasa-[LS]-\d{4}-\d\d-\d\d$/.test(s))u=`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/HLS_${s[5]}30_Nadir_BRDF_Adjusted_Reflectance/default/${s.slice(7)}/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png`;
  else u=SITE.tiles[s];if(!u)return none();
  u=u.replace('{box}',box(z,x,y)).replace('{z}',z).replace('{x}',x).replace('{y}',y);const may=shelf.may(s),had=may&&!fresh?await shelf.get(u):null;if(had&&!had.old)return had.r;
  let r;try{r=await web(u,{signal:limit(o&&o.signal),...(fresh?{cache:'no-cache'}:{}),...(o&&o.priority?{priority:o.priority}:{})})}catch(e){if(had&&!(o&&o.signal&&o.signal.aborted))return had.r;throw e}
  if(may&&r.status===200&&/image/.test(r.headers.get('Content-Type'))){if(!o||!o.pin)shelf.put(u,r.clone());return r}if(had&&r.status>=500)return had.r;if(r.status===404||r.status===204)return s==='base'?new Response(new ArrayBuffer(0)):none();
  return r.ok&&(!/f=image|GetMap|lidar/.test(u)||/image/.test(r.headers.get('Content-Type')))?r:none(r.status<400?502:r.status)};

/* ---- the addresses the screens ask for ---- */
const results=new Map;
window.fetch=async(u,o)=>{let p=String(u.url||u);if(p.startsWith(location.origin+'/'))p=p.slice(location.origin.length);if(p[0]!=='/'||p[1]==='/')return web(u,o);
  const s=p.split('?')[0].split('/').slice(1);
  if(s[0]==='tile')return tile(s[1],+s[2],+s[3],+s[4],o||(u.url?u:null),/\?fresh$/.test(p));
  if(s[0]==='kv'){const v=await kv(new URLSearchParams(p.split('?')[1]).get('k'));return v==null?none():json(v)}
  if(s[0]==='cell')return cell(s[1]);
  if(s[0]==='packs')return json(JSON.stringify([...(await packs()).values()].map(({at,url,file,...p})=>{/* web: read from the site. kept: the date of an older copy that is saved here. */const l=local.get(p.id);return l&&l.date===p.date&&p.bytes===l.bytes?p:{...p,web:1,...(l?{kept:l.date,held:l.bytes}:{})}})));
  if(s[0]==='result'){const v=results.get(+s[1]);results.delete(+s[1]);return v==null?none():json(v)}
  if(s[0]==='maps')return json(JSON.stringify(act.store?await act.store.maps():{maps:[],parts:{}}));
  if(s[0]==='pts')return json('[]');
  /* The site's own files are asked for by version (build.py), so that an old page never mixes with new files. */
  const f=p.slice(1).split('?')[0],v=(SITE.files||{})[f];return web(BASE+(v?f+'?v='+v:p.slice(1)),o)};

/* ---- actions ---- */
const got=(id,c,v)=>{if(v!=null)results.set(id,v);nat.got(id,c)};
const give=(blob,name)=>{const a=document.createElement('a');a.href=typeof blob==='string'?blob:URL.createObjectURL(blob);a.download=name;if(typeof blob==='string')a.target='_blank';document.body.append(a);a.click();a.remove();if(typeof blob!=='string')setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
/* The US address service doesn't answer web pages, only scripts. Its script runs in a frame of its own that can't reach this page, and hands over plain text. */
let frame=null;const asks=new Map;addEventListener('message',e=>{if(!frame||e.source!==frame.contentWindow||!e.data)return;const{id,t}=e.data,f=asks.get(id);if(f){asks.delete(id);f(typeof t==='string'?t:null)}});
const census=async(id,u)=>{if(!frame){const f=document.createElement('iframe');f.hidden=true;f.setAttribute('sandbox','allow-scripts');f.src=BASE+'census.html';const up=new Promise(ok=>{f.onload=ok;setTimeout(ok,1e4)});document.body.append(f);frame=f;frame.up=up}await frame.up;
  const t=await new Promise(ok=>{asks.set(id,ok);frame.contentWindow.postMessage({id,q:new URL(u).search},'*');setTimeout(()=>{if(asks.delete(id))ok(null)},2e4)});t==null?got(id,0):got(id,200,t)};
let loc='denied',watch=0,room=[0,0];
const follow=ok=>{if(watch||!navigator.geolocation)return;watch=navigator.geolocation.watchPosition(g=>{const c=g.coords;loc='ok';nat.loc(c.longitude,c.latitude,c.altitude,c.speed||0,c.heading,c.accuracy,g.timestamp,false);if(ok){ok();ok=null}},
  e=>{if(e.code===1){loc='denied';navigator.geolocation.clearWatch(watch);watch=0}if(ok&&e.code===1&&!here.v&&(!sheet.id||sheet.id==='find'))here.show();if(ok)toast(e.code===1?'Your browser isn\'t sharing your location with this page. You can type it here instead.':'Your browser couldn\'t work out where you are.')},{enableHighAccuracy:true,maximumAge:3e4,timeout:3e4})};
if(navigator.permissions)navigator.permissions.query({name:'geolocation'}).then(p=>{if(p.state==='granted'){loc='ok';addEventListener('load',()=>follow())}}).catch(()=>{});
/* Keeps a region's file. Without storage it still works until the page is closed. */
const keepPack=async f=>{const p=await head(f);await ready;try{if(!db)throw Error('No storage');await new Promise((ok,no)=>{const t=db.transaction('packs','readwrite');t.objectStore('packs').put(f,p.id);t.oncomplete=ok;t.onabort=()=>no(t.error||Error('Not kept'))});local.set(p.id,await head(await ask(store('packs').get(p.id))))}catch(e){local.set(p.id,p);e=Object.assign(Error(e.message),{name:/quota/i.test(e.name+e.message)?'QuotaExceededError':'NotKept'});if(e.name!=='NotKept')local.delete(p.id);throw e}finally{lists.delete(p.id)}};
/* The site's copy of a region: the same file, or else the one it has now. */
const onSite=async f=>{const s=await site();for(const p of s.values())if(p.file===f)return p;return s.get(f.replace(/-\d{4}-\d\d-\d\d.*$|\.blp$/,''))||null};
const measureRoom=()=>navigator.storage&&navigator.storage.estimate&&navigator.storage.estimate().then(e=>room=[e.usage||0,(e.quota||0)-(e.usage||0)]).catch(()=>{});measureRoom();
const act={mine:new Set,missed:false,put:(k,v)=>keep(k,v),del:k=>keep(k,null),keys:p=>JSON.stringify([...names].filter(k=>k.startsWith(p)).sort()),online:()=>navigator.onLine!==false,/* Safari and Firefox don't tell. There, a touch screen counts as a phone on mobile data. */metered:()=>{const c=navigator.connection;return!c?matchMedia('(pointer:coarse)').matches:!!(c.saveData||c.type==='cellular'||/2g|3g/.test(c.effectiveType||''))},space:()=>room.join(),version:()=>SITE.version,country:()=>'',
  /* The list of regions is on this site, because GitHub's download server doesn't answer web pages. */
  async fetch(id,u){if(/\/releases\/download\/trails\/catalog\.json$/.test(u))u=BASE+'catalog.json';else if(/\/releases\/download\/maps\/catalog\.json$/.test(u))u=BASE+'maps.json';if(u.startsWith('https://geocoding.geo.census.gov/'))return census(id,u);try{const r=await web(u,{signal:AbortSignal.timeout(12e4)});r.ok?got(id,200,await r.text()):got(id,r.status)}catch(e){got(id,0)}},
  async seek(id,...a){let v=[];try{v=await find(...a)}catch(e){}got(id,200,JSON.stringify(v))},
  SAVING:'your browser is saving the file. When it\'s done, use Load from file.',
  packOpen(){const i=document.createElement('input');i.type='file';i.multiple=true;/* Phones grey out files whose ending they don't know. */if(!matchMedia('(pointer:coarse)').matches)i.accept='.blp,.pmtiles';i.onchange=async()=>{const l=[...i.files];let n=0;if(l.length)toast('Loading');let map=0,full=0;for(const f of l)try{if(await act.store.open(f))map++;else await keepPack(f);n++}catch(e){if(e.message==='space')full=1;else if(e.name==='NotKept'){n++;lost()}}if(map)await maps.reload();if(full)toast('There isn\'t enough room in this browser for that file.');else if(l.length)nat.pkLoaded(n,l.length);measureRoom()};i.click()},
  packDel(id){local.delete(id);lists.delete(id);if(db)store('packs','readwrite').delete(id)},
  own:id=>local.has(id),
  async share(t){if(navigator.share&&matchMedia('(pointer:coarse)').matches)try{return await navigator.share({text:t})}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(t);toast('Copied. Paste it into a message.')}catch(e){prompt('Copy this:',t)}},
  save(n,t){give(new Blob([t],{type:'application/gpx+xml'}),n)},
  gps:()=>navigator.geolocation?loc:'off',askLoc:()=>follow(()=>me.follow('on')),rec:()=>'0'};
/* Whatever else the app may ask of a phone does nothing here. */
Object.assign(act,{shelf,web,piece,give,keepPack,onSite,BASE,measure:async()=>{await measureRoom()},self:act});window.Native=new Proxy(act,{get:(o,k)=>o[k]||(()=>{})});
})();
