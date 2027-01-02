/* A map server that is down, refuses or hangs: the stand-in takes over, says so, and gives way again. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
(async()=>{R.ctl.inst=['testland'];const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),shot=n=>p.screenshot({path:`${__dirname}/tmp/sb_${n}.png`}),until=(f,t=9000,...a)=>p.waitForFunction(f,{timeout:t},...a).then(()=>1,()=>0),alt=()=>ev(()=>document.querySelector('#alt').hidden?'':document.querySelector('#alt').textContent);try{await zz(2500);
let far=0;const go=()=>ev(x=>map.jumpTo({center:[x,45.6],zoom:12}),-78+(far+=.7)),theme=t=>ev(t=>{S.theme=t;restyle()},t),ill=o=>{R.ctl.ill=o;R.ctl.asked={}},calm=async t=>{ill(null);await ev(()=>{stand.clear();stand.not=0});await theme(t);await zz(1500)};
await ev(()=>close());await theme('sat');await zz(2500);ok('all is well: no stand-in',!await alt()&&await ev(()=>!stand.on&&!map.getSource('spare')));
ok('coarse photos lie under the sharp ones',await ev(()=>{const l=map.getStyle().layers.map(x=>x.id);return l[1]==='sat0'&&l[2]==='sat'&&map.isSourceLoaded('sat0')}));
/* Refused, as a server that limits its visitors does. */
ill({sat:429});await go();ok('refused satellite photos: NASA\'s take over',await until(()=>stand.on&&map.getSource('spare')&&map.isSourceLoaded('spare')));ok('and it says so',/satellite photos aren't loading.*NASA/.test(await alt()),await alt());await zz(600);
ok('under everything else, with its credit',await ev(()=>map.getStyle().layers[1].id==='spare'&&map.getStyle().sources.spare.tiles[0].includes('weld')&&/NASA GIBS/.test(document.querySelector('#attr').textContent)));await shot('sat');
ok('a refusal is not asked again at once',R.ctl.asked.sat<100,R.ctl.asked.sat);
await ev(()=>{stand.wait=100;stand.later()});await zz(6500);ok('stays while the server still refuses',await ev(()=>stand.on));
ill(null);await ev(()=>{stand.wait=100;stand.later()});ok('gives way once the server answers',await until(()=>!stand.on&&!map.getSource('spare')&&document.querySelector('#alt').hidden,12000));await zz(1500);ok('and the photos are back',await ev(()=>{const b=map.getBounds();return map.isSourceLoaded('sat')&&!C.tilesFor([b.getWest(),b.getSouth(),b.getEast(),b.getNorth()],14,14).some(t=>gaps.has('sat/'+t))}));
/* One bad moment is not a failure: each picture gets a second try. */
await calm('topo');await ev(()=>{window.F=fetch;let n=new Set;window.fetch=(u,o)=>{const k=''+u;if(k.startsWith('/tile/base')&&!n.has(k)){n.add(k);return Promise.resolve(new Response('',{status:503}))}return F(u,o)}});await go();await zz(3500);
ok('a passing hiccup is retried',await ev(()=>!stand.on&&![...gaps].some(g=>g.startsWith('base/'))));await ev(()=>{fetch=F});
/* Down. */
ill({base:503});await go();ok('Topo down: OpenStreetMap\'s map takes over',await until(()=>stand.on&&map.getStyle().sources.spare.tiles[0].includes('osm')&&map.isSourceLoaded('spare'))&&/^The map isn't loading right now\. Showing OpenStreetMap/.test(await alt()),await alt());await zz(500);
ok('with the linked credit OpenStreetMap asks for',await ev(()=>{const a=document.querySelector('#attr a');return a&&/openstreetmap.org\/copyright/.test(a.href)&&getComputedStyle(a).pointerEvents==='auto'}));ok('no second warning about the same thing',await ev(()=>!/Map not saved/.test(document.querySelector('#hint').hidden?'':document.querySelector('#hint').textContent)));await shot('topo');
await theme('night');await zz(1500);ok('Night shares the server, so it keeps the stand-in, dimmed',await ev(()=>stand.on&&map.getPaintProperty('spare','raster-brightness-max')<.6));await shot('night');
await theme('sat');await zz(1200);ok('another style starts afresh',await ev(()=>!stand.on&&!map.getSource('spare'))&&!await alt());
/* The picture styles are replaced as a whole. */
await calm('osm');ill({osm:503});await ev(()=>{S.vis.roads=S.vis.tname=0});await go();ok('OpenStreetMap down: Topo takes over',await until(()=>stand.on&&map.getLayer('water'))&&/^OpenStreetMap isn't loading right now\. Showing Topo/.test(await alt()),await alt());await zz(1500);
ok('drawn in full, though its switches are off',await ev(()=>map.getLayoutProperty('min','visibility')==='visible'&&map.getLayoutProperty('tname','visibility')==='none'&&S.theme==='osm'&&!map.getSource('osm')));ok('the tap-for-Topo hint is gone',await ev(()=>!/Tap here for Topo/.test(document.querySelector('#hint').hidden?'':document.querySelector('#hint').textContent)));await shot('osm');
await ev(()=>{S.vis.roads=S.vis.tname=1});ill(null);await ev(()=>{stand.wait=100;stand.later()});ok('and OpenStreetMap comes back',await until(()=>!stand.on&&map.getSource('osm'),12000));
/* Hanging. */
/* Made up in the page, because Chrome opens only six connections to one test server and all would hang. */
await calm('sat');await ev(()=>{window.F=fetch;window.fetch=(u,o)=>(''+u).startsWith('/tile/sat')?new Promise((_,no)=>o.signal.addEventListener('abort',()=>no(new DOMException('','AbortError')))):F(u,o)});await go();ok('a server that hangs counts too',await until(()=>stand.on,14000)&&/slow to load/.test(await alt()),await alt());ok('and doesn\'t hold up the stand-in',await until(()=>map.isSourceLoaded('spare'),6000));await zz(400);await shot('hang');await ev(()=>{fetch=F});
/* Both silent: that is the connection. */
await calm('sat');ill({sat:503,weld:503});await go();ok('when both fail, the connection is named instead',await until(()=>/connection may be weak/.test(document.querySelector('#alt').textContent))&&await ev(()=>!stand.on),await alt());ill(null);await go();ok('and that goes away by itself',await until(()=>document.querySelector('#alt').hidden));
ill({sat:503,weld:503});await go();await until(()=>stand.weak);await ev(()=>{clearTimeout(stand.t)});ill(null);await ev(()=>stand.retry());await zz(2500);ok('without moving the map, it is loaded once the server answers',await ev(()=>!stand.due&&!stand.on&&!map.getStyle().layers.some(l=>l.id==='spare')&&map.isSourceLoaded('sat')&&![...gaps].some(g=>g.startsWith('sat/14')&&C.tilesFor(map.getBounds().toArray().flat(),14,14).includes(g.slice(4)))));
/* The app's way of saying that the server refused, and that there is no such picture. */
await calm('sat');ill({sat:'app'});await go();ok('a refusal is understood in the app too',await until(()=>stand.on)&&/aren't loading/.test(await alt()));
/* Pictures that keep coming, one after the other. */
await calm('sat');await ev(()=>{stand.on=false;const now=Date.now();stand.seen=[];stand.pend.clear();stand.pend.set({abort(){}},{k:'sat/1/1/1',t:now-1500});stand.since=now-6e4;stand.ok=now-1000;stand.check()});await zz(700);ok('a slow map that keeps arriving is left alone',await ev(()=>!stand.on&&!stand.trying));await ev(()=>stand.pend.clear());
await calm('sat');ill({sat:503,weld:3000});await go();await until(()=>stand.trying);await theme('osm');await zz(4000);ok('one style\'s trouble isn\'t held against the next',await ev(()=>!stand.on&&!stand.key&&map.isSourceLoaded('osm')));
/* No signal. */
await calm('sat');ill({sat:503});await go();await until(()=>stand.on);R.ctl.online=false;await ev(()=>{T.online=false});ok('losing the signal ends it',await until(()=>!stand.on,8000)&&!await alt());await go();await zz(2500);ok('no stand-in without a signal',await ev(()=>!stand.on));R.ctl.online=true;await ev(()=>{T.online=true});
/* Topo in the US has the government's own server. */
await calm('topo');await ev(()=>map.jumpTo({center:[-109.55,38.57],zoom:12}));await until(()=>map.getLayer('ustopo'));ill({ustopo:503});await ev(()=>map.jumpTo({center:[-108.9,38.57],zoom:12}));ok('the US map down: Bushline\'s own takes over, and it says so',await until(()=>stand.on&&map.getLayer('water'))&&/^The US government's map isn't loading right now\. Showing Bushline's own/.test(await alt()),await alt());
ill(null);await ev(()=>{stand.wait=100;stand.later()});ok('and comes back',await until(()=>!stand.on&&map.getLayer('ustopo'),12000)&&!await alt());
const e=await ev(()=>T.errs);ok('no errors',!e.length,e.join())}catch(e){console.log('ERR',e.stack);await shot('err')}await b.close();srv.close()})();
