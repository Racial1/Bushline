'use strict';
/* My Places: one list of everything a person saved. Places and trails are kept under wp/, routes under rte/, tracks under trk/ and reports under rep/, as they always were.
   A saved trail is a place with `tr`: n its name on the map, k its kind, who the source if not OpenStreetMap, d its length in metres, at when it was saved, cut whether it may go on, and g its lines as whole numbers (see C.lineCoords).
   Being part of the place, it goes into backups and GPX files with it, and an older Bushline still shows the place. */
const places={sel:'',cur:null,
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
  label:w=>w.tr?KN[w.tr.k]:(WT.find(t=>t[0]===w.type)||[,'Place'])[1],icon:w=>iconURL(ICONS.includes(w.type)?w.type:'star',1),
  /* The saved copy of what is on screen, if there is one. A trail counts from any piece of it, and also after being renamed. */
  same(p,n,way,tr){const q=way?[way.g[0]/Q,way.g[1]/Q]:p,t=way?Facts.name(way):tr?tr.n:'',f=Facts.flat;return wps.L.find(w=>way||tr?w.tr&&f(w.tr.n)===f(t)&&w.tr.g.some(g=>C.nearest(g,q).d<(way?20:100)):!w.tr&&!!n&&w.name===n&&C.hav([w.x,w.y],p)<60)},
  /* Fitting icons for places from the map. The rest get a star. */
  ICON:{camp:'camp',camp_wild:'camp',shelter:'home',picnic:'camp',trailhead:'trailhead',view:'view',fish:'fish',launch:'launch',paddle:'launch',falls:'water',water:'water',lake:'water',swim:'water',fuel:'fuel',ford:'ford',gate:'gate',peak:'peak'},
  /* Opens the form for something on the map. way: a piece of the trail, or tr: a search result for one, which only knows its name and place. */
  async keep(p,n,{way,tr,k,icon}={}){const from=sheet.id,had=places.same(p,n,way,tr);if(had)return wps.show(had);if(!way&&tr){way=await facts.seek(tr);if(sheet.id!==from)return}
    if(way)p=C.nearest(way.g,p).q;mark(p,n,null,{type:icon||(way?'trailhead':places.ICON[k])||'star',trail:way&&places.trail(way).catch(()=>null)})},
  /* The line of the saved trail that is open. It stays after closing the panel, until something else is opened or the empty map is tapped. */
  draw(){const t=places.cur;if(!t)return;if(!map.getSource('mine')){try{map.addSource('mine',{type:'geojson',data:FCol([])});for(const[id,w,c]of[['mine_0',7,'#fff'],['mine_l',3.8,'#1f7bff']])map.addLayer({id,type:'line',source:'mine',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c,'line-width':w}},'box')}catch(e){return}} // look still loading: ready() draws again
    src('mine',t.g.map(g=>line(C.lineCoords(g))))},
  hide(){places.cur=null;opened.mark([]);if(map&&map.getSource('mine'))src('mine',[])},
  html:t=>`<p>${E(KN[t.k])} · ${km(t.d)}</p><p class="dim">Saved from the map${t.at?' on '+date(t.at):''}.${t.cut?' It may go on past the trails that were loaded then.':''} Closures can have changed since, so check Trail facts and the signs.</p>`,
  gpx:w=>N.save(fn(w.name),C.gpx({tracks:w.tr.g.map((g,i)=>({name:w.name+(i?' '+(i+1):''),pts:C.lineCoords(g)}))})),
  async go(w){await wps.show(w);if(w.tr)fit(w.tr.g.flatMap(C.lineCoords));else map.easeTo({center:[w.x,w.y],zoom:Math.max(13,map.getZoom())})}};

async function saved(){const g=async p=>(await Promise.all(keys(p).map(kv))).filter(Boolean).sort((a,b)=>b.t-a.t),[all,r,t]=await Promise.all([wps.all(),g('rte/'),g('trk/')]);all.sort((a,b)=>b.t-a.t);
  const R=Object.values(reps.m).sort((a,b)=>b.t-a.t),w=all.filter(x=>!x.tr),tr=all.filter(x=>x.tr),pin=x=>`<img alt="" width="30" height="30" src="${places.icon(x)}">`;
  /* Letter, heading, what is in it, the small line, and the picture. */
  const G=[['w','Places',w,x=>E(x.note)||E(places.label(x))+' · '+date(x.t),pin],['p','Trails',tr,x=>E(places.label(x))+' · '+km(x.tr.d)+(x.note?'<br>'+E(x.note):''),pin],['r','Routes',r,x=>km(x.d)],['t','Tracks',t,x=>`${km(x.d)} · ${date(x.t)}`],['c','Trail reports',R,x=>reps.ST[x.st]+' · '+date(x.t)]].filter(k=>k[2].length),n=G.reduce((a,k)=>a+k[2].length,0);
  if(!G.some(k=>k[0]===places.sel))places.sel='';
  const b=open('saved','My Places',(n?'':'<p>Save a trail, campsite, park, address or any other spot, and it is kept here.</p><p class="dim">Tap it on the map or in search, then tap Save. For a spot with nothing on it, hold a finger on the map. Routes you build and tracks you record are kept here too.</p>')+
    (n>7?'<input class="f" id="sf" autocomplete="off" placeholder="Find in My Places" aria-label="Find in My Places">':'')+(G.length>1?`<div class="chips" id="sc">${[['','All',n],...G.map(k=>[k[0],k[1],k[2].length])].map(([k,l,c])=>`<button data-g="${k}" type="button">${l} <i>${c}</i></button>`).join('')}</div>`:'')+
    '<div id="sl"></div><button class="btn a" id="sa" type="button">Add a place</button><div class="row"><button class="btn" id="im">Import GPX</button><button class="btn" id="ex">Export all</button></div>'+(backup.st()?'<button class="li" id="bk" type="button"><div>'+backup.row()+'</div>›</button>':''));if($('#bk'))$('#bk').onclick=backup.show;
  const list=()=>{const q=C.words(C.fold($('#sf')?$('#sf').value:'')),hit=(x,k)=>{const s=C.fold([x.name||x.n,x.note,k==='w'||k==='p'?places.label(x):''].join(' '));return q.every(a=>s.includes(a))};
    $('#sl').innerHTML=G.filter(k=>!places.sel||k[0]===places.sel).map(([k,h,l,s,i])=>{const m=l.map((x,j)=>hit(x,k)?`<button class="li" data-l="${k}${j}">${i?i(x):''}<div>${E(x.name||x.n)}<small>${s(x)}</small></div>›</button>`:'').join('');return m&&`<h3>${h}</h3>`+m}).join('')||(n?'<p class="dim">Nothing here by that name.</p>':'');
    b.querySelectorAll('[data-g]').forEach(x=>x.classList.toggle('on',x.dataset.g===places.sel))};list();if($('#sf'))$('#sf').oninput=list;
  b.onclick=e=>{const c=e.target.closest('[data-g]');if(c){places.sel=c.dataset.g;return list()}const l=e.target.closest('[data-l]');if(!l)return;const k=l.dataset.l[0],x=G.find(g=>g[0]===k)[2][+l.dataset.l.slice(1)];if(k==='t')showTrack(x);if(k==='r')showRoute(x);if(k==='c'){close();map.jumpTo({center:[x.x,x.y],zoom:14});toast(reps.ST[x.st]+(x.note?': '+x.note:''))}if(k==='w'||k==='p')places.go(x)};
  $('#sa').onclick=()=>mark();$('#im').onclick=()=>$('#file').click();$('#ex').onclick=async()=>{const o=[];for(const x of t)o.push({name:x.name,pts:await kv('trkd/'+x.id)||[]});N.save('Bushline backup.gpx',C.gpx({wps:all.concat(R.map(x=>({...x,name:x.n+': '+reps.ST[x.st],type:'danger'}))),routes:r,tracks:o}))}}
