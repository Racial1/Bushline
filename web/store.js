/* What the website keeps for use with no signal: pieces of map for saved areas, whole trail regions, map pictures, and the site itself (sw.js).
   It answers the same calls as the phone's store (dl, held, free, packGet, mapGet, busy), so the app's own Offline screens work with it. Loaded right after native.js, which asks it first for every piece of map.
   It has a database of its own, apart from waypoints and settings. */
(()=>{'use strict';
const act=Native.self,ask=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),base=act.BASE;
/* source -> zoom -> the x/y that are here. Kept in memory, because the app asks without waiting and most pieces aren't here. */
const index=new Map,pics=new Map;let db=null,loaded=false;
const list=(s,z,make)=>{let a=index.get(s);if(!a){if(!make)return null;index.set(s,a=new Map)}let b=a.get(+z);if(!b&&make)a.set(+z,b=new Set);return b||null};
const note=k=>{const[s,z,x,y]=k.split('/');list(s,z,true).add(x+'/'+y)},here=(s,z,x,y)=>{const l=list(s,z);return!!l&&l.has(x+'/'+y)};
const on=(s,m='readonly')=>db.transaction(s,m).objectStore(s);
const put=(s,k,v)=>new Promise((ok,no)=>{const t=db.transaction(s,'readwrite');t.objectStore(s).put(v,k);t.oncomplete=()=>ok();t.onabort=t.onerror=()=>no(t.error||Error('Not kept'))});
const fill=async()=>{index.clear();for(const k of await ask(on('t').getAllKeys()))note(k);loaded=true};
const ready=(async()=>{try{const r=indexedDB.open('bushline-maps',1);r.onupgradeneeded=()=>{for(const s of['t','parts','maps'])r.result.createObjectStore(s)};db=await ask(r);db.onversionchange=()=>{db.close();db=null};
  await Promise.all([fill(),(async()=>{const o=on('maps'),[k,f]=await Promise.all([ask(o.getAllKeys()),ask(o.getAll())]);for(let i=0;i<k.length;i++)try{pics.set(k[i],await picture(f[i]))}catch(e){}})()])}catch(e){db=null}loaded=true})();
/* Another open tab may save or delete too. */
const others=window.BroadcastChannel?new BroadcastChannel('bushline-maps'):null;if(others)others.onmessage=()=>{if(db)fill().catch(()=>{})};
const tell=()=>{if(others)others.postMessage(1)};
/* Browsers clear a site that asked to be kept last, if at all. Nothing waits for the answer: Firefox asks the person. */
const hold=()=>navigator.storage&&navigator.storage.persist?navigator.storage.persist().catch(()=>false):Promise.resolve(false);

/* ---- map pictures: single pieces read straight out of a PMTiles 3 file, as Pm.java does ---- */
const gunzip=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
/* Pieces are numbered zoom by zoom along a Hilbert curve. Numbers stay below 2^53 up to zoom 26. */
const number=(z,x,y)=>{let d=(4**z-1)/3;for(let s=2**(z-1);s>=1;s/=2){const a=x&s?1:0,b=y&s?1:0;d+=s*s*(3*a^b);if(!b){if(a){x=s-1-(x&s-1);y=s-1-(y&s-1)}[x,y]=[y,x]}}return d};
async function picture(f){const bad=m=>{throw Error(m)},small=n=>n>=0&&n<=5e7?n:bad('damaged'),h=new DataView(await f.slice(0,127).arrayBuffer());if(h.byteLength<127||new TextDecoder().decode(h.buffer.slice(0,7))!=='PMTiles'||h.getUint8(7)!==3)bad('not a background map');
  const n=i=>Number(h.getBigUint64(i,true)),c=[97,98].map(i=>h.getUint8(i));if(h.getUint8(99)!==1||c.some(v=>v<1||v>2))bad('unknown kind of map');for(let i=8;i<72;i+=16)if(n(i)+n(i+8)>f.size)bad('incomplete');
  const read=async(at,l,gz)=>{const b=await f.slice(at,at+l).arrayBuffer();if(b.byteLength!==l)bad('incomplete');return gz?gunzip(b):b};
  const dir=async(at,l)=>{const b=new Uint8Array(await read(at,small(l),c[0]===2));let p=0;const v=()=>{let r=0,m=1;for(;;){const q=b[p++];if(q===undefined)bad('damaged');r+=(q&127)*m;if(q<128)return r;m*=128}},k=v();if(k>b.length)bad('damaged');
    const d={id:new Float64Array(k),run:new Uint32Array(k),len:new Uint32Array(k),off:new Float64Array(k)};let t=0;for(let i=0;i<k;i++)d.id[i]=t+=v();for(let i=0;i<k;i++)d.run[i]=v();for(let i=0;i<k;i++)d.len[i]=v();for(let i=0;i<k;i++){const o=v();d.off[i]=o?o-1:i?d.off[i-1]+d.len[i-1]:0}return d};
  const root=await dir(n(8),n(16)),seen=new Map,lo=h.getUint8(100),hi=h.getUint8(101),leaf=n(40),data=n(56),head=JSON.parse(new TextDecoder().decode(await read(n(24),small(n(32)),c[0]===2))).bushline;
  if(!head||!/^[a-z0-9-]{1,40}$/.test(head.id)||!/^\d{4}-\d\d-\d\d$/.test(head.date)||!head.rows)bad('not one of Bushline\'s maps');
  return{head:{...head,name:String(head.name||'').slice(0,80),bytes:f.size},
    /* Null when the file has nothing for that piece. */
    async tile(z,x,y){if(z<lo||z>hi)return null;const t=number(z,x,y);let d=root;for(let deep=0;deep<4;deep++){let a=0,b=d.id.length-1;while(a<=b){const m=a+b>>1;d.id[m]<=t?a=m+1:b=m-1}if(b<0)return null;
        if(d.run[b])return t-d.id[b]<d.run[b]?read(data+d.off[b],d.len[b],c[1]===2):null;const at=leaf+d.off[b];let q=seen.get(at);if(!q){q=dir(at,d.len[b]);q.catch(()=>seen.delete(at));seen.set(at,q);if(seen.size>24)seen.delete(seen.keys().next().value)}d=await q}return null},
    /* Whether all of this piece lies inside the region, so that a blank there means nothing is mapped. */
    whole(z,x,y){const k=2**Math.abs(12-z),lo=v=>z<12?v*k:Math.floor(v/k),hi=v=>z<12?v*k+k-1:Math.floor(v/k);for(let r=lo(y);r<=hi(y);r++){const a=head.rows[r]||[];let ok=false;for(let i=0;i<a.length&&!ok;i+=2)ok=lo(x)>=a[i]&&hi(x)<=a[i+1];if(!ok)return false}return true}}}

/* ---- pieces of map ---- */
const TYPE=s=>s==='base'?'application/x-protobuf':'image/jpeg',answer=(s,b)=>b.byteLength||s==='base'?new Response(b,{headers:{'Content-Type':TYPE(s)}}):new Response('',{status:404});
const fromPics=async(z,x,y,part)=>{let h=null;for(const p of pics.values())try{const w=p.whole(z,x,y);if(!w&&!part)continue;const b=await p.tile(z,x,y);if(w)return b||new ArrayBuffer(0);if(b&&(!h||b.byteLength>h.byteLength))h=b}catch(e){}return h};
const kept=async(s,z,x,y,part)=>{if(s==='base'&&pics.size){const b=await fromPics(z,x,y,part);if(b)return answer(s,b)}if(!db||!here(s,z,x,y))return null;try{const b=await ask(on('t').get(`${s}/${z}/${x}/${y}`));return b?answer(s,b):null}catch(e){return null}};
act.store={
  /* Null at once when it isn't here, so that a piece from the internet loses no time. What is here is used first, also with signal. */
  tile(s,z,x,y){if(!loaded)return ready.then(()=>kept(s,z,x,y,!act.online()));return s==='base'&&pics.size||here(s,z,x,y)?kept(s,z,x,y,!act.online()):null},
  /* The server didn't answer. On the edge of a map picture the file only has its own side, which is better than nothing. */
  last:(s,z,x,y)=>ready.then(()=>kept(s,z,x,y,true)),
  maps:async()=>{await ready;return{maps:[...pics.values()].map(p=>p.head),parts:{}}},
  raw:(id,z,x,y)=>pics.get(id).tile(z,x,y),
  /* Opened from the computer. Returns false when it isn't a map picture. */
  async open(f){if(new TextDecoder().decode(await f.slice(0,7).arrayBuffer())!=='PMTiles')return false;const p=await picture(f);await ready;hold();pics.set(p.head.id,p);if(!db)throw Error('Not kept');
    try{await put('maps',p.head.id,f);pics.set(p.head.id,await picture(await ask(on('maps').get(p.head.id))))}catch(e){pics.delete(p.head.id);throw Error(/quota/i.test(e.name+e.message)?'space':'Not kept')}return true},
  /* Whether the site itself opens with no signal: every file of this version is here. */
  async site(){try{if(!navigator.serviceWorker||!(await navigator.serviceWorker.getRegistration(base)))return false;const c=await caches.open('bushline-site'),have=new Set((await c.keys()).map(r=>r.url));return[...have].some(u=>u.startsWith(base+'index.html?'))&&Object.entries(SITE.files||{}).every(([f,v])=>have.has(`${base}${f}?v=${v}`))}catch(e){return false}},
  safe:async()=>{try{return!!(await navigator.storage.persisted())}catch(e){return false}}};

/* ---- saving ---- */
const stops=new Map,stop=j=>{let c=stops.get(j);if(!c)stops.set(j,c=new AbortController);return c};
const nap=(ms,s)=>new Promise(r=>{const t=setTimeout(r,ms);s.addEventListener('abort',()=>{clearTimeout(t);r()},{once:true})});
/* A phone that turns its screen off cuts the page's connections. That is no fault of the server, so it is tried again once the page is back. */
const back=s=>new Promise(r=>{if(!document.hidden||s.aborted)return r();const f=()=>{if(document.hidden&&!s.aborted)return;document.removeEventListener('visibilitychange',f);r()};document.addEventListener('visibilitychange',f);s.addEventListener('abort',f,{once:true})});
Object.assign(act,{
  /* Four at a time: the limit OpenFreeMap sets for offline downloads. */
  async dl(j,s,csv,max,again){await ready;hold();const l=csv.split(','),sg=stop(j).signal;let i=0,n=0,by=0,bad=0,at=0,full=!db;
    const one=async k=>{const[z,x,y]=k.split('/').map(Number);if(!again&&here(s,z,x,y))return;let b=null;
      for(let t=0;!b;t++)try{const r=await act.piece(s,z,x,y,{signal:sg,pin:1},again);if(r.ok)b=await r.arrayBuffer();else if(r.status===404)b=new ArrayBuffer(0);else throw Error(r.status)}catch(e){if(sg.aborted)throw e;if(document.hidden)await back(sg);else if(t>=2)throw e;await nap(1500<<Math.min(t,2),sg)}
      if(s.startsWith('nasa-')&&b.byteLength<400)return;try{await put('t',`${s}/${z}/${x}/${y}`,b)}catch(e){full=true;throw e}note(`${s}/${z}/${x}/${y}`);by+=b.byteLength};
    await Promise.all([0,1,2,3].map(async()=>{while(i<l.length){const k=l[i++];if(sg.aborted||by>=max||full)bad++;else{/* Czechia's terms: the map and a download together ask for four at a time. */let free=null;try{if(s==='cz')free=await lineup.turn(s+'/'+k,sg);await one(k)}catch(e){bad++}finally{if(free)free()}}
      n++;if(n<l.length&&performance.now()-at>300){at=performance.now();nat.prog(j,n,l.length,by,bad)}}}));
    stops.delete(j);tell();await act.measure();if(full&&window.toast)toast('This browser has no more room for maps.');nat.prog(j,l.length,l.length,by,bad)},
  cancel(j){stop(j).abort()},
  held(s,z,x0,x1,y0,y1){const l=list(s,z),o=[];if(l)for(const k of l){const[x,y]=k.split('/').map(Number);if(x>=x0&&x<=x1&&y>=y0&&y<=y1)o.push(k)}return o.join()},
  async free(s,csv){await ready;if(!db)return;const o=on('t','readwrite');for(const k of csv.split(',')){const[z,x,y]=k.split('/'),l=list(s,z);if(l)l.delete(x+'/'+y);o.delete(s+'/'+k)}o.transaction.oncomplete=()=>{tell();act.measure()}},

  /* A whole trail region, in parts, so that a dropped connection or a closed page loses little. Regions that aren't on the site come as a file the browser saves. */
  async packGet(j,url,size,sha){const sg=stop(j).signal,err=m=>{stops.delete(j);nat.pk(j,'err',m)};let p;try{await ready;const f=url.split('/').pop();p=await act.onSite(f);if(!p){act.give(url,'');return setTimeout(()=>err(act.SAVING),0)}
      hold();await act.measure();if(+act.space().split(',')[1]<p.bytes*1.1+2e7)return err('not enough free space in this browser');const PART=4e6,n=Math.ceil(p.bytes/PART),name=i=>`${p.file}/${i}`,have=new Set(db?await ask(on('parts').getAllKeys()):[]),got=[];let done=0;
      for(const k of have)if(k.startsWith(p.id+'-')&&!k.startsWith(p.file+'/'))on('parts','readwrite').delete(k); // an older copy, never finished
      for(let i=0;i<n;i++){const len=Math.min(PART,p.bytes-i*PART);let b=null;if(have.has(name(i)))b=await ask(on('parts').get(name(i)));
        for(let t=0;!b;t++)try{if(sg.aborted)return err('Stopped');const r=await act.web(p.url,{signal:AbortSignal.any?AbortSignal.any([sg,AbortSignal.timeout(6e4)]):sg,headers:{Range:`bytes=${i*PART}-${i*PART+len-1}`}});if(r.status!==206)throw Error('HTTP '+r.status);const a=await r.arrayBuffer();if(a.byteLength!==len)throw Error('Short answer');b=new Blob([a]);if(db)await put('parts',name(i),b)}
          catch(e){b=null;if(sg.aborted)return err('Stopped');if(/quota/i.test(e.name+e.message))return err('not enough free space in this browser');if(document.hidden)await back(sg);else if(t>=5)return err('the connection was lost. What is here is kept, so Get carries on from there.');await nap(2000*(t+1),sg)}
        if(sg.aborted)return err('Stopped');got.push(b);done+=len;nat.pk(j,'p',done)}
      const file=new Blob(got),clear=async()=>{if(db){const o=on('parts','readwrite');for(let i=0;i<n;i++)o.delete(name(i))}};
      if(p.file===f&&sha){const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))].map(v=>v.toString(16).padStart(2,'0')).join('');if(h!==sha){await clear();return err('the file arrived damaged. Try again.')}}
      try{await act.keepPack(file)}catch(e){await clear();return err(/quota/i.test(e.name+e.message)?'not enough free space in this browser':'the file couldn\'t be kept')}
      await clear();await act.measure();stops.delete(j);nat.pk(j,'ok')}catch(e){err('the download failed')}},
  /* Over a gigabyte each, and GitHub's download server doesn't answer web pages. So the browser saves the file, and "Load from file" keeps it. */
  mapGet(j,id,url){act.give(url,'');setTimeout(()=>nat.mp(j,'err',act.SAVING),0)},
  mapDel(id){pics.delete(id);ready.then(()=>{if(db)on('maps','readwrite').delete(id).transaction.oncomplete=()=>act.measure()})},

  /* Something is downloading: the screen stays on, and the tab says how far it is. */
  busy(t,pc){const was=act.busy.on;act.busy.on=!!t;if(!was&&t)act.busy.title=document.title;document.title=t?`${pc}% · Bushline`:act.busy.title||document.title;if(!!t!==!!was)lock()}});
let wake=null;const lock=async()=>{try{if(act.busy.on){if(!wake&&navigator.wakeLock&&!document.hidden){const w=wake=await navigator.wakeLock.request('screen');w.addEventListener('release',()=>{if(wake===w)wake=null});if(!act.busy.on)w.release()}}else if(wake)wake.release()}catch(e){}};document.addEventListener('visibilitychange',()=>{if(!document.hidden)lock()});

/* ---- the site itself ---- */
if(navigator.serviceWorker&&window.isSecureContext)addEventListener('load',()=>setTimeout(()=>navigator.serviceWorker.register(base+'sw.js',{updateViaCache:'none'}).catch(()=>{}),1500));
})();
