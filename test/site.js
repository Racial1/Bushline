/* The website: built from this folder, served from a subfolder like GitHub Pages does, with made-up map tiles. Runs after pack building, which leaves the regions in tmp/out. */
const fs=require('fs'),path=require('path'),http=require('http'),{execFileSync}=require('child_process'),R=require('./rig.js'),root=path.join(__dirname,'..'),T=path.join(__dirname,'tmp'),www=path.join(root,'assets/www/'),PORT=8097;
const ok=(n,v,x='')=>console.log((v?'PASS ':'FAIL ')+n+(v?'':' '+x)),wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  /* Nothing the app asks of a phone may be forgotten: it is answered on the web, or listed here as having no use there. */
  const js=fs.readdirSync(www).filter(f=>f.endsWith('.js')&&!/^(maplibre-gl|contour)\.js$/.test(f)).map(f=>fs.readFileSync(www+f,'utf8')).join('\n'),nat=fs.readFileSync(root+'/web/native.js','utf8'),java=fs.readFileSync(root+'/src/app/bushline/MainActivity.java','utf8');
  const phone=['appGet','appInstall','buzz','cancel','dial','dl','exit','free','keepOn','mapDel','mapGet','recDrop','recPause','recStart','recStop','say','sms'],bridge=[...java.matchAll(/@JavascriptInterface public \w+ (\w+)\(/g)].map(m=>m[1]),act=nat.slice(nat.indexOf('const act='));
  const lost=bridge.filter(n=>new RegExp(`\\bN\\.${n}\\(`).test(js)&&!phone.includes(n)&&!new RegExp(`\\b${n}(:|\\()`).test(act));ok('every phone action has a web answer',!lost.length,lost.join());
  const D=T+'/webregions',O=T+'/site',cat=JSON.parse(fs.readFileSync(T+'/catalog.json','utf8'));for(const d of[D,O])fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(D);fs.copyFileSync(T+'/catalog.json',D+'/catalog.json');for(const r of cat.regions)fs.copyFileSync(`${T}/out/${r.id}.blp`,`${D}/${r.file}`);
  execFileSync('python3',[root+'/web/build.py',O,'--regions',D,'--repo','example-org/bushline']);
  const conf=JSON.parse(fs.readFileSync(O+'/config.js','utf8').slice(12).replace(/;\s*$/,'')),names=[...new Set([...js.matchAll(/'(?:bl|keyed|cut):\/\/(\w+)\/|photo\('(\w+)'/g)].map(m=>m[1]||m[2]))];
  ok('every map layer has an address',names.length>5&&names.every(n=>conf.tiles[n]||['base','osm','lidar'].includes(n)),names.join());
  const page=fs.readFileSync(O+'/index.html','utf8');ok('page has no address outside its folder',!/(href|src)="\//.test(page));

  const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0],f=p.startsWith('/Bushline/')&&O+'/'+(p.slice(10)||'index.html');if(!f||!fs.existsSync(f)){r.writeHead(404);return r.end()}
    const b=fs.readFileSync(f),t={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'}[path.extname(f)]||'application/octet-stream',m=/bytes=(\d+)-(\d+)/.exec(q.headers.range||'');if(m){r.writeHead(206,{'content-type':t});return r.end(b.subarray(+m[1],+m[2]+1))}r.writeHead(200,{'content-type':t});r.end(b)});await new Promise(r=>srv.listen(PORT,r));
  const rig=await R.start(),pp=await rig.b.newPage(),own=`http://127.0.0.1:${process.env.PORT||8099}/tile/`,errs=[],out=[];await rig.p.close();await pp.setViewport({width:1360,height:820});pp.on('pageerror',e=>errs.push(e.message));
  await pp.setRequestInterception(true);pp.on('request',async q=>{const u=q.url();if(!u.startsWith('https:'))return q.continue();out.push(u);const say=(status,body,contentType)=>q.respond({status,body,contentType,headers:{'access-control-allow-origin':'*'}}).catch(()=>{});
    if(u.endsWith('/planet'))return say(200,'{"tiles":["https://tiles.openfreemap.org/v/{z}/{x}/{y}.pbf"]}','application/json');const m=u.match(/(\d+)\/(\d+)\/(\d+)\.(pbf|png)$/);if(!m)return say(404,'');
    const b=await(await fetch(own+(m[4]==='pbf'?'base':'dem')+'/'+m.slice(1,4).join('/'))).arrayBuffer();say(200,Buffer.from(b),m[4]==='pbf'?'application/x-protobuf':'image/png')});
  await pp.evaluateOnNewDocument(()=>{window.__printed=0;window.print=()=>window.__printed++});
  const open=async()=>{await pp.goto(`http://127.0.0.1:${PORT}/Bushline/`);await pp.waitForFunction(()=>window.map&&map.isStyleLoaded(),{timeout:15000});await wait(800)},E=(f,...a)=>pp.evaluate(f,...a);
  await open();await E((x,y)=>{const s=$('#sk');if(s)s.click();map.jumpTo({center:[x,y+.06],zoom:12})},R.ox,R.oy);await wait(1500);
  const drawn=()=>E(()=>map.getStyle().sources.trails.data.features.length);ok('trails come from the region files',await drawn()>2,await drawn());
  ok('phone-only buttons are hidden',await E(()=>['#sos','#tabs [data-s=rec]','#tabs [data-s=offline]'].every(q=>!document.querySelector(q).offsetParent)));
  ok('no update offer',await E(async()=>{await update.quiet(true);return $('#pop').hidden}));
  await E(()=>search.show());await wait(900);await pp.type('#sq','rock ledge');await wait(1500);ok('search finds a trail by name',/Rock Ledge Trail/.test(await E(()=>$('#sr').innerText)));
  await E(()=>{const f=$('#sb');return f&&settings()});await wait(300);ok('settings has nothing about the phone',!/phone|vibrat|speak/i.test(await E(()=>$('#sb').innerText)),await E(()=>($('#sb').innerText.match(/.*(phone|vibrat|speak).*/i)||[''])[0]));
  await E(async(a,b)=>{route.clear();await route.add(a);await route.add(b);route.show()},R.t1[2],R.t1[24]);await wait(1200);ok('route follows the trail',await E(()=>route.coords().length>5&&route.legs.flat().every(l=>l.w)));
  ok('route offers print, not guidance',await E(()=>!!$('#pr').offsetParent&&!$('#gn').offsetParent));
  await E(()=>{put('rte/t',{id:'t',name:'Kept <i>route</i>',c:route.coords(),tn:C.turns(route.legs.flat()),d:1,t:1});put('wp/w',{id:'w',name:'Camp & view',type:'camp',note:'By the lake',x:route.coords()[3][0],y:route.coords()[3][1],t:1})});await wait(300);await open();
  ok('saved things survive a reload',await E(async()=>(await kv('rte/t')).name)==='Kept <i>route</i>');
  await E(async(a,b)=>{await route.add(a);await route.add(b)},R.t2[0],R.t2[6]);await E(async()=>{S.show.hike=0;showRoute(await kv('rte/t'))});await wait(1500);await E(()=>$('#pr').click());await wait(1200);
  ok('prints the route that was opened, not the one still being built',await E(()=>route.coords().length>1&&print.line().n==='Kept <i>route</i>'&&print.title===''));
  const f=await E(()=>({s:print.o.scale,inside:print.line().c.every(p=>p[0]>print.f.b[0]&&p[0]<print.f.b[2]&&p[1]>print.f.b[1]&&p[1]<print.f.b[3]),n:print.f.n,b:print.f.b}));ok('the paper holds the whole route',f.s==='route'&&f.inside,JSON.stringify(f));
  /* 1 to n: metres on the ground over metres on paper, measured independently. */
  const got=await E(()=>C.hav([print.f.b[0],print.f.mid[1]],[print.f.b[2],print.f.mid[1]])/(print.size().mw/1000));ok('scale is true',Math.abs(got/f.n-1)<.01,got+' '+f.n);
  await E(()=>$('#pg').click());await pp.waitForFunction(()=>window.__printed,{timeout:60000}).catch(()=>{});
  const p=await E(()=>({n:__printed,pages:document.querySelectorAll('#paper .pg').length,t:$('#paper').textContent,tags:document.querySelectorAll('#paper i').length-document.querySelectorAll('#paper .k i').length,img:$('#paper img')?$('#paper img').naturalWidth:0}));
  ok('prints a map page and a list page',p.n===1&&p.pages===2&&p.img>1500,JSON.stringify({...p,t:0}));ok('names are printed as text',/Kept <i>route<\/i>/.test(p.t)&&p.tags===0&&/Camp & view/.test(p.t));ok('the paper says what it leaves out',/Not shown: hiking trails/.test(p.t),p.t.slice(0,900));ok('credits are on the paper',/OpenStreetMap contributors/.test(p.t));
  const pdf=await pp.pdf({preferCSSPageSize:true,printBackground:true}),n=(Buffer.from(pdf).toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;ok('two sheets come out',n===2,n);
  /* NASA and NOAA don't answer web pages: the site has fire lists only, and says so. */
  await E(()=>layers());await wait(300);const lt=await E(()=>$('#sb').innerText);ok('no smoke or satellite heat is offered',!/Satellite heat:|NOAA/.test(lt)&&/rest of Canada don't show here/.test(lt)&&!out.some(u=>/firms|hms_smoke/.test(u)));
  await E(()=>{haz.p=Promise.resolve();for(const i of haz.ID)haz.d[i]={t:Date.now(),L:[]};const q=route.coords()[2];haz.d.on.L=[{i:'onX1',n:'X1',x:q[0],y:q[1],ha:9,st:'out',pc:null,who:'',url:'',g:null,b:null}]});const pn=await E(async()=>(await print.notes(print.f,{c:route.coords(),n:'r'})).join(' '));ok('fires are written on the paper, with the time',/passes where the X1 fire was reported/.test(pn)&&/Fire data from/.test(pn),pn);await E(()=>print.show());
  /* A trail square that doesn't load must stop the print, not leave a hole in it. */
  await E(async()=>{const f=cells.load;cells.mem.clear();cells.load=async()=>null;await print.go();cells.load=f});ok('no print with trails missing',await E(()=>__printed===1&&/Not printed: some trails/.test($('#toast').textContent)));
  await E(()=>{put('wp/n',{id:'n',name:'Spring',type:'water',note:'The tap is stiff, on your phone and tap twice',x:0,y:0,t:1})});await E(async()=>wps.show(await kv('wp/n')));await wait(300);ok('own notes are never reworded',/The tap is stiff, on your phone and tap twice/.test(await E(()=>$('#sb').innerText)));
  await E(()=>{close();map.jumpTo({center:[-100,60],zoom:12})});await wait(1200);ok('offers trails online where there is no region',/Click to load them/.test(await E(()=>$('#hint').innerText)));
  ok('nothing is asked of trail servers unasked',!out.some(u=>/overpass|nominatim|api\.github/.test(u)));
  await E(()=>regions.show());await wait(500);ok('no map pictures are offered',await E(()=>!/map picture/i.test($('#sb').innerText)&&/marked Ready/.test($('#sb').innerText)),await E(()=>$('#sb').innerText.slice(0,300)));
  ok('no errors',!errs.length,errs.join(' | '));await rig.b.close();rig.srv.close();srv.close();process.exit()})().catch(e=>{console.log('FAIL site '+e.stack);process.exit(1)});
