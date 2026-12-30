const R=require('./rig'),A=require('assert'),zz=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const{b,p,srv}=await R.start(),shot=n=>p.screenshot({path:`${__dirname}/tmp/s_${n}.png`}),ev=(f,...a)=>p.evaluate(f,...a),txt=s=>p.$eval(s,e=>e.innerText),clk=s=>p.$eval(s,e=>e.click());
const ok=(n,v,x='')=>{console.log(v?'PASS':'FAIL',n,v?'':x)};const until=async(f,t=90000)=>{const e=Date.now()+t;while(Date.now()<e){if(await ev(f))return true;await zz(300)}return false};
try{await until(()=>typeof cells!=='undefined'&&map&&map.loaded&&map.loaded());
await zz(3000);ok('safety note on first start, map still usable',await ev(()=>!safe.hidden&&/private land/.test(safe.innerText)&&document.elementFromPoint(196,300).closest('#map')!==null));await shot('safe');await clk('[data-s=rec]');await zz(500);ok('safety note steps aside for sheets',await ev(()=>getComputedStyle(safe).display==='none'));await clk('#x');await zz(500);await clk('#sk');ok('safety note closes',await ev(()=>safe.hidden));
await ev((x,y)=>map.jumpTo({center:[x,y],zoom:8.8}),R.ox,R.oy-.08);await zz(4000);
await clk('[data-s=offline]');await zz(500);console.log(await txt('#est'));await shot('off');await clk('#go');ok('download finishes',await until(()=>!!document.querySelector('#v'),200000));console.log(await txt('#sb'));await shot('area');
ok('failure is reported',/Ontario forest roads/.test(await txt('#sb')));ok('retry worked and no US calls',!R.ctl.log.some(u=>/usda|blm/.test(u)));

await clk('#x');await zz(1500);R.ctl.online=false;await p.evaluateOnNewDocument(()=>{T.online=false});await p.reload();await until(()=>typeof cells!=='undefined'&&map&&map.loaded&&map.loaded());await zz(3000);ok('safety note shows once',await ev(()=>safe.hidden));
await ev((x,y)=>map.jumpTo({center:[x,y],zoom:11.6}),R.ox-.01,R.oy+.05);await zz(3500);await shot('map');
ok('trails drawn offline after restart',await ev(()=>map.queryRenderedFeatures({layers:['t_track','t_atv','t_hike']}).length)>3);
ok('hiking trail outside vehicle use kept',await ev(()=>map.queryRenderedFeatures({layers:['t_hike']}).length)>0);
const tap=async(q)=>{await ev(q=>map.jumpTo({center:q,zoom:12.5}),q);await zz(1800);const o=await ev(q=>{const r=map.project(q);return[r.x,r.y]},q);await p.mouse.click(...o);await zz(900)};
await ev(()=>map.jumpTo({center:[-76.9,46.3],zoom:12}));await until(()=>/not saved here/.test(hint.textContent)&&/Lakes/.test(hint.textContent),12000);ok('unsaved ground is flagged',await ev(()=>!hint.hidden&&/not saved here/.test(hint.textContent)),await txt('#hint'));await tap(R.t2[7]);console.log('---',(await txt('#sheet')).slice(0,700));ok('trail details',/Rock Ledge/.test(await txt('#sh'))&&/Hard/.test(await txt('#sb')));ok('crown land + private warning',/Private lots/.test(await txt('#sb')));await shot('detail');
const Y=new Date().getFullYear();ok('trail shows source, date and that difficulty is estimated',new RegExp('Source: OpenStreetMap, copied .*'+Y).test(await txt('#sb'))&&/estimated from map tags/.test(await txt('#sb'))&&/Source: Ontario Crown Land Use Policy Atlas/.test(await txt('#sb')));
await clk('[data-d=fix]');await zz(500);await shot('fix');ok('OSM trail links to that way',await ev(()=>document.querySelector('#sb a').href)==='https://www.openstreetmap.org/way/3');await clk('[data-d=send]');ok('link can be shared offline',await ev(()=>!T.online&&/way\/3$/.test(T.shared.pop())));await clk('[data-d=back]');await zz(900);ok('back to the trail',/Rock Ledge/.test(await txt('#sh')));
await clk('#x');await tap(await ev(async()=>{for(const id of cells.have){const g=(await cells.load(id)).g[0];if(g){const l=Core.lineCoords(g.g);return l[l.length>>1]}}}));ok('government trail shows its source',/Test Rail Trail/.test(await txt('#sh'))&&/Source: Ontario Trail Network, copied/.test(await txt('#sb')),await txt('#sb'));await shot('gov');await clk('[data-d=fix]');await zz(500);await shot('fixgov');ok('government trail names its owner',/Province of Ontario/.test(await txt('#sb'))&&await ev(()=>!document.querySelector('#sb a')));await clk('[data-d=send]');ok('details can be sent to them',await ev(()=>/Test Rail Trail\nSource: Ontario Trail Network.*\nPosition: 4/.test(T.shared.pop())));
await clk('#x');await tap(R.e1);ok('camp',/Ridge Camp/.test(await txt('#sh')));ok('place shows its source',/Source: OpenStreetMap, copied/.test(await txt('#sb')));await clk('[data-d=fix]');await zz(400);ok('place links to its node',await ev(()=>document.querySelector('#sb a').href)==='https://www.openstreetmap.org/node/1');await clk('#x');
// GPS + route
await ev((x,y)=>nat.loc(x,y,300,0,null,5,Date.now(),false),...R.hw[24]);
await clk('[data-s=route]');await zz(300);await ev(q=>route.add(q),R.hw[24]);await ev(q=>route.add(q),R.e1);await zz(1200);console.log('---',await txt('#sb'));await shot('route');
const L=await ev(()=>route.legs.flat().map(l=>l.w&&l.w.i));ok('route snaps to road then trail',L.includes(1)&&L.includes(2)&&!L.includes(null),L.join());
ok('profile offline',/Climb \d+/.test(await txt('#sb')));
await clk('#sv');await zz(200);await p.type('#nm','Camp run');await clk('#ok');
await clk('[data-s=route]');await zz(300);await clk('#gn');await zz(500);
const c=await ev(()=>nav.c);const D=[];for(let i=1;i<c.length;i++)for(let k=0;k<8;k++)D.push([0,1].map(a=>c[i-1][a]+(c[i][a]-c[i-1][a])*k/8));D.push(c[c.length-1]);for(let i=0;i<D.length;i++)await ev((x,y)=>nat.loc(x,y,300,8,20,5,Date.now(),false),...D[i]);await zz(600);
console.log('said',await ev(()=>T.said));ok('arrives',/arrived/.test(await txt('#nav')));
for(let i=0;i<4;i++)await ev((x,y)=>nat.loc(x+.01,y+.01,300,8,20,5,Date.now(),false),...c[c.length-1]);ok('off route alert',await ev(()=>T.buzzed)===1&&/Off route/.test(await txt('#nav')));await ev((x,y)=>nat.loc(x,y,300,8,20,5,Date.now(),false),...c[10]);ok('back on route anywhere on the line',!/Off route/.test(await txt('#nav')));await zz(1200);await ev(()=>map.jumpTo({zoom:13}));await zz(2500);await shot('nav');await clk('#ns');
// record
await clk('[data-s=rec]');await zz(200);await clk('#rg');await zz(300);await ev(t=>{T.pts=t.map((q,i)=>[i+1,T.rec+i*60000,q[0],q[1],300,5,5])},R.t1);await zz(2600);console.log('---',await txt('#sb'));await clk('#bt');await zz(300);ok('backtrack',await ev(q=>nav.on&&nav.c[nav.c.length-1][0]===q,R.t1[0][0]));await ev(()=>nav.stop());await clk('[data-s=rec]');await clk('#re');await zz(700);await clk('#ok');await zz(300);
// waypoint, gpx, search
await clk('[data-s=mark]');await zz(200);await p.type('#wn','Truck & <b>');await clk('#ws');await zz(300);
await clk('[data-s=saved]');await zz(500);console.log('---',await txt('#sb'));await shot('saved');ok('saved lists',/Camp run/.test(await txt('#sb'))&&/Truck & <b>/.test(await txt('#sb')));
await clk('#ex');await zz(500);const x=await ev(()=>T.saved);ok('gpx export',/<trkpt/.test(x[1])&&/<rtept/.test(x[1])&&/Truck &amp; &lt;b&gt;/.test(x[1]));require('fs').writeFileSync(__dirname+'/tmp/t.gpx',x[1]);
const f=await p.$('#file');await f.uploadFile(__dirname+'/tmp/t.gpx');await zz(1200);ok('gpx import',/Imported 3/.test(await txt('#toast')),await txt('#toast'));
require('fs').writeFileSync(__dirname+'/tmp/o.gpx','<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/0" version="1.0" creator="Other app"><wpt lat="45.1" lon="-77.9"><name>Spot</name><sym>Campground</sym></wpt><trk><trkseg><trkpt lat="45.1" lon="-77.9"/><trkpt lat="45.11" lon="-77.9"/></trkseg></trk></gpx>');await f.uploadFile(__dirname+'/tmp/o.gpx');await zz(1200);ok('gpx from another app, saved with no signal',/Imported 2/.test(await txt('#toast'))&&await ev(async()=>!T.online&&(await wps.all()).some(w=>w.name==='Spot'&&w.type==='camp')),await txt('#toast'));
await clk('#x');await clk('#q');await zz(300);await p.type('#sq','test');await zz(200);console.log('---',await txt('#sr'));ok('search',/Test Lake/.test(await txt('#sr'))&&(await txt('#sr')).split('Test Rail Trail').length===2);await ev(()=>{sq.value='';});await p.type('#sq','45.1, -77.9');ok('coords',/Coordinates/.test(await txt('#sr')));await clk('#sr [data-i]');await zz(800);await clk('#x');
for(const t of['sat','night'])await ev(t=>{S.theme=t;restyle()},t),await zz(2500);await ev((x,y)=>map.jumpTo({center:[x,y],zoom:12}),R.ox,R.oy+.06);await zz(3000);await shot('night');
await clk('#layersB');await zz(300);await shot('layers');await clk('[data-k=d3]');await clk('#x');await zz(3500);await shot('3d');
await clk('[data-s=offline]');await zz(400);await clk('[data-a]');await zz(200);await clk('#d');await clk('#d');await zz(600);ok('delete area',await ev(()=>Native.keys('cell/')==='[]'&&Native.keys('area/')==='[]'));
console.log('page errors',await ev(()=>T.errs));
}catch(e){console.log('ERR',e.stack);await shot('err')}
await b.close();srv.close()})();
