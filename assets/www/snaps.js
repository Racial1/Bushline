'use strict';
/* Photos pinned along a recording. The picture is kept under ph/, as for saved places, so backups hold it already. Where it belongs is in the track itself, as `ph`: a list of id, x, y, t (when it was taken) and s (a tiny copy for the map).
   Until a recording is saved, that list waits in set/recph. A track has the same id as its recording, so `o`, the id a photo belongs to, never changes.
   A photo goes where the phone was when it was taken. That comes from the time in the file, so photos made with the phone's own camera find their place later on too. */
const snaps={l:[],ready:Promise.resolve(),pins:[],on:'',line:Promise.resolve(),
  /* What a track says about its photos could come out of a file, so only what can be shown counts. */
  of:m=>(m&&Array.isArray(m.ph)?m.ph:[]).filter(x=>x&&/^[\w.-]{1,64}$/.test(x.id)&&[x.x,x.y,x.t].every(Number.isFinite)&&Math.abs(x.y)<=90&&/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(x.s)).sort((a,b)=>a.t-b.t),
  /* The photos of the recording that is on, when there is one. */
  load(id){snaps.l=[];return snaps.ready=id?kv('set/recph').catch(()=>null).then(r=>{if(rec.id===id&&r&&r.id===id)snaps.l=snaps.of({ph:r.l});rec.draw()}):Promise.resolve()},
  async list(o){if(rec.id&&o===''+rec.id){await snaps.ready;return snaps.l}return snaps.of(await kv('trk/'+o))},
  /* Changes the list of photos with f. Returns false when there is nothing left to pin them to. */
  async set(o,f){const l=f((await snaps.list(o)).slice()).sort((a,b)=>a.t-b.t);if(rec.id&&o===''+rec.id){snaps.l=l;put('set/recph',{id:rec.id,l});rec.draw();return true}
    const m=await kv('trk/'+o);if(!m)return false;if(l.length)m.ph=l;else delete m.ph;put('trk/'+o,m);if(!rec.id&&snaps.on.startsWith('t'+o))snaps.show([[o,l]]);return true},

  /* ---- adding ---- */
  async small(f){const i=await createImageBitmap(f),at=(max,q)=>{const k=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.max(1,i.width*k);c.height=Math.max(1,i.height*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)};
    /* Drawn anew, so nothing else that was in the file is kept. */
    try{return{big:at(1280,.8),s:at(96,.6)}}finally{i.close()}},
  /* One after the other, so that two lots can't undo each other's list. */
  add(o,fs){return snaps.line=snaps.line.then(()=>snaps.take(o,fs)).catch(()=>toast('The photo couldn\'t be added'))},
  async take(o,fs){let n=0,out=0,bad=0;for(const f of fs){let d,t=0;try{t=C.shotAt(await f.slice(0,262144).arrayBuffer());d=await snaps.small(f)}catch(e){bad++;continue}
      const live=rec.id&&o===''+rec.id,now=Date.now();t=t||f.lastModified||0;let p=null;
      if(live&&!(t<now-6e4)&&me.p&&!me.old){p=me.p;t=now}else p=C.when(live?rec.t.pts:await kv('trkd/'+o)||[],t);
      /* An older photo added while recording belongs to where the person is, because that is where they added it. */
      if(!p&&live){p=me.p&&!me.old?me.p:(rec.t.pts[rec.t.pts.length-1]);t=now}
      if(!p){out++;continue}const x={id:uid(),x:+p[0].toFixed(6),y:+p[1].toFixed(6),t,s:d.s};put('ph/'+x.id,d.big);if(await snaps.set(o,l=>l.concat(x)))n++;else{N.del('ph/'+x.id);bad++}}
    toast([n?(n>1?n+' photos':'Photo')+' pinned to the track':'',out?(out>1?out+' photos weren\'t':'One photo wasn\'t')+' taken on this track, so '+(out>1?'they were':'it was')+' left out':'',bad?(bad>1?bad+' pictures':'One picture')+' can\'t be opened':''].filter(Boolean).join('. '));
    if(n&&sheet.id==='rec'&&o===''+rec.id)rec.show();if(n&&sheet.id==='trk'&&snaps.open===o)snaps.track(o)},
  /* cam: straight to the camera. Elsewhere, one or more that are on the phone already. */
  ask(o,cam){const live=rec.id&&o===''+rec.id;if(live&&!rec.t.pts.length&&!(me.p&&!me.old))return toast('No GPS position yet. It needs open sky.');const i=cam?snaps.cam:snaps.pick;i.onchange=()=>{const l=[...i.files];i.value='';if(l.length)snaps.add(o,l)};i.click()},

  /* ---- showing ---- */
  /* Opens the track again. With the same thing as before, so that Back doesn't count it as another screen. */
  track:o=>showTrack(snaps.open===o?snaps.raw:{id:o}),
  time:t=>new Date(t).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}),
  /* The row of small pictures on a screen, and what its buttons do. */
  html:l=>l.length?`<div class="snaps" role="group" aria-label="Photos">${l.map(x=>`<button type="button" data-sn="${E(x.id)}" aria-label="Photo from ${E(snaps.time(x.t))}"><img alt="" src="${E(x.s)}"></button>`).join('')}</div>`:'',
  taps(b,o){for(const x of b.querySelectorAll('[data-sn]'))x.onclick=()=>snaps.one(o,x.dataset.sn)},
  /* The pins. They come and go with the line of the track (see src() in app.js). L: pairs of an id and its photos. */
  show(L){const k=L.map(([o,l])=>'t'+o+'|'+l.map(x=>x.id)).join();if(k===snaps.on)return;snaps.clear();snaps.on=k;for(const[o,l]of L)for(const x of l){const e=el(`<button type="button" class="snapp" aria-label="Photo from ${E(snaps.time(x.t))}"><img alt="" src="${E(x.s)}"></button>`);
      /* While something is being drawn or measured, a tap is meant for the map. */
      e.onclick=ev=>{if(['measure','route','move','trim'].includes(sheet.id))return;ev.stopPropagation();snaps.one(o,x.id)};snaps.pins.push(new maplibregl.Marker({element:e,anchor:'bottom',offset:[0,-4]}).setLngLat([x.x,x.y]).addTo(map))}},
  clear(){snaps.on='';for(const m of snaps.pins.splice(0))m.remove()},
  async one(o,id){const l=await snaps.list(o),i=l.findIndex(x=>x.id===id),x=l[i];if(!x)return toast('That photo was removed');const big=await kv('ph/'+id),go=i=>()=>snaps.one(o,l[i].id);
    open('snap',l.length>1?`Photo ${i+1} of ${l.length}`:'Photo',`${big?`<img class="snapb" alt="Photo from ${E(snaps.time(x.t))}" src="${E(big)}">`:'<p>The picture itself isn\'t on this phone. A backup may still have it.</p>'}<p class="dim">${date(x.t)}, ${E(snaps.time(x.t))} · ${pos([x.x,x.y])}</p>${l.length>1?`<div class="row"><button class="btn" id="sn0" type="button"${i?'':' disabled'}>Previous</button><button class="btn" id="sn1" type="button"${i<l.length-1?'':' disabled'}>Next</button></div>`:''}<button class="btn" id="snt" data-d="back" type="button">Show track</button><button class="btn r" id="snx" type="button">Remove photo</button>`);
    if(l.length>1){$('#sn0').onclick=go(i-1);$('#sn1').onclick=go(i+1)}const back=()=>rec.id&&o===''+rec.id?rec.show():snaps.track(o);$('#snt').onclick=back;
    $('#snx').onclick=async e=>{e.target.disabled=true;await snaps.set(o,l=>l.filter(y=>y.id!==id));N.del('ph/'+id);back();undo.show('Photo removed',async()=>{if(big)put('ph/'+id,big);if(await snaps.set(o,l=>l.concat(x)))toast('Photo is back');if(sheet.id==='rec'||sheet.id==='trk'&&snaps.open===o)back()})};
    if(me.mode)me.follow('');map.easeTo({center:[x.x,x.y],zoom:Math.max(13,map.getZoom()),padding:{top:grow(80),...side(),bottom:tall()+20}})},

  /* ---- what else happens to a track ---- */
  /* A recording too short to be a track still leaves its photos, as places. */
  async spots(l){for(const x of l)put('wp/'+x.id,{id:x.id,name:'Photo, '+snaps.time(x.t),note:'',type:'photo',x:x.x,y:x.y,t:x.t,ph:true});await wps.draw()},
  /* A trimmed track gets copies, so that deleting one track never empties the other. */
  async copy(m,a,b){const o=[];for(const x of snaps.of(m))if(x.t>=a&&x.t<=b){const v=await kv('ph/'+x.id),id=uid();if(v)put('ph/'+id,v);o.push({...x,id})}return o},
  /* Other apps can't read the pictures from a GPX file, but they can show where they were taken. */
  wps:m=>snaps.of(m).map((x,i)=>({x:x.x,y:x.y,name:'Photo '+(i+1),note:date(x.t)+', '+snaps.time(x.t),type:'photo'}))};
/* Made here, not in index.html, because a browser can hold an older copy of that page. */
for(const[k,a]of[['cam',{capture:'environment'}],['pick',{multiple:''}]]){const i=snaps[k]=document.createElement('input');i.type='file';i.accept='image/*';i.hidden=true;for(const n in a)i.setAttribute(n,a[n]);document.body.append(i)}
