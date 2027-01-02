'use strict';
/* My Places: one list of everything a person saved. Places and trails are kept under wp/, routes under rte/, tracks under trk/ and reports under rep/, as they always were.
   A saved trail is a place with `tr`: n its name on the map, k its kind, who the source if not OpenStreetMap, d its length in metres, at when it was saved, cut whether it may go on, and g its lines as whole numbers (see C.lineCoords).
   Being part of the place, it goes into backups and GPX files with it, and an older Bushline still shows the place.
   A folder is only a name, `f`, on each place, route and track in it. It exists while something is in it, so nothing else needs saving, backing up or cleaning up. */
/* Deleting happens at once, and for a few seconds it can be taken back. It has a bar of its own, because any other message would push a toast away. */
const undo={MS:8000,
  show(msg,f){const b=$('#undo');b.querySelector('span').textContent=msg;b.hidden=false;clearTimeout(undo.tm);undo.tm=setTimeout(undo.hide,undo.MS);b.querySelector('button').onclick=()=>{undo.hide();f()}},
  hide(){clearTimeout(undo.tm);$('#undo').hidden=true},
  /* Everything is read before anything is removed. b: the button, which works once. after(back): redraws, with back once it has been put back. */
  async del(b,ks,name,after){if(b.disabled)return;b.disabled=true;const had=[];try{for(const k of ks){const v=await kv(k);if(v!=null)had.push([k,v])}}catch(e){b.disabled=false;return toast('Couldn\'t be deleted. Try again.')}
    for(const k of ks)N.del(k);after();undo.show(name+' deleted',()=>{for(const[k,v]of had)put(k,v);after(1);toast(name+' is back')})}};

const places={sel:'',cur:null,at:'',mv:null,
  /* ---- folders ---- */
  KEY:{w:'wp/',r:'rte/',t:'trk/'},clean:s=>typeof s==='string'?s.trim().slice(0,40):'',of:x=>places.clean(x&&x.f),
  async load(){const g=async p=>(await Promise.all(keys(p).map(kv))).filter(Boolean).sort((a,b)=>b.t-a.t),[w,r,t]=await Promise.all([wps.all(),g('rte/'),g('trk/')]);return{w:w.sort((a,b)=>b.t-a.t),r,t}},
  names:o=>[...new Set([o.w,o.r,o.t].flat().map(places.of).filter(Boolean))].sort((a,b)=>a.localeCompare(b)),
  /* x itself changes too, because the screen that is open still holds it. */
  put(k,x,f){if(f)x.f=f;else delete x.f;put(places.KEY[k]+x.id,x)},
  /* Shows My Places again if it is open, after something came back. */
  again(){if(sheet.id==='saved')return saved(places.at)},
  /* The choice of folder on a screen. picked(save) fills it in and returns what reads it; save is called at each change. */
  pick:(f='')=>`<label class="fl"><span>Folder</span><select class="f" id="flr"><option value="${E(f)}">${f?E(f):'No folder'}</option></select></label><input class="f" id="flw" maxlength="40" placeholder="Name of the new folder" aria-label="Name of the new folder" autocomplete="off" hidden>`,
  picked(save){const s=$('#flr'),w=$('#flw'),f0=s.value,get=()=>places.clean(s.value==='\n'?w.value:s.value);
    places.load().then(o=>{const f=s.value,l=places.names(o);if(f0&&!l.includes(f0))l.push(f0);s.innerHTML='<option value="">No folder</option>'+l.map(n=>`<option value="${E(n)}">${E(n)}</option>`).join('')+'<option value="\n">New folder</option>';s.value=f});
    s.onchange=e=>{e.stopPropagation();w.hidden=s.value!=='\n';if(!w.hidden)w.focus();else if(save)save(get())};w.onchange=e=>{e.stopPropagation();if(save&&get()){save(get());toast('Moved to '+get())}};return get},
  /* A new folder, or what is in one and its name. */
  async edit(f=''){const o=await places.load(),l=[['w',o.w],['r',o.r],['t',o.t]].flatMap(([k,a])=>a.map(x=>({k,x})));if(!l.length)return toast('Save something first, then put it in a folder');const mine=e=>!!f&&places.of(e.x)===f;l.sort((a,b)=>mine(b)-mine(a));
    const b=open('folder',f?'Edit folder':'New folder',`<div class="nm"><input class="f" id="fz0" maxlength="40" placeholder="Name, such as a trip" aria-label="Name of the folder" autocomplete="off" value="${E(f)}"><button class="btn a" id="fk" type="button">Save</button></div><h3>What goes in it</h3>`+
      l.map(({k,x},i)=>`<label class="t"><span>${E(x.name)}<small>${k==='w'?E(places.label(x)):k==='r'?'Route':'Track'}${places.of(x)&&places.of(x)!==f?', now in '+E(places.of(x)):''}</small></span><input type="checkbox" data-i="${i}" ${mine(l[i])?'checked':''}></label>`).join('')+(f?'<button class="btn r" id="fz" type="button">Remove folder, keep what is in it</button>':''));
    $('#fk').onclick=()=>{const n=places.clean($('#fz0').value),on=[...b.querySelectorAll('[data-i]')].map(x=>x.checked);if(!n)return toast('Give the folder a name');if(!on.includes(true))return toast('Choose at least one thing for it');l.forEach((e,i)=>{if(on[i]?places.of(e.x)!==n:mine(e))places.put(e.k,e.x,on[i]?n:'')});places.sel='';saved(n)};
    if(f)$('#fz').onclick=()=>{const in0=l.filter(mine);for(const e of in0)places.put(e.k,e.x,'');saved();undo.show('Folder removed',async()=>{for(const e of in0){const x=await kv(places.KEY[e.k]+e.x.id);if(x)places.put(e.k,x,f)}places.again()})}},

  /* ---- moving a pin ---- */
  /* The pin is moved only on this screen, so a finger that slips on the map never changes a place. A trail's pin stays on its trail. */
  async move(w){places.drop();S.vis.pins=1;saveS();vis.apply();if(me.mode)me.follow('');open('move','Move '+w.name,`<p>Drag the pin, or tap the map where it belongs.${w.tr?' It stays on the trail.':''}</p><p class="dim" id="pp">${pos([w.x,w.y])}</p><div class="row"><button class="btn" id="pc" data-d="back" type="button">Cancel</button><button class="btn a" id="pk" type="button" disabled>Save</button></div>`);
    if(w.tr){places.cur=w.tr;places.draw()}
    const m=new maplibregl.Marker({element:wps.pin(w),anchor:'bottom',offset:[0,-5],draggable:true}).setLngLat([w.x,w.y]).addTo(map),old=wps.m[w.id];places.mv={w,m};if(old)old.getElement().style.display='none';
    m.on('drag',()=>{const q=m.getLngLat();places.to([q.lng,q.lat],1)});m.on('dragend',()=>{const q=m.getLngLat();places.to([q.lng,q.lat])});
    map.easeTo({center:[w.x,w.y],zoom:Math.max(14,map.getZoom()),padding:{top:grow(80),bottom:tall()+20,left:0,right:0}});
    $('#pc').onclick=()=>wps.show(w);$('#pk').onclick=()=>{const[x,y]=places.mv.p,n={...w,x,y};put('wp/'+w.id,n);close();wps.draw();undo.show('Pin moved',async()=>{const c=await kv('wp/'+w.id);if(c){put('wp/'+w.id,{...c,x:w.x,y:w.y});wps.draw();toast('Pin is back where it was')}})}},
  /* soft: still being dragged, so the pin is left under the finger. */
  to(p,soft){const v=places.mv;if(!v)return;if(v.w.tr){let b=null;for(const g of v.w.tr.g){const n=C.nearest(g,p);if(!b||n.d<b.d)b=n}if(b)p=b.q}p=[+(((p[0]+540)%360+360)%360-180).toFixed(6),+p[1].toFixed(6)];v.p=p;if(!soft)v.m.setLngLat(p);const d=C.hav([v.w.x,v.w.y],p);$('#pp').textContent=`${pos(p)} · moved ${km(d)}`;$('#pk').disabled=false},
  drop(){const v=places.mv;if(!v)return;places.mv=null;v.m.remove();const o=wps.m[v.w.id];if(o)o.getElement().style.display=''},

  /* ---- saved trails ---- */
  /* Drops the points that change a line by less than m metres. */
  slim(g,m=4){const n=g.length/2,kx=Math.cos(g[1]/Q*Math.PI/180),far=(m/1.11195)**2,keep=new Uint8Array(n),todo=[[0,n-1]];keep[0]=keep[n-1]=1;
    while(todo.length){const[a,b]=todo.pop(),dx=(g[2*b]-g[2*a])*kx,dy=g[2*b+1]-g[2*a+1],l=dx*dx+dy*dy;let w=0,at=0;for(let i=a+1;i<b;i++){const x=(g[2*i]-g[2*a])*kx,y=g[2*i+1]-g[2*a+1],f=l?Math.max(0,Math.min(1,(x*dx+y*dy)/l)):0,d=(x-f*dx)**2+(y-f*dy)**2;if(d>w){w=d;at=i}}if(w>far){keep[at]=1;todo.push([a,at],[at,b])}}
    return g.filter((_,i)=>keep[i>>1])},
  /* The whole trail that w is a piece of. If putting it together takes too long, only the piece itself. */
  async trail(w){const r=await Promise.race([Facts.gather(w,id=>cells.load(id)).catch(()=>null),sleep(8000)]),L=r?r.L:[w],M=w.who?Facts.once(L):L;
    return{n:Facts.name(w),k:w.who?'gov':C.kind(w.t),...(w.who?{who:w.who}:{}),d:Math.round(M.reduce((a,x)=>a+Facts.len(x),0)),at:Date.now(),...(!r||r.cut||r.edge?{cut:1}:{}),g:Facts.chains(M).map(h=>places.slim(h.c.flatMap(p=>[Math.round(p[0]*Q),Math.round(p[1]*Q)])))}},
  /* A trail out of a file could hold anything. What can't be drawn is left out, and the place stays. */
  tidy(t){if(!t||typeof t!=='object'||!Array.isArray(t.g))return null;const g=t.g.filter(l=>Array.isArray(l)&&l.length>3&&l.length%2===0&&l.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=(i%2?85:180)*Q));if(!g.length)return null;
    return{n:String(t.n||''),k:Object.hasOwn(KN,t.k)?t.k:'track',...(t.who?{who:String(t.who)}:{}),d:+t.d||g.reduce((a,l)=>a+C.length(C.lineCoords(l)),0),at:+t.at||0,...(t.cut?{cut:1}:{}),g}},
  label:w=>w.ms?measure.kind(w.ms):w.tr?KN[w.tr.k]:spots.name(w.type)||'Place',icon:spots.badge,
  /* The saved copy of what is on screen, if there is one. A trail counts from any piece of it, and also after being renamed. */
  same(p,n,way,tr){const q=way?[way.g[0]/Q,way.g[1]/Q]:p,t=way?Facts.name(way):tr?tr.n:'',f=Facts.flat;return wps.L.find(w=>way||tr?w.tr&&f(w.tr.n)===f(t)&&w.tr.g.some(g=>C.nearest(g,q).d<(way?20:100)):!w.tr&&!w.ms&&!!n&&w.name===n&&C.hav([w.x,w.y],p)<60)},
  /* Fitting icons for places from the map. The rest get a star. */
  ICON:{camp:'camp',camp_wild:'camp_wild',shelter:'shelter',picnic:'picnic',trailhead:'trailhead',view:'view',fish:'fish',launch:'launch',paddle:'paddle',falls:'falls',water:'water',lake:'water',swim:'swim',wc:'wc',dump:'dump',info:'info',climb:'climb',hot:'hot',cave:'cave',ohv:'ohv',fuel:'fuel',e0:'fuel',propane:'propane',trailer:'parking',rest:'rest',repair:'repair',shower:'shower',air:'air',ford:'ford',gate:'gate',peak:'peak'},
  /* Opens the form for something on the map. way: a piece of the trail, or tr: a search result for one, which only knows its name and place. */
  async keep(p,n,{way,tr,k,icon}={}){const from=sheet.id,had=places.same(p,n,way,tr);if(had)return wps.show(had);if(!way&&tr){way=await facts.seek(tr);if(sheet.id!==from)return}
    if(way)p=C.nearest(way.g,p).q;mark(p,n,null,{type:icon||(way?'trailhead':places.ICON[k])||'star',trail:way&&places.trail(way).catch(()=>null)})},
  /* The line of the saved trail that is open. It stays after closing the panel, until something else is opened or the empty map is tapped. */
  draw(){const t=places.cur;if(!t)return;if(!map.getSource('mine')){try{map.addSource('mine',{type:'geojson',data:FCol([])});for(const[id,w,c]of[['mine_0',7,'#fff'],['mine_l',3.8,'#1f7bff']])map.addLayer({id,type:'line',source:'mine',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c,'line-width':w}},'box')}catch(e){return}} // look still loading: ready() draws again
    src('mine',t.g.map(g=>line(C.lineCoords(g))))},
  hide(){places.cur=null;opened.mark([]);if(map&&map.getSource('mine'))src('mine',[])},
  html:t=>`<p>${E(KN[t.k])} · ${km(t.d)}</p><p class="dim" id="tm"></p><p class="dim">Saved from the map${t.at?' on '+date(t.at):''}.${t.cut?' It may go on past the trails that were loaded then.':''} Closures can have changed since, so check Trail facts and the signs.</p>`,
  gpx:w=>N.save(fn(w.name),C.gpx({tracks:(w.ms?[measure.ring(w.ms)]:w.tr.g.map(C.lineCoords)).map((pts,i)=>({name:w.name+(i?' '+(i+1):''),f:w.f,pts}))})),
  async go(w){await wps.show(w);if(w.ms)fit(w.ms.c);else if(w.tr)fit(w.tr.g.flatMap(C.lineCoords));else map.easeTo({center:[w.x,w.y],zoom:Math.max(13,map.getZoom())})}};

/* f: the folder to show. Without one, folders come first and then what is in none of them. */
async function saved(f=''){const was=sheet.n,o=await places.load();if(was!==sheet.n)return;const F=places.names(o);if(!F.includes(f))f='';places.at=f;const own=l=>f?l.filter(x=>places.of(x)===f):l,all=own(o.w),r=own(o.r),t=own(o.t);
  const R=f?[]:Object.values(reps.m).sort((a,b)=>b.t-a.t),w=all.filter(x=>!x.tr&&!x.ms),tr=all.filter(x=>x.tr),ms=all.filter(x=>x.ms),pin=x=>`<img alt="" width="30" height="30" src="${places.icon(x)}">`;
  /* Letter, heading, what is in it, the small line, and the picture. */
  const G=[['w','Places',w,x=>E(x.note)||E(places.label(x))+' · '+date(x.t),pin],['p','Trails',tr,x=>E(places.label(x))+' · '+km(x.tr.d)+(x.note?'<br>'+E(x.note):''),pin],['m','Measurements',ms,x=>E(measure.say(x.ms))+(x.note?'<br>'+E(x.note):''),pin],['r','Routes',r,x=>km(x.d)],['t','Tracks',t,x=>`${km(x.d)} · ${date(x.t)}${snaps.of(x).length?' · '+snaps.of(x).length+' photo'+(snaps.of(x).length>1?'s':''):''}`],['c','Trail reports',R,x=>reps.ST[x.st]+' · '+date(x.t)]].filter(k=>k[2].length),n=G.reduce((a,k)=>a+k[2].length,0);
  if(!G.some(k=>k[0]===places.sel))places.sel='';const count=f=>[o.w,o.r,o.t].flat().filter(x=>places.of(x)===f).length,things=c=>c+(c>1?' things':' thing');
  const b=open('saved',f||'My Places',(f?`<div class="row"><button class="btn" data-d="back" id="fb" type="button">All places</button><button class="btn" id="fe" type="button">Edit folder</button></div>`:n?'':'<p>Save a trail, campsite, park, address or any other spot, and it is kept here.</p><p class="dim">Tap it on the map or in search, then tap Save. For a spot with nothing on it, hold a finger on the map. Routes you build and tracks you record are kept here too.</p>')+
    (simple.on()&&!f?'<button class="btn a big1" id="sw" type="button">Save where I am</button>':'')+(n>7?'<input class="f" id="sf" autocomplete="off" placeholder="Find in My Places" aria-label="Find in My Places">':'')+(G.length>1?`<div class="chips" id="sc">${[['','All',n],...G.map(k=>[k[0],k[1],k[2].length])].map(([k,l,c])=>`<button data-g="${k}" type="button">${l} <i>${c}</i></button>`).join('')}</div>`:'')+
    `<div id="sl"></div><div class="row"><button class="btn a" id="sa" type="button">Save a spot</button>${!f&&n?'<button class="btn" id="fa" type="button">New folder</button>':''}</div><div class="row">${f?'<button class="btn" id="fm" type="button">Show on map</button>':'<button class="btn" id="im">Import GPX</button>'}<button class="btn" id="ex">${f?'Export folder':'Export all'}</button></div>`+(!f&&backup.st()?'<button class="li" id="bk" type="button"><div>'+backup.row()+'</div>›</button>':''));if($('#bk'))$('#bk').onclick=backup.show;
  const list=()=>{const q=C.words(C.fold($('#sf')?$('#sf').value:'')),top=!f&&!places.sel&&!q.length,hit=(x,k)=>{const s=C.fold([x.name||x.n,x.note,/[wpm]/.test(k)?places.label(x):'',places.of(x)].join(' '));return q.every(a=>s.includes(a))},where=x=>!f&&places.of(x)?' · in '+E(places.of(x)):'';
    $('#sl').innerHTML=(top&&F.length?'<h3>Folders</h3>'+F.map((n,i)=>`<button class="li" data-l="f${i}"><svg viewBox="0 0 24 24"><path d="M3 6h6l2 2.500h10V19H3z"/></svg><div>${E(n)}<small>${things(count(n))}</small></div>›</button>`).join(''):'')+
      G.filter(k=>!places.sel||k[0]===places.sel).map(([k,h,l,s,i])=>{const m=l.map((x,j)=>hit(x,k)&&!(top&&k!=='c'&&places.of(x))?`<button class="li" data-l="${k}${j}">${i?i(x):''}<div>${E(x.name||x.n)}<small>${s(x)}${k==='c'?'':where(x)}</small></div>›</button>`:'').join('');return m&&`<h3>${h}</h3>`+m}).join('')||(n?'<p class="dim">Nothing here by that name.</p>':'');
    b.querySelectorAll('[data-g]').forEach(x=>x.classList.toggle('on',x.dataset.g===places.sel))};list();if($('#sf'))$('#sf').oninput=list;
  b.onclick=e=>{const c=e.target.closest('[data-g]');if(c){places.sel=c.dataset.g;return list()}const l=e.target.closest('[data-l]');if(!l)return;const k=l.dataset.l[0],i=+l.dataset.l.slice(1);if(k==='f'){places.sel='';return saved(F[i])}const x=G.find(g=>g[0]===k)[2][i];if(k==='t')showTrack(x);if(k==='r')showRoute(x);if(k==='c'){close();map.jumpTo({center:[x.x,x.y],zoom:14});toast(reps.ST[x.st]+(x.note?': '+x.note:''))}if(/[wpm]/.test(k))places.go(x)};
  if(f){$('#fb').onclick=()=>{places.sel='';saved()};$('#fe').onclick=()=>places.edit(f);$('#fm').onclick=async()=>{const c=all.flatMap(x=>x.ms?x.ms.c:x.tr?x.tr.g.flatMap(C.lineCoords):[[x.x,x.y]]).concat(r.flatMap(x=>x.c)),T=[];for(const x of t)T.push((await kv('trkd/'+x.id)||[]).map(p=>p.slice(0,2)));S.vis.pins=1;saveS();vis.apply();close();
      const L=[...r.map(x=>x.c),...all.filter(x=>x.tr).flatMap(x=>x.tr.g.map(C.lineCoords)),...ms.map(x=>measure.ring(x.ms)),...T.filter(x=>x.length>1)];if(!rec.id){src('track',L.map(line));snaps.show(t.map(x=>[x.id,snaps.of(x)]))}const a=c.concat(T.flat());if(a.length)fit(a)}}
  else{$('#im').onclick=()=>$('#file').click();if($('#fa'))$('#fa').onclick=()=>places.edit()}
  if($('#sw'))$('#sw').onclick=()=>mark();$('#sa').onclick=()=>mark(undefined,'',null,{f});$('#ex').onclick=async()=>{const o=[];for(const x of t)o.push({name:x.name,f:x.f,pts:await kv('trkd/'+x.id)||[]});N.save(f?fn(f):'Bushline backup.gpx',C.gpx({wps:all.concat(R.map(x=>({...x,name:x.n+': '+reps.ST[x.st],type:'danger'}))),routes:r,tracks:o}))}}
