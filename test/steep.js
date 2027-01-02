/* Steepness, slope direction and avalanche forecasts in the app, with made-up heights and forecasts from rig.js and avy.fix.js. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
(async()=>{const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),clk=s=>p.$eval(s,e=>e.click()),shot=n=>p.screenshot({path:`${__dirname}/tmp/s_${n}.png`}),txt=s=>p.$eval(s,e=>e.textContent),
  till=async(f,...a)=>{for(let i=0;i<60;i++){if(await ev(f,...a))return true;await zz(200)}return false},go=(x,y,z)=>ev(q=>map.jumpTo({center:q.slice(0,2),zoom:q[2]}),[x,y,z]);
try{await p.waitForFunction(()=>window.map&&document.querySelector('#attr').textContent);await p.evaluate(()=>{cred.left=0;cred.show()});await zz(3500);await ev(()=>{const g=[...document.querySelectorAll('button')].find(b=>b.textContent==='Got it');if(g)g.click()});
/* the middle of a z15 tile's bank, and the part with no survey */
const n=2**15,lon=X=>X/n*360-180,lat=Y=>Math.atan(Math.sinh(Math.PI*(1-2*Y/n)))*180/Math.PI,X=Math.floor((R.ox+180)/360*n),Y=Math.floor((1-Math.asinh(Math.tan(R.oy*Math.PI/180))/Math.PI)/2*n),bank=[lon(X+.5),lat(Y+.4)],none=[lon(X+.5),lat(Y+.9)];
await go(...bank,14);await clk('#layersB');await zz(300);await clk('[data-k=slope]');
ok('sharp heights show a bank the old ones miss',await till(()=>/^Middle of the map: about 45°, facing east$/.test(document.querySelector('#slh').textContent)),await txt('#slh'));
ok('ground without a survey falls back to the hills',await ev(async(a,b)=>{const s=await steep.tile(15,a,b);return s.sharp>3e4&&s.sharp<6e4&&!s.p.some(isNaN)},X,Y));
ok('the shading is on the map',await ev(()=>map.getSource('slope').tiles[0].startsWith('slope://deg/')&&!!map.getLayer('slope')));await shot('deg');
await clk('[data-k=slopeBy] [data-v=dir]');await zz(1500);ok('it can show which way slopes face',await ev(()=>S.slopeBy==='dir'&&map.getSource('slope').tiles[0].startsWith('slope://dir/')&&document.querySelectorAll('#sll span').length===8));await shot('dir');
await clk('[data-k=slopeBy] [data-v=deg]');await zz(800);
/* a slow service: the hills first, the sharp ones when they come */
R.ctl.sharpSlow=4500;await ev(()=>{steep.got.clear();steep.mem.clear()});const t0=Date.now();ok('a slow service doesn\'t hold up the shading',await ev(async(a,b)=>{const s=await steep.tile(15,a,b);return s.sharp===0&&!s.p.some(isNaN)},X,Y)&&Date.now()-t0<4200);
ok('the sharp heights are used once they arrive',await till(async(a,b)=>{const s=await steep.tile(15,a,b);return s.sharp>3e4},X,Y));R.ctl.sharpSlow=0;
const wipe=()=>ev(()=>{steep.got.clear();steep.mem.clear();steep.bad.clear()});
await wipe();R.ctl.sharpFail='hus';R.ctl.fails=0;ok('a US service in trouble doesn\'t hold back Canada\'s lidar',await ev(async(a,b)=>(await steep.tile(15,a,b)).sharp>3e4,X,Y));
await ev(()=>{let n=0;const f=steep.redo;T.redo=()=>n;steep.redo=()=>{n++;f()};restyle()});await till(()=>!steep.busy&&!steep.q.length);await zz(2500);const f1=R.ctl.fails,r1=await ev(()=>T.redo());await ev(()=>steep.redo());await zz(3000);ok('and isn\'t asked over and over',R.ctl.fails===f1&&f1<=24&&await ev(()=>T.redo())<=r1+1,[f1,R.ctl.fails,r1,await ev(()=>T.redo())]);R.ctl.sharpFail='';
await wipe();R.ctl.sharpMax=13;await ev(()=>{T.online=false});ok('with no signal, a coarser saved tile is used close in',await ev(async(a,b)=>(await steep.tile(15,a,b)).sharp>3e4,X,Y));await ev(()=>{T.online=true});R.ctl.sharpMax=0;
R.ctl.sharpNone=1;await wipe();ok('with no sharp heights the hills still shade',await ev(async(a,b)=>{const s=await steep.tile(15,a,b);return s&&s.sharp===0},X,Y));
ok('hills that are too coarse give no number',await ev(async q=>{const f=elev.tile;elev.tile=(z,x,y)=>z>10?null:f(z,x,y);steep.mem.clear();const a=await steep.at(q);S.slope=false;const b=await steep.at(q);S.slope=true;elev.tile=f;steep.mem.clear();return a===null&&b===null},bank));R.ctl.sharpNone=0;await wipe();
await ev(q=>{close();spot(q)},bank).catch(()=>{});await zz(600);
const c=R.ctl.sharp;await go(...bank,11);await zz(1500);ok('sharp heights are only fetched close in',R.ctl.sharp===c);
/* avalanche forecasts */
await go(-77.8,44.95,9);await zz(500);ok('nothing is asked of the avalanche services while the switch is off',!R.ctl.log.some(u=>/avalanche/.test(u)));
await clk('#layersB');await zz(300);await clk('[data-k=avy]');ok('the forecast loads',await till(()=>/^Loaded just now/.test(document.querySelector('#avs').textContent)),await txt('#avs'));await zz(1500);
ok('only the services near the map are asked',R.ctl.log.some(u=>/avalanche\.ca/.test(u))&&R.ctl.log.some(u=>/avalanche\.org\/v2/.test(u))&&!R.ctl.log.some(u=>/nve|slf|report/.test(u)));
ok('no credit on the map',!/Avalanche/.test(await txt('#attr')),await txt('#attr'));
const look=()=>ev(()=>avy.all().map(z=>[z.n,Avy.now(z,Date.now()).st]).join(';'));ok('ratings that ran out lose their colour',/Ridge Zone,lv;Expired Zone,old;Early Zone,info;Extreme Range,lv;Info Range,info;Off Range,none;Old Range,old/.test(await look()),await look());await ev(()=>close());await zz(800);await shot('avy');
const tap=async q=>{await go(...q,9);await zz(900);const a=await ev(q=>{const p=map.project(q);return[p.x,p.y]},q);await p.touchscreen.tap(...a);await zz(900);return ev(()=>document.querySelector('#sb').textContent)};
let t=await tap([-78.12,45.07]);ok('a tapped zone shows its danger',/Avalanche danger: 4 High/.test(t),t.slice(0,300));await shot('tap');
await clk('[data-d=av]');await zz(500);t=await txt('#sb');ok('the forecast opens',/4 High/.test(t)&&/Wind slabs near ridges/.test(t)&&/Treeline/.test(t)&&/Be careful with wind-loaded/.test(t)&&/Avalanche Canada/.test(t),t.slice(0,500));
ok('it links to the full forecast',await ev(()=>[...document.querySelectorAll('#sb a')].some(a=>a.href==='https://avalanche.ca/forecasts/a')));ok('nothing in a forecast can run as code',await ev(()=>!T.hacked&&!document.querySelector('#sb script')));await shot('zone');
/* time passes with the forecast open and the map moving: the timer is sped up, and the zones are made to end now */
await ev(()=>{const f=Date.now;T.now=f;clearInterval(avy.tm);avy.tm=setInterval(()=>avy.sync(),1000);T.online=false;Date.now=()=>f()+36e5*22});for(let i=0;i<8;i++){await ev(i=>map.jumpTo({center:[-78.12+i*.001,45.07]}),i);await zz(300)}
ok('ratings lose their colour while the map keeps moving',await ev(async()=>(await map.getSource('avy').getData()).features.filter(f=>f.properties.s==='lv').length===0));t=await txt('#sb');ok('an open forecast says it has run out',/This forecast is out of date/.test(t),t.slice(0,200));
await ev(()=>{Date.now=()=>T.now()-864e5});await zz(1500);t=await txt('#sb');ok('a phone clock that is behind is not trusted',/clock looks wrong/.test(t),t.slice(0,200));await ev(()=>{Date.now=T.now;T.online=true;clearInterval(avy.tm);avy.tm=0;avy.sync()});await zz(500);
await clk('[data-d=back]');await zz(500);ok('back goes to the place',/Avalanche danger/.test(await txt('#sb')));
t=await tap([-77.9,45.07]);await clk('[data-d=av]');await zz(400);t=await txt('#sb');ok('a forecast that ran out says so before anything else',/^.{0,60}This forecast is out of date/.test(t)&&!/good until/.test(t),t.slice(0,200));await shot('old');
/* no signal: the saved copy, with its age */
await p.reload();await ev(()=>{T.online=false});await zz(3500);await ev(()=>avy.sync());ok('the last copy is there without a signal',await till(()=>avy.all().length===7));
R.ctl.avyDown=1;await ev(()=>{T.online=true;for(const k in avy.z)avy.z[k].t-=36e5*2;avy.sync()});await zz(1200);await clk('#layersB');await zz(400);ok('a service that is down is named as such, with the age of the copy',/Loaded 2 hours ago\. The service isn't answering now/.test(await txt('#avs')),await txt('#avs'));
await go(7.5,46.3,8);await zz(900);ok('a service with no copy says it isn\'t answering',/isn't answering/.test(await txt('#avs')),await txt('#avs'));R.ctl.avyDown=0;
await ev(()=>{avy.bad={};avy.sync()});await till(()=>avy.z.ch);t=await ev(()=>{avy.show(avy.all().find(z=>z.id==='CH-1111'));return sb.textContent});ok('Swiss ratings keep their plus',/3\+ Considerable/.test(t),t.slice(0,300));
await go(10.7,46.9,8);await till(()=>avy.z.eu);t=await ev(()=>{avy.show(avy.all().find(z=>z.id==='AT-07-19'));return sb.textContent});ok('Alpine ratings come by height',/Below 2,?400 m/.test(t)&&/Above 2,?400 m\. Later in the day/.test(t)&&/5 Very high/.test(t),t.slice(0,400));
await go(20.2,69.6,7);await till(()=>avy.z.no);t=await ev(()=>{avy.show(avy.all().find(z=>z.id==='no3010'));return sb.textContent});ok('Norway has three days',(t.match(/Wind slabs, day/g)||[]).length===3,t.slice(0,300));
await go(0,0,4);await zz(500);await ev(()=>layers());ok('elsewhere it says there is nothing',/No forecasts for this part/.test(await txt('#avs')));
await clk('[data-k=avy]');await zz(300);ok('switched off, the zones go',await ev(async()=>!(await map.getSource('avy').getData()).features.length));
await ev(()=>about());t=await txt('#sb');ok('every source is credited in About',['Avalanche Canada','avalanche.org','Varsom','SLF','avalanche.report','CC BY 4.0','3D Elevation Program'].every(w=>t.includes(w)));
const e=await ev(()=>T.errs);ok('no errors',!e.length,e.join())}catch(e){console.log('ERR',e.stack);await shot('err')}await b.close();srv.close()})();
