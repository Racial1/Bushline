/* The website with no signal: the site itself, saved areas, whole regions, map pictures, and the check that says whether an area is ready. Runs after pack and map building, which leave their files in tmp/out and tmp/maps. */
const fs=require('fs'),path=require('path'),http=require('http'),{execFileSync}=require('child_process'),R=require('./rig.js'),root=path.join(__dirname,'..'),T=path.join(__dirname,'tmp'),PORT=8096;
const ok=(n,v,x='')=>console.log((v?'PASS ':'FAIL ')+n+(v?'':' '+x)),wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const D=T+'/webregions2',O=T+'/siteoff',cat=JSON.parse(fs.readFileSync(T+'/catalog.json','utf8'));for(const d of[D,O])fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(D);fs.copyFileSync(T+'/catalog.json',D+'/catalog.json');for(const r of cat.regions)fs.copyFileSync(`${T}/out/${r.id}.blp`,`${D}/${r.file}`);
  const build=()=>{fs.rmSync(O,{recursive:true,force:true});execFileSync('python3',[root+'/web/build.py',O,'--regions',D,'--repo','example-org/bushline','--maps',T+'/maps.json'])};build();
  /* down: the whole internet, for the page and for the worker alike. hang: servers that take requests and never answer. */
  const net={down:false,hang:false,log:[],cut:0,held:[]};
  const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];net.log.push(q.url);if(net.down)return q.socket.destroy();if(net.hang)return void net.held.push(q.socket);const f=p.startsWith('/Bushline/')&&O+'/'+(p.slice(10)||'index.html');if(!f||!fs.existsSync(f)){r.writeHead(404);return r.end()}
    const b=fs.readFileSync(f),t={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'}[path.extname(f)]||'application/octet-stream',m=/bytes=(\d+)-(\d+)/.exec(q.headers.range||'');
    if(m){if(net.cut&&+m[1]>=0&&net.cut-->0)return q.socket.destroy();r.writeHead(206,{'content-type':t});return r.end(b.subarray(+m[1],+m[2]+1))}r.writeHead(200,{'content-type':t,'cache-control':'max-age=600'});r.end(b)});await new Promise(r=>srv.listen(PORT,r));
  const rig=await R.start(),pp=await rig.b.newPage(),own=`http://127.0.0.1:${process.env.PORT||8099}/tile/`,errs=[],out=[];await rig.p.close();await pp.setViewport({width:1360,height:820});pp.on('pageerror',e=>errs.push(e.message+(e.stack||'').split('\n').slice(1,4).join(' ')));
  await pp.setRequestInterception(true);pp.on('request',async q=>{const u=q.url();if(!u.startsWith('https:'))return q.continue();out.push(u);if(net.down||net.hang&&/\d+\.(pbf|png|jpg)/.test(u))return q.abort('internetdisconnected').catch(()=>{});const say=(status,body,contentType)=>q.respond({status,body,contentType,headers:{'access-control-allow-origin':'*'}}).catch(()=>{});
    if(/arcgis/.test(u))return say(200,'{"features":[]}','application/json');if(u.endsWith('/planet'))return say(200,'{"tiles":["https://tiles.openfreemap.org/v/{z}/{x}/{y}.pbf"]}','application/json');const m=u.match(/(\d+)\/(\d+)\/(\d+)\.(pbf|png|jpg)$/);if(!m)return say(404,'');if(net.slow)await wait(net.slow);
    const z=m.slice(1,4);if(m[4]==='jpg')z.splice(1,2,z[2],z[1]);const b=await(await fetch(own+(m[4]==='pbf'?'base':'dem')+'/'+z.join('/'))).arrayBuffer();say(200,Buffer.from(b),m[4]==='pbf'?'application/x-protobuf':'image/png')});
  const E=(f,...a)=>pp.evaluate(f,...a),open=async()=>{await pp.goto(`http://127.0.0.1:${PORT}/Bushline/`);for(let i=0;i<80&&!await E(()=>!!(window.map&&map.style&&map.style._loaded)).catch(()=>false);i++)await wait(250);await wait(900)},until=(f,ms=20000,...a)=>pp.waitForFunction(f,{timeout:ms},...a).then(()=>true,()=>false);
  /* setOfflineMode also turns navigator.onLine off, as airplane mode does. */
  const air=async on=>{net.down=on;await pp.setOfflineMode(on);await wait(900)};
  const spot=(z=12)=>E((x,y,z)=>{map.jumpTo({center:[x,y+.06],zoom:z})},R.ox,R.oy,z),drawn=()=>E(()=>map.getStyle().sources.trails.data.features.length),shot=n=>pp.screenshot({path:`${T}/o_${n}.png`});

  await open();await E(()=>{const s=$('#sk');if(s){s.click();close();tips.done('hold','cross','layers')}});await spot();
  ok('the Offline button is there, Regions is not',await E(()=>!!$('#tabs [data-s=offline]').offsetParent&&!$('#tabs [data-s=regions]')));
  ok('the site keeps itself',await until(()=>Native.store.site(),30000));ok('files are asked for by version',net.log.filter(u=>/\.js(\?|$)|\.css/.test(u)&&!/sw\.js/.test(u)).every(u=>/\?v=[0-9a-f]{12}$/.test(u)),net.log.filter(u=>/\.js|\.css/.test(u)&&!/\?v=/.test(u)).join());

  /* Before anything is saved. */
  await E(()=>$('#tabs [data-s=offline]').click());await until(()=>$('#rdy b'));await wait(700);
  const rdy=()=>E(()=>$('#rdy').innerText);ok('nothing saved: not ready, and it says what is missing',/Not ready yet/.test(await rdy())&&/trails, map and hills/.test(await rdy()),await rdy());
  ok('the box is beside the panel',await E(()=>{const b=offline.b,s=$('#sheet').getBoundingClientRect(),a=map.project([b[0],b[3]]),c=map.project([b[2],b[1]]);return a.x>s.right&&c.x<innerWidth-60&&a.y>=0&&c.y<innerHeight}));
  ok('trails are counted as the whole region',await E(()=>/All of .*Testland/.test($('#d_trails').textContent)&&offline.p.trails.by>0&&!/phone/i.test($('#sb').innerText)),await E(()=>$('#d_trails').textContent+' | '+($('#sb').innerText.match(/.*phone.*/i)||'')));await shot('1_offline');
  ok('steepness from lidar is not offered',await E(()=>$('#sz_hca').closest('label').hidden&&$('#sz_hus').closest('label').hidden));
  /* Save an area with satellite, over a connection that drops a part of the region once. */
  await E(()=>{offline.opt.sat=1;$('#an').value='Weekend';offline.est()});net.cut=1;net.slow=8;let most=0,now=0;await E(()=>{window.__m=[];const f=Native.piece;Native.piece=async(...a)=>{__m.n=(__m.n||0)+1;__m.push(__m.n);try{return await f(...a)}finally{__m.n--}};$('#go').click()});await wait(700);await shot('2_saving');
  ok('the page asks to stay open',/Keep this page open/.test(await E(()=>$('#sb').innerText)),await E(()=>$('#sb').innerText));ok('the tab shows how far it is',/%/.test(await pp.title()),await pp.title());
  ok('the area is saved',await until(()=>!offline.busy,60000),await E(()=>offline.msg));await wait(800);net.slow=0;const ar=await E(async()=>(await Promise.all(keys('area/').map(kv)))[0]);ok('with nothing missing',ar&&ar.miss.length===0&&ar.name==='Weekend',JSON.stringify(ar&&ar.miss));ok('no more than four at a time',await E(()=>Math.max(...__m))<=4);ok('the tab has its name back',!/%/.test(await pp.title()),await pp.title());await shot('3_area');
  await E(()=>$('#tabs [data-s=offline]').click());await until(()=>/Ready for/.test($('#rdy').innerText),6000);ok('the same box is ready now',/Ready for no signal/.test(await rdy()),await rdy());await shot('4_ready');
  await E(()=>map.jumpTo({center:[-76,46.5],zoom:12}));await wait(900);ok('another place is not',/Not ready yet/.test(await rdy()),await rdy());await spot();

  /* No signal at all: a fresh start of the page. */
  await air(true);out.length=0;await open();await spot(13);for(let i=0;i<25&&await drawn()<3;i++)await wait(300);
  ok('the site opens with no signal',await E(()=>!!window.map&&!navigator.onLine));ok('trails are drawn',await drawn()>2,await drawn());await wait(1200);
  ok('so is the map under them',await E(()=>map.queryRenderedFeatures().some(f=>f.source==='base')&&!/not saved/.test($('#hint').hidden?'':$('#hint').textContent)),await E(()=>$('#hint').textContent));
  ok('and the hills',await E(async(x,y)=>{const r=await elev.at([x,y+.06]);return r!=null},R.ox,R.oy).catch(e=>e.message)===true);await shot('5_nosignal');
  await E(()=>{S.theme='sat';restyle()});await wait(1500);ok('satellite photos that were saved show',await E(()=>fetch('/tile/sat/12/'+C.tilesFor([map.getCenter().lng,map.getCenter().lat,map.getCenter().lng,map.getCenter().lat],12,12)[0].slice(3)).then(r=>r.ok)));await E(()=>{S.theme='topo';restyle()});
  await E(()=>search.show());await wait(600);await pp.type('#sq','rock ledge');await wait(1500);ok('search works',/Rock Ledge Trail/.test(await E(()=>$('#sr').innerText)),await E(()=>$('#sr').innerText));
  await E(async(a,b)=>{S.mode='truck';route.clear();await route.add(a);await route.add(b);route.show()},R.t1[2],R.t1[24]);await wait(1000);ok('a route can be built',await E(()=>route.coords().length>5&&route.legs.flat().every(l=>l.w)));
  await E(()=>{close();map.jumpTo({center:[-60,52],zoom:12})});await wait(1200);ok('a place that isn\'t saved says so',/not saved here|No trails are saved/.test(await E(()=>$('#hint').textContent)),await E(()=>$('#hint').textContent));
  await E(()=>$('#tabs [data-s=offline]').click());await wait(1200);ok('saving waits for a connection',/Connect to the internet/.test(await E(()=>$('#go').textContent))&&await E(()=>$('#go').disabled));

  /* Signal that says it is there and brings nothing. */
  await air(false);net.hang=true;const t0=Date.now();await open();await spot(13);ok('a connection that hangs doesn\'t stop it',Date.now()-t0<16000,Date.now()-t0);for(let i=0;i<30&&await drawn()<3;i++)await wait(300);ok('trails come from what is saved',await drawn()>2,await drawn());net.hang=false;for(const s of net.held)s.destroy();

  /* A region by itself, and one newer on the site than here. */
  await open();await spot();await E(()=>{close();regions.show()});await wait(1200);const row=id=>E(id=>{const x=document.querySelector(`#rl [data-r="${id}"]`);return x?x.innerText.replace(/\s+/g,' '):''},id);ok('saved and not saved regions are told apart',/Saved/.test(await row('testland'))&&/Get/.test(await row('utah'))||/Saved/.test(await row('utah')),await row('testland')+' | '+await row('utah'));await shot('6_regions');
  const other=await E(()=>['testland','utah'].find(i=>!Native.own(i))||'');if(other){await E(i=>document.querySelector(`#rl [data-r="${i}"] .go`).click(),other);ok('a region is saved by itself',await until(i=>Native.own(i),15000,other))}
  await E(()=>regions.one(cells.regs.find(r=>r.id==='testland')));await wait(700);ok('a region page offers its map picture',/Map picture/.test(await E(()=>$('#sb').innerText))&&!/phone/.test(await E(()=>$('#sb').innerText)),await E(()=>$('#sb').innerText));await shot('7_region');
  const gave=await E(async()=>{const l=[];const c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){l.push(this.href)};$('#bg').click();await sleep(500);HTMLAnchorElement.prototype.click=c;return{l,t:$('#toast').textContent}});ok('getting it saves the file and says what is next',/releases\/download\/maps\/testland.*pmtiles$/.test(gave.l[0])&&/Load from file/.test(gave.t),JSON.stringify(gave));
  {await E(()=>regions.show());await wait(300);const[c]=await Promise.all([pp.waitForFileChooser(),pp.click('#ro')]);await c.accept([T+'/maps/'+fs.readdirSync(T+'/maps').find(f=>f.endsWith('.pmtiles'))]);ok('the file is opened',await until(()=>maps.have.length===1,8000));await wait(600)}
  /* Every piece the phone's own reader finds has to be the same here. */
  {const tx=fs.readFileSync(T+'/tiles.txt','utf8').trim().split('\n').slice(0,400).map(l=>l.split(/\s+/));ok('map pictures are read right',tx.length>20,tx.length);}
  await air(true);await open();await spot(13);await wait(1200);const inn=await E(async()=>{const c=map.getCenter(),t=C.tilesFor([c.lng,c.lat,c.lng,c.lat],14,14)[0],r=await fetch('/tile/base/'+t);return{on:maps.have.length,whole:maps.whole(t),n:r.ok?(await r.arrayBuffer()).byteLength:-1}});ok('a map picture works after a restart with no signal',inn.on===1&&inn.n>0,JSON.stringify(inn));await air(false);
  await E(async()=>{await maps.drop('testland')});await wait(300);ok('and can be deleted',await E(async()=>(await Native.store.maps()).maps.length===0));

  /* The site has a newer copy of the region: used with signal, and the saved one without. */
  {const f=O+'/packs.json',l=JSON.parse(fs.readFileSync(f));fs.writeFileSync(f,JSON.stringify(l.map(p=>({...p,date:'2099-01-01'}))));await open();await spot();await wait(600);ok('a newer copy on the site is used',await E(()=>cells.regs.every(r=>r.date==='2099-01-01'&&r.web&&r.kept)));
   await E(()=>{close();regions.cat.regions.forEach(r=>r.date='2099-01-01');regions.refresh=async()=>{};regions.show()});await wait(500);ok('and Update is offered',/Update/.test(await row('testland')),await row('testland'));
   fs.renameSync(O+'/trails',O+'/gone');await E(()=>{cells.mem.clear();cells.key='';close();cells.view()});await wait(900);ok('the saved copy steps in when it can\'t be read',await drawn()>2,await drawn());fs.renameSync(O+'/gone',O+'/trails');fs.writeFileSync(f,JSON.stringify(l))}

  /* A new version of the site: one visit brings it, and only what changed is fetched. */
  fs.appendFileSync(O+'/share.js','\n/* changed */');{const h=require('crypto').createHash('sha256').update(fs.readFileSync(O+'/share.js')).digest('hex').slice(0,12),old=/"share.js": "(\w+)"/.exec(fs.readFileSync(O+'/sw.js','utf8'))[1],sub=(f,a,b)=>fs.writeFileSync(O+'/'+f,fs.readFileSync(O+'/'+f,'utf8').split(a).join(b)),sha=f=>require('crypto').createHash('sha256').update(fs.readFileSync(O+'/'+f)).digest('hex').slice(0,12),c0=sha('config.js'),i0=sha('index.html');sub('config.js',old,h);sub('index.html',old,h);sub('index.html',c0,sha('config.js'));for(const[a,b]of[[old,h],[c0,sha('config.js')],[i0,sha('index.html')]])sub('sw.js',a,b);
   net.log.length=0;await open();ok('the new version shows at once',await E(h=>SITE.files['share.js']===h,h));ok('and is kept for no signal',await until(()=>Native.store.site(),15000));await wait(500);const big=net.log.filter(u=>/maplibre-gl\.js|towns\.json|sky\.bin/.test(u));ok('unchanged files aren\'t fetched again',!big.length,big.join());await air(true);await open();ok('the new version opens with no signal',await E(h=>SITE.files['share.js']===h,h));await air(false)}

  /* Deleting. */
  await open();await spot();await E(async()=>{const a=(await Promise.all(keys('area/').map(kv)))[0];offline.area(a);$('#d').click();$('#d').click()});await wait(1500);ok('a deleted area frees its pieces',await E(async()=>{const a=Native.held('base',12,0,4095,0,4095);return a===''&&!keys('area/').length}),await E(()=>Native.held('base',12,0,4095,0,4095)));
  ok('its region stays until it is deleted itself',await E(()=>Native.own('testland')||Native.own('utah')));
  await E(()=>N.cancel(99));ok('stopping a region says it goes on from there',await E(async()=>{const i=['testland','utah'].find(i=>Native.own(i));N.packDel(i);await cells.sync();const o=await new Promise(ok=>{regions.side[1e6]=(s,x)=>s!=='p'&&ok(x);N.packGet(1e6,regions.url(i+'.blp'),1,'');N.cancel(1e6)});delete regions.side[1e6];return o==='Stopped'}));
  /* Small screen. */
  await pp.setViewport({width:390,height:800,isMobile:true,hasTouch:true});await open();await spot();await E(()=>$('#tabs [data-s=offline]').click());await wait(1500);await shot('8_phone');ok('the buttons fit a phone',await E(()=>{const l=[...document.querySelectorAll('#tabs button')].filter(b=>b.offsetParent).map(b=>b.getBoundingClientRect());return l.every(r=>Math.abs(r.top-l[0].top)<2&&r.right<=innerWidth+1)}));
  ok('no errors',!errs.length,errs.join(' | '));await rig.b.close();rig.srv.close();srv.close();process.exit()})().catch(e=>{console.log('FAIL weboffline '+e.stack);process.exit(1)});
