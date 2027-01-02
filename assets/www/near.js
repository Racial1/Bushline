/* Finding things by distance: the distance slider every screen shares, and the Near me list that uses it.
   Loaded before app.js, whose names are only used once something is called. */
'use strict';
/* One slider for every distance. Its steps grow with the distance, so short ones are easy to set exactly. 0 stands for any distance. */
const range={V:[1,2,3,4,5,6,8,10,12,15,20,25,30,40,50,60,80,100,125,150,200,250,300,400,500,600,800,1000,1500,2000,3000,5000,0],
  steps:max=>max?range.V.filter(v=>v&&v<=max):range.V,
  m:v=>v?v*(imp()?MI:1e3):1/0,u:v=>v.toLocaleString()+(imp()?' mi':' km'),say:v=>v?'Within '+range.u(v):'Any distance',
  html(id,v,max=0){const L=range.steps(max),i=v?L.reduce((b,x,j)=>x&&Math.abs(x-v)<Math.abs(L[b]-v)?j:b,0):L.length-1;return`<div class="rng"><output id="${id}o" for="${id}">${range.say(L[i])}</output><input type="range" id="${id}" min="0" max="${L.length-1}" value="${i}" data-m="${max}" aria-label="Distance" aria-valuetext="${range.say(L[i])}"><div><span>${range.u(1)}</span><span>${max?range.u(L[L.length-1]):'Any'}</span></div></div>`},
  /* The words follow the finger; f runs once it slows down. */
  on(id,f){const e=$('#'+id);let t;e.oninput=()=>{const v=range.steps(+e.dataset.m)[+e.value],s=range.say(v);$(`#${id}o`).textContent=s;e.setAttribute('aria-valuetext',s);clearTimeout(t);t=setTimeout(()=>e.isConnected&&f(v),160)}}};

/* ---- trails, camping, activities and dark sky places near the person, or near the middle of the map ----
   Squares are read from the closest outward, and only until the list is full, so a long distance costs no more than what is shown. */
const finder={o:{from:'me',w:'trail',any:false,k:'',d:'',r:50,rd:0,u:'',s:'near',pk:'',ct:'',sk:'',at:null},f:'',X:null,c:null,n:60,y:0,hold:0,CAP:2e5,BASE:5e4,
  TY:[['track','4x4 tracks'],['atv','ATV and dirt bike'],['gravel','Unpaved roads'],['hike','Hiking'],['bike','Cycling'],['snow','Snowmobile'],['gov','Government mapped']],
  kinds:w=>w==='sup'?stops.LIST:(w==='camp'?['land']:[]).concat(Object.keys(PG).filter(k=>PG[k]===w&&k!=='wc')),
  /* Each filter: its choices, the first being the one that hides nothing. */
  opts:k=>({from:[['me',here.v?E(here.name()):'My location'],['map','Middle of the map'],...(finder.o.at?[['at',E(finder.o.at.n)]]:[]),['set',here.v?'Change my location':'Set my location']],ct:[['','Any price'],['f','Free'],['m','Free or not listed']],sk:[['','Any sky'],['2','Dark sky'],['1','Very dark sky']],m:[['any','Any use'],...MODES],k:[['','Any type'],...finder.TY],d:[['','Any difficulty'],['1','Easy'],['2','Moderate'],['3','Hard or extreme'],['0','Not rated']],u:[['','Named only'],['1','Unnamed too']],s:[['near','Nearest first'],['long','Longest first'],...(finder.o.s==='easy'?[['easy','Easiest first']]:[])],pk:[['',finder.o.w==='act'?'Any activity':finder.o.w==='sup'?'Any stop':'Any kind'],...finder.kinds(finder.o.w).map(k=>[k,KN[k]])]})[k],
  get:k=>k==='m'?finder.o.any?'any':S.mode:finder.o[k],
  set(k,v){if(k!=='m')return finder.o[k]=v;finder.o.any=v==='any';daily.pick(v,'find');if(v!=='any'){S.mode=v;saveS();sets.follow()}},
  rk:()=>finder.o.w==='dark'?'rd':'r',lim:()=>range.m(finder.o[finder.rk()]),
  me:()=>finder.o.from==='at'?E(finder.o.at.n):finder.o.from==='me'&&here.v?E(here.name()):finder.o.from==='me'&&me.p?me.old?'your last known position':'you':'the middle of the map',
  where:()=>finder.lim()<1/0?`within ${range.u(finder.o[finder.rk()])} of ${finder.me()}`:'in your trail regions',
  async show(){const o=finder.o,sm=simple.on();o.s=sm?'easy':o.s==='easy'?'near':o.s;const mine=o.from==='me'&&here.at(),wait=o.from==='me'&&!here.v&&(!me.p||me.old),g=wait?N.gps():'',kept=finder.begin(mine?mine:o.from==='at'?o.at.p:map.getCenter().toArray()),c=finder.c,y=kept?finder.y:0;if(!kept)finder.n=60;finder.y=0;
    const b=open('find',sm&&o.from==='me'&&!here.v&&/trail|camp/.test(o.w)?o.w==='camp'?'Camping near me':'Trails near me':o.from==='me'?here.v?'Near '+here.name():'Near me':'Near '+(o.from==='at'?o.at.n:'the middle of the map'),seg('w',[['trail','Trails'],['camp','Camping'],['act','Activities'],['sup','Stops'],['dark','Dark sky']],o.w)+(wait?`<div class="warn" id="fw">${g==='denied'?'Bushline can\'t see where you are.':g==='off'?'Location is turned off in your phone settings.':'Looking for GPS. This works without signal but needs open sky.'} For now, distances are from ${mine?'your last known position':'the middle of the map'}.${g==='denied'?'<button class="btn" id="fp">Allow location</button>':''}<button class="btn" id="fh">Set my location by hand</button></div>`:o.from==='me'&&here.v?'<div class="cov"><span>This is the location you set by hand.</span><button id="fh">Change</button></div>':'')+range.html('fr',o[finder.rk()])+(sm?simple.head(o):'')+'<div id="ff"></div><div id="fs"></div><div id="fl"><p class="dim">Looking</p></div>');
    segs(b,(k,v)=>{o.w=v;o.pk='';finder.f='';finder.n=60;finder.show()});if($('#fp'))$('#fp').onclick=()=>N.askLoc();if($('#fh'))$('#fh').onclick=here.show;if($('#sv1'))$('#sv1').onclick=simple.car;range.on('fr',v=>{o[finder.rk()]=v;finder.n=60;finder.run()});
    $('#ff').onclick=e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.f){finder.f=finder.f===t.dataset.f?'':t.dataset.f;return finder.chips()}const k=finder.f;finder.f='';if(k==='from'&&t.dataset.v==='set')return here.show();finder.set(k,t.dataset.v);finder.n=60;k==='from'?finder.show():finder.run()};
    $('#fl').onpointerdown=()=>finder.hold=Date.now();$('#fl').onclick=finder.tap;
    if(wait)finder.watch(c);const r=finder.run();if(y)$('#sb').scrollTop=y;await r},
  /* Moves the list to the real position once GPS finds one. */
  async watch(c){const w=finder.w={};while(sheet.id==='find'&&finder.w===w&&finder.o.from==='me'){await sleep(700);if(sheet.id!=='find'||finder.w!==w||!me.p||me.old)continue;if(C.hav(c,me.p)>200)return finder.show();if($('#fw'))$('#fw').remove();return}},

  /* ---- reading ---- */
  /* Keeps what was already read when the place and the saved trails are still the same. Returns true if so. */
  begin(c,all=!!finder.o.u,w=finder.o.w){const key=[reps.n,roadcamp.gen,cells.gen,cells.have.size,...cells.regs.map(r=>r.id+r.date)].join(),X=finder.X;if(X&&X.key===key&&(X.all||!all)&&(X.i===0||X.read<=finder.BASE||w==='dark'||X.tr===(w==='trail'))&&(w!=='camp'||X.land)&&C.hav(X.c,c)<=100&&Date.now()-X.t<9e5){finder.c=X.c;return true}
    const q=[];for(const id of cells.have)q.push({id,d:C.boxDist(c,C.cellBox(id))});q.sort((a,b)=>a.d-b.d);
    finder.c=c;finder.X={key,c,all,read:0,tr:w==='trail',t:Date.now(),q,i:0,R:q.length?0:1/0,L:[],P:[],seen:new Set,seenP:new Set,pre:new Map,ready:0,land:w==='camp',bare:[],sk:0};return false},
  /* X.R is how far out everything has been read. */
  done:X=>X.i>=X.q.length||X.R>Math.max(finder.BASE,finder.lim()),full:X=>X.L.length+X.P.length>finder.CAP,
  enough:X=>finder.o.w==='dark'||finder.done(X)||finder.full(X)||X.R>finder.BASE&&!(finder.o.w==='trail'&&finder.o.s==='long')&&X.ready>=finder.n,
  /* out is for a list somewhere else than in the panel, as home.js has: on() says whether it is still wanted, and n how many trails are enough. Returns whether it got to the end. */
  async run(out){if(finder.o.w==='trail'&&finder.o.u&&!finder.X.all&&finder.X.R>finder.BASE)finder.begin(finder.c,true);
    const t=finder.t=(finder.t||0)+1,X=finder.X;if(X.read<=finder.BASE&&finder.o.w!=='dark')X.tr=finder.o.w==='trail';const on=()=>t===finder.t&&X===finder.X&&(out?out.on():sheet.id==='find');if(finder.o.w==='dark'&&!search.dark){await search.loadDark();if(!on())return}
    const fetchAt=j=>{const e=X.q[j];if(!e)return null;if(!X.pre.has(j))X.pre.set(j,(e.d<=finder.BASE?cells.load(e.id):cells.read(e.id)).catch(()=>null));return X.pre.get(j)};
    if(X.land&&!roadcamp.D){await roadcamp.load();if(!on())return}
    if(finder.o.w==='camp'){await camp.skies(X);if(!on())return}if(finder.o.w==='sup'&&!stops.S){await stops.load();if(!on())return}
    let last=out?0:X.i?finder.draw():(finder.chips(),0),at=Date.now(),rest=at;
    while(!finder.enough(X)&&!(out&&(X.R>finder.lim()||finder.best().length>=out.n))){const j=X.i,p=fetchAt(j);fetchAt(j+1);const x=await p,half=x&&on()?await usLand.half(X.q[j].id):0;/* From here to take() nothing waits, so a list that is stopped never loses a square. */if(!on())return;X.pre.delete(j);X.i++;X.R=X.i<X.q.length?X.q[X.i].d:1/0;X.read=X.q[j].d;if(x){X.q[j].half=half;finder.take(X,x,X.q[j])}if(finder.o.w==='camp'){await camp.skies(X);if(!on())return}
      if(!out&&Date.now()-at>Math.max(400,6*last)){while(Date.now()-finder.hold<400)await sleep(100);if(!on())return;last=finder.draw();at=Date.now()}
      /* A short rest now and then keeps the slider and the list answering. */
      if(Date.now()-rest>50){await sleep(0);rest=Date.now();if(!on())return}}
    if(out)return on();while(Date.now()-finder.hold<400)await sleep(100);if(on())finder.draw()},
  /* The trails that fit, in order. Something further out than what has been read could still have a closer neighbour in front of it, so it waits. */
  best(G=finder.groups()){const X=finder.X,lim=finder.lim(),sure=finder.done(X)?lim:Math.min(lim,X.R),long=finder.o.s==='long',l=G.filter(g=>finder.fits(g)&&(long||g.near<=sure)).sort((a,b)=>long?b.len-a.len:finder.o.s==='easy'&&simple.rank(a)-simple.rank(b)||a.near-b.near);X.ready=l.length;return l},
  /* Only small notes are kept, never the lines, so that a whole country fits in memory. Pieces of one trail in one square share a note. Past the first 50 km, only what the open tab shows is kept. */
  take(X,x,e){const out=e.d>finder.BASE,far=out&&!X.all,N1=new Map,add=(w,n,k,ms,g)=>{X.seen.add(w.i);const a=C.nearest(w.g,X.c),B=[180,90,-180,-90];for(let i=0;i<w.g.length;i+=2){const p=w.g[i]/Q,q=w.g[i+1]/Q;if(p<B[0])B[0]=p;if(q<B[1])B[1]=q;if(p>B[2])B[2]=p;if(q>B[3])B[3]=q}
      const o={ids:[w.i],at:e.id,n,k,ms,near:a.d,p:a.q,B,len:C.length(C.lineCoords(w.g)),d:reps.grade(w),sh:g?ms.filter(m=>acc.st(w,m).s==='closed'):null};
      if(n){const q=[n,k,ms,o.d,o.sh].join('|'),h=N1.get(q);if(h){h.ids.push(w.i);h.len+=o.len;finder.grow(h.B,B);if(o.near<h.near){h.near=o.near;h.p=o.p}return}N1.set(q,o)}X.L.push(o)};
    if(!out||X.tr)for(const w of x.w){const n=w.t.name||w.t.ref||'';if(!n&&far||X.seen.has(w.i))continue;const k=C.kind(w.t);if(k==='road'||reps.shut(w))continue;const ms=MODES.map(m=>m[0]).filter(m=>C.can(w.t,m)&&!(m==='hike'&&k==='gravel'));if(ms.length||C.can(w.t,'snow')||k==='bike'&&!/^(no|private)$/.test(w.t.bicycle||w.t.access||''))add(w,n,k,ms)}
    if(!out||X.tr)for(const w of x.g)if((w.n||!far)&&!w.x&&!X.seen.has(w.i)&&!reps.shut(w)&&!/\b(parking|office|admin|driveway)\b/i.test(w.n))add(w,w.n||'','gov',MODES.map(m=>m[0]).filter(m=>Rules.usable(w,m)),1);
    const n0=X.P.length;if(!out||!X.tr)for(const p of x.p)if((PG[p.k]==='camp'||PG[p.k]==='act'||stops.LIST.includes(p.k))&&!X.seenP.has(p.i)&&(p.t.name||!/^(peak|shelter|picnic|view)$/.test(p.k))){X.seenP.add(p.i);const q=[p.x/Q,p.y/Q];X.P.push({p:p.at?p:{...p,at:x.t},q,d:C.hav(X.c,q)})}
    if(X.land&&(!out||!X.tr))camp.take(X,x,e,X.P.slice(n0))},
  /* Pieces of one trail share a line when they are within about 10 km of each other: across a country, the same name is many trails. Trails with no name stay separate. */
  groups(){const m=finder.get('m'),sm=m==='any'?S.mode:m,G=new Map;let u=0;
    for(const e of finder.X.L){if(m!=='any'&&!e.ms.includes(m))continue;const y=.09,x=y/Math.cos(e.B[1]*Math.PI/180),q=e.n?e.n+'|'+e.k:'|'+u++;let l=G.get(q);if(!l)G.set(q,l=[]);
      let g=null;for(let i=l.length-1;i>=0;i--){const h=l[i];if(h.B[0]>e.B[2]+x||h.B[2]<e.B[0]-x||h.B[1]>e.B[3]+y||h.B[3]<e.B[1]-y)continue;if(!g){g=h;continue}
        g.len+=h.len;g.shut+=h.shut;h.by.forEach((v,j)=>g.by[j]+=v);for(const v of h.L)g.L.push(v);h.ms.forEach(v=>g.ms.add(v));if(h.near<g.near){g.near=h.near;g.p=h.p}finder.grow(g.B,h.B);l.splice(i,1)}
      if(!g)l.push(g={n:e.n,k:e.k,len:0,by:[0,0,0,0,0],near:1/0,L:[],ms:new Set,shut:0,B:e.B.slice()});
      g.len+=e.len;if(e.sh&&(e.sh.includes(sm)))g.shut+=e.len;g.by[e.d]+=e.len;g.L.push(e);for(const v of e.ms)g.ms.add(v);if(e.near<g.near){g.near=e.near;g.p=e.p}finder.grow(g.B,e.B)}
    const o=[];for(const l of G.values())for(const g of l)if(g.len>=300){const r=g.by.slice(1),t=Math.max(...r);g.d=t?r.indexOf(t)+1:0;o.push(g)}return o},
  grow(a,b){if(b[0]<a[0])a[0]=b[0];if(b[1]<a[1])a[1]=b[1];if(b[2]>a[2])a[2]=b[2];if(b[3]>a[3])a[3]=b[3]},
  is:(g,k,v)=>!v||(k==='k'?g.k===v:v==='3'?g.d>=3:g.d===+v),
  fits:(g,skip)=>(g.n||finder.o.u||skip==='u')&&g.near<=finder.lim()&&['k','d'].every(k=>k===skip||finder.is(g,k,finder.o[k])),
  /* Unnamed places of one kind within 1 km of each other share a line. L is sorted; stops once there are n lines. */
  merge(L,n=1/0){const M=[];for(const e of L){if(!e.p.t.name){const g=M.find(m=>!m.p.t.name&&m.p.k===e.p.k&&m.cost===e.cost&&C.hav(m.q,e.q)<1000);if(g){g.n++;continue}}if(M.length>=n){M.more=true;break}M.push({...e,n:1})}return M},

  /* ---- showing ---- */
  chips(G){const x=$('#ff'),f=finder.f,o=finder.o,X=finder.X,all=finder.done(X);if(!x)return;if(f&&!G&&o.w==='trail')G=finder.groups();
    const count=(k,v)=>k==='pk'?o.w==='camp'?camp.list(X,{...o,pk:v},finder.lim()).length:(o.w==='sup'?stops.all(X,v,finder.lim()):X.P.filter(e=>e.p.k===v&&e.d<=finder.lim())).length:k==='k'||k==='d'?G.filter(g=>finder.fits(g,k)&&finder.is(g,k,v)).length:-1;
    const h='<div class="chips">'+(o.w==='trail'?['m','k','d','s','u','from']:o.w==='dark'?['from']:o.w==='camp'?['ct','sk','pk','from']:['pk','from']).map(k=>{const l=finder.opts(k),v=finder.get(k);return`<button data-f="${k}" aria-expanded="${f===k}" class="${v!==l[0][0]?'on':''}">${l.find(a=>a[0]===v)[1]} <i>${f===k?'▴':'▾'}</i></button>`}).join('')+'</div>'+
      (f?'<div class="chips pick">'+finder.opts(f).map(([v,n],i)=>{const c=i&&all?count(f,v):-1;return c===0&&f!=='d'&&finder.get(f)!==v?'':`<button data-v="${v}" class="${finder.get(f)===v?'on':''}">${n}${c<0?'':` (${c})`}</button>`}).join('')+'</div>':'')
      +(o.w==='trail'&&!o.any?daily.note('find'):'');
    if(x.dataset.h!==h){x.dataset.h=h;x.innerHTML=h}},
  /* What a long search covers. The list only knows the regions on this phone, so it says which. */
  note(){const X=finder.X,x=$('#fs'),lim=finder.lim();if(!x)return;let h='';
    if(finder.o.w!=='dark'){if(!finder.enough(X))h=X.R>finder.BASE?`<p class="dim">Searched out to ${km(X.R)} so far</p>`:'';else if(finder.full(X)&&!finder.done(X))h=`<div class="warn">That is too much for one list, so it stops ${km(X.R)} out. Pick a shorter distance.</div>`;
      if(lim>finder.BASE&&X.q.length&&!(finder.o.w==='sup'&&finder.o.pk==='e0')){const hit=r=>!r.bbox||C.boxDist(X.c,r.bbox)<=lim,on=cells.regs.filter(hit).sort((a,b)=>C.boxDist(X.c,a.bbox)-C.boxDist(X.c,b.bbox)).map(r=>r.name),have=new Set(cells.regs.map(r=>r.id)),cat=regions.cat&&regions.cat.regions,more=!cat||cat.some(r=>!have.has(r.id)&&hit(r));
        h+=`<div class="cov"><span>${more?'Only covers':'Covers'} ${on.length?(on.length>3?on.slice(0,3).map(E).join(', ')+` and ${on.length-3} more`:on.map(E).join(', ').replace(/, ([^,]*)$/,' and $1'))+(more?', from the regions on this phone':''):'the areas you saved'}.</span>${more?'<button data-g="regions">Get more</button>':''}</div>`}}
    if(finder.o.w==='camp'&&finder.enough(X))h+=camp.note(X);
    if(finder.o.w==='sup'&&(!finder.o.pk||stops.OLD.test(finder.o.pk))){const l=stops.old(X);if(l.length)h+=`<div class="cov"><span>Your copy of ${E(l[0].name)} has no trailer parking, rest areas, repair shops, air, propane or showers yet. They come with a newer one.</span><button data-g="regions">Regions</button></div>`}
    if(x.dataset.h!==h){x.dataset.h=h;x.innerHTML=h;x.onclick=e=>{const g=e.target.dataset.g;if(g==='land')camp.load(finder.X);else if(g)regions.show()}}},
  /* Draws what is known so far and returns how long that took. */
  draw(){const t0=performance.now(),x=$('#fl'),o=finder.o,X=finder.X,lim=finder.lim(),done=finder.done(X);if(!x)return 0;let h='',more=false,G=null;const li=(i,ic,n,s)=>`<button class="li" data-i="${i}">${ic}<div>${E(n)}<small>${s}</small></div>›</button>`,ic=k=>`<img alt="" width="30" height="30" src="${iconURL(k,1)}">`;
    /* Something further out than what has been read could still have a closer neighbour in front of it, so it waits. */
    const sure=done?lim:Math.min(lim,X.R);
    if(o.w==='trail'){G=finder.groups();const all=finder.best(G);finder.row=all.slice(0,finder.n);more=all.length>finder.n||!done&&!finder.full(X)&&finder.enough(X);
      h=finder.row.map((g,i)=>simple.on()?li(i,simple.icon(g),g.n||KN[g.k],simple.row(g)):li(i,'',g.n||KN[g.k],`${g.n?KN[g.k]:'No name on the map'} · ${km(g.len)} · ${GR[g.d]} · ${km(g.near)} away${g.shut>.5*g.len?' · Closed today':g.shut>100?' · Partly closed today':''}`)).join('');
      if(!h&&finder.enough(X)){const hid=o.u?0:G.filter(g=>!g.n&&finder.fits(g,'u')).length;h=!X.q.length||X.q[0].d>lim?'<p>No trails saved around here yet.</p><button class="btn a" data-g="regions">Get a trail region</button>':`<p>No trails like that ${finder.where()}.</p>${hid?`<button class="btn" data-g="u">Show ${hid} unnamed</button>`:''}${simple.on()?simple.far():'<button class="btn" data-g="clear">Clear filters</button>'}`}}
    else if(o.w==='dark'){const all=(search.dark||[]).map(d=>({d:C.hav(finder.c,d.p),x:d})).filter(e=>e.d<=lim).sort((a,b)=>a.d-b.d);finder.row=all.slice(0,finder.n);more=all.length>finder.n;
      h=finder.row.map((e,i)=>li(i,'',e.x.n,`${E(e.x.st)} · ${E(e.x.re)} · ${km(e.d)} away`)).join('')||`<p class="dim">${search.dark?`No dark sky places ${finder.where()}. Try a longer distance.`:'The list of dark sky places couldn\'t be opened.'}</p>`}
    else{const cp=o.w==='camp',gas=o.w==='sup'&&o.pk==='e0',M=finder.merge(cp?camp.list(X,o,sure):(o.w==='sup'?stops.all(X,o.pk,sure):X.P.filter(e=>PG[e.p.k]===o.w&&(!o.pk||e.p.k===o.pk)&&e.d<=sure)).sort((a,b)=>a.d-b.d),finder.n),unk=cp&&finder.enough(X)?camp.more(X,o,sure):0;X.ready=M.length;finder.row=M;more=M.more||!done&&!finder.full(X)&&finder.enough(X);
      h=M.map((e,i)=>li(i,ic(e.land?'camp_wild':e.p.k),e.p.t.name||KN[e.p.k]+(e.n>1?' × '+e.n:''),cp?camp.row(e):`${e.p.t.name?KN[e.p.k]:'No name on the map'} · ${km(e.d)} away${e.p.t.Activities?' · '+E(e.p.t.Activities.slice(0,70)):e.p.k==='e0'&&e.p.t.octane?' · '+e.p.t.octane+' octane':''}`)).join('');
      if(!h&&finder.enough(X))h=cp&&(!X.q.length||X.q[0].d>lim)?'<p>No trail region saved around here yet.</p><button class="btn a" data-g="regions">Get a trail region</button>':`<p class="dim">Nothing like that ${finder.where()}${cells.pack.size||gas?'':simple.on()?'. Get a trail region first':'. Get a trail region first: tap Offline'}.</p>${gas&&!stops.S?`<p>${stops.BAD}</p>`:''}${simple.on()?simple.far():o.pk||cp&&(o.ct||o.sk)?'<button class="btn" data-g="clear">Clear filters</button>':''}`;
      if(unk)h+=`<button class="btn" data-g="unk">Show ${unk} more with no price listed</button>`;if(simple.on()&&cp&&o.ct&&finder.enough(X))h+=`<button class="btn" data-g="paid">Show all camping</button>`}
    if(!h)h='<p class="dim">Looking</p>';if(more)h+='<button class="btn" data-g="more">Show more</button>';
    if(finder.html!==h||!x.dataset.on){finder.html=h;x.dataset.on=1;x.innerHTML=h}finder.chips(G);finder.note();return performance.now()-t0},
  tap(e){const o=finder.o,a=e.target.dataset.g;if(a==='regions')return regions.show();if(a){if(a==='more')finder.n+=60;else if(a==='u')o.u='1';else if(a==='unk'||a==='paid'){o.ct=a==='unk'?'m':'';if(simple.on()){finder.f='';return finder.show()}}else if(a==='far'){o.r=o.r&&o.r<200?o.r*2:0;return finder.show()}else{Object.assign(o,{k:'',d:'',pk:'',ct:'',sk:'',any:true});if(o.r&&o.r<50){o.r=50;return finder.show()}}finder.f='';return finder.run()}
    const l=e.target.closest('[data-i]');if(!l)return;const g=finder.row[+l.dataset.i];finder.y=$('#sb').scrollTop;if(o.w==='dark')return search.pick(g.x);if(o.w!=='trail'){map.easeTo({center:g.q,zoom:Math.max(13,map.getZoom())});return o.w==='camp'?camp.open(g):place(g.p)}finder.one(g)},
  /* One trail. Its line is read again from its squares, the closest 40 of them. */
  async one(g){const o=finder.o,n=g.n||KN[g.k];open('fd',n,`<p>${KN[g.k]} · ${km(g.len)} mapped nearby · ${GR[g.d]}${g.d?' (estimated)':''}</p><p class="dim">Nearest point is ${km(g.near)} from ${finder.me()} in a straight line. Signs and gates on the ground override this map.</p>${glance.slot()}<div class="row"><button class="btn a" id="f1">${simple.go()}</button>${simple.on()?'<button class="btn" id="f4">Save</button><button class="btn" id="f5">More details</button>':''}<button class="btn" id="f2">Weather</button><button class="btn" id="f3">Back</button></div>`);
    $('#f1').onclick=()=>{if(o.from==='me'&&(here.v||me.p&&!me.old)&&g.near<30)return toast('You\'re already at this trail');rec.id?rec.draw():src('track',[]);if(g.ms.size&&!g.ms.has(S.mode)&&S.mode!=='car'){S.mode=TRY.find(m=>g.ms.has(m));saveS();sets.follow()}route.to(g.p)};$('#f2').onclick=()=>weather(g.p);$('#f3').onclick=()=>finder.show();const way=(async()=>{const e=g.L.reduce((a,b)=>b.near<a.near?b:a),x=await cells.load(e.at);return x&&(g.k==='gov'?x.g:x.w).find(w=>w.i===e.ids[0])})(),card=$('#gl');way.then(w=>w&&card.isConnected&&glance.fill(w));if($('#f4')){$('#f5').onclick=()=>card.onclick();$('#f4').onclick=async()=>{const w=await way;if(sheet.id==='fd')w?places.keep(g.p,n,{way:w}):toast('That trail isn\'t in your saved trails')}}card.onclick=async()=>{const w=await way;if(sheet.id!=='fd')return;w?facts.show(w,g.p,()=>finder.one(g)):toast('That trail isn\'t in your saved trails')};
    const want=new Set(g.L.flatMap(e=>e.ids)),P=[],turn=finder.v={};for(const id of [...new Set(g.L.map(e=>e.at))].slice(0,40)){const x=await cells.load(id);if(finder.v!==turn||sheet.id!=='fd')return;if(x)for(const w of g.k==='gov'?x.g:x.w)if(want.delete(w.i))P.push(C.lineCoords(w.g))}
    if(P.length){src('track',P.map(line));fit(P.flat())}}};
