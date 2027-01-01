/* A location set by hand: by place, coordinates, map spot and long press; what uses it, and what must keep to GPS. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
(async()=>{R.ctl.inst=['testland'];R.ctl.roads=1;R.ctl.failOnce=0;const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),clk=s=>p.$eval(s,e=>e.click()),txt=s=>p.$eval(s,e=>e.innerText),shot=n=>p.screenshot({path:`${__dirname}/tmp/h_${n}.png`});
const type=async(v,w=1200)=>{await ev(()=>{$('#sq').value=''});await p.type('#sq',v);await zz(w)},near=(a,b)=>!!a&&Math.hypot(a[0]-b[0],a[1]-b[1])<1e-4;
try{await zz(4000);await ev(()=>{if(!safe.hidden)sk.click();N.gps=()=>'denied';N.askLoc=()=>{T.asked=(T.asked||0)+1}});
await ev(q=>{map.jumpTo({center:q,zoom:12});Object.assign(finder.o,{from:'me',w:'trail'});finder.show()},R.mid);await zz(1200);
ok('Near me without GPS offers both ways',await ev(()=>!!$('#fp')&&!!$('#fh'))&&/can't see where you are/.test(await txt('#fw')));await shot('denied');
await clk('#fh');await zz(600);ok('opens the location screen',await ev(()=>sheet.id==='here'&&!$('#hg')&&$('#sheet').offsetWidth>300&&$('#sq').getBoundingClientRect().height>40)&&/Type a place or coordinates/.test(await txt('#sb'))&&/looked up online as you type/.test(await txt('#sr')));
await type(`${R.e1[1]}, ${R.e1[0]}`);ok('coordinates are read',/Coordinates/.test(await txt('#sr')),await txt('#sr'));await shot('coords');
await p.keyboard.press('Enter');await zz(1200);ok('Enter sets them and goes back to the list',near(await ev(()=>here.v&&here.v.p),R.e1)&&await ev(()=>sheet.id==='find'&&!$('#fw')&&near0()<50&&/^Near \d/.test($('#sh h2').textContent),await ev(()=>{window.near0=()=>finder.row[0].near})),await txt('#sheet'));await shot('near');
ok('the spot is marked, apart from the GPS dot',await ev(()=>document.querySelectorAll('.mine').length===1&&!document.querySelector('.me')));
await clk('#fh');await zz(500);await type('99.5, 200');ok('impossible coordinates are not offered',await ev(()=>![...document.querySelectorAll('#sr .li')].some(e=>/Coordinates/.test(e.innerText))));
await type('bancroft',1800);const f=await txt('#sr');ok('a town is found',/Bancroft/.test(f),f);await ev(()=>[...document.querySelectorAll('#sr .li')].find(e=>/^Bancroft/.test(e.innerText)&&/Ontario/.test(e.innerText)).click());await zz(1200);
ok('a town sets it, by name',await ev(()=>here.name()==='Bancroft'&&Math.abs(here.v.p[1]-45.05)<.05&&$('#sh h2').textContent==='Near Bancroft'),await ev(()=>JSON.stringify(here.v)));
ok('the filter names it and can change it',await ev(async()=>{const c=document.querySelector('[data-f=from]');const t=c.innerText;c.click();await sleep(100);const s=document.querySelector('.pick [data-v=set]');s.click();return/Bancroft/.test(t)&&sheet.id==='here'}));
/* what uses it */
await ev(q=>detail(q,[]),R.e1);await zz(700);ok('distances say where they are from',/ from Bancroft/.test(await txt('#sb')),await txt('#sb'));await shot('detail');
await clk('[data-d=to]');await zz(1500);ok('a route starts there',await ev(()=>route.via.length===2&&C.hav(route.via[0],here.v.p)<1));
await ev(()=>search.show());await zz(500);await type('campgrounds near me',1800);ok('search "near me" counts from it',/near Bancroft/.test(await ev(()=>$('#sb').innerText)),await txt('#sb'));
/* what must not */
const Q=[-120.5,50.5];await ev(()=>sos());await zz(400);ok('SOS never shows it',await ev(()=>{const t=$('#sb').innerText;return!t.includes(pos(here.v.p))&&!/Bancroft/.test(t)}),await txt('#sb'));
await ev(()=>mark());await zz(300);await clk('#sp');await zz(200);ok('sharing my position refuses without GPS',await ev(()=>!T.shared.length&&/No GPS/.test($('#toast').textContent)));
await ev(q=>nat.loc(q[0],q[1],300,0,null,6,Date.now(),false),Q);await zz(300);await ev(()=>sos());await zz(400);ok('SOS shows the GPS position',await ev(q=>$('#sb').innerText.includes(pos(q)),Q),await txt('#sb'));
await ev(()=>{T.shared=[];mark()});await zz(300);await clk('#sp');await clk('#shg');await zz(300);ok('sharing sends the GPS position',await ev(q=>JSON.stringify(T.shared).includes(pos(q)),Q),await ev(()=>JSON.stringify(T.shared)));
ok('GPS does not replace the set place',await ev(()=>C.hav(here.at(),here.v.p)<1&&here.name()==='Bancroft'));
await ev(q=>{close();nav.start([[q[0]-.01,q[1]],q,[q[0]+.01,q[1]]],[],'x')},Q);await zz(700);ok('guidance runs on GPS',await ev(()=>!nav.off&&/to go/.test($('#nav').innerText)),await txt('#nav'));await ev(()=>here.put([-78,45]));const fo=await ev(()=>me.mode);await ev(()=>here.put([-77.857,45.058],'Bancroft'));ok('setting a place mid-route keeps the map on GPS',!!fo);ok('and the location button follows GPS meanwhile',await ev(()=>sheet.id!=='here'));await ev(()=>{nav.stop();me.follow('')});
/* the button, a restart, the settings row, a long press, and back to GPS */
await clk('#loc');await zz(1200);ok('location button goes to the set place',await ev(()=>sheet.id==='here'&&C.hav(map.unproject([innerWidth/2,(innerHeight-$('#sheet').offsetHeight)/2]).toArray(),here.v.p)<3e3),await ev(()=>JSON.stringify([map.getCenter(),here.v])));await shot('set');
await ev(()=>{S.start='me';saveS()});await p.reload();await zz(4500);ok('kept after a restart, and the map opens there',await ev(()=>here.name()==='Bancroft'&&document.querySelectorAll('.mine').length===1&&C.hav(map.getCenter().toArray(),here.v.p)<100));
await ev(()=>settings());await zz(400);ok('Settings shows it',/Set by hand: Bancroft/.test(await txt('#mh')));await shot('settings');await clk('#mh');await zz(500);await ev(q=>map.jumpTo({center:q}),R.mid);await clk('#hm');await zz(500);ok('middle of the map',near(await ev(()=>here.v.p),R.mid)&&await ev(()=>!sheet.id&&here.v.n===''));
await ev(q=>detail([q[0]+360,q[1]],[]),R.e1);await zz(600);await clk('[data-d=me]');await zz(300);ok('a spot on the map',near(await ev(()=>here.v.p),R.e1));
await ev(()=>{here.put([-78,45],'<b>x</b>');settings()});await zz(300);ok('names are shown as text',/<b>x<\/b>/.test(await txt('#mh')));
await clk('#mh');await zz(400);await clk('#hg');await zz(400);ok('back to GPS',await ev(()=>!here.v&&!document.querySelector('.mine')&&!T.kv.has('set/here')),await ev(()=>JSON.stringify([here.v,!!document.querySelector('.mine'),T.kv.get('set/here'),sheet.id])));
const e=await ev(()=>T.errs);ok('no errors',!e.length,e.join())}catch(e){console.log('ERR',e.stack);await shot('err')}await b.close();srv.close()})();
