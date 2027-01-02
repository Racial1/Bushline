/* The credits on the map: all of them for five seconds at the start, then only what two sources ask for while their pictures show. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
(async()=>{R.ctl.inst=['testland'];const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),line=()=>ev(()=>document.querySelector('#attr').textContent),till=async f=>{for(let i=0;i<48;i++){if(await f())return true;await zz(250)}return false},shot=n=>p.screenshot({path:`${__dirname}/tmp/cr_${n}.png`});try{
await p.waitForFunction(()=>window.map&&!document.querySelector('#splash'));await ev(()=>{S.fire=false;cred.show();map.jumpTo({center:[-78.3,45.3],zoom:11})});
ok('first start: the safety note covers them, so the time waits',await ev(()=>!document.querySelector('#safe').hidden&&cred.left===5e3));await zz(1500);ok('and still waits',await ev(()=>cred.left===5e3));
await ev(()=>{document.querySelector('#safe').hidden=true;close()});await zz(1500);ok('then all credits are in view',/OpenMapTiles.*OpenStreetMap contributors.*Terrain/.test(await line())&&await ev(()=>{const r=document.querySelector('#attr').getBoundingClientRect();return r.height>8&&r.bottom<=innerHeight&&document.elementFromPoint(r.left+5,r.top+3)!=null}),await line());await shot('start');
ok('with links',await ev(()=>document.querySelector('#attr a').href==='https://www.openstreetmap.org/copyright'));
ok('an open screen stops the clock',await ev(async()=>{settings();await new Promise(r=>setTimeout(r,300));const t=cred.left;await new Promise(r=>setTimeout(r,1200));const s=cred.left===t;close();return s}));
ok('gone after five seconds',await till(async()=>await line()===''));ok('and take no room',await ev(()=>document.querySelector('#attr').offsetHeight===0));await shot('after');
ok('another style brings nothing back',await ev(async()=>{S.theme='night';restyle();await new Promise(r=>setTimeout(r,1500));return document.querySelector('#attr').textContent===''}));
await ev(()=>{S.theme='sat';restyle();map.jumpTo({zoom:8})});ok('Satellite from afar: EOX as it asks',await till(async()=>await line()==='© EOX'&&await ev(()=>/license/.test(document.querySelector('#attr a').href))),await line());await zz(1500);await shot('eox');
await ev(()=>{pinfo.top=async()=>({s:'on',z:16})});await ev(()=>map.jumpTo({zoom:15}));ok('closer, with government photos all over: gone',await till(async()=>await line()===''),await line());
await ev(()=>{let n=0;pinfo.top=async()=>({s:++n%5?'on':'sat',z:14});map.jumpTo({zoom:15.5})});ok('one corner still shows EOX\'s: back',await till(async()=>await line()==='© EOX'),await line());
await ev(()=>{S.theme='osm';restyle()});await zz(1000);ok('OpenStreetMap style: its credit stays',await line()==='© OpenStreetMap',await line());
ok('About has them all',await ev(()=>{about();const t=document.querySelector('#sb').textContent;return['OpenStreetMap contributors','OpenMapTiles','EOxCloudless','Land Information New Zealand','ArcticDEM','Avalanche Canada','Report a map issue'].every(w=>t.includes(w))}));
}catch(e){console.log('ERR',e.message)}await b.close();srv.close();process.exit()})();
