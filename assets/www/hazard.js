/* Wildfires, smoke and air quality on screen: what is fetched and when, the last copy kept for use with no signal, the map layers, and the warnings on a route. fires.js reads the sources and does the measuring.
   Loaded before app.js, whose names are only used once something is called. */
'use strict';
const haz={GAP:108e5,OLD:864e5,/* NASA's and NOAA's servers don't answer web pages, so the website has the fire lists only. */WEB:!!window.SITE,ID:['us','bc','ab','on',...(window.SITE?[]:['heat','smoke'])],NAME:{us:'US fires',bc:'BC fires',ab:'Alberta fires',on:'Ontario fires',heat:'Satellite heat',smoke:'Smoke'},d:{},no:{},v:1,busy:false,doing:'',
  /* ---- the saved copy ---- */
  load:()=>haz.p=haz.p||(async()=>{for(const id of haz.ID)haz.d[id]=await kv('sys/hz_'+id).catch(()=>null)})(),
  t:id=>haz.d[id]?haz.d[id].t:0,/* A time ahead of the clock means the clock was wrong, so the copy counts as old. */ahead:t=>t>Date.now()+6e5,stale:t=>Date.now()-t>haz.OLD||haz.ahead(t),
  fires:()=>['us','bc','ab','on'].flatMap(id=>haz.d[id]?haz.d[id].L:[]),hot:()=>haz.d.heat?haz.d.heat.L:[],
  /* A smoke picture is worth showing for a day and a half: after that it says nothing about the sky now. */
  smk:()=>haz.d.smoke?haz.d.smoke.L.filter(s=>Date.now()-s.t<1.5*haz.OLD):[],
  ago(t){if(haz.ahead(t))return'at an unknown time';const m=Math.max(0,(Date.now()-t)/6e4),h=Math.round(m/60);return m<2?'just now':m<90?Math.round(m)+' minutes ago':h<48?h+' hours ago':Math.round(h/24)+' days ago'},
  old(t){return haz.ahead(t)?'of unknown age':haz.ago(t).replace(/ ago$/,'').replace('just now','under 2 minutes')+' old'},

  /* ---- fetching: one request at a time, so a map or trail download never waits for it. A source that fails keeps its last copy and its age. ---- */
  async list(q,keys){const o=[];for(let n=0;n<8;n++){const j=await get(Fires.ask(q,o.length,keys));if(j.error||!Array.isArray(j.features))throw Error(j.error?j.error.message:'No list');o.push(...j.features);if(!j.features.length||!(j.exceededTransferLimit||j.properties&&j.properties.exceededTransferLimit))break}return o},
  async one(id){if(id==='heat'){const go=async s=>{const o=[];let n=0;for(const a of Fires.AREAS){const l=Fires.heat(await text(Fires.HEAT(s,a)));if(a!=='Alaska')n+=l.length;o.push(...l)}if(!n||!o.some(h=>Date.now()-h[2]<1.5*haz.OLD))throw Error('Nothing new');return o};
      /* Two satellites carry the same camera. If one stops sending, its lists come back empty and the other is used. */
      return go('J2').catch(()=>go('J1'))}
    if(id==='smoke'){const o=[],now=Date.now();let ok=0;for(const t of[now-864e5,now])try{o.push(...Fires.smoke(await text(Fires.SMOKE(t))));ok++}catch(e){if(e.code===0)throw e}if(!ok)throw Error('No smoke map');return Fires.lately(o)}
    const A=Fires.AGENCY[id],now=Date.now(),a=await haz.list(A.at),k=Fires.keysOf(id,a,now);try{return Fires.read(id,a,k.length||id==='us'?await haz.list(A.ln,k):[],now)}catch(e){/* New fires matter more than their outlines. */const L=Fires.keep(Fires.read(id,a,[],now),haz.d[id]&&haz.d[id].L);L.part=true;return L}},
  /* Updates what is older than gap. by: the person asked, so earlier failures don't make it wait. */
  async refresh(gap=0,by=false){await haz.load();if(haz.busy)return haz.busy;const L=haz.ID.filter(id=>{const n=haz.no[id];return (Date.now()-haz.t(id)>=gap||haz.ahead(haz.t(id))||haz.d[id]&&haz.d[id].part)&&(by||!n||Date.now()-n.t>Math.min(haz.GAP,9e5*2**(n.n-1)))});if(!L.length||!N.online())return;
    const fail=id=>({t:Date.now(),n:haz.no[id]?haz.no[id].n+1:1});haz.busy=(async()=>{for(const id of L){haz.doing=haz.NAME[id];haz.key();try{const l=await haz.one(id);haz.d[id]={t:Date.now(),L:l,part:!!l.part};if(l.part)haz.no[id]=fail(id);else delete haz.no[id];put('sys/hz_'+id,haz.d[id])}catch(e){haz.no[id]=fail(id)}}
      haz.v++})();try{await haz.busy}finally{haz.busy=false;haz.doing=''}haz.draw();haz.key();haz.again();haz.check()},
  /* By itself only where these sources reach, and not during a map download. */
  auto(gap=haz.GAP){if(!S.haz||!haz.on||!map||document.hidden||offline.busy||!(Fires.here(me.p)||Fires.here(map.getCenter().toArray())))return;return haz.refresh(gap)},
  start(){haz.on=true;haz.auto();setInterval(()=>{haz.auto();cred.show()},6e5);addEventListener('online',()=>haz.auto())},

  /* ---- map ---- */
  draw(){if(!map||!map.getSource('fire'))return;const on=S.fire,F=on?haz.fires():[];
    src('fire',F.filter(f=>f.g).map(f=>({type:'Feature',properties:{i:f.i,q:haz.calm(f)?1:0},geometry:{type:'MultiPolygon',coordinates:f.g}})));
    src('firep',F.map(f=>({type:'Feature',properties:{i:f.i,n:f.n,q:haz.calm(f)?1:0,s:-Math.round(f.ha||0)},geometry:{type:'Point',coordinates:[f.x,f.y]}})));
    src('heat',on?haz.hot().map(h=>({type:'Feature',properties:{t:h[2]},geometry:{type:'Point',coordinates:[h[0],h[1]]}})):[]);
    const s=map.getSource('smoke');if(s&&haz.drawn!==haz.v)s.setTiles([haz.url()]);haz.drawn=haz.v;cred.show()},
  calm:f=>f.st==='ctrl'||f.pc>=100,url:()=>`smoke://${haz.v}/{z}/{x}/{y}`,
  COL:['#c4b5a5','#947a68','#574036'],
  /* Heavier smoke is painted over lighter, so outlines that overlap don't add up to a darker shade than they should. */
  async tile(z,x,y){await haz.load();const c=new OffscreenCanvas(256,256),g=c.getContext('2d'),n=2**z*256,X=l=>(l+180)/360*n-x*256,Y=l=>(1-Math.asinh(Math.tan(l*Math.PI/180))/Math.PI)/2*n-y*256,U=360/n,V=U*.3;
    for(const s of haz.smk()){if(X(s.b[0])>256||X(s.b[2])<0||Y(s.b[3])>256||Y(s.b[1])<0)continue;g.beginPath();for(const r of s.p){/* Points less than about a pixel apart are skipped. */let o=null;for(const q of r){if(o&&Math.abs(q[0]-o[0])<U&&Math.abs(q[1]-o[1])<V)continue;g[o?'lineTo':'moveTo'](X(q[0]),Y(q[1]));o=q}g.closePath()}g.fillStyle=haz.COL[s.d-1];g.fill('evenodd')}
    return(await c.convertToBlob()).arrayBuffer()},
  /* What the map says about the age of its fires and smoke. Only while they are switched on, and for fires only when one is in view, or when a list for this place is missing or over a day old: an empty map must not pass for a checked one. */
  note(){const L=[];if(!map)return'';if(S.fire&&'us'in haz.d/* the saved copy has been read */){const{ids,part}=haz.seen(),F=ids.filter(id=>id!=='heat'),t=ids.map(haz.t).filter(Boolean),no=F.filter(id=>!haz.t(id)).length,cold=ids.includes('heat')&&!haz.t('heat');
      if(ids.length&&(part||no||cold||t.some(haz.stale)))L.push(!t.length||F.length&&no===F.length?'Fires not loaded':(no?'Some fire lists not loaded, others ':'Fires ')+haz.old(haz.eldest(t))+(cold?', satellite heat not loaded':''))}
    if(S.smoke){const l=haz.d.smoke&&haz.d.smoke.L;L.push(!l?'Smoke not loaded':!l.length?'No smoke drawn':haz.smk().length?'Smoke pictures '+haz.old(Math.max(...l.map(s=>s.t))):'Smoke pictures too old to show')}return L.join(', ')},
  /* The lists that cover what is on screen, and whether any of their fires or heat is in view. */
  seen(){const b=map.getBounds(),[w,s,e,n]=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()],ids=new Set;for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){const p=[w+(e-w)*i/6,s+(n-s)*j/6],q=Fires.place(p);if(q)ids.add(q);if(!haz.WEB&&Fires.here(p))ids.add('heat')}
    const hit=(a,c,d,f)=>a<=e&&d>=w&&c<=n&&f>=s;
    return{ids:[...ids],part:haz.fires().some(f=>hit(f.x,f.y,f.x,f.y)||!!f.b&&hit(...f.b))||haz.hot().some(h=>hit(h[0],h[1],h[0],h[1]))}},
  eldest:t=>t.find(haz.ahead)||Math.min(...t),
  flip(){if(S.smoke!==!!map.getSource('smoke'))restyle();haz.draw();vis.note();haz.key();if(S.fire||S.smoke)haz.refresh(36e5)},
  html:()=>(haz.WEB?'':tog('smoke','Smoke',S.smoke,'Drawn by NOAA from satellite pictures. It can be high above the ground, so also check Weather for the air where you are.'))+`<p class="dim">${haz.WEB?'Wildfires are listed fires and their mapped outlines.':'Wildfires are listed fires, their mapped outlines and heat seen by satellite.'}</p><div id="hzk"></div>`,
  key(){const x=$('#hzk');if(!x)return;const i=(c,n)=>`<span><i style="background:${c}"></i>${n}</span>`;
    x.innerHTML=(S.fire?`<div class="key">${i('#e03131','Active fire')+i('#8a817c','Under control or contained')+(haz.WEB?'':i('#ff922b','Satellite heat'))}</div>`:'')+(S.smoke?`<div class="key">${i(haz.COL[0],'Light smoke')+i(haz.COL[1],'Medium')+i(haz.COL[2],'Heavy')}</div>`:'')+
      `<p class="dim">${haz.busy?`Updating: ${haz.doing}`:haz.ID.map(id=>`${haz.NAME[id]}: ${haz.t(id)?haz.ago(haz.t(id)):'not loaded'}${haz.d[id]&&haz.d[id].part?', but not its outlines':haz.no[id]?', couldn\'t update':''}`).join(' · ')}</p><p class="dim">${haz.WEB?'Fires in the rest of Canada don\'t show here, because no open list of them is available now. The Bushline app also shows heat seen by satellite, everywhere, and smoke.':'In the rest of Canada, fires show only as satellite heat, because no open list of them is available now.'} New fires can take hours to appear.</p><button class="btn" id="hzu" ${haz.busy?'disabled':''}>Update now</button>`;
    $('#hzu').onclick=()=>N.online()?haz.refresh(0,true):toast('Connect to the internet to update')},

  /* ---- words ---- */
  size:f=>f.ha==null?'size not given':(v=>(v<10?v.toFixed(1).replace(/\.0$/,''):Math.round(v).toLocaleString())+(imp()?' acres':' hectares'))(imp()?f.ha/Fires.AC:f.ha),
  state:f=>f.pc!=null?Math.round(f.pc)+'% contained':{out:'out of control',held:'being held',ctrl:'under control'}[f.st]||'no word on control',
  called:f=>/fire|complex/i.test(f.n)?f.n:f.n+' fire',
  time:t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}),
  HEAT:'It can be a wildfire, but also a planned burn, a farm fire or a factory.',
  /* For the card of a place or trail: the fires within reach of it. */
  at(p){if(!Fires.here(p))return'';return haz.fires().map(f=>({f,d:Math.abs(f.y-p[1])>3&&!f.g?1/0:Fires.dist(f,p)})).filter(x=>x.d<=Fires.reach(x.f)).sort((a,b)=>a.d-b.d).slice(0,2).map(({f,d})=>`<div class="warn"><b>${d?`${E(haz.called(f))}, ${km(d)} away`:`${f.g&&f.g.some(g=>Fires.inPoly(g,p[0],p[1]))?'Inside the mapped area of the':'About where this fire was reported:'} ${E(haz.called(f))}`}</b><br>${E(haz.size(f))}, ${haz.state(f)}. Checked ${haz.ago(haz.t(haz.of(f)))}. <button data-d="hz" data-i="${E(f.i)}">Details</button></div>`).join('')},
  /* Has an outline that fits its reported size. Without one, the fire is taken as a circle of that size. */
  mapped:f=>!!f.g&&!f.c,of:f=>f.i.slice(0,2),find:i=>haz.fires().find(f=>f.i===i),
  /* ---- tapping the map ---- */
  tap(e){if(!S.fire)return false;const q=(l,r)=>map.queryRenderedFeatures([[e.point.x-r,e.point.y-r],[e.point.x+r,e.point.y+r]],{layers:l})[0],a=q(['firep'],14);let f=a&&haz.find(a.properties.i);if(f){haz.card(f);return true}
    if(q(['poi','thit'],16))return false;const h=q(['heat'],12);if(h){haz.heat(h.geometry.coordinates,h.properties.t);return true}
    const p=map.queryRenderedFeatures(e.point,{layers:['firef']})[0];if(p&&!map.queryRenderedFeatures(e.point,{layers:['land']}).length&&(f=haz.find(p.properties.i))){haz.card(f);return true}return false},
  card(f){const t=haz.t(haz.of(f)),b=open('fire',haz.called(f),`<p>Wildfire, ${E(haz.size(f))}, ${haz.state(f)}.</p>${haz.stale(t)?`<div class="warn">This copy is ${haz.old(t)}. The fire can have grown a lot since.</div>`:''}`+rows({Started:f.from?date(f.from):'','Last change by the agency':f.up?haz.time(f.up):'','Copied to this phone':haz.time(t),'Distance from you':me.p?km(Fires.dist(f,me.p)):''})+
      `<p class="dim">${f.g?'The outline can be days old, and fires move faster than maps.':'No outline has been published. The marker is where it was reported.'} Follow evacuation orders and closures, not this map.</p><a class="btn a" href="${E(f.url)}">Official fire page</a><div class="row"><button class="btn" data-d="v">Show it all</button><button class="btn" data-d="wx">Weather and air</button></div><p class="dim">Source: ${E(f.who)}</p>`);
    b.onclick=e=>{const d=e.target.dataset.d;if(d==='wx')weather([f.x,f.y]);if(d==='v'){close();me.follow('');f.b?map.fitBounds(f.b,{padding:60}):map.jumpTo({center:[f.x,f.y],zoom:11})}}},
  heat(p,t){const b=open('fire','Heat seen by satellite',`<p>A satellite saw something hot here on ${haz.time(t)}. ${haz.HEAT}</p><p class="dim">The spot is about ${imp()?'a quarter mile':'400 m'} wide. Satellites pass a few times a day and can't see through thick cloud.</p><button class="btn" data-d="wx">Weather and air</button><p class="dim">Source: NASA FIRMS, copied ${haz.ago(haz.t('heat'))}</p>`);b.onclick=e=>{if(e.target.dataset.d==='wx')weather(p)}},

  /* ---- a route ---- */
  along:c=>Fires.along(c,haz.fires(),haz.hot(),haz.smk()),
  /* The route screens have an empty #hz. It is filled again when newer data arrives. */
  async show(c){haz.c=c;const x=$('#hz');if(!x||!S.haz||c.length<2||!c.some(Fires.here))return;await haz.load();haz.auto(36e5);await sleep(0);if(!x.isConnected||haz.c!==c)return;const r=haz.along(c);x.innerHTML=haz.trip(c,r)+'<div id="hza"></div>';
    x.onclick=e=>{const f=e.target.dataset.i&&haz.find(e.target.dataset.i);if(f)haz.card(f)};clearTimeout(haz.tm);haz.tm=setTimeout(()=>haz.airAlong(c,r),1200)},
  again(){if($('#hz')&&haz.c)haz.show(haz.c)},
  heatSay:h=>`${h.by?`This is ${h.byIn?'inside':'beside'} the ${haz.called(h.by)}${haz.mapped(h.by)&&!h.byIn?', outside its mapped outline, so it may have spread':''}.`:haz.HEAT}`,
  trip(c,r){const{ids,none}=Fires.cover(c),all=haz.WEB?ids:[...ids,'heat'],lost=all.filter(id=>!haz.t(id)),part=ids.filter(id=>haz.d[id]&&haz.d[id].part),w=h=>`<div class="warn">${h}</div>`,ts=all.map(haz.t).filter(Boolean),t=ts.length?haz.eldest(ts):0;let h='';
    if(!all.length)return w('No open fire list covers this area, so it was not checked for wildfires.');
    if(!t)return w(`Not checked for wildfires. ${haz.busy?'Loading fire data now.':N.online()?'The fire lists couldn\'t be reached.':'Connect once to load fire data. It is then kept for use with no signal.'}`);
    if(r.fires.length)h+=w(`<b>${r.fires.length>1?r.fires.length+' wildfires':'Wildfire'} near this route</b>`+r.fires.slice(0,4).map(({f,d,near,hit})=>`<div class="hzl"><span>${E(haz.called(f))}: ${d?`${km(d)} away at its closest, ${km(near)} along`:hit?'the route enters its mapped area':'the route passes where it was reported'}. ${E(haz.size(f))}, ${haz.state(f)}.</span><button data-i="${E(f.i)}">Details</button></div>`).join('')+(r.fires.length>4?`<p>And ${r.fires.length-4} more.</p>`:'')+'Check for closures and evacuations before you go.');
    if(r.heat)h+=w(`A satellite saw heat ${r.heat.n>1?`in ${r.heat.n} spots `:''}within ${km(Fires.HOT)} of this route, the closest ${km(r.heat.d)} away, last on ${haz.time(r.heat.t)}. ${E(haz.heatSay(r.heat))}`);
    if(r.smoke)h+=w(`${['','Light','Medium','Heavy'][r.smoke]} smoke was seen over this route, last on ${haz.time(r.st)}.`);
    if(lost.length)h+=w(`${lost.map(id=>haz.NAME[id]).join(' and ')} ${haz.busy?'not loaded yet':'couldn\'t be loaded'}, so fires there may be missing.`);
    if(Fires.bare(c,none))h+=w(`No open fire list covers ${none>C.length(c)*.95?'this area':km(none)+' of this route'}. ${haz.WEB?'It was not checked there.':'At most, satellite heat was checked there.'}`);
    if(haz.stale(t))h+=w(`Fire data is ${haz.old(t)}. Fires can grow a lot in a day. ${N.online()?'It is being updated when the servers answer.':'Connect to update it.'}`);
    return h+`<p class="dim">${r.fires.length||r.heat||lost.length||Fires.bare(c,none)?'':`No listed wildfire${haz.WEB?'':' or satellite heat'} near this route. `}Fire data checked ${haz.ago(t)}. New fires can take hours to show.${part.length?' The newest outlines couldn\'t be loaded.':''}</p>`},

  /* The same for a printed map, as plain sentences. l is the line that is printed, if any. */
  async paper(l,b){await haz.load();const c=l&&l.c,o=[],when=t=>haz.ahead(t)?'of unknown age':'from '+date(t)+', '+new Date(t).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
    if(S.haz&&c&&c.length>1&&c.some(Fires.here)){const{ids,none}=Fires.cover(c),all=haz.WEB?ids:[...ids,'heat'],ts=all.map(haz.t).filter(Boolean);if(!ts.length)return['This route was not checked for wildfires.'];
      const r=haz.along(c);for(const{f,d,hit}of r.fires.slice(0,4))o.push(`Wildfire: ${d?`${haz.called(f)} is ${km(d)} from the route`:hit?`the route enters the mapped area of the ${haz.called(f)}`:`the route passes where the ${haz.called(f)} was reported`}.`);if(r.fires.length>4)o.push(`${r.fires.length-4} more wildfires are near the route.`);if(r.heat)o.push(`A satellite saw heat ${km(r.heat.d)} from the route.`);
      const lost=all.filter(id=>!haz.t(id));if(lost.length)o.push(`${lost.map(id=>haz.NAME[id]).join(' and ')} couldn't be checked.`);if(Fires.bare(c,none))o.push(`No open fire list covers ${none>C.length(c)*.95?'this area':km(none)+' of this route'}.`);o.push(`Fire data ${when(haz.eldest(ts))}. New fires don't show on paper.`)}
    else if(S.fire){/* The edges and one diagonal stand in for the whole sheet. */const e=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]],[b[0],b[1]],[b[2],b[3]]];if(!e.some(Fires.here)&&!Fires.here([(b[0]+b[2])/2,(b[1]+b[3])/2])){o.push('Wildfires are only shown for the US and Canada.');return o}
      const{ids,none}=Fires.cover(e),all=haz.WEB?ids:[...ids,'heat'],ts=all.map(haz.t).filter(Boolean),lost=all.filter(id=>!haz.t(id));o.push(ts.length?`Wildfires ${when(haz.eldest(ts))}. New ones don't show on paper.`:'Wildfires are not shown.');
      if(lost.length)o.push(`${lost.map(id=>haz.NAME[id]).join(' and ')} couldn't be loaded, so fires there may be missing.`);if(none>0)o.push(`No open fire list covers ${ids.length?'part of this map':'this area'}.`)}return o},

  /* ---- guidance ---- */
  /* first: a new route was started, so everything is said again. After a new way round or newer data, only what is new or has got worse. The bar is drawn again with the next GPS fix: drawing it here would count that fix twice. */
  async check(first){if(first){haz.told=new Map;nav.hot=undefined}const c=nav.c;if(!nav.on||!c)return;nav.haz=null;if(!S.haz||c.length<2||!c.some(Fires.here))return;await haz.load();const gone=()=>!nav.on||nav.c!==c||!S.haz,T=haz.told,once=(k,s)=>{if(!T.has(k)){T.set(k,0);nav.say(s)}};if(gone())return;
    const cv=Fires.cover(c),ids=[...cv.ids,'heat'],ts=ids.map(haz.t).filter(Boolean);if(!ts.length){if(first){await haz.auto();if(gone()||ids.some(haz.t))return}nav.haz={none:1};return once('none','This route was not checked for wildfires.')}
    await sleep(0);if(gone())return;const r=haz.along(c),n=r.fires.filter(({f,d})=>{const o=T.get(f.i);return o==null||d===0&&o>0||d<o/2});r.t=haz.eldest(ts);r.lost=ids.some(id=>!haz.t(id));nav.haz=r;
    for(const{f,d}of r.fires){if(n.some(x=>x.f===f)){T.set(f.i,d);for(const k in nav.said)if(k.startsWith('z'+f.i))delete nav.said[k]}}
    if(n.length)nav.say(n.some(x=>!x.d)?`Careful. This route ${n.some(x=>!x.d&&x.hit)?'enters the mapped area of a wildfire':'passes where a wildfire was reported'}.`:`Careful. ${n.length>1?'There are wildfires':'There is a wildfire'} near this route.`);
    if(r.heat){const o=T.get('heat');if(o==null||r.heat.d<o/2){T.set('heat',r.heat.d);nav.say('A satellite saw heat near this route. It may be a fire.')}}
    if(haz.stale(r.t))once('old',haz.ahead(r.t)?'The age of the fire data is not known.':`The fire data is ${haz.old(r.t)}.`);else if(r.lost)once('lost','Some fire lists could not be loaded.');if(Fires.bare(c,cv.none))once('bare',`No open fire list covers ${cv.ids.length?'part of ':''}this route.`)},
  /* What matters most now: being inside a fire, then one the route enters, then the nearest. Each is said once, 3 km before. */
  line(at){const r=nav.haz;if(!r)return'';if(r.none)return'<div class="nv">Not checked for wildfires</div>';const I=[],tell=(k,s)=>{if(!nav.said[k]){nav.said[k]=1;if(S.buzz!==false)N.buzz();nav.say(s)}};
    for(const x of r.fires){const n=haz.called(x.f),M=x.hit,i=x.in.find(q=>q[1]>at-50),o=x.on.find(q=>q[1]>at-50),K='z'+x.f.i;
      if(i){const g=i[0]-at,k=K+'i'+Math.round(i[0]/1e3);if(g<3e3)tell(k,g>50?`Wildfire on the route ahead. ${n}.`:`You are ${M?'inside the mapped area of a wildfire':'where a wildfire was reported'}. ${n}.`);
        if(g<=50){I.push([-1e9,1,`You are ${M?'inside a mapped wildfire':'where a wildfire was reported'}`,n]);continue}if(!o||o[0]-at>50||g<2e4){I.push([g-5e4,1,`Route ${M?'enters a mapped wildfire':'passes a reported wildfire'} in ${km(g)}`,n]);continue}}
      if(o){const g=o[0]-at,c=x.near-at;if(g<3e3)tell(K+'o'+Math.round(o[0]/1e3),`Wildfire near the route${g>50?' ahead':''}. ${n}.`);I.push([Math.max(0,g),0,x.near>=o[0]&&x.near<=o[1]&&x.d?`Wildfire ${km(x.d)} from the route${c>50?', closest in '+km(c):''}`:`Wildfire near the route${g>50?' in '+km(g):''}`,n])}}
    I.sort((a,b)=>a[0]-b[0]);const old=haz.stale(r.t)?`, data ${haz.old(r.t)}`:'',H=(r.heat?r.heat.L:[]).filter(q=>q[0]>at-300),low=l=>l.reduce((a,q)=>!a||q[1]<a[1]?q:a,null),h=H.length?low(H.filter(q=>q[0]<H[0][0]+5e3)):null,n=low(H.filter(q=>q[0]<at+3e3));let s=I.length?`<div class="nv${I[0][1]?' bad':''}">${I[0][2]}: ${E(I[0][3])}${I.length>1?`, and ${I.length-1} more`:''}${old}</div>`:'';
    /* Heat is said once in 10 km, and again for a spot much closer to the route. */
    if(n&&(nav.hotc!==nav.c||!(nav.hot>at-1e4&&nav.hot<=at)||n[1]<nav.hotd/2)){nav.hot=at;nav.hotc=nav.c;nav.hotd=n[1];if(S.buzz!==false)N.buzz();nav.say(`A satellite saw heat ${n[0]-at>50?'near the route ahead':'near here'}.`)}
    if(h){const g=h[0]-at;if(!I.length||g<1e4)s+=`<div class="nv">Satellite heat ${km(h[1])} from the route ${g>50?'in '+km(g):'here'}${s?'':old}</div>`}
    return s||(old?`<div class="nv">Fire${old}</div>`:'')},

  /* ---- air quality: a forecast for a place, kept so that the right hour can be read later with no signal ---- */
  async air(p){const la=p[1].toFixed(1),lo=p[0].toFixed(1),k=la+'_'+lo,all=await kv('sys/air')||{};let w=all[k];
    if(N.online()&&(!w||Date.now()-w.t>36e5))try{const j=await get(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${la}&longitude=${lo}&hourly=us_aqi&forecast_days=4&timeformat=unixtime`);if(!j.hourly||!j.hourly.time)throw Error('No forecast');w={t:Date.now(),h:{time:j.hourly.time,us_aqi:j.hourly.us_aqi}};
      const m=await kv('sys/air')||{};m[k]=w;for(const x of Object.keys(m).sort((a,b)=>m[b].t-m[a].t).slice(40))delete m[x];put('sys/air',m)}catch(e){}
    if(w)return{...w,far:0};
    /* The forecast is worked out for squares of about 45 km, so a neighbour within 30 km is as good. */
    let b=null;for(const x in all){const[y,z]=x.split('_').map(Number),d=C.hav(p,[z,y]);if(d<3e4&&(!b||d<b.far))b={...all[x],far:d}}return b},
  bar(v,head,note,mute){const q=Fires.aqi(v);return`<div class="aq"><i style="background:${q.c}"></i><div><b>${head}: ${q.n}, ${Math.round(v)}</b><small>${mute&&v<=100?'':q.say+' '}${note}</small></div></div>`},
  /* For the Weather screen. */
  async airHere(p){const x=$('#aq');if(!x)return;const w=await haz.air(p);if(!x.isConnected)return;const v=w&&Fires.airAt(w.h,Date.now());if(v==null){x.innerHTML=`<h3>Air quality</h3><p class="dim">${N.online()?'The air quality server didn\'t answer.':w?'The saved air quality forecast has run out.':'No air quality forecast saved for this spot.'}</p>`;return}
    const D=new Map;w.h.time.forEach((s,i)=>{const a=w.h.us_aqi[i];if(a==null||s*1e3<Date.now()-36e5)return;const k=new Date(s*1e3).toDateString();D.set(k,Math.max(D.get(k)||0,a))});
    x.innerHTML='<h3>Air quality</h3>'+haz.bar(v,'Now','US index. A forecast made by computer, from '+haz.ago(w.t)+(w.far>1e3?`, for a spot ${km(w.far)} away`:'')+'.')+`<table class="wx">${[...D].map(([k,a])=>`<tr><td>${new Date(k).toLocaleDateString(undefined,{weekday:'short',day:'numeric'})}</td><td>Up to ${Math.round(a)}</td><td>${Fires.aqi(a).n}</td></tr>`).join('')}</table><p class="dim">It can miss smoke close to a fire. Air quality by Open-Meteo.com, from CAMS, the Copernicus Atmosphere Monitoring Service</p>`},
  /* The worst of the start, middle and end of a route. r is what the route passes: with a fire or smoke on it, a good forecast is no reason to relax. */
  async airAlong(c,r){const L=C.length(c),P=[...new Map(Fires.walk(c,Math.max(1,L/2)).map(p=>[p[0].toFixed(1)+p[1].toFixed(1),p])).values()],x=$('#hza');if(!x||haz.c!==c)return;let b=null,n=0;for(const p of P){const w=await haz.air(p),v=w&&Fires.airAt(w.h,Date.now());if(!x.isConnected||haz.c!==c)return;if(v==null)continue;n++;if(!b||v>b.v)b={v,t:w.t}}
    if(b)x.innerHTML=haz.bar(b.v,'Air along the way now',`US index, forecast from ${haz.ago(b.t)}${P.length>1?`, the worst of ${n===P.length?n:n+' of '+P.length} spots checked`:''}. It can miss smoke close to a fire.`,r.fires.length||r.heat||r.smoke)}};
