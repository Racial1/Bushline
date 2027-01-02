'use strict';
/* What reaches Bushline from outside its own screens: GPX files and map links from other apps, the shortcuts on the home screen icon, and the notification that keeps a download going. */

/* ---- downloads that go on in the background ---- */
/* Android lets an app finish its work out of sight only while a notification says so (DlService.java). tell() keeps its words current. What is still to come is written down, so that it can carry on after the app was closed. */
const dl={at:0,was:false,
  now(){const l=[];if(offline.busy)l.push([(offline.name?offline.name+'. ':'')+(offline.msg||'Starting'),Math.round(offline.pc||0)]);
    const r=regions.q.length&&regions.cat&&regions.cat.regions.find(r=>r.id===regions.q[0]);if(r)l.push([`${r.name}: ${mb(regions.got)} of ${mb(r.size)}`,Math.round(100*regions.got/r.size)]);
    if(maps.id)l.push([`${maps.r.name} map picture: ${mb(maps.got)} of ${mb(maps.r.size)}`,Math.round(100*maps.got/maps.r.size)]);return{l,more:Math.max(0,l.length-1+Math.max(0,regions.q.length-1)+maps.q.length)}},
  /* turn: something started or ended. Otherwise it is only progress, and once a second is enough. */
  tell(turn){const t=Date.now();if(!turn&&t-dl.at<1000)return;dl.at=t;const{l,more}=dl.now(),on=l.length>0;if(!on&&!dl.was)return;if(on)N.busy(l[0][0]+(more?`, and ${more} more`:''),Math.min(100,l[0][1]));else N.busy('',0);dl.was=on;
    if(turn)on?put('sys/dl',{a:offline.busy&&offline.id||'',r:regions.q,p:[...regions.pic],m:[maps.id,...maps.q].filter(Boolean),f:offline.fresh?1:0,n:dl.n}):(dl.n=0,N.del('sys/dl'))},
  /* Said by the page while the app is open, and by a notification otherwise. */
  said(title,t){if(N.done)N.done(title,t)},
  stop(){if(offline.busy){offline.stop=true;if(offline.job)N.cancel(offline.job)}regions.q.splice(1);regions.pic.clear();maps.q=[];if(regions.q.length)N.cancel(regions.job);if(maps.id)N.cancel(maps.job);dl.tell(true)},
  /* Picks up what was cut off. By itself only when that costs nothing, and at most twice in a row, in case the download is what closed the app. asked: the person tapped the notification. */
  n:0,async again(asked){const k=await kv('sys/dl');if(!k||offline.busy||regions.q.length||maps.id)return;const a=k.a&&await kv('area/'+k.a),L=regions.cat?regions.cat.regions.map(r=>r.id):[],M=maps.cat?maps.cat.regions:[],r=(k.r||[]).filter(i=>L.includes(i)),m=M.filter(x=>(k.m||[]).includes(x.id));
    if(!a&&!r.length&&!m.length)return N.del('sys/dl');if(!N.online())return asked&&toast('No connection yet. Open Bushline again when you have one.');
    if(!asked&&(N.metered()||k.n>=2)){if(!k.told){put('sys/dl',{...k,told:1});toast('A download was cut off. Open Offline to finish it.')}return}
    dl.n=asked?0:(k.n||0)+1;toast('Carrying on with the download');for(const i of k.p||[])regions.pic.add(i);for(const i of r)regions.add(i);for(const x of m)maps.add(x);if(a)offline.run(a,!!k.f,true)},
  show(){if(offline.busy)offline.progress();else if(regions.q.length||maps.id)regions.show();else offline.show()}};

/* ---- GPX files ---- */
const gpxIn={
  /* null when it isn't a GPX file. Everything that can't be placed on a map is left out. */
  read(text,file){const d=new DOMParser().parseFromString(text,'text/xml'),G=(n,t)=>[...n.getElementsByTagNameNS('*',t)],tx=(n,t)=>{const x=G(n,t)[0];return x?x.textContent.trim():''},P=n=>[+n.getAttribute('lon'),+n.getAttribute('lat')],ok=p=>p.every(Number.isFinite)&&Math.abs(p[1])<=85&&Math.abs(p[0])<=180,inside=n=>{const f=places.clean(tx(n,'folder'));return f?{f}:{}};
    if(d.querySelector('parsererror')||!G(d,'gpx').length)return null;const g={w:[],r:[],t:[]};
    for(const w of G(d,'wpt')){const p=P(w);if(!ok(p))continue;const col=spots.hex(tx(w,'color'));let tr=null;try{tr=places.tidy(JSON.parse(tx(w,'trail')))}catch(e){}let ms=null;try{ms=Geo.tidy(JSON.parse(tx(w,'measure')))}catch(e){}g.w.push({name:tx(w,'name')||'Place',note:tx(w,'desc'),type:spots.from(tx(w,'sym')||tx(w,'icon')),x:p[0],y:p[1],...(col?{col}:{}),...(tr?{tr}:{}),...(ms?{ms}:{}),...inside(w)})}
    for(const r of G(d,'rte')){const c=G(r,'rtept').map(P).filter(ok);if(c.length>1)g.r.push({name:tx(r,'name')||file,c,tn:[],d:C.length(c),...inside(r)})}
    for(const t of G(d,'trk')){const c=G(t,'trkseg').flatMap((g,k)=>G(g,'trkpt').map(x=>[...P(x),+tx(x,'ele')||0,Date.parse(tx(x,'time'))||0]).filter(p=>ok(p.slice(0,2))).map((p,i)=>k&&!i?[...p,1]:p));if(c.length<2)continue;const s=C.sum(c);g.t.push({name:tx(t,'name')||file,c,d:s.d,s:s.s,...inside(t)})}
    return g},
  count:g=>g.w.length+g.r.length+g.t.length,
  /* Returns how many things were saved. */
  save(g){let n=0;const t=Date.now(),id=()=>uid()+n++;for(const w of g.w){const i=id();put('wp/'+i,{id:i,...w,t})}for(const r of g.r){const i=id();put('rte/'+i,{id:i,...r,t})}for(const{c,...m}of g.t){const i=id();put('trkd/'+i,c);put('trk/'+i,{id:i,...m,t})}if(n)wps.draw();return n},
  /* A file from another app is shown first. Nothing is kept until the person says so. */
  show(g,file){const n=gpxIn.count(g),L=[...g.t,...g.r],K=[[g.w.filter(w=>!w.tr&&!w.ms),'place'],[g.w.filter(w=>w.tr),'trail'],[g.w.filter(w=>w.ms),'measurement'],[g.r,'route'],[g.t,'track']].filter(k=>k[0].length);if(!n)return toast('Nothing to show in that file');
    const lines=[...L.flatMap(x=>C.parts(x.c)),...g.w.flatMap(w=>w.ms?[measure.ring(w.ms)]:w.tr?w.tr.g.map(C.lineCoords):[])],all=[...lines.flat(),...g.w.map(w=>[w.x,w.y])],b=open('gpx',file.replace(/\.gpx$/i,'')||'GPX file',`<p>${K.map(([l,s])=>l.length+' '+s+(l.length>1?'s':'')).join(', ')}</p><button class="btn a" id="gk" type="button">Save to My Places</button>${L.length===1&&!g.w.length?'<button class="btn" id="gf" type="button">Follow without saving</button>':''}<h3>In this file</h3>`+
      [...g.t.map(x=>[x.name,'Track · '+km(x.d)]),...g.r.map(x=>[x.name,'Route · '+km(x.d)]),...g.w.map(x=>[x.name,places.label(x)+(x.note?' · '+x.note.slice(0,80):'')])].slice(0,60).map(([a,s])=>`<div class="li"><div>${E(a)}<small>${E(s)}</small></div></div>`).join('')+(n>60?`<p class="dim">And ${n-60} more.</p>`:''));
    opened.mark(g.w.slice(0,200).map(w=>[w.x,w.y]));places.cur={g:lines.map(c=>places.slim(c.flatMap(p=>[Math.round(p[0]*Q),Math.round(p[1]*Q)])))};opened.ready(()=>{if(sheet.id==='gpx')places.draw()});me.start=0;if(me.mode)me.follow('');fit(all);
    b.querySelector('#gk').onclick=()=>{const k=gpxIn.save(g);toast(`Saved ${k} item${k>1?'s':''} to My Places`);saved()};
    if($('#gf'))$('#gf').onclick=()=>{places.hide();nav.start(L[0].c.map(p=>p.slice(0,2)),[],L[0].name,{})}},
  /* Import GPX in My Places: saved straight away, because the person went there for it. */
  async pick(e){const f=e.target.files[0];e.target.value='';if(!f)return;const g=gpxIn.read(await f.text(),f.name);if(!g)return toast('That isn\'t a GPX file');const n=gpxIn.save(g);toast(n?`Imported ${n} item${n>1?'s':''}`:'Nothing to import in that file');
  if(n){const a=g.w[0]?[g.w[0].x,g.w[0].y]:(g.r[0]||g.t[0]).c[0];saved();map.easeTo({center:a.slice(0,2),zoom:12})}}};

/* ---- links, files and shortcuts ---- */
const opened={on:false,pins:[],
  /* Runs f once the map can be drawn on. */
  ready(f){map&&map.style&&map.style._loaded?f():setTimeout(()=>opened.ready(f),100)},
  mark(l){for(const m of opened.pins)m.remove();opened.pins=l.map(p=>new maplibregl.Marker({color:'#e8622c'}).setLngLat(p).addTo(map))},
  async take(){if(!opened.on)return;let o;try{o=JSON.parse(N.given()||'null')}catch(e){}if(!o)return;if(!share.box.hidden)share.hide();const f=/^[A-Z]+$/.test(o.k)&&opened[o.k];if(!f)return;if(typeof steps!=='undefined')steps.fresh();await f(o.v)},
  async LINK(t){const r=Links.read(t);if(r&&r.m)return measure.shared(r.m);
    if(r&&r.p){me.start=0;if(me.mode)me.follow('');map.jumpTo({center:r.p,zoom:14});await detail(r.p,[],{t:r.n||'Shared place',h:'',icon:'flag',pin:1});return}
    /* Searching can go online, so that waits for a tap. */
    if(r&&r.q){open('link','Map link',`<p>This link has a name or address in it, but no position:</p><p><b>${E(r.q)}</b></p><button class="btn a" id="lq" type="button">Search for it</button>`);$('#lq').onclick=()=>{search.show();$('#sq').value=r.q;$('#sq').dispatchEvent(new Event('input'))};return}
    open('link','Map link',r?'<p>This short link doesn\'t say where it leads. Only Google can look that up, and Bushline doesn\'t contact Google.</p><p>Open the link in your browser, copy the coordinates and paste them into Search.</p>':'<p>Bushline found no place in this. It opens links from OpenStreetMap, Google Maps, Apple Maps, Waze, HERE WeGo, Bing Maps and Organic Maps, and plain coordinates.</p>')},
  async GPX(n){const t=await fetch('/result/-1').then(r=>r.ok?r.text():'').catch(()=>''),g=t&&gpxIn.read(t,n.replace(/\.gpx$/i,'')||'GPX file');g?gpxIn.show(g,n):toast('That isn\'t a GPX file')},
  BAD:v=>toast(v==='big'?'That file is too big to open':'That file couldn\'t be opened'),
  RECORD(){if(rec.id)return rec.show();rec.show();if(N.gps()==='off')return toast('Turn on Location in your phone settings');$('#rg').click()},
  /* A photo taken for a recording, after Android closed Bushline to make room for the camera. */
  async CAM(){const r=await fetch('/cam');if(!r.ok)return;const b=await r.blob();if(!rec.id)return toast('The recording is over, so the photo wasn\'t added');snaps.add(''+rec.id,[new File([b],'cam.jpg',{type:'image/jpeg',lastModified:Date.now()})])},
  SPOT:()=>mark(),
  NEAR(){Object.assign(finder.o,{from:'me',w:'trail'});finder.f='';return finder.show()},
  DOWNLOADS:()=>dl.show(),
  CARRY:()=>dl.again(true),
  /* Last thing when the app starts. */
  start(){$('#file').onchange=gpxIn.pick;opened.on=true;opened.take();setTimeout(()=>dl.again(),8000)},
  /* Web links only open here once the person allows it, from Android 12 on. */
  row(){const s=N.links&&N.links();return s?`<button class="li" id="lk" type="button"><div>Map links from other apps<small>${s==='on'?'Open in Bushline':'Open in the browser'}</small></div>›</button>`:''}};
