/* Wildfires, smoke and air quality on screen: what is fetched and when, the last copy kept for use with no signal, the map layers, and the warnings on a route. fires.js reads the sources and does the measuring.
   Loaded before app.js, whose names are only used once something is called. */
'use strict';
const haz={GAP:108e5,OLD:864e5,ID:['us','bc','ab','on','heat','smoke'],NAME:{us:'US fires',bc:'BC fires',ab:'Alberta fires',on:'Ontario fires',heat:'Satellite heat',smoke:'Smoke'},d:{},no:{},v:1,busy:false,doing:'',
  /* ---- the saved copy ---- */
  load:()=>haz.p=haz.p||(async()=>{for(const id of haz.ID)haz.d[id]=await kv('sys/hz_'+id).catch(()=>null)})(),
  t:id=>haz.d[id]?haz.d[id].t:0,
  fires:()=>['us','bc','ab','on'].flatMap(id=>haz.d[id]?haz.d[id].L:[]),hot:()=>haz.d.heat?haz.d.heat.L:[],
  /* A smoke picture is worth showing for a day and a half: after that it says nothing about the sky now. */
  smk:()=>haz.d.smoke?haz.d.smoke.L.filter(s=>Date.now()-s.t<1.5*haz.OLD):[],
  ago(t){const m=Math.max(0,(Date.now()-t)/6e4),h=Math.round(m/60);return m<2?'just now':m<90?Math.round(m)+' minutes ago':h<48?h+' hours ago':Math.round(h/24)+' days ago'},
  old(t){return haz.ago(t).replace(/ ago$/,'').replace('just now','under 2 minutes')+' old'},

  /* ---- fetching: one request at a time, so a map or trail download never waits for it. A source that fails keeps its last copy and its age. ---- */
  async list(q,keys){const o=[];for(let n=0;n<8;n++){const j=await get(Fires.ask(q,o.length,keys));if(j.error||!Array.isArray(j.features))throw Error(j.error?j.error.message:'No list');o.push(...j.features);if(!j.features.length||!(j.exceededTransferLimit||j.properties&&j.properties.exceededTransferLimit))break}return o},
  async one(id){if(id==='heat'){const go=async s=>{const o=[];let n=0;for(const a of Fires.AREAS){const l=Fires.heat(await text(Fires.HEAT(s,a)));if(a!=='Alaska')n+=l.length;o.push(...l)}if(!n)throw Error('Nothing seen');return o};
      /* Two satellites carry the same camera. If one stops sending, its lists come back empty and the other is used. */
      return go('J2').catch(()=>go('J1'))}
    if(id==='smoke'){const o=[],now=Date.now();let ok=0;for(const t of[now-864e5,now])try{o.push(...Fires.smoke(await text(Fires.SMOKE(t))));ok++}catch(e){if(e.code===0)throw e}if(!ok)throw Error('No smoke map');return Fires.lately(o)}
    const A=Fires.AGENCY[id],now=Date.now(),a=await haz.list(A.at),k=Fires.keysOf(id,a,now);return Fires.read(id,a,k.length||id==='us'?await haz.list(A.ln,k):[],now)},
  /* Updates what is older than gap. by: the person asked, so earlier failures don't make it wait. */
  async refresh(gap=0,by=false){await haz.load();if(haz.busy)return haz.busy;const L=haz.ID.filter(id=>{const n=haz.no[id];return Date.now()-haz.t(id)>=gap&&(by||!n||Date.now()-n.t>Math.min(haz.GAP,9e5*2**(n.n-1)))});if(!L.length||!N.online())return;
    haz.busy=(async()=>{for(const id of L){haz.doing=haz.NAME[id];haz.key();try{const l=await haz.one(id);haz.d[id]={t:Date.now(),L:l};delete haz.no[id];put('sys/hz_'+id,haz.d[id])}catch(e){haz.no[id]={t:Date.now(),n:haz.no[id]?haz.no[id].n+1:1}}}
      haz.v++})();try{await haz.busy}finally{haz.busy=false;haz.doing=''}haz.draw();haz.key();haz.again();haz.check()},
  /* By itself only where these sources reach, and not during a map download. */
  auto(gap=haz.GAP){if(!S.haz||!haz.on||!map||document.hidden||offline.busy||!(Fires.here(me.p)||Fires.here(map.getCenter().toArray())))return;return haz.refresh(gap)},
  start(){haz.on=true;haz.auto();setInterval(()=>{haz.auto();credit()},6e5);addEventListener('online',()=>haz.auto())},

  /* ---- map ---- */
  draw(){if(!map||!map.getSource('fire'))return;const on=S.fire,F=on?haz.fires():[];
    src('fire',F.filter(f=>f.g).map(f=>({type:'Feature',properties:{i:f.i,q:haz.calm(f)?1:0},geometry:{type:'MultiPolygon',coordinates:f.g}})));
    src('firep',F.map(f=>({type:'Feature',properties:{i:f.i,n:f.n,q:haz.calm(f)?1:0,s:-Math.round(f.ha||0)},geometry:{type:'Point',coordinates:[f.x,f.y]}})));
    src('heat',on?haz.hot().map(h=>({type:'Feature',properties:{t:h[2]},geometry:{type:'Point',coordinates:[h[0],h[1]]}})):[]);
    const s=map.getSource('smoke');if(s&&haz.drawn!==haz.v)s.setTiles([haz.url()]);haz.drawn=haz.v;credit()},
  calm:f=>f.st==='ctrl'||f.pc>=100,url:()=>`smoke://${haz.v}/{z}/{x}/{y}`,
  COL:['#c4b5a5','#947a68','#574036'],
  /* Heavier smoke is painted over lighter, so outlines that overlap don't add up to a darker shade than they should. */
  async tile(z,x,y){await haz.load();const c=new OffscreenCanvas(256,256),g=c.getContext('2d'),n=2**z*256,X=l=>(l+180)/360*n-x*256,Y=l=>(1-Math.asinh(Math.tan(l*Math.PI/180))/Math.PI)/2*n-y*256;
    for(const s of haz.smk()){if(X(s.b[0])>256||X(s.b[2])<0||Y(s.b[3])>256||Y(s.b[1])<0)continue;g.beginPath();for(const r of s.p){r.forEach((q,i)=>g[i?'lineTo':'moveTo'](X(q[0]),Y(q[1])));g.closePath()}g.fillStyle=haz.COL[s.d-1];g.fill('evenodd')}
    return(await c.convertToBlob()).arrayBuffer()},
  stamp(){const L=[];if(S.fire){const t=['us','bc','ab','on'].map(haz.t).filter(Boolean);if(t.length)L.push('Fires '+haz.old(Math.min(...t)))}if(S.smoke&&haz.d.smoke&&haz.d.smoke.L.length)L.push(haz.smk().length?'Smoke '+haz.old(haz.t('smoke')):'Smoke map too old to show');return L.length?' · '+L.join(', '):''},
  flip(){if(S.smoke!==!!map.getSource('smoke'))restyle();haz.draw();vis.note();haz.key();if(S.fire||S.smoke)haz.refresh(36e5)},
  html:()=>'<h3>Fire and smoke</h3>'+tog('fire','Wildfires',S.fire,'US and Canada. Listed fires, their mapped outlines and heat seen by satellite. Tap one for details.')+tog('smoke','Smoke',S.smoke,'Drawn by NOAA from satellite pictures. It can be high above the ground, so also check Weather for the air where you are.')+'<div id="hzk"></div>',
  key(){const x=$('#hzk');if(!x)return;const i=(c,n)=>`<span><i style="background:${c}"></i>${n}</span>`;
    x.innerHTML=(S.fire?`<div class="key">${i('#e03131','Active fire')+i('#8a817c','Under control or contained')+i('#ff922b','Satellite heat, last day')}</div>`:'')+(S.smoke?`<div class="key">${i(haz.COL[0],'Light smoke')+i(haz.COL[1],'Medium')+i(haz.COL[2],'Heavy')}</div>`:'')+
      `<p class="dim">${haz.busy?`Updating: ${haz.doing}`:haz.ID.map(id=>`${haz.NAME[id]}: ${haz.t(id)?haz.ago(haz.t(id)):'not loaded'}${haz.no[id]?', couldn\'t update':''}`).join(' · ')}</p><p class="dim">In the rest of Canada, fires show only as satellite heat, because no open list of them is available now. New fires can take hours to appear.</p><button class="btn" id="hzu" ${haz.busy?'disabled':''}>Update now</button>`;
    $('#hzu').onclick=()=>N.online()?haz.refresh(0,true):toast('Connect to the internet to update')},

  /* ---- words ---- */
  size:f=>f.ha==null?'size not given':(v=>(v<10?v.toFixed(1).replace(/\.0$/,''):Math.round(v).toLocaleString())+(imp()?' acres':' hectares'))(imp()?f.ha/Fires.AC:f.ha),
  state:f=>f.pc!=null?Math.round(f.pc)+'% contained':{out:'out of control',held:'being held',ctrl:'under control'}[f.st]||'no word on control',
  called:f=>/fire|complex/i.test(f.n)?f.n:f.n+' fire',
  time:t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}),
  HEAT:'It can be a wildfire, but also a planned burn, a farm fire or a factory.',
  /* For the card of a place or trail: the fires within reach of it. */
  at(p){if(!Fires.here(p))return'';return haz.fires().map(f=>({f,d:Math.abs(f.y-p[1])>3&&!f.g?1/0:Fires.dist(f,p)})).filter(x=>x.d<=Fires.reach(x.f)).sort((a,b)=>a.d-b.d).slice(0,2).map(({f,d})=>`<div class="warn"><b>${d?`${E(haz.called(f))}, ${km(d)} away`:`Inside the mapped area of the ${E(haz.called(f))}`}</b><br>${E(haz.size(f))}, ${haz.state(f)}. Checked ${haz.ago(haz.t(haz.of(f)))}. <button data-d="hz" data-i="${E(f.i)}">Details</button></div>`).join('')},
  of:f=>f.i.slice(0,2),find:i=>haz.fires().find(f=>f.i===i),
  /* ---- tapping the map ---- */
  tap(e){if(!S.fire)return false;const q=(l,r)=>map.queryRenderedFeatures([[e.point.x-r,e.point.y-r],[e.point.x+r,e.point.y+r]],{layers:l})[0],a=q(['firep'],14);let f=a&&haz.find(a.properties.i);if(f){haz.card(f);return true}
    if(q(['poi','thit'],16))return false;const h=q(['heat'],12);if(h){haz.heat(h.geometry.coordinates,h.properties.t);return true}
    const p=map.queryRenderedFeatures(e.point,{layers:['firef']})[0];if(p&&!map.queryRenderedFeatures(e.point,{layers:['land']}).length&&(f=haz.find(p.properties.i))){haz.card(f);return true}return false},
  card(f){const t=haz.t(haz.of(f)),b=open('fire',haz.called(f),`<p>Wildfire, ${E(haz.size(f))}, ${haz.state(f)}.</p>${Date.now()-t>haz.OLD?`<div class="warn">This copy is ${haz.old(t)}. The fire can have grown a lot since.</div>`:''}`+rows({Started:f.from?date(f.from):'','Last change by the agency':f.up?haz.time(f.up):'','Copied to this phone':haz.time(t),'Distance from you':me.p?km(Fires.dist(f,me.p)):''})+
      `<p class="dim">${f.g?'The outline can be days old, and fires move faster than maps.':'No outline has been published. The marker is where it was reported.'} Follow evacuation orders and closures, not this map.</p><a class="btn a" href="${E(f.url)}">Official fire page</a><div class="row"><button class="btn" data-d="v">Show it all</button><button class="btn" data-d="wx">Weather and air</button></div><p class="dim">Source: ${E(f.who)}</p>`);
    b.onclick=e=>{const d=e.target.dataset.d;if(d==='wx')weather([f.x,f.y]);if(d==='v'){close();me.follow('');f.b?map.fitBounds(f.b,{padding:60}):map.jumpTo({center:[f.x,f.y],zoom:11})}}},
  heat(p,t){const b=open('fire','Heat seen by satellite',`<p>A satellite saw something hot here on ${haz.time(t)}. ${haz.HEAT}</p><p class="dim">The spot is about ${imp()?'a quarter mile':'400 m'} wide. Satellites pass a few times a day and can't see through thick cloud.</p><button class="btn" data-d="wx">Weather and air</button><p class="dim">Source: NASA FIRMS, copied ${haz.ago(haz.t('heat'))}</p>`);b.onclick=e=>{if(e.target.dataset.d==='wx')weather(p)}},

  /* ---- a route ---- */
  /* Which lists should cover a line, so that a missing or old one is said only where it matters. usTop is a generous northern edge of the lower 48 states. */
  lists(c){const o=new Set;for(const[x,y]of Fires.walk(c,2e4)){if(x>-125.5&&x<-66&&y<usTop(x)+.2||x<-129.5&&y>50||y<24)o.add('us');if(x>-139.3&&x<-113.8&&y>48.1&&y<60.2)o.add('bc');if(x>-120.3&&x<-109.7&&y>48.8&&y<60.2)o.add('ab');if(x>-95.4&&x<-74.1&&y>41.5&&y<57&&y>usTop(x)-3)o.add('on')}return[...o]},
  along:c=>Fires.along(c,haz.fires(),haz.hot(),haz.smk()),
  /* The route screens have an empty #hz. It is filled again when newer data arrives. */
  async show(c){haz.c=c;const x=$('#hz');if(!x||!S.haz||c.length<2||!c.some(Fires.here))return;await haz.load();await sleep(0);if(!x.isConnected||haz.c!==c)return;x.innerHTML=haz.trip(c)+'<div id="hza"></div>';
    x.onclick=e=>{const f=e.target.dataset.i&&haz.find(e.target.dataset.i);if(f)haz.card(f)};haz.auto(36e5);clearTimeout(haz.tm);haz.tm=setTimeout(()=>haz.airAlong(c),1200)},
  again(){if($('#hz')&&haz.c)haz.show(haz.c)},
  trip(c){const r=haz.along(c),ids=haz.lists(c),all=[...ids,'heat'],lost=all.filter(id=>!haz.t(id)),w=h=>`<div class="warn">${h}</div>`,ts=all.map(haz.t).filter(Boolean),t=ts.length?Math.min(...ts):0;let h='';
    if(!t)return w(`Not checked for wildfires. ${haz.busy?'Loading fire data now.':N.online()?'The fire lists couldn\'t be reached.':'Connect once to load fire data. It is then kept for use with no signal.'}`);
    if(r.fires.length)h+=w(`<b>${r.fires.length>1?r.fires.length+' wildfires':'Wildfire'} near this route</b>`+r.fires.slice(0,4).map(({f,d,near})=>`<div class="hzl"><span>${d?`${E(haz.called(f))}: ${km(d)} away at its closest, ${km(near)} along`:`${E(haz.called(f))}: the route enters its mapped area`}. ${E(haz.size(f))}, ${haz.state(f)}.</span><button data-i="${E(f.i)}">Details</button></div>`).join('')+(r.fires.length>4?`<p>And ${r.fires.length-4} more.</p>`:'')+'Check for closures and evacuations before you go.');
    if(r.heat)h+=w(`A satellite saw heat ${r.heat.n>1?`in ${r.heat.n} spots `:''}within ${km(Fires.HOT)} of this route, the closest ${km(r.heat.d)} away, last on ${haz.time(r.heat.t)}. ${haz.HEAT}`);
    if(r.smoke)h+=w(`${['','Light','Medium','Heavy'][r.smoke]} smoke was seen over this route, last on ${haz.time(Math.max(...haz.smk().filter(s=>s.d===r.smoke).map(s=>s.t)))}.`);
    if(lost.length)h+=w(`${lost.map(id=>haz.NAME[id]).join(' and ')} couldn't be loaded, so fires there may be missing.`);
    if(Date.now()-t>haz.OLD)h+=w(`Fire data is ${haz.old(t)}. Fires can grow a lot in a day. ${N.online()?'It is being updated when the servers answer.':'Connect to update it.'}`);
    return h+`<p class="dim">${r.fires.length||r.heat?'':'No listed wildfire or satellite heat near this route. '}Fire data checked ${haz.ago(t)}. New fires can take hours to show.${ids.length?'':' No open fire list covers this part of Canada, so only satellite heat was checked.'}</p>`},

  /* ---- guidance ---- */
  /* first: a new route was started, so everything is said again. After a new way round or newer data, only what wasn't said yet. */
  async check(first){if(first)haz.told=new Set;const c=nav.c;if(!nav.on||!c)return;nav.haz=null;if(!S.haz||c.length<2)return;await haz.load();if(!nav.on||nav.c!==c)return;const r=nav.haz=haz.along(c),n=r.fires.filter(x=>!haz.told.has(x.f.i));for(const x of n)haz.told.add(x.f.i);
    if(n.length)nav.say(n.some(x=>!x.d)?'Careful. This route enters the mapped area of a wildfire.':`Careful. ${n.length>1?'There are wildfires':'There is a wildfire'} near this route.`);nav.at()},
  /* The next one ahead, until its closest point is behind. */
  line(at){const r=nav.haz;if(!r)return'';const x=r.fires.filter(x=>x.near>at-300).sort((a,b)=>a.at-b.at)[0],t=x?haz.t(haz.of(x.f)):haz.t('heat'),old=Date.now()-t>haz.OLD?`, data ${haz.old(t)}`:'';
    if(!x)return r.heat&&r.heat.at>at-300?`<div class="nv">Satellite heat near the route ${r.heat.at-at>50?'in '+km(r.heat.at-at):'here'}${old}</div>`:'';
    if(x.at-at<3e3&&!nav.said['z'+x.f.i]){nav.said['z'+x.f.i]=1;if(S.buzz!==false)N.buzz();nav.say(`Wildfire ${x.d?'near the route':'on the route'} ahead. ${haz.called(x.f)}.`)}
    const g=x.near-at;return`<div class="nv${x.d?'':' bad'}">${x.d?`Wildfire ${km(x.d)} from the route`:'Route enters a mapped wildfire'}${g>50?', closest in '+km(g):' here'}: ${E(haz.called(x.f))}${old}</div>`},

  /* ---- air quality: a forecast for a place, kept so that the right hour can be read later with no signal ---- */
  async air(p){const la=p[1].toFixed(1),lo=p[0].toFixed(1),k=la+'_'+lo,all=await kv('sys/air')||{};let w=all[k];
    if(N.online()&&(!w||Date.now()-w.t>36e5))try{const j=await get(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${la}&longitude=${lo}&hourly=us_aqi&forecast_days=4&timeformat=unixtime`);if(!j.hourly||!j.hourly.time)throw Error('No forecast');w={t:Date.now(),h:{time:j.hourly.time,us_aqi:j.hourly.us_aqi}};
      const m=await kv('sys/air')||{};m[k]=w;for(const x of Object.keys(m).sort((a,b)=>m[b].t-m[a].t).slice(40))delete m[x];put('sys/air',m)}catch(e){}
    if(w)return{...w,far:0};
    /* The forecast is worked out for squares of about 45 km, so a neighbour within 30 km is as good. */
    let b=null;for(const x in all){const[y,z]=x.split('_').map(Number),d=C.hav(p,[z,y]);if(d<3e4&&(!b||d<b.far))b={...all[x],far:d}}return b},
  bar(v,head,note){const q=Fires.aqi(v);return`<div class="aq"><i style="background:${q.c}"></i><div><b>${head}: ${q.n}, ${Math.round(v)}</b><small>${q.say} ${note}</small></div></div>`},
  /* For the Weather screen. */
  async airHere(p){const x=$('#aq');if(!x)return;const w=await haz.air(p);if(!x.isConnected)return;const v=w&&Fires.airAt(w.h,Date.now());if(v==null){x.innerHTML=`<h3>Air quality</h3><p class="dim">${N.online()?'The air quality server didn\'t answer.':w?'The saved air quality forecast has run out.':'No air quality forecast saved for this spot.'}</p>`;return}
    const D=new Map;w.h.time.forEach((s,i)=>{const a=w.h.us_aqi[i];if(a==null||s*1e3<Date.now()-36e5)return;const k=new Date(s*1e3).toDateString();D.set(k,Math.max(D.get(k)||0,a))});
    x.innerHTML='<h3>Air quality</h3>'+haz.bar(v,'Now','US index. A forecast made by computer, from '+haz.ago(w.t)+(w.far>1e3?`, for a spot ${km(w.far)} away`:'')+'.')+`<table class="wx">${[...D].map(([k,a])=>`<tr><td>${new Date(k).toLocaleDateString(undefined,{weekday:'short',day:'numeric'})}</td><td>Up to ${Math.round(a)}</td><td>${Fires.aqi(a).n}</td></tr>`).join('')}</table><p class="dim">It can miss smoke close to a fire. Air quality by Open-Meteo.com, from CAMS, the Copernicus Atmosphere Monitoring Service</p>`},
  /* The worst of the start, middle and end of a route. */
  async airAlong(c){const L=C.length(c),P=Fires.walk(c,Math.max(1,L/2)),x=$('#hza');if(!x||haz.c!==c)return;let b=null;for(const p of new Map(P.map(p=>[p[0].toFixed(1)+p[1].toFixed(1),p])).values()){const w=await haz.air(p),v=w&&Fires.airAt(w.h,Date.now());if(!x.isConnected||haz.c!==c)return;if(v!=null&&(!b||v>b.v))b={v,t:w.t}}
    if(b)x.innerHTML=haz.bar(b.v,'Air along the way now','US index, forecast from '+haz.ago(b.t)+'.')}};
