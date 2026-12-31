/* Every choice on the Settings screen, checked where it is meant to show. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x),C=require('../assets/www/core.js');
(async()=>{R.ctl.inst=['testland'];const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),clk=s=>p.$eval(s,e=>e.click()),txt=s=>p.$eval(s,e=>e.innerText),shot=n=>p.screenshot({path:`${__dirname}/tmp/s_${n}.png`});try{await zz(4000);
const set=async(k,v)=>{await ev(()=>settings());await clk(`#sb [data-k=${k}]`+(v==null?'':` [data-v="${v}"]`));await zz(600)},gps=(q,o={})=>ev((q,o)=>nat.loc(q[0],q[1],300,o.s||0,null,6,Date.now(),!!o.old),q,o),detail=async()=>{await ev(q=>detail(q,[]),R.mid);await zz(900);return txt('#sb')};
await clk('#sk');await ev(()=>{Native.keepOn=v=>T.on=v});
/* metric is what everyone had before */
ok('starts as before',await ev(()=>S.units==='met'&&S.coord==='dec'&&S.text==='1'&&!S.left&&!S.awake&&km(1500)==='1.5 km'&&km(420)==='420 m'));
await clk('#setB');await zz(900);await shot('settings');await ev(()=>sb.scrollTop=430);await zz(200);await shot('settings2');await ev(()=>sb.scrollTop=9999);await zz(200);await shot('settings3');
ok('settings are options, credits are not in the list',!/OpenFreeMap/.test(await txt('#sb')));
await clk('#ab');await zz(700);const ab=await txt('#sb');await shot('about');
ok('about holds safety, sources, licence and credits',['Safety','Where the data comes from','Data credits','GPL-3.0',"King's Printer for Ontario",'Gouvernement du Québec','British Columbia','EOxCloudless','Open-Meteo'].every(s=>ab.toLowerCase().includes(s.toLowerCase())),ab);await clk('#as');await zz(500);ok('about leads back to settings',await ev(()=>sheet.id)==='settings');
/* units */
await gps(R.mid);await set('units','imp');ok('imperial distances',await ev(()=>km(1609.344*2.5)==='2.5 mi'&&km(100)==='330 ft'&&km(1609.344*42)==='42 mi'),await ev(()=>km(1609.344*2.5)+km(100)));
let d=await detail();ok('height in feet',/ · 1,?\d{3} ft/.test(d),d);
const con=await ev(async()=>{map.jumpTo({center:me.p,zoom:13});await new Promise(r=>map.once('idle',r));return map.querySourceFeatures('cont',{sourceLayer:'contours'}).map(f=>f.properties.ele)});ok('contours every 80 ft',con.length>3&&con.every(e=>e%80===0)&&Math.max(...con)>900,con.slice(0,9).join());
ok('contour labels say ft',await ev(()=>JSON.stringify(map.getLayoutProperty('contt','text-field')).includes('ft')));
await ev(()=>weather(me.p));await zz(800);const w=await txt('#sb');ok('weather in °F, mph and inches',/21°F/.test(w)&&/mph wind/.test(w)&&/1\.6 in snow/.test(w)&&!/km|cm/.test(w.replace('.com','')),w);await shot('weather');
await ev(()=>{Object.assign(finder.o,{from:'me',w:'trail',r:50});finder.show()});await zz(1200);ok('finder in miles',/Within 50 mi/.test(await txt('#fro'))&&/ mi/.test(await txt('#fl'))&&!/ km/.test(await txt('#sb')),await txt('#sb'));
await clk('[data-s=offline]');await zz(600);ok('save area in miles',/\d × \d+ mi/.test(await txt('#est')),await txt('#est'));
ok('tags without a unit get one',await ev(()=>/1312 ft/.test(rows({ele:'400'}))&&/8\.2 ft/.test(rows({width:'2.5'}))&&/31 mph/.test(rows({maxspeed:'50'}))&&/30 mph/.test(rows({maxspeed:'30 mph'}))));
/* each unit on its own */
await set('units','mix');ok('custom starts from the units in use',await ev(()=>km(1609.344)==='1.0 mi'&&hgt(100)==='328 ft'&&deg(0)===32&&document.querySelectorAll('#ux .seg').length===3));await shot('custom');
await set('uD','met');await zz(600);ok('distance alone',await ev(()=>km(1500)==='1.5 km'&&spdU()==='km/h'&&short(6)==='6 m'&&hgt(100)==='328 ft'&&degU()==='°F'));
await set('uD','imp');await set('uH','met');await zz(900);ok('height alone, contour labels too',await ev(()=>hgt(100)==='100 m'&&km(1609.344)==='1.0 mi'&&short(6)==='20 ft'&&!JSON.stringify(map.getLayoutProperty('contt','text-field')).includes('ft')));
await set('uT','met');await ev(()=>weather(me.p));await zz(800);const w2=await txt('#sb');ok('temperature alone',/-6°C/.test(w2)&&/mph wind/.test(w2)&&/4 cm snow/.test(w2),w2);
await ev(()=>{close();T.said=[];nav.start([[-77.9,45.05],[-77.9,45.06],[-77.89,45.06]],[{d:1112,p:[-77.9,45.06],say:'Turn right'}],'x')});await gps([-77.9,45.0575]);await zz(300);ok('directions follow the distance unit',/In 900 feet/.test(await ev(()=>T.said.join())),await ev(()=>T.said.join()));await ev(()=>{nav.stop();me.follow('')});
await set('units','imp');ok('back to one choice',await ev(()=>!document.querySelector('#ux .seg')&&hgt(100)==='328 ft'&&deg(0)===32));
/* a drive: spoken distance, HUD, screen, vibration */
await ev(()=>{close();T.said=[];T.buzzed=0});const c=[[-77.9,45.05],[-77.9,45.06],[-77.89,45.06]];await ev(c=>nav.start(c,[{d:1112,p:c[1],say:'Turn right onto Ridge Road'}],'x'),c);await gps([-77.9,45.0575],{s:10});await zz(1500);ok('speaks feet',/In 900 feet, turn right/.test(await ev(()=>T.said.join()))&&!/metres/.test(await ev(()=>T.said.join())),await ev(()=>T.said.join()));
await gps([-77.9,45.0575],{s:10});await zz(300);ok('speed in mph',/22\s*mph/.test(await txt('#hud'))&&/±20 ft/.test(await txt('#hud')),await txt('#hud'));await shot('drive');
ok('screen on during a route',await ev(()=>T.on)===true);const off=async()=>{for(let i=0;i<4;i++)await gps([-77.88,45.05])};await off();ok('vibrates off route',await ev(()=>T.buzzed)===1);
await gps([-77.9,45.0575]);await set('buzz');await ev(()=>{close();T.buzzed=0;nav.off=false;nav.bad=0});await off();ok('vibration can be off',await ev(()=>T.buzzed===0&&nav.off));
await ev(()=>nav.stop());ok('screen may sleep after',await ev(()=>T.on)===false);await set('awake');ok('screen kept on',await ev(()=>T.on)===true);await ev(c=>{nav.start(c,[],'x');nav.stop()},c);ok('still on after a route ends',await ev(()=>T.on)===true);
await set('dir','head');await ev(c=>{close();nav.start(c,[],'x')},c);ok('map turns with me',await ev(()=>me.mode)==='head');await ev(()=>{nav.stop();me.follow('');map.stop();map.jumpTo({bearing:0,padding:{top:0,bottom:0,left:0,right:0}})});
/* coordinates */
await set('coord','dm');d=await detail();ok('degrees and minutes',/45° 0\d\.\d{3}' N, 77° 5\d\.\d{3}' W/.test(d),d);await ev(()=>sos());await zz(500);const e=await txt('#sb');await shot('sos');await clk('#s2');const sms=await ev(()=>T.sms);ok('emergency text has the format and a plain link',/45° /.test(e)&&/45\.0\d{4}, -77/.test(e)&&/My position: 45° /.test(sms)&&/openstreetmap\.org\/\?mlat=45\.\d{5}&mlon=-7\d\.\d{5}&zoom=16$/.test(sms),sms);
const back=await ev(()=>['dec','dm','dms'].flatMap(f=>[[-77.90001,45.12],[151.20999,-33.99999],[-0.00001,59.99999]].map(q=>{S.coord=f;return[q,pos(q)]})));await ev(()=>{S.coord='dm'});ok('search reads every format back',back.every(([q,s])=>{const r=C.parseCoord(s);return r&&C.hav(q,r)<3}),JSON.stringify(back.filter(([q,s])=>!C.parseCoord(s)||C.hav(q,C.parseCoord(s))>=3)));
/* layout */
await set('left');const box=s=>ev(s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left,r.right]},s);await ev(()=>close());await zz(400);ok('buttons on the left',(await box('#side'))[1]<70&&(await box('#setB'))[0]<20);ok('download box clears them',await ev(()=>map.project([offline.bounds()[0],45]).x)>=69);
await set('text','1.3');await zz(900);ok('larger text on screens and map',await ev(()=>getComputedStyle(document.documentElement).getPropertyValue('--tx').trim()==='1.3'&&JSON.stringify(map.getLayoutProperty('place','text-size')).startsWith('["*",1.3')));await ev(()=>sb.scrollTop=0);await shot('large');
for(const s of['settings','layers','sos','about','offline.show','route.show','mark','finder.show','regions.show','saved']){await ev(s=>s.split('.').reduce((o,k)=>o[k],{settings,layers,sos,about,offline,route,mark,finder,regions,saved})(),s);await zz(500);const o=await ev(()=>{const w=innerWidth;return[...document.querySelectorAll('#sb *,#tabs button,#sh h2')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>w+1||r.left<-1)||e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+1}).map(e=>e.tagName+(e.id||'')+':'+e.textContent.slice(0,30))});ok('largest text fits: '+s,!o.length,o.slice(0,5).join(' | '));if(/offline|route|layers/.test(s))await shot('large_'+s)}
await ev(()=>{update.repo='a/b';update.r={v:'9.0',url:'',size:1e6,notes:'- One\n- Two'};update.show()});await zz(500);await shot('large_pop');await ev(()=>update.hide());
await ev(c=>{close();nav.start(c,[{d:1112,p:c[1],say:'Turn right onto Ridge Road'}],'x')},c);await gps([-77.9,45.055],{s:10});await zz(1500);await shot('left_drive');const nv=await box('#nav');ok('directions clear the buttons',nv[0]>=66&&nv[1]<=392);await ev(()=>nav.stop());
/* kept, and used at the next start */
await set('start','me');await zz(200);await ev(()=>{map.jumpTo({center:[-100,50],zoom:5})});await zz(1800);await p.reload();await zz(4000);ok('choices are kept',await ev(()=>S.units==='imp'&&S.text==='1.3'&&S.left&&document.documentElement.classList.contains('left')&&S.awake));
await gps(R.mid);await zz(1500);ok('opens at my position',await ev(q=>me.mode==='on'&&C.hav(map.getCenter().toArray(),q)<1500,R.mid));
await p.reload();await zz(3500);await ev(()=>{settings();close()});await gps(R.mid);await zz(500);ok('but not once a screen was opened',await ev(()=>me.mode)==='');
/* update checks */
const due=(upd,t,cold)=>ev(async(u,t,cold)=>{S.upd=u;let n=0;const c=update.check;update.check=async()=>{n++;update.r=null};t==null?Native.del('sys/upd'):put('sys/upd',{t:t&&Date.now()-t*864e5});await update.quiet(cold);update.check=c;return n},upd,t,cold);
ok('update checks',''+[await due('day',.02),await due('day',.001),await due('day',.001,true),await due('week',2,true),await due('week',2),await due('week',8),await due('ask',99),await due('ask',null),await due('day',null),await due('ask',0)]==='1,0,1,0,0,1,0,0,1,1');
await ev(()=>{S.theme='night';S.vis.rail=0;settings()});await clk('#rst');ok('reset asks first',await ev(()=>S.units)==='imp');await clk('#rst');await zz(900);ok('reset puts settings back and leaves the map choices',await ev(()=>S.units==='met'&&S.text==='1'&&!S.left&&!S.awake&&T.on!==true&&S.theme==='night'&&!S.vis.rail&&/on/.test(document.querySelector('[data-k=units] [data-v=met]').className)));
/* someone coming from 3.7 */
await ev(()=>{const u={theme:'sat',mode:'atv',voice:false,at:[-77.9,45.05,12]};sessionStorage.kv=JSON.stringify([['set/ui',JSON.stringify(u)],['set/safe','1']])});await p.reload();await zz(3500);ok('settings from 3.7 still work',await ev(()=>S.theme==='sat'&&S.mode==='atv'&&S.voice===false&&S.units==='met'&&S.buzz&&S.upd==='day'));
ok('no errors',!(await ev(()=>T.errs)).length,(await ev(()=>T.errs)).join())}catch(e){console.log('ERR',e.stack)}await b.close();srv.close();process.exit()})();
