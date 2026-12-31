'use strict';
/* Avalanche forecasts from the official services. DATA.md lists the terms of each. Avy turns each service's answer into the same shape and works out which rating counts right now; it runs under node for tests. `avy` is the map layer and the screen.
   A zone is {id,n name,who,url,at issued,to runs out,tz,r ratings,tx texts,g outlines}. A rating is {v 1 to 5, or 0 for none given, w words, p part of the mountain, d day}. With no day it counts for as long as the zone does.
   Ratings are shown as published, never averaged or worked out from anything else, and lose their colour the moment they run out: avalanche.org asks for exactly that, and an old rating is dangerous. */
const Avy=(()=>{
  const LV=[['No rating','#888888'],['Low','#55b64f'],['Moderate','#f4e500'],['Considerable','#ff9933'],['High','#e32321'],['Extreme','#000000']],H=36e5;
  const text=h=>String(h==null?'':h).replace(/<\s*(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<[^>]*>/g,'').replace(/&nbsp;|\u00a0/g,' ').replace(/&#(\d+);/g,(_,n)=>n<65536?String.fromCharCode(n):'').replace(/&(lt|gt|quot|amp);/g,(_,k)=>({lt:'<',gt:'>',quot:'"',amp:'&'})[k]).replace(/[ \t]+/g,' ').replace(/ ?\n ?/g,'\n').replace(/\n{2,}/g,'\n').trim();
  const link=u=>{try{const l=new URL(String(u).trim().replace(/^http:/,'https:'));return l.protocol==='https:'?l.href:''}catch(e){return''}};
  const cap=s=>s?s[0].toUpperCase()+s.slice(1):'',words=s=>cap(String(s).replace(/_/g,' '));
  /* Outlines as a list of polygons, to about 10 m. */
  const polys=g=>!g?[]:(g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]).map(p=>p.map(r=>{const o=[];for(const c of r){const a=[+c[0].toFixed(4),+c[1].toFixed(4)],l=o[o.length-1];if(!l||l[0]!==a[0]||l[1]!==a[1])o.push(a)}return o}).filter(r=>r.length>3)).filter(p=>p.length);
  const CAAML={low:1,moderate:2,considerable:3,high:4,very_high:5},ASPECTS=['N','NE','E','SE','S','SW','W','NW'];
  const aspects=l=>{const a=ASPECTS.filter(x=>(l||[]).includes(x));return a.length===8?'all directions':a.join(', ')};
  const height=e=>{if(!e)return'';const f=v=>/^\d+$/.test(v)?{m:+v}:v==='treeline'?'the treeline':String(v),o=[];if(e.lowerBound)o.push(['Above',f(e.lowerBound)]);if(e.upperBound)o.push(['Below',f(e.upperBound)]);return o};
  const when=p=>p==='earlier'?'Earlier in the day':p==='later'?'Later in the day':'';
  const day=(t,tz)=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(t)}catch(e){return new Date(t).toISOString().slice(0,10)}};

  /* Norway's times come without a zone, and its season runs into summer time. */
  const oslo=t=>{const g=Date.parse(t+'Z'),h=+new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Oslo',hour:'2-digit',hourCycle:'h23'}).format(g);return g-(h-new Date(g).getUTCHours()+24)%24*H};

  const read={
    /* Avalanche Canada, with Parks Canada, Kananaskis and Avalanche Québec. */
    ca([areas,list]){const G=new Map(areas.features.map(f=>[f.id,f.geometry])),V={low:1,moderate:2,considerable:3,high:4,extreme:5};return list.filter(x=>x.report&&x.area).map(x=>{const r=x.report,tz=r.timezone||'America/Vancouver';return{id:x.area.id.slice(0,16),n:text(r.title),who:r.forecaster||'Avalanche Canada',url:link(x.url),at:Date.parse(r.dateIssued),to:Date.parse(r.validUntil),tz,
      r:(r.dangerRatings||[]).flatMap(d=>['alp','tln','btl'].filter(k=>d.ratings[k]).map(k=>{const q=d.ratings[k];return{v:V[q.rating.value]||0,w:V[q.rating.value]?'':q.rating.display,p:q.display,d:day(Date.parse(d.date.value),tz)}})),
      tx:{hi:text([r.message,r.highlights].filter(Boolean).join('\n')),adv:(r.terrainAndTravelAdvice||[]).map(text).filter(Boolean),conf:r.confidence&&r.confidence.rating?r.confidence.rating.display:'',
        prob:(r.problems||[]).map(p=>{const d=p.data||{},a=(d.aspects||[]).map(q=>String(q.value).toUpperCase());return{n:p.type.display,at:(d.elevations||[]).map(e=>e.display).join(', '),as:aspects(a),ch:d.likelihood?words(String(d.likelihood.display).replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().replace('_',' to ')):'',sz:d.expectedSize?[...new Set([d.expectedSize.min,d.expectedSize.max].filter(Boolean).map(Number))].join(' to '):'',tx:text(p.comment)}})},g:polys(G.get(x.area.id))}})},
    /* avalanche.org gives one rating for each zone and a line of advice. Its times are UTC. */
    us([j],now){return j.features.map(f=>{const p=f.properties,v=p.danger_level>0&&p.danger_level<6?p.danger_level:0,T=t=>t?Date.parse(t+(/Z|[+-]\d\d:?\d\d$/.test(t)?'':'Z')):null;return{id:'us'+f.id,n:text(p.name),who:p.center,url:link(p.link)||link(p.center_link),at:T(p.start_date),to:T(p.end_date)||now+24*H,tz:p.timezone,off:!!p.off_season,warn:!!(p.warning&&p.warning.product),r:p.off_season?[]:[{v,w:v?'':'Information only, no rating'}],tx:{adv:v&&p.travel_advice?[text(p.travel_advice)]:[]},g:polys(f.geometry)}})},
    /* Norway: a rating and a sentence for today and the next two days. "Regions B" only get a forecast on dangerous days. */
    no([list],now,geo){return list.map(z=>{const l=z.AvalancheWarningList||[],T=oslo,R=geo[0].find(g=>g.Id===z.Id),n=l.length;return{id:'no'+z.Id,n:z.Name,who:'Varsom, the Norwegian Avalanche Warning Service (NVE)',url:link('https://www.varsom.no/en/snow/forecast/warning/'+encodeURIComponent(z.Name)+'/'),at:n?T(l[0].PublishTime):null,to:n?T(l[Math.min(1,n-1)].ValidTo):now,tz:'Europe/Oslo',eu:1,none:!l.some(w=>+w.DangerLevel>0),
      r:l.map(w=>({v:+w.DangerLevel||0,w:'',p:'',d:w.ValidFrom.slice(0,10),tx:+w.DangerLevel?text(w.MainText):''})),tx:{},g:R?R.Polygon.map(s=>[s.trim().split(/\s+/).map(q=>{const[a,b]=q.split(',');return[+(+b).toFixed(4),+(+a).toFixed(4)]})]):[]}})},
    /* Switzerland, on the European CAAML format with the outlines included. */
    ch([j]){return j.features.flatMap(f=>{const p=f.properties;return caaml(p,p.regions||[],()=>f.geometry,()=>'WSL Institute for Snow and Avalanche Research SLF',()=>'https://www.slf.ch/en/avalanche-bulletin-and-snow-situation/')})},
    /* Tyrol, South Tyrol, Trentino and Carinthia, on the same format with the outlines in separate files. */
    eu([j],now,geo){const G=new Map(geo.flatMap(g=>g.features).map(f=>[f.properties.id,f.geometry])),W={'AT-07':'Avalanche Warning Service of the Province of Tyrol','IT-32-BZ':'Avalanche Warning Service of the Autonomous Province of Bolzano','IT-32-TN':'Avalanche Warning Service of the Autonomous Province of Trento','AT-02':'Avalanche Warning Service Carinthia'},w=id=>W[Object.keys(W).find(k=>id.startsWith(k))];
      return j.bulletins.flatMap(b=>caaml(b,(b.regions||[]).filter(r=>w(r.regionID)),id=>G.get(id),w,id=>'https://avalanche.report/bulletin/latest?region='+encodeURIComponent(id)))}};
  const caaml=(b,regions,geo,who,url)=>{const v=b.validTime||{},a=b.avalancheActivity||{},rate=(b.dangerRatings||[]).filter(r=>CAAML[r.mainValue]);return regions.map(r=>({id:r.regionID,n:text(r.name)||r.regionID,who:who(r.regionID),url:url(r.regionID),at:Date.parse(b.publicationTime||v.startTime)||null,from:Date.parse(v.startTime)||null,to:Date.parse(v.endTime)||0,tz:'Europe/Zurich',eu:1,none:!rate.length,
    r:rate.map(q=>{const s=(((q.customData||{}).CH||{}).subdivision);return{v:CAAML[q.mainValue],w:'',s:s==='plus'?'+':s==='minus'?'−':s==='neutral'?'=':'',p:height(q.elevation),t:when(q.validTimePeriod)}}),
    tx:{hi:text([a.highlights,a.comment].filter(Boolean).join('\n')),adv:[],prob:(b.avalancheProblems||[]).map(p=>({n:words(p.problemType),at:height(p.elevation),as:aspects(p.aspects),t:when(p.validTimePeriod),ch:p.frequency?words(p.frequency)+' places':'',sz:p.avalancheSize||'',tx:text(p.comment)}))},g:polys(geo(r.regionID))}))};

  /* What a zone says at this moment. st is 'lv' with a rating v from 1 to 5, 'info' when the service gives no rating, 'none' when it has nothing for this zone, and 'old' once the forecast has run out. l holds the ratings behind it. */
  /* A forecast from the future means this phone's clock is behind, so there is no telling what has run out. */
  const now=(z,t)=>{if(!z.off&&!z.none&&Math.max(z.at||0,z.got||0)>t+H)return{st:'old',v:0,l:[],clock:1};if(z.off||z.none)return{st:z.to&&t>z.to&&!z.off?'old':'none',v:0,l:[]};if(!z.r.length)return{st:'none',v:0,l:[]};if(!(z.to>t))return{st:'old',v:0,l:[]};
    let l=z.r,d='';if(l[0].d){const today=day(t,z.tz),days=[...new Set(l.map(r=>r.d))].sort();d=days.find(x=>x>=today)||'';l=l.filter(r=>r.d===d);if(!d)return z.r.some(r=>r.v)?{st:'old',v:0,l:[]}:{st:'info',v:0,l:z.r.slice(-1),d}}
    const v=Math.max(...l.map(r=>r.v));return{st:v?'lv':'info',v,l,d}};
  const name=(v,eu)=>v===5&&eu?'Very high':LV[v][0];
  const inside=(g,p)=>g.some(q=>{let c=false;for(const r of q)for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>p[1])!==(r[j][1]>p[1])&&p[0]<(r[j][0]-r[i][0])*(p[1]-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c});
  return{LV,read,now,name,inside,text,link,day}})();
if(typeof module!=='undefined')module.exports=Avy;

const avy={z:{},st:{},bad:{},
  /* b: roughly where a service covers, so that only the ones near the map are asked. geo: outlines that hardly ever change, kept a month. To drop a service, delete its line. */
  SRC:{ca:{n:'Canada',b:[-141,41.6,-52,70],u:['https://api.avalanche.ca/forecasts/en/areas','https://api.avalanche.ca/forecasts/en/products']},
    us:{n:'US',b:[-170,31,-66,72],u:['https://api.avalanche.org/v2/public/products/map-layer']},
    no:{n:'Norway',b:[4,57.5,33,81],u:['https://api01.nve.no/hydrology/forecast/avalanche/v6.3.0/api/RegionSummary/Simple/2/'],geo:['https://api01.nve.no/hydrology/forecast/avalanche/v6.3.0/api/Region']},
    ch:{n:'Switzerland',b:[5.8,45.7,10.6,47.9],u:['https://aws.slf.ch/api/bulletin/caaml/en/geojson']},
    eu:{n:'Tyrol, South Tyrol and Trentino',b:[10,45.6,13,47.8],u:['https://avalanche.report/bulletins/latest/EUREGIO_en_CAAMLv6.json'],geo:['AT-07','IT-32-BZ','IT-32-TN'].map(k=>`https://regions.avalanches.org/micro-regions/latest/${k}_micro-regions.geojson.json`)},
    kt:{n:'Carinthia',b:[12.6,46.3,15.1,47.2],read:'eu',u:['https://avalanche.report/bulletins/latest/AT-02_en_CAAMLv6.json'],geo:['https://regions.avalanches.org/micro-regions/latest/AT-02_micro-regions.geojson.json']}},
  FRESH:18e5,
  near(){const b=map.getBounds();return Object.keys(avy.SRC).filter(k=>{const a=avy.SRC[k].b;return b.getEast()>a[0]&&b.getWest()<a[2]&&b.getNorth()>a[1]&&b.getSouth()<a[3]})},
  /* The last copy stays on the phone. It is shown with its age, and its colours go when it runs out. */
  async load(k){const s=avy.SRC[k],key='wx/avy/'+k;if(avy.st[k])return;avy.st[k]='busy';let o=avy.z[k]||await kv(key),bad='';if(o)avy.z[k]=o;
    if(N.online()&&(!o||!(Math.abs(Date.now()-o.t)<avy.FRESH)))try{avy.draw();const[d,geo]=await Promise.all([Promise.all(s.u.map(get)),avy.geo(k,s)]),z=Avy.read[s.read||k](d,Date.now(),geo).filter(q=>q.g.length);if(!z.length)throw Error('empty');for(const q of z)q.got=Date.now();o=avy.z[k]={t:Date.now(),z};put(key,o)}catch(e){bad='bad';avy.bad[k]=Date.now()}
    avy.st[k]='';if(o)o.bad=bad;avy.draw()},
  async geo(k,s){if(!s.geo)return[];const key='wx/avyg/'+k,o=await kv(key);if(o&&Date.now()-o.t<30*864e5)return o.g;try{const g=await Promise.all(s.geo.map(get));put(key,{t:Date.now(),g});return g}catch(e){if(o)return o.g;throw e}},
  /* Called when the switch goes on, when the map stops moving, on coming back to the app, and every minute while it is on, so that ratings go when they run out. */
  sync(moved){if(!S.avy||!map)return;if(!avy.tm)avy.tm=setInterval(()=>{if(S.avy)return avy.sync();clearInterval(avy.tm);avy.tm=0},6e4); // moving the map must not put this off, or old colours would stay on a long drive
   
    for(const k of avy.near()){const o=avy.z[k];if(!(Date.now()-avy.bad[k]<6e4)&&(!o||N.online()&&!(Math.abs(Date.now()-o.t)<avy.FRESH)))avy.load(k)}if(moved){avy.say();credit()}else avy.draw()},
  all:()=>Object.values(avy.z).flatMap(o=>o.z),
  draw(){if(!map)return;const t=Date.now();src('avy',S.avy?avy.all().map(z=>{const n=Avy.now(z,t);return{type:'Feature',properties:{s:n.st,v:n.v,c:Avy.LV[n.v][1]},geometry:{type:'MultiPolygon',coordinates:z.g}}}):[]);avy.say();avy.still()},
  /* A forecast that is open, or the row in an open place, changes when its rating does. */
  key:(z,n=avy.now(z))=>[z.id,z.at,n.st,n.v,n.d,n.clock].join(),
  still(){const c=avy.cur,r=$('#sb [data-d=av]');if(sheet.id==='avy'&&c){const z=avy.all().find(z=>z.id===c.z.id)||c.z;if(avy.key(z)!==c.k)avy.show(z,c.back)}else if(r&&avy.p)r.outerHTML=avy.row(avy.p)},
  at:p=>S.avy?avy.all().find(z=>Avy.inside(z.g,p)):null,
  age(t){const m=Math.max(0,Math.round((Date.now()-t)/6e4));return m<2?'just now':m<60?m+' minutes ago':m<2880?Math.round(m/60)+(m<90?' hour ago':' hours ago'):Math.round(m/1440)+' days ago'},
  time:t=>new Date(t).toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}),
  dayName:d=>new Date(d+'T12:00').toLocaleDateString(undefined,{weekday:'long'}),
  part:p=>Array.isArray(p)?p.map(([a,v],i)=>(i?a.toLowerCase():a)+' '+(v.m?hgt(v.m):v)).join(', '):p||'',
  /* The line under the switch: how old the copy is, or why there is nothing. */
  say(){const e=$('#avs');if(!e)return;if(!S.avy){e.textContent='';return}const k=avy.near(),has=k.filter(x=>avy.z[x]);
    e.textContent=!k.length?'No forecasts for this part of the world.':k.some(x=>avy.st[x])&&!has.length?'Loading':!has.length?(N.online()?'The forecast service isn\'t answering. Bushline will try again.':'No signal, and no forecast saved for here yet.'):`Loaded ${avy.age(Math.min(...has.map(x=>avy.z[x].t)))}${has.some(x=>avy.z[x].bad)?'. The service isn\'t answering now':N.online()?'':'. No signal for a newer one'}. Tap a zone to read it.`},
  html:()=>`<div id="avk" ${S.avy?'':'hidden'}><div class="key" style="padding:10px 0">${[1,2,3,4,5].map(v=>`<span><i style="background:${Avy.LV[v][1]}${v===5?';box-shadow:0 0 0 2px #e32321':''}"></i>${v} ${Avy.LV[v][0]}</span>`).join('')}<span><i style="background:#888;box-shadow:0 0 0 2px #4d7fe0"></i>No rating given</span><span><i style="background:none;border:2px dashed #aaa"></i>Out of date</span><b id="avs" style="width:100%"></b></div></div>`,
  toggle(){const k=$('#avk');if(k)k.hidden=!S.avy;avy.draw();avy.sync();credit()},
  now(z){const n=Avy.now(z,Date.now()),early=z.from&&z.from>Date.now();return{...n,t:n.st==='lv'?`${n.v} ${Avy.name(n.v,z.eu)}`:n.st==='old'?'Out of date':n.st==='info'?n.l.map(r=>r.w).find(Boolean)||'No rating given':'No forecast here now',d:n.d?avy.dayName(n.d):early?'From '+avy.time(z.from):''}},
  sw:n=>`<i class="sw" style="background:${n.st==='lv'||n.st==='info'?Avy.LV[n.v][1]:'none'};${n.v===5?'box-shadow:0 0 0 2px #e32321':n.st==='lv'?'':'border:2px dashed #aaa'}"></i>`,
  /* A row in the sheet of a tapped place. */
  row(p){const z=avy.at(p);avy.p=p;if(!z)return'';const n=avy.now(z);return`<button class="li" data-d="av">${avy.sw(n)}<div>Avalanche danger: ${E(n.t)}<small>${E([n.d,z.n].filter(Boolean).join(' · '))}</small></div>›</button>`},
  show(z,back){const n=avy.now(z),x=z.tx||{},br=s=>E(s).replace(/\n/g,'<br>'),old=n.st==='old',days=[...new Set(z.r.map(r=>r.d).filter(Boolean))],off=n.st==='none';avy.cur={z,back,k:avy.key(z,n)};
    const cell=r=>`<td><i class="sw" style="background:${Avy.LV[r.v][1]};${r.v===5?'box-shadow:0 0 0 2px #e32321':''}"></i>${r.v?`${r.v}${r.s||''} ${E(Avy.name(r.v,z.eu))}`:E(r.w||'No rating')}</td>`;
    const table=off?'':days.length?days.map(d=>`<h3>${E(avy.dayName(d))}</h3><table>${z.r.filter(r=>r.d===d).map(r=>`<tr>${r.p?`<td>${E(r.p)}</td>`:''}${cell(r)}</tr>${r.tx?`<tr><td colspan="2">${br(r.tx)}</td></tr>`:''}`).join('')}</table>`).join(''):z.eu||z.r.length>1?`<table>${z.r.map(r=>`<tr><td>${E([avy.part(r.p)||'All heights',r.t].filter(Boolean).join('. '))}</td>${cell(r)}</tr>`).join('')}</table>`:'';
    const b=open('avy',z.n,(n.clock?'<div class="warn"><b>This phone\'s clock looks wrong,</b> so Bushline can\'t tell if this forecast is still good. Don\'t go by it. Set the right date and time, or open the full forecast.</div>':old?`<div class="warn"><b>This forecast is out of date.</b> It ran out ${E(avy.time(z.to))}. Don't go by it. Get the current one before you go.</div>`:'')+(z.warn&&!old?'<div class="warn"><b>An avalanche warning or watch is out for this zone.</b> Open the full forecast.</div>':'')+
      (old?'':`<div class="avh">${avy.sw(n)}<div><b>${E(n.t)}</b><small>${E(n.d||'Avalanche danger')}</small></div></div>`)+`<p class="dim">${E(z.who)}${z.at?'. Issued '+E(avy.time(z.at)):''}${!old&&!off&&z.at?', good until '+E(avy.time(z.to)):''}.</p>`+
      (z.url?`<a class="btn a" href="${E(z.url)}">Open the full forecast</a>`:'')+(old?'<h3>What it said</h3>':'')+table+(x.hi?`<h3>In short</h3><p>${br(x.hi)}</p>`:'')+((x.adv||[]).length?`<h3>Advice</h3>${x.adv.map(a=>`<p>${br(a)}</p>`).join('')}`:'')+
      ((x.prob||[]).length?'<h3>Avalanche problems</h3>'+x.prob.map(q=>`<p><b>${E(q.n)}</b>${[q.t,avy.part(q.at),q.as&&'Facing '+q.as,q.ch,q.sz&&'Size '+q.sz].filter(Boolean).map(v=>`<br><span class="dim">${E(v)}</span>`).join('')}${q.tx?'<br>'+br(q.tx):''}</p>`).join(''):'')+(x.conf?`<p class="dim">Forecaster's confidence: ${E(x.conf)}</p>`:'')+
      '<div class="warn">A rating covers a whole region. It can\'t tell you if one slope is safe. Part of the forecast is left out here, so read the full one, and carry the gear and training to go into avalanche terrain.</div>'+(back?'<button class="btn" data-d="back">Back</button>':''));
    b.onclick=e=>{if(e.target.dataset.d==='back')back()}},
  credit:()=>S.avy?' · Avalanche forecasts: '+[...new Set(avy.near().map(k=>({ca:'Avalanche Canada',us:'avalanche.org',no:'Varsom/NVE',ch:'SLF',eu:'avalanche.report',kt:'avalanche.report'})[k]))].join(', '):''};
