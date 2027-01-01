/* The order in which map pictures are asked for, and the few that are asked for early.
   Shares S, C, N, map, nav, offline and stand with app.js, whose tile() waits for its turn here. */
const lineup={max:12,wait:[],busy:{},n:0,
  /* MapLibre hands over everything the screen needs. The coarse photos go first because a few cover it all, then what is nearest the middle. The worldwide photos come last where a sharper government photo will lie on top. */
  under(z,x,y){const b=stand.box(z,x,y);return Object.keys(C.PHOTOS).some(k=>k!=='ustopo'&&z>=C.PHOTOS[k].z0&&map.getSource(k)&&C.photoHere(k,b))},
  score(e,c,zoom){const n=2**e.z,k=2**zoom*2,dx=Math.abs((e.x+.5)/n-c.x),dy=Math.abs((e.y+.5)/n-c.y);return(e.under?50:e.z<Math.round(zoom)?-100:0)+Math.hypot(Math.max(0,Math.min(dx,1-dx)-.5/n),Math.max(0,dy-.5/n))*k},
  /* Resolves to a function that gives the place back. No server gets every place, so that one that hangs can't stop the rest. Servers that draw each picture on request take seconds, so they get the fewest (the same ones as in MainActivity.java). Czechia's terms ask not to overload its server, so that one never gets more than four. */
  turn(k,signal){const[s,z,x,y]=k.split('/'),e={s,z:+z,x:+x,y:+y};return new Promise((ok,no)=>{if(signal.aborted)return no(new DOMException('Not needed','AbortError'));
    try{e.under=s==='sat'&&lineup.under(e.z,e.x,e.y)}catch(x){}
    e.go=()=>{signal.removeEventListener('abort',e.off);lineup.n++;lineup.busy[s]=(lineup.busy[s]||0)+1;let done;ok(()=>{if(done)return;done=1;lineup.n--;lineup.busy[s]--;lineup.next()})};
    e.off=()=>{lineup.wait=lineup.wait.filter(w=>w!==e);no(new DOMException('Not needed','AbortError'))};signal.addEventListener('abort',e.off,{once:true});lineup.wait.push(e);
    /* Pictures of one view arrive together, so they are put in order first. */if(!lineup.soon){lineup.soon=1;queueMicrotask(()=>{lineup.soon=0;lineup.next()})}})},
  next(){if(!lineup.wait.length||lineup.n>=lineup.max)return;const m=map&&map.getCenter?maplibregl.MercatorCoordinate.fromLngLat(map.getCenter().wrap()):{x:.5,y:.5},zoom=map&&map.getZoom?map.getZoom():0,each=Math.ceil(lineup.max*.75);
    for(const e of lineup.wait)e.at=lineup.score(e,m,zoom);lineup.wait.sort((a,b)=>a.at-b.at);
    for(let i=0;i<lineup.wait.length&&lineup.n<lineup.max;){const e=lineup.wait[i];if((lineup.busy[e.s]||0)>=(e.s==='cz'?4:/^(lidar|yka?|naip|pt|wa|sa|nt|us_(ct|in|md|nc|ny|oh|pa|wv))$/.test(e.s)?Math.max(4,lineup.max/4):each)){i++;continue}lineup.wait.splice(i,1);e.go()}}};
/* When the map rests, the photos for one step closer are fetched for the middle of the screen. Only photos that may be kept, and not Czechia's, to go easy on its server: OpenStreetMap doesn't allow asking for what isn't looked at. Never on mobile data, and it stops as soon as the map moves. */
const ahead={MAX:16,REST:700,seen:new Set,not:0,c:null,t:0,
  ok:()=>S.theme==='sat'&&!S.recent&&N.online()&&!N.metered()&&!(typeof saver!=='undefined'&&saver.on())&&!document.hidden&&!stand.on&&!stand.weak&&!stand.hold()&&!offline.busy&&!nav.on&&!lineup.n&&!lineup.wait.length&&Date.now()>ahead.not,
  list(){const zoom=map.getZoom(),m=maplibregl.MercatorCoordinate.fromLngLat(map.getCenter().wrap()),r=map.getContainer(),W=r.clientWidth/4,H=r.clientHeight/4,L=[],names=Object.keys(C.PHOTOS).filter(k=>k!=='ustopo'&&!C.PHOTOS[k].web&&!C.PHOTOS[k].max&&map.getSource(k));
    for(const s of[...names,'sat']){const q=map.getSource(s);if(!q)continue;const z=Math.round(zoom+Math.log2(512/q.tileSize))+1;if(z<q.minzoom||z>Math.min(q.maxzoom,C.PHOTOS[s]?C.PHOTOS[s].z1:14))continue;/* what the server has, though the style may stretch past it */const n=2**z,px=512*2**zoom/n,cx=m.x*n,cy=m.y*n;
      for(let y=Math.max(0,Math.floor(cy-H/px));y<=Math.min(n-1,Math.floor(cy+H/px));y++)for(let i=Math.floor(cx-W/px);i<=Math.floor(cx+W/px);i++){const x=(i%n+n)%n,p=C.PHOTOS[s];if(p?!C.photoHere(s,stand.box(z,x,y)):lineup.under(z,x,y))continue;L.push([Math.hypot(i+.5-cx,y+.5-cy)*px,`${s}/${z}/${x}/${y}`])}}
    return L.sort((a,b)=>a[0]-b[0]).slice(0,ahead.MAX).map(e=>e[1]).filter(k=>!ahead.seen.has(k))},
  rest(){if(!ahead.t)ahead.t=setTimeout(()=>{ahead.t=0;ahead.go()},ahead.REST)},
  stop(){clearTimeout(ahead.t);ahead.t=0;if(ahead.c)ahead.c.abort();ahead.c=null},
  async go(){if(ahead.c||!ahead.ok())return;const c=ahead.c=new AbortController,L=ahead.list();let bad=0;if(ahead.seen.size>3e3)ahead.seen.clear();
    await Promise.all([0,1,2,3].map(async()=>{for(let k;!c.signal.aborted&&bad<2&&(k=L.shift());)try{const r=await fetch('/tile/'+k,{signal:c.signal,priority:'low'}),n=r.ok?(await r.arrayBuffer()).byteLength:0;if(n>1||r.status===404||r.ok&&!n)ahead.seen.add(k);else bad++}catch(e){if(!c.signal.aborted)bad++}}));
    if(bad>1)ahead.not=Date.now()+6e4;if(ahead.c===c)ahead.c=null}};
