/* The car's screen (Android Auto). Car.java opens the app's own page a second time, as index.html?car, on the picture the car shows behind its own buttons and turn card.
   Everything drawn here is the map. The words and buttons are Android's, filled in by what tell() and answer() send. On the phone and the website this file does nothing.
   It follows the phone's settings but never changes them: Car.java only lets it write the route that is being followed. Loaded first, because app.js takes window.Native as it starts. */
'use strict';
if(location.search==='?car')window.dash=(()=>{
const has=window.CarNative||window.Native,root=document.documentElement;root.classList.add('dash');
/* What only makes sense on the phone is asked of nobody and answered with nothing. */
window.Native=new Proxy({},{get:(_,k)=>typeof has[k]==='function'?(...a)=>has[k](...a):()=>''});
const size=has.size?has.size().split(',').map(Number):[];if(size[0]>0){const m=document.querySelector('meta[name=viewport]');if(m)m.content=`width=${Math.round(size[0])},minimum-scale=.1,user-scalable=no`;Object.defineProperty(window,'devicePixelRatio',{value:size[1],configurable:true})}
const plain=h=>{const t=document.createElement('template');t.innerHTML=String(h||'').replace(/<(br|\/div|\/p|\/span)\b/g,' <$1');return t.content.textContent.replace(/\s+/g,' ').trim()};
const rest=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,ms)=>{const e=Date.now()+ms;while(Date.now()<e){const v=f();if(v)return v;await rest(80)}return null};
const d={/* What the car's own buttons and cards cover at each edge. */pad:{left:0,top:0,right:0,bottom:0},was:'',list:[],way:null,run:0,
  area(l,t,r,b){d.pad={left:l,top:t,right:r,bottom:b};for(const k in d.pad)root.style.setProperty('--d'+k[0],d.pad[k]+'px');if(d.on)me.mode?me.draw():map.setPadding(d.pad)},
  /* Called at the end of app.js's start. */
  async start(){await until(()=>map&&map.loaded(),8000);d.on=true;map.setPadding(d.pad);if(!nav.on)d.look();d.tell();if(!keys('set/safe').length)d.need='Open Bushline on your phone first and read the safety note.';d.tell();d.fresh()},
  /* The phone was put down, perhaps with other settings. Only a change that shows is worth drawing the map again for. */
  async fresh(){if(!d.on)return;const u=await kv('set/ui'),t=o=>JSON.stringify(o,(k,v)=>k==='at'?undefined:v),now=t(u||{});if(d.need&&keys('set/safe').length||d.ui&&d.ui!==now)location.reload();d.ui=now},
  look(){if(nav.on)return drive.look();me.follow(S.dir==='head'?'head':'on');if(me.p&&map.getZoom()<13)map.jumpTo({center:me.p.slice(0,2),zoom:14,padding:d.pad});d.tell()},
  night(on){if(d.dark===on)return;d.dark=on;const go=()=>{if(on&&S.theme!=='night'){d.day=S.theme;S.theme='night'}else if(!on&&d.day){S.theme=d.day;d.day=''}else return;restyle()};S.dusk=false;if(d.on)go();else until(()=>d.on,30000).then(()=>d.dark===on&&go())},
  pan(x,y){if(!d.on)return;if(me.mode)me.follow('');map.panBy([x,y],{duration:0});d.tell()},
  zoom(f,x,y){if(!d.on)return;const z=map.getZoom()+Math.log2(f);if(me.mode){d.near=Math.max(-3,Math.min(3,(d.near||0)+Math.log2(f)));if(!(nav.on&&nav.o.drive))map.jumpTo({zoom:z});return me.draw()}map.easeTo({zoom:z,duration:200,...(x>=0?{around:map.unproject([x,y])}:{})})},
  /* A distance as Android Auto wants it: the number and its unit. */
  far(m){if(imp()){if(m<1000*FT)return[Math.max(0,Math.round(m/FT/50)*50),'ft'];const v=m/MI;return v<10?[+v.toFixed(1),'mi1']:[Math.round(v),'mi']}return m<1000?[Math.max(0,Math.round(m/10)*10),'m']:m<1e4?[+(m/1e3).toFixed(1),'km1']:[Math.round(m/1e3),'km']},
  turn(t){const ic=drive.icon(t);return{say:t.end?nav.n||t.say:t.say,road:t.road||'',ic,svg:drive.ARROW[ic]||drive.ARROW.s,ex:t.ex||0,cw:!!me.p&&drive.lefty(me.p),end:t.end?1:0}},
  state(){const s={need:d.need||'',follow:!!me.mode,gps:!!me.p&&!me.old,on:nav.on};if(!nav.on)return s;
    const at=nav.last||0,tot=nav.cum[nav.cum.length-1],{m,t}=drive.rest(at);s.name=nav.n||'Route';s.left=d.far(m);s.secs=t?Math.round(t):-1;if(!me.p||me.old){s.wait=1;return s}
    if(nav.said.end){s.end=1;return s}
    if(nav.off){s.off=1;s.msg=nav.msg||(nav.o.drive?'Finding a new way':'Head back to the '+look.line());const a=C.along(nav.c,nav.cum,me.p,null);s.msg=km(a.d)+' away. '+s.msg;return s}
    const i=nav.tn.findIndex(t=>t.d>at+(nav.o.drive?4:8)||t.end);if(i<0){s.turn={say:'Follow the '+look.line(),road:'',ic:'s',svg:drive.ARROW.s,ex:0,end:0};s.dist=s.left}else{const g=nav.tn[i].d-at;s.turn=d.turn(nav.tn[i]);s.dist=d.far(g);const n=nav.tn[i+1];if(n&&n.d-nav.tn[i].d<250&&g<900)s.then=d.turn(n)}
    s.warn=plain(acc.line(at))||(calls.nx?calls.nx.text:'')||plain(haz.line(at));return s},
  tell(){if(!d.on)return;/* The first position can come long after the map. */if(!d.set&&me.p&&me.mode){d.set=1;if(map.getZoom()<13&&!(nav.on&&nav.o.drive))map.jumpTo({center:me.p.slice(0,2),zoom:14,padding:d.pad})}const j=JSON.stringify(d.state());if(j!==d.was){d.was=j;has.dash(j)}},
  /* ---- lists and routes the car asks for ---- */
  async ask(id,what,arg){let o;const n=++d.run;try{await until(()=>d.on,25000);o=await d[what==='near'?'trails':what==='find'?'find':what==='saved'?'saved':what==='plan'||what==='to'?what:'none'](arg,()=>n===d.run)}catch(e){o={why:'That didn\'t work. Try again.'}}has.answer(id,JSON.stringify(o||{why:'That didn\'t work. Try again.'}))},
  rows(l){d.list=l;return{rows:l.map(x=>({t:x.n,s:x.s||'',d:x.d==null?null:d.far(x.d),ll:x.p||null}))}},
  async saved(){const o=await places.load(),from=here.at(),D=p=>from&&p?C.hav(from,p):null,l=[...o.w.map(w=>({n:w.name,s:places.label(w),p:[w.x,w.y],d:D([w.x,w.y]),w})),...o.r.map(r=>({n:r.name,s:'Route, '+km(r.d),p:r.c[0],d:D(r.c[0]),r})),...o.t.map(t=>({n:t.name,s:'Track, '+km(t.d),t}))];
    /* Nearest first; recorded tracks, whose points are only read when one is picked, come last. */
    return l.length?d.rows(l.sort((a,b)=>(a.d??1e9)-(b.d??1e9)).slice(0,60)):{why:'Nothing in My Places yet. Save places and routes on your phone and they show here.'}},
  async trails(_,on){const from=here.at();if(!from)return{why:'Waiting for your location.'};if(!cells.have.size)return{why:'No trails on this phone yet. Get a region under Offline on your phone.'};Object.assign(finder.o,{from:'me',w:'trail',s:'near'});finder.begin(from);if(!await finder.run({on,n:20}))return{why:'Stopped'};
    let B=finder.best();if(B.some(g=>g.len>=800))B=B.filter(g=>g.len>=800);const l=B.slice(0,20).map(g=>({n:g.n||KN[g.k],s:`${KN[g.k]}, ${km(g.len)}, ${GR[g.d]||''}`.replace(/, $/,''),p:g.p,d:g.near,trail:1}));return l.length?d.rows(l):{why:'No trails for your vehicle near here on this phone.'}},
  /* The phone's own search screen does the looking up, out of sight. */
  async find(q,on){let got=null;const box=()=>[...document.querySelectorAll('#sr .li,#sw .li')];await search.show(x=>{got=x});const i=$('#sq');if(!i)return null;i.value=q;const p=i.onkeydown({key:'Enter',isComposing:false,preventDefault(){}});
    /* Slow servers don't hold up what is already found. */await Promise.race([p,until(()=>got||box().length,9000).then(()=>rest(2500)),rest(12000)]);if(!on())return{why:'Stopped'};
    /* Coordinates are picked at once, without a list. */if(got&&got.p){const x=got;close();return d.rows([{n:x.n||pos(x.p),s:'Coordinates',p:x.p,d:me.p?C.hav(me.p,x.p):null,spot:true}])}await until(()=>box().length||!N.online(),4000);if(!on())return{why:'Stopped'};
    const l=box().slice(0,20).map(e=>{got=null;for(const r of['#sr','#sw'])$(r).calm=0;e.click();const x=got,s=plain(e.querySelector('small')&&e.querySelector('small').innerHTML);return x&&x.p?{n:x.n,s:s.replace(/ · [\d.,]+ (m|km|mi|ft)$/,''),p:x.p,d:me.p?C.hav(me.p,x.p):x.d,trail:/^(track|gravel|atv|hike|bike|snow|gov)$/.test(x.k),spot:!!x.spot,street:x.full||x.n}:null}).filter(Boolean);
    close();return l.length?d.rows(l):{why:`Nothing found for "${q}".`+(N.online()?'':' There is no signal, so only places on your phone were searched.')}},
  /* "Navigate to" from the car's assistant: lon,lat,name. */
  to(a){const[x,y,...n]=a.split(',');d.list=[{n:n.join(','),p:[+x,+y],spot:true}];return d.plan(0)},
  async plan(i){const x=d.list[+i],from=here.at();d.way=null;if(!x)return null;route.clear();if(x.r)return d.ready({c:x.r.c,tn:x.r.tn,n:x.n,len:x.r.d,o:{mode:x.r.mode||S.mode,pref:x.r.pref,via:x.r.via&&!x.r.gap?x.r.via:null}});
    if(x.t){const p=await kv('trkd/'+x.t.id);return p&&p.length>1?d.ready({c:p.map(q=>q.slice(0,2)),tn:[],n:x.n,len:x.t.d,o:{}}):{why:'That track\'s data is missing.'}}
    if(!from||!me.p||me.old)return{why:'Waiting for GPS. It needs open sky.'};const p=x.p,trail=x.trail||!!(x.w&&x.w.tr),road=await drive.road(p,{trail,spot:x.spot,found:!!x.street});
    if(road){const r=await drive.find(from,p,{name:x.street||x.n});if(!r.why)return d.ready({c:r.c,tn:r.steps,n:x.n,len:r.len,time:r.time,note:[r.gap>60&&`The road ends ${km(r.gap)} from this place.`,r.toll>50&&`${km(r.toll)} is on a toll road.`].filter(Boolean).join(' '),o:{drive:1,mode:S.mode==='car'?'car':'truck',to:p,street:x.street||x.n,tm:r.tm}});
      if(r.why!=='none')return{why:r.why==='far'?'Too far to work out on the phone. Pick a place on the way first.':r.edge?'The roads on the way aren\'t on this phone. Download the region on your phone first.':'No road a car can take is mapped near there.'}}
    await route.add(from);await route.add(p);const l=route.legs.flat(),st=l.filter(q=>!q.w).reduce((a,q)=>a+q.len,0),len=l.reduce((a,q)=>a+q.len,0);if(!l.length||st>Math.max(200,len*.5)){route.clear();return{why:'No way there was found on the trails and roads on this phone.'}}
    return d.ready({c:route.coords(),tn:C.turns(l),n:x.n,len,note:st>30?`${km(st)} of this is a straight line, not a trail.`:'',o:{mode:S.mode,pref:S.pref,via:l.every(q=>q.w)?route.via.slice():null}})},
  async ready(w){d.way=w;const who=w.o.mode||S.mode;src('route',[w.o.drive?drive.line(w.c):line(w.c)]);me.follow('');map.fitBounds(w.c.reduce((b,q)=>b.extend(q),new maplibregl.LngLatBounds(w.c[0],w.c[0])),{padding:30,maxZoom:15,duration:0,bearing:0,pitch:0});
    let v='';try{v=plain(acc.vetted(await acc.vet(w.c,who),who))}catch(e){}return{n:w.n,len:d.far(w.len),secs:w.time?Math.round(w.time):-1,note:[w.note,v].filter(Boolean).join(' ')}},
  go(){const w=d.way;if(w){d.way=null;nav.start(w.c,w.tn||[],w.n,w.o)}},
  /* Back out of a route that was only looked at. */
  drop(){d.run++;if(!d.way)return;d.way=null;if(!nav.on){route.clear();src('route',[])}d.look()},
  stop(){if(nav.on)nav.stop();route.clear();d.look()}};
return d})();
