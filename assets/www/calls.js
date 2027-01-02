'use strict';
/* What is called out on a route besides the turns: closures, water crossings and steep parts ahead.
   Calls is plain maths and wording, so it runs under node for tests. `calls` reads the map a few kilometres ahead while a route is followed.
   Two rules. The map is incomplete, so nothing here ever says that the way is clear, and what couldn't be checked is said. And a call that comes too often is no longer heard, so neighbours share one sentence and each is said once. */
const Calls=((C,Geo,Facts)=>{const Q=C.Q,STEP=5,FORD=/^(yes|intermittent|seasonal|tidal)$/,STONES=/^stepping_stones$/,ONFOOT=/^(footway|path|bridleway|steps|cycleway)$/,BIG=/^(motorway|trunk)(_link)?$/;
  /* How steep counts, as a share: trails, ordinary roads, on foot. Roads are measured over a longer stretch, because next to a cut or a cliff the terrain is often not the road. */
  const LIMIT={trail:{min:.15,very:.25,win:100},road:{min:.12,very:.18,win:200},foot:{min:.3,very:.45,win:100}};
  /* The part of a line from a to b metres, as points every few metres: [x, y, metres from the start]. */
  function sample(c,cum,a,b,step=STEP){const o=[],end=Math.min(b,cum[cum.length-1]);let i=1;for(let d=Math.max(0,a);;d+=step){const m=Math.min(d,end);while(i<c.length-1&&cum[i]<m)i++;const l=cum[i]-cum[i-1],f=l?(m-cum[i-1])/l:0;o.push([c[i-1][0]+(c[i][0]-c[i-1][0])*f,c[i-1][1]+(c[i][1]-c[i-1][1])*f,m]);if(m>=end)break}return o}
  /* Each time the line comes within tol metres of something: [from, to, closest]. A line can pass the same ford twice. `along` is for ways: the line has to follow it, not just cross it. */
  function passes(P,g,tol,along){const b=Facts.box(g,tol),o=[];let r=null;const shut=()=>{if(r){const run=r.b-r.a,len=along?C.length(C.lineCoords(g)):0;if(!along||run>=.5*Math.min(len,30)-1e-6&&C.hav(r.p,r.q)>=.5*Math.min(len,run)-1e-6)o.push([r.a,r.b,r.at])}r=null};
    for(const[x,y,m]of P){let n=null;if(x*Q>=b[0]&&x*Q<=b[2]&&y*Q>=b[1]&&y*Q<=b[3]){n=g.length>2?C.nearest(g,[x,y]):{d:C.hav([g[0]/Q,g[1]/Q],[x,y]),q:[g[0]/Q,g[1]/Q]};if(n.d>tol)n=null}
      if(n){if(r&&m-r.b>30)shut();if(!r)r={a:m,b:m,at:m,d:n.d,p:n.q,q:n.q};r.b=m;r.q=n.q;if(n.d<r.d){r.d=n.d;r.at=m}}}
    shut();return o}
  /* Water crossings along P. ws: ways, pt: points of the map. A ford beside a bridge that the line uses is not on the way. over: the bridges, and big: motorways, both as [from, to]. */
  function water(P,ws,pt,foot){const over=[],big=[],F=[],use=v=>FORD.test(v||'')||foot&&STONES.test(v||'');
    for(const w of ws){const t=w.t,br=Facts.OVER(t),f=use(t.ford)&&(foot||!ONFOOT.test(t.highway)||t.atv||t.motor_vehicle||t.motorcycle||t.ohv),h=BIG.test(t.highway||'');if(!br&&!f&&!h)continue;for(const[a,b,at]of passes(P,w.g,12,1)){if(br)over.push([a,b]);if(h)big.push([a,b]);if(f&&!br)F.push({k:'ford',at:a,end:b})}}
    for(const p of pt)for(const[,,at]of passes(P,[p.x,p.y],15))if(!over.some(o=>at>=o[0]-10&&at<=o[1]+10))F.push({k:'ford',at,end:at});
    F.sort((a,b)=>a.at-b.at);return{over,big,fords:F.filter((f,i)=>{const p=F.slice(0,i).reverse().find(x=>!x.twin);return!(f.twin=!!p&&f.at-Math.max(p.end,p.at)<40)}).map(({twin,...f})=>f)}}
  /* Steep parts from heights e, one every step metres, the first at `from`. px: metres to a terrain pixel. Nothing is called steep where the heights can't be the road's: a jump off a cliff edge and back, a bridge, a motorway. */
  function steep(e,step,from,px,kind,{over=[],big=[]}={}){const L=LIMIT[kind],rel=l=>l.map(([a,b])=>[a-from,b-from]).filter(x=>x[1]>0&&x[0]<e.length*step);e=Facts.bridge(e.slice(),step,rel(over).map(([a,b])=>[Math.max(0,a-30),b+30]));Facts.jumps(e,step);
    const k=Math.max(1,Math.ceil(Math.max(L.win,3.5*px)/step-1e-6)),o=[];for(let i=0;i+k<e.length;i++){const g=(e[i+k]-e[i])/(k*step);if(Math.abs(g)<L.min)continue;const a=from+i*step,b=a+k*step;if(big.some(x=>a<x[1]&&b>x[0])||kind==='road'&&Math.abs(g)>.35)continue;
      const p=o[o.length-1];if(p&&p.up===g>0&&a<=p.end+30){p.end=b;p.g=Math.max(p.g,Math.abs(g))}else o.push({k:'steep',at:a,end:b,up:g>0,g:Math.abs(g)})}
    for(const s of o)s.very=s.g>=L.very;return o}

  /* ---- when ---- */
  const mid=(v,a,b)=>Math.max(a,Math.min(b,v));
  /* How far ahead something is said, in metres, by speed in m/s. Closures come early, to leave room for another way, and once more right before. */
  const lead=(v,foot)=>foot?{one:mid(v*45,60,150),far:300,near:60}:{one:mid(v*25,150,1000),far:mid(v*60,800,2500),near:mid(v*15,100,500)};
  const GAP={shut:500,ford:500,steep:1000},SPAN={shut:5000,ford:1500,steep:5000};
  /* The one that is due and what follows it closely enough to go in the same sentence. L is in order. Something worse than the first is left for a call of its own. */
  function group(L,x){const o=[x];let end=x.end;for(const y of L){if(y===x||y.k!==x.k||y.at<x.at||y.said)continue;if(y.at-end>GAP[x.k]||y.at-x.at>SPAN[x.k]||y.very&&!x.very&&y.at-x.at>300||x.k==='shut'&&y.s!==x.s)break;o.push(y);end=Math.max(end,y.end)}return o}
  const name=x=>x.k==='ford'?'water crossing':`${x.very?'very steep':'steep'} ${x.up?'uphill':'downhill'}`,cap=s=>s[0].toUpperCase()+s.slice(1);
  /* The sentence. G: a group, d: metres to its first, say: a distance in words, who: who a closure is for, then: something of another kind right behind it. */
  function words(G,d,say,who='your vehicle',then=null){const x=G[0],near=d<60,last=G[G.length-1],span=last.end-x.at;
    if(x.k==='shut')return`${d<1?'You are where':near?'Just ahead,':`In ${say(d)},`} this route is ${x.s==='closed'?'listed as closed':'not open to '+who}.`;
    const at=near?'just ahead':'in '+say(d);let s;
    if(x.k==='ford')s=G.length>1?`${G.length} water crossings in the next ${say(d+span)}, the first ${at}`:`Water crossing ${at}`;
    else{const one=G.every(y=>y.up===x.up)&&G.every((y,i)=>!i||y.at-G[i-1].end<150);s=`${cap(name(x))} ${at}${one?span>=500?`, for ${say(span)}`:'':`, then more steep parts over the next ${say(span)}`}`}
    return s+'.'+(then?` Also ${then.k==='ford'?'a ':''}${name(then)}.`:'')}
  /* Picks what to say now and marks it said. L: everything ahead, in order; at: metres along the route; v: speed; turn: the next turn, in metres along; quiet: too soon after the last call. Returns null or {x, text}. */
  function pick(L,at,{v,foot,turn=1/0,quiet,say,who}){const F=lead(v,foot),hold=x=>turn-at<Math.max(40,v*7)&&x.at-turn>v*10;
    for(const x of L){const d=x.at-at;
      if(x.k==='shut'){if(x.end-at<20||d>F.far||x.near||x.said&&d>F.near)continue;if(hold(x))continue;const G=x.said?[x]:group(L,x);if(!x.said)for(const y of G){y.said=1;y.with=G}if(d<=F.near*1.5)for(const y of x.with||G)y.near=1;return{x,text:words(G,Math.max(0,d),say,who)}}
      if(d>F.one)break;if(x.said||d<-10||quiet||hold(x))continue;
      const G=group(L,x),t=L.find(y=>y.k!==x.k&&y.k!=='shut'&&!y.said&&y.at>=x.at&&y.at-x.at<200);for(const y of G)y.said=1;if(t)t.said=1;return{x,text:words(G,Math.max(0,d),say,who,t)}}
    return null}
  return{sample,passes,water,steep,lead,group,words,pick,name,cap,LIMIT}})(...(typeof module!=='undefined'?[require('./core.js'),require('./measure.js'),require('./facts.js')]:[Core,Geo,Facts]));
if(typeof module!=='undefined')module.exports=Calls;

const calls={PART:4000,AHEAD:8000,c:null,P:[],told:[],t:0,busy:false,intro:true,gone:{},
  /* A route was started. After a new way around a missed turn only the route is different, and what was just said isn't said again. */
  begin(){Object.assign(calls,{c:null,told:[],t:0,intro:true,gone:{}})},
  fresh(){calls.c=nav.c;calls.P=[];calls.nx=null;calls.shut=null},
  kind(){const o=nav.o;return o.drive?'road':(o.mode||S.mode)==='hike'?'foot':'trail'},
  /* On an ordinary paved drive nobody waits for trail warnings, so what is missing isn't read out there. */
  wild:()=>!nav.o.drive||nav.o.dirt>300,
  async part(i){const c=nav.c,cum=nav.cum,a=i*calls.PART,b=Math.min(a+calls.PART,cum[cum.length-1]),kind=calls.kind(),P=Calls.sample(c,cum,a,b),ids=[...new Set(P.map(p=>Math.floor(p[0]*4)+'_'+Math.floor(p[1]*4)))],ws=[],pt=[];let map=true;
    for(const id of ids){const x=cells.have.has(id)?await cells.load(id).catch(()=>null):null;if(!x){map=false;continue}ws.push(...x.w);pt.push(...x.p.filter(q=>q.k==='ford'))}
    const w=Calls.water(P,ws,pt,kind==='foot'),far=Math.min(b+400,cum[cum.length-1]),h=far-a>60?await measure.heights(Calls.sample(c,cum,a,far,30).map(p=>[p[0],p[1]])).catch(()=>({why:'none'})):{e:[]},ok=!h.why&&!(h.z<11); // coarser heights would leave out most steep parts, so then they count as not known
    return{t:Date.now(),a,b,map,steep:ok,L:[...w.fords,...(ok&&h.e.length?Calls.steep(h.e,h.step,a,h.px,kind,w).filter(s=>s.at<b):[])]}},
  /* Reads on as the route is followed. A part with something missing is tried again after a minute, in case there is signal by then. */
  async read(at){if(calls.busy)return;const c=nav.c,tot=nav.cum[nav.cum.length-1],live=()=>nav.on&&nav.c===c&&calls.c===c;calls.busy=true;
    try{for(let i=Math.floor(Math.min(at,tot-1)/calls.PART);i*calls.PART<Math.min(tot,at+calls.AHEAD);i++){const o=calls.P[i];if(o&&(o.map&&o.steep||Date.now()-o.t<6e4))continue;await sleep(0);if(!live())return;const p=await calls.part(i);if(!live())return;
      for(const x of p.L){const was=o&&o.L.find(y=>y.k===x.k&&Math.abs(y.at-x.at)<80),q=drive.spot(x.at).p;x.p=q;if(was)x.said=was.said;else if(calls.told.some(y=>y.k===x.k&&!y.past&&Date.now()-y.t<3e5&&C.hav(y.p,q)<80))x.said=1}
      calls.P[i]=p}}finally{calls.busy=false}},
  /* Everything known on the way, in order. */
  all(){const s=nav.shuts||[];if(calls.shut!==s){calls.shut=s;calls.S=s.map(x=>({k:'shut',at:x.at,end:x.at+x.len,s:x.s}))}return[...calls.S,...(S.calls!==false?calls.P.flatMap(p=>p?p.L:[]):[])].sort((a,b)=>a.at-b.at)},
  /* What can't be called out at this spot, '' if everything could be looked up. */
  miss(at){const p=calls.P[Math.floor(at/calls.PART)];return!p?'':(p.map?'':'map')+(p.steep?'':'steep')},
  LOST:{map:['There is no trail data here, so closures and water crossings are not called out.','Closures and water crossings not known here'],steep:['The hills here are not saved, so steep parts are not called out.','Steep parts not known here'],mapsteep:['There is no trail or hill data here, so closures, water crossings and steep parts are not called out.','Closures, water crossings and steep parts not known here']},
  /* Called with every position on the route. Speaks when something is due, and returns the line for the bar at the top. */
  line(at){if(calls.c!==nav.c)calls.fresh();const on=S.calls!==false,kind=calls.kind(),foot=kind==='foot',v=Math.max(me.spd||0,foot?1.2:5),L=calls.all().filter(x=>x.end>at-20),now=Date.now();if(on)calls.read(at);for(const y of calls.told)if(y.c===nav.c&&at>y.at+50)y.past=1;
    const t=nav.tn.find(t=>t.d>at+4),m=on?calls.miss(at):'',wild=calls.wild();
    if(on&&wild&&calls.P[Math.floor(at/calls.PART)]){const w=[];if(calls.intro){calls.intro=false;w.push(`${nav.o.quiet?'Water':'Closures, water'} crossings and steep parts are called out only where they are mapped. Many are not, so keep watching the ${foot?'path':'trail'}.`)}if(m&&!calls.gone[m]){calls.gone[m]=1;w.push(calls.LOST[m][0])}if(w.length){calls.t=now;nav.say(w.join(' '))}}
    const r=Calls.pick(L,at,{v,foot,turn:t&&t.d,quiet:now-calls.t<8000,say:drive.aloud,who:acc.MO[nav.o.mode||S.mode]});
    if(r){calls.t=now;if(r.x.k==='shut'&&S.buzz!==false)N.buzz();nav.say(r.text);for(const x of L)if(x.said&&x.p&&!x.kept){x.kept=1;calls.told.push({k:x.k,p:x.p,at:x.at,c:nav.c,t:now})}}
    const x=L.find(x=>x.k!=='shut'&&x.end>at),d=x&&x.at-at;calls.nx=x&&d<Math.max(600,2*Calls.lead(v,foot).one)?{k:x.k,d:Math.max(0,d),text:Calls.cap(Calls.name(x))+(d>20?' in '+km(d):x.k==='steep'?` for ${km(x.end-at)}`:' here')+(x.k==='steep'?`, about ${Math.round(x.g*100)}%`:'')}:null;
    return calls.nx?`<div class="nv">${E(calls.nx.text)}</div>`:m&&wild?`<div class="nv">${calls.LOST[m][1]}</div>`:''}};
