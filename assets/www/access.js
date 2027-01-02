/* Open or closed: what the trail card, the route sheet and the guidance say about it, and finding a new way on the phone after a missed turn.
   The decisions themselves are in rules.js. Loaded before app.js, whose names are only used once something is called. */
'use strict';
const acc={MO:{car:'ordinary cars',truck:'4x4s',atv:'ATVs',moto:'dirt bikes',hike:'walking'},IC:{open:'✓',closed:'✕',no:'✕',unk:'?'},
  key:d=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(),
  /* The day a route is planned for: today unless the person picked another one. */
  day(){const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(route.day||'');return m?new Date(+m[1],m[2]-1,+m[3],12):new Date()},
  now:()=>acc.key(acc.day())===acc.key(new Date()),
  on:d=>acc.key(d)===acc.key(new Date())?'today':'on '+d.toLocaleDateString(undefined,{month:'short',day:'numeric'}),
  dm:d=>d.toLocaleDateString(undefined,{month:'long',day:'numeric'}),
  st:(g,mode=S.mode,d=new Date())=>reps.shut(g)?{s:'closed',opens:null,why:'You reported it closed.'}:Rules.status(g,mode,d),
  /* Drawn as closed: shut by date or outright, or private. A trail that is only meant for another vehicle keeps its own look. */
  mark:g=>{const s=acc.st(g);return s.s==='closed'||s.s==='no'&&/private|permission|motor vehicles/i.test(s.why)?1:0},
  head(s,mode,d){const v=acc.MO[mode],on=acc.on(d);return s.s==='open'?`Open ${on} for ${v}${s.until?', until '+acc.dm(s.until):''}`:s.s==='closed'?`Closed ${s.opens?on+` for ${v}. Opens ${acc.dm(s.opens)}`:''}`.trim():s.s==='no'?s.soft?`Not listed for ${v}`:`Not open to ${v}`:`Not known if it's open ${on}`},
  badge:(s,mode,d,src='')=>`<div class="st ${s.s}"><i aria-hidden="true">${acc.IC[s.s]}</i><div><b>${E(acc.head(s,mode,d))}</b>${s.why?`<small>${E(s.why)}</small>`:''}${src?`<small>${src}</small>`:''}</div></div>`,
  both:(f,src)=>acc.badge(f(new Date()),S.mode,new Date(),src)+(acc.now()?'':acc.badge(f(acc.day()),S.mode,acc.day())),
  NOTE:'<p class="dim">Season dates only. Fire, storm and emergency closures aren\'t in this data.</p>',
  gov:o=>acc.both(x=>acc.st(o,S.mode,x))+(Rules.dated(o)?acc.NOTE:''),
  uses(o){const d=new Date(),w=m=>{const s=acc.st(o,m,d);return s.s==='open'?'Open today':s.s==='closed'?'Closed'+(s.opens?' today':''):s.s==='no'?'Not allowed or not listed':'Not known'};
    return rows({'4x4':w('truck'),'Daily driver':w('car'),ATV:w('atv'),'Dirt bike':w('moto'),'On foot':w('hike')})},
  /* Said of a trail that nothing forbids, but that the map doesn't show as good enough for an ordinary car. */
  UNFIT:{s:'no',soft:1,why:'The map doesn\'t show it as fit for an ordinary car.'},unfit:(w,mode=S.mode)=>mode==='car'&&!w.who&&C.tagAccess(w.t,mode)!=='no'&&!C.can(w.t,mode),
  /* An OpenStreetMap trail has no dates of its own, but often runs along a government line that does. */
  osm(o,gs){const L=C.length(C.lineCoords(o.g)),pick=d=>{const l=Rules.beside(o,gs,S.mode,d,reps.shut);return l.find(x=>x.st.s==='closed'||x.st.s==='no')||l[0]},hit=pick(new Date());
    if(reps.shut(o))return'';if(acc.unfit(o)&&(!hit||hit.st.s==='unk'))return acc.badge(acc.UNFIT,S.mode,new Date());if(hit)return acc.both(d=>pick(d).st,`From the ${E(hit.g.who)}${hit.len<.8*L?`, for ${km(hit.len)} of this ${km(L)}`:''}`)+(Rules.dated(hit.g)?acc.NOTE:'');
    const no=C.tagAccess(o.t,S.mode)==='no';return acc.badge(no?{s:'no',why:'OpenStreetMap marks it as private or no access.'}:{s:'unk',why:!C.can(o.t,S.mode)?`OpenStreetMap doesn't list it for ${acc.MO[S.mode]}.`:o.t.seasonal&&o.t.seasonal!=='no'?'It is marked seasonal, but OpenStreetMap gives no dates.':'OpenStreetMap gives no dates.'},S.mode,new Date())},

  /* ---- planning ---- */
  sum(l){const o={open:0,none:0,rule:0,lim:0,why:new Set};for(const x of l){if(!x.w)continue;const s=x.w.st,off=C.kind(x.w.t)!=='road';if(s&&s.lim){o.lim+=x.len;o.why.add((x.w.gov&&x.w.gov.n?x.w.gov.n+': ':'')+s.why)}else if(s&&s.s==='open')o.open+=x.len;else if(off||s){o.none+=x.len;if(!C.tagAccess(x.w.t,S.mode)&&!(s&&/^Allowed/.test(s.why)))o.rule+=x.len}}return o},
  trip(l,notes){const q=acc.sum(l),d=acc.day(),w=[...q.why];return[...new Set(notes)].map(n=>`<div class="warn">${E(n)}</div>`).join('')+(q.lim>30?`<div class="warn">${km(q.lim)} has a restriction. ${E(w.slice(0,3).join(' '))}${w.length>3?` And ${w.length-3} more.`:''}</div>`:'')+
    (q.open+q.none>200?`<div class="stl"><span class="open"><i>✓</i>${km(q.open)} listed open ${acc.on(d)}</span><span class="unk"><i>?</i>${km(q.none)} not known</span></div>`:'')+(q.none>200?`<div class="warn">${km(q.none)} has no opening dates in the map data, so it could be closed.${q.rule>200?` ${km(q.rule)} of that doesn't say who may use it.`:''} Watch for signs and gates.</div>`:'')},
  date:()=>`<label class="t"><span>Trip date<small>Routes avoid what is listed closed that day</small></span><input type="date" id="tday" value="${E(route.day||acc.iso(new Date()))}"></label>`,
  iso:d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),
  named:b=>(b.n||'The trail there')+(b.s==='closed'?b.st&&b.st.opens?` is closed until ${acc.dm(b.st.opens)}`:' is listed as closed':` isn't ${b.rough?'mapped as fit for':'open to'} ${acc.MO[S.mode]}`)+'.',
  /* Why a planned step came out the way it did, in words. r is the route found, or null. */
  async explain(g,a,b,r){const out=[],near=(p,what)=>{const x=Rules.nearBlocked(g.blocked,p);return x?`${what} ${acc.named(x)} ${x.why}`:''};
    if(r){const c=C.join(r.legs);for(const[p,q,t]of[[a,c[0],'Your start is off the route.'],[b,c[c.length-1],'The route stops short.']]){const d=C.hav(p,q);if(d>60){const x=near(p,'');out.push(`${t} The nearest usable way is ${km(d)} from ${p===a?'your start':'the point you chose'}.${x}`)}}return out}
    const n=near(b,'')||near(a,'');if(n)return[n.trim()];
    if(g.blocked.some(x=>x.st&&x.st.opens)){const L=await route.graph(a,b,{late:1}),q=L&&L!=='far'&&C.route(L,a,b,S.pref);if(q){const s=new Map;for(const l of q.legs)if(l.w&&l.w.st&&l.w.st.s==='closed')s.set(l.w.gov.n||'an unnamed trail',l.w.st.opens);if(s.size)return[`The only mapped way is closed ${acc.on(acc.day())}: ${[...s].slice(0,3).map(([n,o])=>n+(o?` (opens ${acc.dm(o)})`:'')).join(', ')}.`]}}return[]},

  /* ---- a line that was drawn earlier, checked against today ---- */
  async vet(c,mode,day=new Date()){const ids=[...new Set(c.map(p=>Math.floor(p[0]*4)+'_'+Math.floor(p[1]*4)))].filter(i=>cells.have.has(i)).slice(0,60),w=[],g=[];for(const i of ids){const x=await cells.load(i);if(x){w.push(...x.w);g.push(...x.g)}}await sleep(10);
    const o=[];for(const x of Rules.vet(c,w,g,{mode,day,shut:reps.shut})){const p=o[o.length-1];if(p&&p.n===x.n&&p.s===x.s&&x.at-p.at-p.len<60)p.len=x.at+x.len-p.at;else o.push({...x})}return o},
  vetted:(v,mode)=>v.length?`<div class="warn">${km(v.reduce((a,x)=>a+x.len,0))} of this is listed as closed or not allowed for ${acc.MO[mode]} today: ${E([...new Set(v.map(x=>x.n||'unnamed'))].slice(0,4).join(', '))}.</div>`:'',

  /* ---- guidance ---- */
  /* Nearest point of a line to p, no earlier than a distance along it. */
  ahead(c,cum,p,from=0){let b={d:1/0,at:from,i:1,q:c[0]};for(let i=1;i<c.length;i++){if(cum[i]<from)continue;const n=C.nearest([c[i-1][0]*Q,c[i-1][1]*Q,c[i][0]*Q,c[i][1]*Q],p),at=cum[i-1]+C.hav(c[i-1],n.q);if(n.d<b.d-1&&at>=from-1)b={d:n.d,at,i,q:n.q}}return b},
  async check(){const c=nav.c;nav.shuts=[];if(nav.o.quiet)return;const v=await acc.vet(c,nav.o.mode||S.mode).catch(()=>[]);if(!nav.on||nav.c!==c)return;nav.shuts=v;if(v.length){nav.say('Careful. Part of this route is listed as closed, or not open to '+acc.MO[nav.o.mode||S.mode]+'.');}nav.at()},
  line(at){const x=(nav.shuts||[]).find(x=>x.at+x.len>at+20);if(!x)return nav.warn&&Date.now()-nav.newAt<9e4?`<div class="nv">${E(nav.warn)}</div>`:'';const d=x.at-at;if(d<400&&!nav.said['c'+x.at]){nav.said['c'+x.at]=1;if(S.buzz!==false)N.buzz();nav.say((x.s==='closed'?'Listed as closed ':'Not open to your vehicle ')+(d>50?'ahead':'here'))}
    return`<div class="nv bad">${x.s==='closed'?'Listed closed':'Not open to '+acc.MO[nav.o.mode||S.mode]} ${d>50?'in '+km(d):'here'}: ${E(x.n||'unnamed trail')}${nav.o.via?' <button id="na">Go around</button>':''}</div>`},
  /* A new way from here, worked out from the saved trails. First through the points still to come, else back onto the line further on. */
  async find(p,around){const o=nav.o,c=nav.c,cum=nav.cum,tot=cum[cum.length-1],last=nav.last||0,lim=60+Math.min(me.acc||0,40);let blocked=[];
    const step=async(a,b,s)=>{const g=await route.graph(a,b,{mode:o.mode||S.mode,day:new Date()});if(!g||g==='far')return null;blocked=blocked.concat(g.blocked);await sleep(10);const r=C.route(g,a,b,o.pref||S.pref,[s,60]);return r&&r.legs.length?r.legs:null};
    if(o.via&&o.via.length>1){let at=0;const pts=o.via.map((v,i)=>{if(!i)return{at:0,q:c[0]};if(i===o.via.length-1)return{at:tot,q:c[c.length-1]};const n=acc.ahead(c,cum,v,at);at=n.at;return n}).filter((v,i)=>i&&(v.at>last+30||i===o.via.length-1));
      let a=p,legs=[],ok=1;for(const v of pts){const l=await step(a,v.q,legs.length?60:lim);if(!l){ok=0;break}legs=legs.concat(l);a=v.q}if(ok)return{legs,via:[p,...pts.map(v=>v.q)],rest:[],tn:[]}}
    if(!around){const b=acc.ahead(c,cum,p,last),l=b.d<1/0&&await step(p,b.q,lim);if(l)return{legs:l,via:o.via&&[p,b.q,c[c.length-1]],rest:c.slice(b.i),tn:nav.tn.filter(t=>t.d>b.at).map(t=>({...t,d:t.d-b.at}))}}
    const x=Rules.nearBlocked(blocked,p);return{why:x?`You're on ${x.n||'a trail'}, ${x.s==='closed'?'listed as closed today':'not listed for '+acc.MO[o.mode||S.mode]}.`:''}},
  async again(around){if(!nav.on||nav.peer||nav.busy||!me.p||me.old||(!around&&!S.rr))return;const t=nav.tried,p=me.p.slice(),c=nav.c;/* Driving on past a new route asks for another. The wait doubles each time, so it doesn't talk without a break. */
    const tries=t&&Date.now()-t.t<12e4?t.n+1:0;if(!around&&t&&tries&&(Date.now()-t.t<4000*2**Math.min(tries,4)||C.hav(p,t.p)<40))return;nav.tried={t:Date.now(),p,n:tries};nav.busy=true;nav.msg='Looking for another way';let r=null;
    try{r=await acc.find(p,around)}catch(e){}finally{nav.busy=false}
    if(!nav.on||nav.c!==c||(!around&&!nav.off))return;
    if(!r||!r.legs){nav.msg=(r&&r.why?r.why+' ':'')+(around?'No open way around on your saved trails.':'No other way on your saved trails. Head back to the '+look.line()+'.');if(around)toast(nav.msg);else nav.say('No other way found. Head back to the route.');return nav.at()}
    const n=C.join(r.legs),len=C.length(n),q=acc.sum(r.legs);nav.c=n.concat(r.rest.filter((x,i)=>i||C.hav(x,n[n.length-1])>.5));nav.cum=C.cumul(nav.c);nav.tn=C.turns(r.legs).concat(r.tn.map(t=>({...t,d:t.d+len})));nav.last=0;nav.bad=0;nav.off=false;nav.said={};nav.msg='';nav.shuts=[];nav.haz=null;nav.newAt=Date.now();if(r.via)nav.o={...nav.o,via:r.via};nav.keep();route.draw();
    nav.warn='New route. '+(q.lim>30?km(q.lim)+' has a restriction. ':'')+(q.none>200?km(q.none)+' has no open or closed information.':'');
    let i=1;while(i<n.length-1&&nav.cum[i]<30)i++;const back=me.spd>1.5&&me.brg!=null&&Math.abs((C.bearing(n[0],n[i])-me.brg+540)%360-180)>120;
    nav.say('New route.'+(back?' Turn around when it is safe.':'')+(q.lim>30?' Part of it has a restriction.':q.none>200?' Part of it has no open or closed information.':''));nav.at();acc.check();haz.check()}};
