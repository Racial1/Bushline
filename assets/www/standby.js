/* A second map for when the first one's server fails or stalls. Each style has a stand-in from a different server: NASA's Landsat photos for Satellite, OpenStreetMap's pictures for Topo and Night, and Bushline's own Topo for the two picture maps, OpenStreetMap and the US government's.
   Shares S, N, C, map and the small helpers with app.js, whose tile() reports how each request went. */
const stand={on:false,mute:0,why:'',from:'',weak:false,trying:false,not:0,wait:3e4,ended:0,seen:[],pend:new Map,key:'',tick:0,last:0,since:0,ok:0,due:false,pause:2e4,cur:'',hold:()=>offline.busy,
  FAILS:3,HUNG:8e3,SLOW:12e3,PROBE:5e3,
  main:()=>({sat:'sat',osm:'osm',ustopo:'ustopo'}[ustopo.style()]||'base'),
  other:()=>({sat:'weld',base:'osm'}[stand.main()]||'base'),
  /* The style that is drawn. The picture styles are replaced as a whole. The others keep their own look, with the stand-in under whatever still loads. */
  full:()=>stand.on&&flat(),look:()=>stand.full()?'topo':ustopo.style(),
  spare:()=>stand.on&&!stand.full()?stand.other():'',

  /* ---- how the first map is doing ---- */
  begin(k,c){if(k.split('/')[0]!==stand.main())return;const now=Date.now();if(!stand.pend.size)stand.since=now;stand.pend.set(c,{k,t:now});if(!stand.tick){stand.last=now;stand.tick=setTimeout(stand.beat,1e3)}},
  /* how: 'ok', 'fail', or nothing when the map no longer wanted it or the server has no such picture. */
  end(k,c,how){stand.pend.delete(c);const[s,z,x,y]=k.split('/');if(!how||s!==stand.main())return;
    if(how==='fail'){if(!N.online()||s==='ustopo'&&!C.photoHere('ustopo',stand.box(+z,+x,+y)))return;stand.key=k} // past the US there is nothing to load up close
    const now=Date.now();if(how==='ok'){stand.ok=now;if(stand.weak){stand.weak=false;stand.say()}}stand.seen.push([now,how]);stand.check()},
  box(z,x,y){const n=2**z,lat=v=>Math.atan(Math.sinh(Math.PI*(1-2*v/n)))*180/Math.PI;return[x/n*360-180,lat(y+1),(x+1)/n*360-180,lat(y)]},
  moved(){stand.since=Date.now()},
  beat(){stand.tick=0;const now=Date.now();/* The page was asleep, so the clocks mean nothing. */if(now-stand.last>4e3){stand.since=stand.ok=now;for(const p of stand.pend.values())p.t=now}
    stand.last=now;stand.check();if(stand.pend.size)stand.tick=setTimeout(stand.beat,1e3)},
  /* A map that keeps arriving, however slowly, is left alone. */
  check(){if(stand.on||stand.trying||stand.hold())return;const now=Date.now();stand.seen=stand.seen.filter(e=>now-e[0]<1e4);const bad=stand.seen.filter(e=>e[1]==='fail').length,p=[...stand.pend.values()],old=p.length?Math.min(...p.map(e=>e.t)):now;
    const why=bad>=stand.FAILS&&bad*2>stand.seen.length?'down':now-old>stand.HUNG&&now-stand.ok>stand.HUNG||p.length&&now-stand.since>stand.SLOW&&now-stand.ok>3e3?'slow':'';if(why&&now>stand.not)stand.start(why)},

  /* ---- switching over, and back ---- */
  /* One request with a time limit. Resolves to whether a picture came. With fresh set, copies kept on the phone or in the browser don't count, and "no such picture" is an answer too: the server is back. */
  async ask(k,fresh){const c=new AbortController,t=setTimeout(()=>c.abort(),stand.PROBE);try{const r=await fetch('/tile/'+k+(fresh?'?fresh':''),{signal:c.signal}),n=r.ok?(await r.arrayBuffer()).byteLength:0;return r.ok?n!==1&&(n>0||!!fresh||k.startsWith('base/')):!!fresh&&r.status===404}catch(e){return false}finally{clearTimeout(t)}},
  /* The stand-in has to answer first. If it doesn't either, the connection is to blame and not the server. */
  async start(why){if(!N.online()||stand.hold())return;stand.trying=true;const from=stand.main(),s=stand.other(),z=Math.max(0,Math.min({weld:12,base:14}[s]||19,Math.floor(map.getZoom())+(s==='base'?0:1))),c=map.getCenter().wrap(),n=2**z,y=Math.floor((1-Math.asinh(Math.tan(c.lat*Math.PI/180))/Math.PI)/2*n);
    const ok=await stand.ask(`${s}/${z}/${Math.floor((c.lng+180)/360*n)}/${y}`);stand.trying=false;if(stand.main()!==from)return;
    /* The first map may have come back while the stand-in was being asked. */
    if(why==='slow'&&!stand.pend.size)return;if(!ok){stand.not=Date.now()+2e4;stand.weak=N.online();stand.from=from;stand.due=true;clearTimeout(stand.t);stand.t=setTimeout(stand.retry,stand.pause);stand.pause=Math.min(3e5,stand.pause*2);return stand.say()}
    if(Date.now()-stand.ended>12e4)stand.wait=3e4;const p=[...stand.pend.values()][0];if(why==='slow'&&p)stand.key=p.k;
    Object.assign(stand,{on:true,mute:0/* how many pictures in a row the first server left unanswered. After a few, the rest get less time, so they don't keep the stand-in waiting. */,why,from,weak:false,due:false,pause:2e4});/* Requests that hang would keep the stand-in waiting in line behind them. */for(const c of[...stand.pend.keys()])c.abort();
    if(stand.full())restyle();else{const y=dress(),i=y.layers.findIndex(l=>l.id==='spare');try{map.addSource('spare',y.sources.spare);map.addLayer(y.layers[i],y.layers[i+1].id);/* OpenStreetMap's picture has these names in it already. */if(s==='osm')src('names',[])}catch(e){restyle()}document.body.classList.add('alt');credit()}
    stand.say();gapNote();stand.later()},
  /* Neither answered. MapLibre doesn't ask again for what failed, so this does, less and less often. */
  async retry(){if(!stand.due||stand.on)return;if(!N.online()||stand.hold())return stand.t=setTimeout(stand.retry,5e3);const from=stand.from,ok=!stand.key||await stand.ask(stand.key,true);if(!stand.due||stand.on||stand.main()!==from)return;if(ok){stand.pause=2e4;stand.stop()}else stand.start('down')},
  /* The first map is tried again with one picture at a time, less and less often. */
  later(){clearTimeout(stand.t);const at=Date.now()+stand.wait;stand.wait=Math.min(6e5,stand.wait*2);const f=async()=>{if(!stand.on)return;if(!N.online())return stand.stop();if(Date.now()<at)return stand.t=setTimeout(f,5e3);const ok=!stand.key||await stand.ask(stand.key,true);if(stand.on)ok?stand.stop():stand.later()};stand.t=setTimeout(f,5e3)},
  clear(){clearTimeout(stand.t);Object.assign(stand,{on:false,weak:false,due:false,seen:[],ok:Date.now(),since:Date.now()});stand.say()},
  stop(){stand.clear();stand.ended=Date.now();restyle()},
  /* Called before each redraw: another style starts with its own server. Topo and Night share one. */
  sync(){const m=stand.main();if(m===stand.cur)return;stand.cur=m;stand.clear();Object.assign(stand,{key:'',wait:3e4,pause:2e4,not:0})},

  /* ---- words ---- */
  say(){const e=$('#alt'),bad=stand.why==='slow'?' slow to load right now':'n\'t loading right now',t=stand.on?{sat:`The satellite photos are${bad}. Showing older, softer ones from NASA until they're back.`,base:`The map is${bad}. Showing OpenStreetMap's own map until it's back.`,osm:`OpenStreetMap is${bad}. Showing Topo until it's back.`,ustopo:`The US government's map is${bad}. Showing Bushline's own until it's back.`}[stand.from]:
      stand.weak&&!flat()?'The map isn\'t loading. Your connection may be weak.':'';if(e.textContent!==t)e.textContent=t;e.hidden=!t;vis.note()}};
