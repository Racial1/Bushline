/* The browser's Back and Forward buttons on the website, pressed for real. Runs after site.js, which leaves the built site in tmp/site.
   `node steps.js 1`, 2, 3 or 4 runs one part. Given different PORTs they can run side by side. */
const fs=require('fs'),path=require('path'),http=require('http'),{execFileSync}=require('child_process'),R=require('./rig.js'),T=path.join(__dirname,'tmp'),O=T+'/site',ONLY=process.argv[2],PORT=8096+(+ONLY||0)*10;
const ok=(n,v,x='')=>console.log((v?'PASS ':'FAIL ')+n+(v?'':' '+x)),wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  for(const[d,f]of[["assets/www","steps.js"],["web","site.js"]])fs.copyFileSync(path.join(__dirname,"..",d,f),O+"/"+f);
  const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0],f=p.startsWith('/Bushline/')&&O+'/'+(p.slice(10)||'index.html');if(p==='/before')return r.writeHead(200,{'content-type':'text/html'}),r.end('before');if(!f||!fs.existsSync(f)){r.writeHead(404);return r.end()}
    const b=fs.readFileSync(f),t={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'}[path.extname(f)]||'application/octet-stream',m=/bytes=(\d+)-(\d+)/.exec(q.headers.range||'');if(m){r.writeHead(206,{'content-type':t});return r.end(b.subarray(+m[1],+m[2]+1))}r.writeHead(200,{'content-type':t});r.end(b)});await new Promise(r=>srv.listen(PORT,r));
  const rig=await R.start(),pp=await rig.b.newPage(),own=`http://127.0.0.1:${process.env.PORT||8099}/tile/`,errs=[];await rig.p.close();await pp.setViewport({width:1360,height:820});pp.on('pageerror',e=>errs.push(e.message));pp.on('console',m=>{if(m.type()==='error'&&!/Failed to load/.test(m.text()))errs.push(m.text())});
  await pp.setRequestInterception(true);pp.on('request',async q=>{const u=q.url();if(!u.startsWith('https:'))return q.continue();const say=(status,body,contentType)=>q.respond({status,body,contentType,headers:{'access-control-allow-origin':'*'}}).catch(()=>{});
    if(u.startsWith('https://photon.komoot.io/'))return say(200,'{"features":[]}','application/json');if(u.endsWith('/planet'))return say(200,'{"tiles":["https://tiles.openfreemap.org/v/{z}/{x}/{y}.pbf"]}','application/json');const m=u.match(/\/(\d+)\/(\d+)\/(\d+)\.(png|pbf)/);if(!m)return say(404,'','text/plain');
    const b=await(await fetch(own+(m[4]==='pbf'?'base':'dem')+'/'+m.slice(1,4).join('/'))).arrayBuffer();say(200,Buffer.from(b),m[4]==='pbf'?'application/x-protobuf':'image/png')});
  const E=(f,...a)=>pp.evaluate(f,...a),url=`http://127.0.0.1:${PORT}/Bushline/`,ready=async()=>{await pp.waitForFunction(()=>window.map&&map.isStyleLoaded(),{timeout:15000});await wait(500)};
  const at=()=>E(()=>{const c=map.getCenter();return{id:sheet.id,i:steps.at,same:sheet.id===steps.id,h:sheet.id?$('#sh h2').textContent:'',c:[c.lng,c.lat],z:map.getZoom(),len:history.length}}),near=(a,b)=>Math.hypot(a.c[0]-b.c[0],a.c[1]-b.c[1])<1e-4&&Math.abs(a.z-b.z)<.01;
  const go=async(d,ms=700)=>{await E(d=>history.go(d),d);await wait(ms);return at()},tap=async(s,ms=700)=>{await(await pp.$(s)).evaluate(e=>e.scrollIntoView({block:'center'}));await pp.click(s);await wait(ms);return at()},is=(n,a,...w)=>ok(n,w.includes(a.id)&&a.same,JSON.stringify(a));

  let b,m0;const begin=async()=>{await pp.goto(`http://127.0.0.1:${PORT}/before`);await pp.goto(url);await ready();await E((x,y)=>{S.mode='truck';const s=$('#sk');if(s){s.click();close();tips.done('hold','cross','layers')}map.jumpTo({center:[x,y+.06],zoom:12})},R.ox,R.oy);await wait(1200);m0=await at()};
  const part=async(n,f)=>{if(!ONLY||ONLY===n){await begin();await f()}};
  await part('1',async()=>{
  /* Search, pick a trail, open its facts, and go all the way back and forward again. */
  await tap('#q');await pp.type('#sq','rock ledge',{delay:20});await wait(1500);const a1=await at();
  const a2=await tap('#sr .li',1800);is('a search result opens',a2,'detail');ok('as one step',a2.i===a1.i+1&&a1.i===m0.i+1,JSON.stringify([m0,a1,a2]));
  const a3=await tap('#sb [data-d=facts]',2500);is('its facts open',a3,'facts');
  b=await go(-1,1200);is('back from the facts to the trail',b,'detail');ok('with the map where it was',near(b,a2),JSON.stringify([b,a2]));
  b=await go(-1);is('back to the search',b,'search');ok('with the words, the results and the map still there',near(b,a1)&&await E(()=>$('#sq').value==='rock ledge'&&/Rock Ledge Trail/.test($('#sr').innerText)),JSON.stringify([b,a1]));
  b=await go(-1);is('back to the plain map',b,null);
  b=await go(1);is('forward to the search',b,'search');b=await go(1,1000);is('forward to the trail',b,'detail');ok('and the map goes there too',near(b,a2),JSON.stringify([b,a2]));
  b=await go(1,2500);is('forward to the facts',b,'facts');ok('which are whole, with the trail drawn',await E(()=>facts.L.length>0&&/\d/.test($('#xl').textContent)));ok('going back and forward adds no steps',b.i===a3.i&&b.len===a3.len);
  b=await go(-2);is('two steps at once',b,'search');const c1=await tap('#sr .li',1500);is('a result picked after going back',c1,'detail');ok('replaces what was ahead',c1.i===a2.i&&(await go(1)).i===c1.i);
  /* Fast presses, before anything has loaded. */
  await tap('#sb [data-d=facts]',2000);await E(()=>{history.back();setTimeout(()=>history.back(),40);setTimeout(()=>history.back(),80)});await wait(1800);b=await at();is('three quick presses end on the map',b,null);ok('three steps back',b.i===m0.i,b.i);
  /* Closing is a step as well, so a screen closed by accident comes back. */
  await tap('#setB');await pp.keyboard.press('Escape');await wait(500);b=await at();is('Escape closes settings',b,null);b=await go(-1);is('back opens them again',b,'settings');b=await go(-1);is('and back closes them',b,null);
  });await part('2',async()=>{
  /* A map moved by hand stays where it is. */
  await tap('#layersB');await pp.mouse.move(900,400);await pp.mouse.down();await pp.mouse.move(700,300,{steps:6});await wait(200);await pp.mouse.up();await wait(900);const d1=await at();await tap('#zin',900);const d2=await at();ok('moving the map is not a step',d1.i===d2.i&&d2.z>d1.z,JSON.stringify([d1,d2]));b=await go(-1);ok('and back leaves it there',b.id===null&&near(b,d2),JSON.stringify([b,d2]));
  /* Building a route: points are not steps, and going back to an older screen doesn't lose them. */
  await tap('#tabs [data-s=route]');await E(async(a,b)=>{await route.add(a);await route.add(b)},R.t2[0],R.t2[6]);await wait(600);const r1=await at();await tap('#ms');is('measuring from the route',await at(),'measure');b=await go(-1);is('back to the route',b,'route');ok('with its points, as one step',b.i===r1.i&&await E(()=>route.via.length===2));b=await go(-1);is('back to before the route',b,null);b=await go(1);ok('forward has the route',b.id==='route'&&await E(()=>route.via.length===2&&/total/.test($('#sb').innerText)));
  /* Saving: the form is gone afterwards, so going back can't save it twice. */
  await tap('#sv');await pp.type('#nm','Loop');const s1=await at();await tap('#ok');b=await at();is('saving a route closes its form',b,null);b=await go(-1);is('back skips the finished form',b,'route');ok('and only one was saved',await E(()=>keys('rte/').length===1),s1.i);
  /* Deleted things don't come back. */
  await tap('#tabs [data-s=saved]');await tap('#sl .li',900);is('the saved route opens',await at(),'rte');await tap('#x');await tap('#tabs [data-s=saved]');await tap('#sl .li',900);const g1=await tap('#td',900);is('deleted',g1,'saved');const seen=[];for(let k=0;k<4;k++){b=await go(-1,900);seen.push(b.id)}ok('back skips a deleted route',!seen.includes('rte')&&b.same,seen.join());
  });await part('3',async()=>{
  /* Sharing sits on top. */
  await tap('#q');await E(()=>{$('#sq').value='45.05, -77.9';$('#sq').dispatchEvent(new Event('input',{bubbles:true}))});await pp.focus('#sq');await pp.keyboard.press('Enter');await wait(900);const h1=await tap('#sr .li',1200);is('coordinates open a spot',h1,'detail');await tap('#sb [data-d=share]');b=await go(-1);ok('back closes sharing and nothing else',b.id==='detail'&&b.i===h1.i&&await E(()=>share.box.hidden),JSON.stringify(b));
  /* A Back button in a screen and the browser's are the same. */
  await E(()=>document.querySelectorAll('#sb details').forEach(d=>d.open=true));await tap('#sb [data-d=wx]',900);is('weather',await at(),'wx');b=await go(-1,900);is('back from the weather',b,'detail');
  /* A shared link opened by hand. */
  await E(h=>{location.hash=h},`#at=${R.oy},${R.ox}`);await wait(1200);const l1=await at();ok('a shared link is one step',l1.h==='Shared place'&&l1.i===b.i+1&&await E(()=>!location.hash),JSON.stringify(l1));b=await go(-1,900);ok('back from it',b.id==='detail'&&b.h!=='Shared place',JSON.stringify(b));b=await go(1,900);ok('forward to it',b.h==='Shared place',JSON.stringify(b));
  /* After a reload the older steps still work. */
  await pp.reload();await ready();b=await at();is('a reload shows the map',b,null);b=await go(-1,1500);is('back after a reload',b,'detail');b=await go(-1,1200);is('and further back',b,'search');
  /* The first step leaves the site, as on any other. */
  await E(()=>history.go(-steps.at));await wait(900);b=await at();ok('the first step is the map',b.i===0&&b.id===null,JSON.stringify(b));await pp.goBack();ok('one more leaves the site',/before$/.test(pp.url()),pp.url());
  });await part('4',async()=>{
  /* Every other screen comes back after another one was opened over it. */
  const over=async(n,id,f,ms=900,...a)=>{await pp.keyboard.press('Shift');await E(f,...a);await wait(ms);const x=await at(),t=await E(()=>$('#sb').innerText.length);await pp.keyboard.press('Shift');await E(()=>about());await wait(250);const y=await go(-1,ms),u=await E(()=>$('#sb').innerText.length);ok('back to '+n,x.id===id&&y.id===id&&y.same&&y.i===x.i&&y.h===x.h&&u>t*.8,JSON.stringify([x,y,t,u]))};
  await E(()=>{put('wp/w',{id:'w',name:'Camp spot',type:'camp',note:'By the lake',x:map.getCenter().lng,y:map.getCenter().lat,t:1});put('trk/k',{id:'k',name:'Old track',d:900,s:60,t:1});const c=map.getCenter();put('trkd/k',[0,1,2,3].map(i=>[c.lng+i/500,c.lat,i*2e4,300]))});await wait(200);
  await over('a saved place','wp',async()=>wps.show(await kv('wp/w')));await over('a track','trk',async()=>showTrack(await kv('trk/k')),1200);
  await over('Near me','find',()=>{Object.assign(finder.o,{from:'map',w:'trail'});finder.show()},1800);await pp.keyboard.press('Shift');await tap('#fl .li',1200);const fd=await at();await pp.keyboard.press('Shift');await E(()=>about());b=await go(-1,1200);ok('back to one of its trails',b.id==='fd'&&b.h===fd.h,JSON.stringify(b));b=await go(-1,1500);is('and to the list',b,'find');
  await over('regions','regions',()=>regions.show());await over('a region','region',()=>regions.one(cells.regs[0]));await over('measuring','measure',()=>{const c=map.getCenter();measure.from([c.lng,c.lat]);measure.add([c.lng+.01,c.lat])},1200);await over('printing','print',()=>print.show());await over('saving a place','mark',()=>mark());
  await over('layers','layers',()=>layers());await over('a wildfire','fire',()=>{haz.p=Promise.resolve();haz.card({i:'onX1',n:'X1',x:-77.9,y:45,ha:9,st:'out',pc:null,who:'',url:'',g:null,b:null})});await over('a picked area','named',()=>search.about({n:'Ontario',sub:'Province',lv:0}));await over('the location screen','here',()=>here.show());
  await over('driving directions','drive',async q=>{here.put(q[0]);await drive.to(q[1],{n:'Fuel Stop',street:''})},2500,[R.hw[10],R.hw[40]]);await pp.keyboard.press('Shift');if(await pp.$('#dl')){await tap('#dl');ok('every turn is its own step',(await at()).i===(await go(-1,900)).i+1&&await E(()=>!!$('#dgo')));b=await go(1,900);ok('and comes back',b.id==='drive'&&await E(()=>!!$('#dk')));await tap('#dk');ok('its Back button undoes it',await E(()=>!!$('#dgo'))&&(await at()).i===b.i-1)}else ok('directions were found',false,await E(()=>$('#sb').innerText));
  await E(()=>here.clear());
  });
  ok('no errors in going back',!errs.length,errs.join(' | '));await rig.b.close();rig.srv.close();srv.close();process.exit()})().catch(e=>{console.log('FAIL steps '+e.stack);process.exit(1)});
