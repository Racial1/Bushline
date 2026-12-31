const R=require('./rig'),C=require('../assets/www/core.js'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
/* The same made-up hills as rig.js, read straight from the formula: what the app should find from the tiles. */
const h=([lon,lat])=>380+60*Math.sin(lon*90)*Math.cos(lat*110)+35*Math.sin(lon*260+lat*200);
(async()=>{R.ctl.inst=['testland'];const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),clk=s=>p.$eval(s,e=>e.click()),txt=s=>p.$eval(s,e=>e.innerText),shot=n=>p.screenshot({path:`${__dirname}/tmp/m_${n}.png`});try{await zz(4000);
const tap=async q=>{const o=await ev(q=>{const r=map.project(q);return[r.x,r.y]},q);await p.mouse.click(...o);await zz(500)},drawn=l=>ev(l=>map.getLayer(l)?map.queryRenderedFeatures({layers:[l]}).length:0,l),num=async s=>parseFloat((await txt(s)).replace(/,/g,''));
const a=[R.ox-.02,R.oy+.075],c=[R.ox+.02,R.oy+.085],d=[R.ox+.015,R.oy+.055];await ev(()=>{sk&&sk.click()});
await ev((x,y)=>map.jumpTo({center:[x,y],zoom:12}),R.ox,R.oy+.05);await zz(2500);
await clk('[data-s=route]');await zz(500);await shot('route');ok('tool sits in the Route tab',/Measure distance or area/.test(await txt('#sb')));await clk('#ms');await zz(500);ok('opens with the crosshair',await ev(()=>sheet.id==='measure'&&!cross.hidden));
await tap(a);ok('one point asks for the next',/add the next point/.test(await txt('#sb')));await tap(c);await zz(1500);
const L=C.hav(a,c),P=[...Array(2001)].map((_,i)=>h([a[0]+(c[0]-a[0])*i/2000,a[1]+(c[1]-a[1])*i/2000])),T={up:P.reduce((s,v,i)=>i?s+Math.max(0,v-P[i-1]):0,0)};let g=0;const k=Math.round(120/L*2000);for(let i=k;i<P.length;i++)g=Math.max(g,Math.abs(P[i]-P[i-k])/120);
ok('distance',Math.abs(await num('#sb .big b')*1000-L)<30,await txt('#sb'));
ok('climb matches the ground',Math.abs(await num('#mu')-T.up)<T.up*.05+3,await txt('#mu')+' for '+T.up);
ok('steepest part matches the ground',Math.abs(await num('#mg')-Math.atan(g)*180/Math.PI)<=1.5,await txt('#mg')+' for '+Math.atan(g)*180/Math.PI);
ok('steepest part is red on the map',await drawn('ms_s')>0&&await drawn('ms_l')>0);await shot('line');
await ev(()=>{S.theme='sat';restyle()});await zz(3000);ok('line survives a change of map look',await drawn('ms_l')>0&&await drawn('ms_s')>0);await ev(()=>{S.theme='topo';restyle()});await zz(2500);
const o=await ev(q=>{const r=map.project(q);return[r.x,r.y]},c);await p.mouse.move(...o);await p.mouse.down();await p.mouse.move(o[0]-20,o[1]+20,{steps:4});await p.mouse.move(o[0]-40,o[1]+40,{steps:4});await p.mouse.up();await zz(900);
ok('dragging a point moves it and adds none',await ev(c=>measure.pts.length===2&&Core.hav(measure.pts[1],c)>300,c));await ev(c=>{measure.pts[1]=c;measure.show()},c);
await clk('[data-k=mode] [data-v=area]');await zz(300);ok('two points are not an area',/1 more point/.test(await txt('#sb')));await tap(d);await tap([R.ox-.025,R.oy+.055]);
const ring=[a,c,d,[R.ox-.025,R.oy+.055]],m=111195,kx=Math.cos(R.oy*Math.PI/180),sh=Math.abs(ring.reduce((s,q,i)=>{const r=ring[(i+1)%4];return s+(q[0]-R.ox)*kx*(r[1]-R.oy)-(r[0]-R.ox)*kx*(q[1]-R.oy)},0))/2*m*m;
ok('area',Math.abs(await num('#sb .big b')*1e6-sh)<sh*.02,await txt('#sb')+' for '+sh);ok('area is filled in',await drawn('ms_a')>0&&!await drawn('ms_s'));await shot('area');
await ev(()=>{const q=measure.pts;[q[1],q[2]]=[q[2],q[1]];measure.show()});ok('crossed outline gives no number',/crosses itself/.test(await txt('#sb'))&&await txt('#sb .big b')==='–');
await clk('#x');await zz(900);ok('closing clears the map',!await drawn('ms_l')&&await ev(()=>!document.querySelector('.mdot')));await clk('[data-s=route]');await clk('#ms');await zz(500);ok('points come back',await ev(()=>measure.pts.length===4&&document.querySelectorAll('.mdot').length===4));
await clk('#mz');ok('undo',await ev(()=>measure.pts.length===3));await clk('#mc');ok('clear',await ev(()=>measure.pts.length===0));await clk('[data-k=mode] [data-v=line]');
await ev((x,y)=>{put('wp/a',{id:'a',name:'Camp',type:'camp',x,y});return wps.draw()},...a);await zz(300);await clk('.pin');ok('tapping a waypoint measures from it',await ev(a=>sheet.id==='measure'&&Core.hav(measure.pts[0],a)<1,a));
await ev(a=>{close();return detail(a,[])},a);await zz(500);await shot('spot');await clk('[data-d=ms]');await zz(400);ok('measure from a spot',await ev(()=>measure.pts.length===1&&sheet.id==='measure'));
await ev(()=>{const q=[...measure.pts[0]];measure.pts.push([q[0]+3,q[1]]);measure.show()});await zz(500);ok('very long line says why there is no climb',/up to 100 km/.test(await txt('#mh'))&&await txt('#mu')==='–');
/* No signal. First nothing saved, then half the line, then all of it, then only rough hills. */
R.ctl.online=false;await ev(()=>{T.online=false});const go=async()=>{await ev((a,c)=>{elev.c.clear();measure.mode='line';measure.pts=[a,c];measure.show()},a,c);await zz(900)},save=(z,q)=>ev((z,q)=>Promise.all([...new Set(q.map(p=>Core.tilesFor([...p,...p],z,z)[0]))].map(t=>fetch('/save/dem/'+t))).then(r=>r.length),z,q);
await go();ok('no saved hills: distance still works, climb is not made up',/No hills are saved/.test(await txt('#mh'))&&await txt('#mu')==='–'&&await txt('#mg')==='–'&&await num('#sb .big b')>3,await txt('#sb'));await shot('nohills');
await save(8,[a,c]);await go();ok('rough hills are refused',/too coarse/.test(await txt('#mh'))&&await txt('#mu')==='–',await txt('#mh'));
const mid=[(a[0]+c[0])/2,(a[1]+c[1])/2],e=[a[0]-.09,a[1]];await save(12,[a]);await ev((a,e)=>{elev.c.clear();measure.pts=[e,a];measure.show()},a,e);await zz(900);ok('half saved hills are refused',/only part of this line/.test(await txt('#mh'))&&await txt('#mu')==='–',await txt('#mh'));
await save(12,[a,mid,c]);await go();await shot('offline');ok('saved hills work with no signal',Math.abs(await num('#mu')-T.up)<T.up*.05+3,await txt('#sb'));
/* The units setting is not in this version. Its two helpers are enough to switch the tool over. */
ok('switches to miles with the units helpers',await ev(()=>{window.imp=()=>true;window.hgt=m=>Math.round(m/.3048)+' ft';measure.show();const r=[measure.dist(3218.7),measure.dist(100),measure.size(4046.86*20),measure.hgt(100)];delete window.imp;delete window.hgt;return r.join()})==='2.00 mi,328 ft,20.0 acres,328 ft');
const E=await ev(()=>T.errs);ok('no errors',!E.length,E.join())}catch(e){console.log('ERR',e.stack);await shot('err')}await b.close();srv.close()})();
