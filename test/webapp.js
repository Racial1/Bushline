/* The website as an app on a phone's home screen: the offer to install, the steps for an iPhone, the icon's shortcuts, and what changes once there is no browser around it. Runs after pack building. Ends with a real installability check by Chrome. */
const fs=require('fs'),path=require('path'),http=require('http'),{execFileSync}=require('child_process'),{PNG}=require('pngjs'),R=require('./rig.js'),root=path.join(__dirname,'..'),T=path.join(__dirname,'tmp'),O=T+'/appsite',PORT=8094;
const ok=(n,v,x='')=>console.log((v?'PASS ':'FAIL ')+n+(v?'':' '+x)),wait=ms=>new Promise(r=>setTimeout(r,ms));
const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',AND='Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
(async()=>{
  fs.rmSync(O,{recursive:true,force:true});execFileSync('python3',[root+'/web/build.py',O]);let down=false;
  const type={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
  const srv=http.createServer((q,r)=>{const f=O+'/'+(q.url.split('?')[0].slice(1)||'index.html');if(down)return q.socket.destroy();if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':type[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f))});await new Promise(r=>srv.listen(PORT,r));

  /* The manifest and the files it names. */
  const man=JSON.parse(fs.readFileSync(O+'/app.webmanifest','utf8')),pic=i=>{const b=fs.readFileSync(O+'/'+i.src);if(i.type==='image/png'){const p=PNG.sync.read(b);return p.width+'x'+p.height}for(let k=2;k<b.length;){const m=b[k+1],n=b.readUInt16BE(k+2);if(m>=0xC0&&m<=0xC2)return b.readUInt16BE(k+7)+'x'+b.readUInt16BE(k+5);k+=2+n}};
  const all=[...man.icons,...man.screenshots,...man.shortcuts.flatMap(s=>s.icons)],bad=all.filter(i=>pic(i)!==i.sizes);ok('every picture in the manifest is there at its size',all.length===9&&!bad.length,JSON.stringify(bad));
  ok('screenshots aren\'t kept for no signal',!/shots\//.test(fs.readFileSync(O+'/sw.js','utf8'))&&/install\.js/.test(fs.readFileSync(O+'/sw.js','utf8')));

  const rig=await R.start(),own=`http://127.0.0.1:${process.env.PORT||8099}/tile/`,errs=[];await rig.p.close();
  /* o.alone: opened from the home screen. o.offer: this browser offers to install. */
  const page=async(ua,o={})=>{const ctx=await rig.b.createBrowserContext(),pp=await ctx.newPage();await pp.setUserAgent(ua);await pp.setViewport({width:o.w||390,height:o.h||760,isMobile:true,hasTouch:true});pp.on('pageerror',e=>errs.push(e.message));
    await pp.setRequestInterception(true);pp.on('request',async q=>{const u=q.url();if(!u.startsWith('https:'))return q.continue();const say=(status,body,contentType)=>q.respond({status,body,contentType,headers:{'access-control-allow-origin':'*'}}).catch(()=>{});if(u.endsWith('/planet'))return say(200,'{"tiles":["https://tiles.openfreemap.org/v/{z}/{x}/{y}.pbf"]}','application/json');const m=u.match(/(\d+)\/(\d+)\/(\d+)\.(pbf|png)$/);if(!m)return say(404,'');const b=await(await fetch(own+(m[4]==='pbf'?'base':'dem')+'/'+m.slice(1,4).join('/'))).arrayBuffer();say(200,Buffer.from(b),m[4]==='pbf'?'application/x-protobuf':'image/png')});
    await pp.evaluateOnNewDocument(o=>{window.__i={asked:0,shared:[]};if(o.alone){Object.defineProperty(navigator,'standalone',{get:()=>true});const f=matchMedia.bind(window);window.matchMedia=q=>/display-mode/.test(q)?{matches:true,addEventListener(){}}:f(q)}
      window.__offer=()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{__i.asked++};e.userChoice=Promise.resolve({outcome:o.no?'dismissed':'accepted'});dispatchEvent(e);__i.held=e.defaultPrevented};
      if(o.alone){navigator.canShare=()=>true;navigator.share=async d=>{__i.shared.push(d.files[0].name)}}
      /* The card's clock runs faster here. */const s=window.setInterval;window.setInterval=(f,t,...a)=>s(f,t===3000?60:t,...a);
      let hid=false;Object.defineProperty(document,'hidden',{get:()=>hid});__i.hide=v=>{hid=v;document.dispatchEvent(new Event('visibilitychange'))}},o);
    const E=(f,...a)=>pp.evaluate(f,...a),until=(f,ms=8000,...a)=>pp.waitForFunction(f,{timeout:ms},...a).then(()=>true,()=>false);
    const load=async(h='')=>{await pp.goto('about:blank');await pp.goto(`http://127.0.0.1:${PORT}/${h}`);await pp.waitForFunction(()=>typeof map!=='undefined'&&map&&map.style&&map.style._loaded,{timeout:20000});await wait(900)};
    const past=()=>E(()=>{const s=$('#sk');if(s)s.click();close();tips.done('hold','cross','layers');tips.hide()});await load();
    return{ctx,pp,E,until,load,past,card:()=>E(()=>!$('#inst').hidden),shot:n=>pp.screenshot({path:`${T}/i_${n}.png`})}};

  const android=async()=>{const{ctx,pp,E,until,load,past,card,shot}=await page(AND);
    await E(()=>__offer());ok('Android: the browser\'s own bar is held back',await E(()=>__i.held));await wait(900);ok('no card over the safety note',!await card());await past();
    ok('then the card shows',await until(()=>!$('#inst').hidden));await shot('card');
    ok('it covers no button',await E(()=>{const c=$('#inst').getBoundingClientRect();return c.left>=0&&c.right<=innerWidth&&[...document.querySelectorAll('#tabs button,#side button,header button')].filter(b=>b.offsetParent).every(b=>{const r=b.getBoundingClientRect();return r.bottom<=c.top||r.top>=c.bottom||r.right<=c.left||r.left>=c.right})}));
    const hit=[];for(const t of await E(()=>THEMES.map(t=>t.id))){await E(t=>look.pick(t),t);await wait(450);const x=await E(()=>{const c=$('#inst').getBoundingClientRect(),o=[...document.querySelectorAll('#tabs button,#side button,header button,#home')].filter(b=>b.offsetParent).filter(b=>{const r=b.getBoundingClientRect();return r.width&&!(r.bottom<=c.top+1||r.top>=c.bottom-1||r.right<=c.left+1||r.left>=c.right-1)}).map(b=>b.id||b.textContent.trim());if(document.querySelector('meta[name=theme-color]').content!==getComputedStyle(document.documentElement).getPropertyValue('--bg').trim())o.push('clock bar colour');if(!c.height||c.width<230||c.left<0||c.right>innerWidth||c.top<60)o.push('not shown well');return o});if(x.length)hit.push(t+': '+x.join())}ok('nor in any theme, and the bar with the clock follows the theme',!hit.length,hit.join(' | '));await E(()=>look.pick('classic'));
    await E(()=>settings());await wait(300);ok('a panel takes its place',await E(()=>!$('#inst').offsetParent));await E(()=>close());await until(()=>!$('#inst').hidden);
    await pp.tap('#i0');await wait(600);ok('Not now puts it away',!await card());await load();await E(()=>__offer());await wait(900);ok('for good',!await card());
    await E(()=>settings());ok('Settings still has it',await E(()=>!!$('#inr').offsetParent));await E(()=>$('#inr').click());await wait(400);await shot('android');ok('with a button that asks the browser',await E(async()=>{$('#in').click();await sleep(100);return __i.asked===1}));
    await E(()=>dispatchEvent(new Event('appinstalled')));ok('once installed the screen closes and says so',await E(()=>!sheet.id&&/installed/.test($('#toast').textContent)));
    await E(()=>pwa.show());ok('without an offer it says where to look',await E(()=>!$('#in')&&/Add to Home screen/.test($('#sb').innerText)));await E(()=>close());
    ok('pulling a list down can\'t reload the page',await E(()=>getComputedStyle(document.body).overscrollBehaviorY==='none'&&getComputedStyle(document.documentElement).overscrollBehaviorY==='none'));await ctx.close();
    const q=await page(AND);await q.past();await wait(900);ok('no card when Chrome makes no offer',!await q.card());await q.ctx.close()};

  const iphone=async()=>{const{ctx,pp,E,until,past,card,shot}=await page(IOS,{w:375,h:667});await past();ok('iPhone: the card shows without an offer',await until(()=>!$('#inst').hidden));await pp.tap('#i1');await wait(400);await shot('iphone');
    ok('it explains Share and Add to Home Screen',await E(()=>sheet.id==='install'&&/Share/.test($('#sb').innerText)&&/Add to Home Screen/.test($('#sb').innerText)&&/starts empty/.test($('#sb').innerText)&&!/Android/.test($('#sb').innerText)));
    await E(()=>{search.show()});await wait(300);ok('fields are big enough that an iPhone doesn\'t zoom in',await E(()=>parseFloat(getComputedStyle($('#sq')).fontSize)>=16));await ctx.close();
    const w=await page(IOS.replace(' Safari/604.1',''),{});await w.past();await wait(900);ok('inside another app there is no card',!await w.card());await w.E(()=>pwa.show());ok('and the way to Safari is explained',/Open this page in Safari/.test(await w.E(()=>$('#sb').innerText)));await w.ctx.close()};

  const alone=async()=>{const{ctx,E,until,load,past,card,shot}=await page(IOS,{alone:1});await past();await wait(900);ok('installed: no card and no row in Settings',!await card()&&await E(()=>{settings();const r=$('#inr').offsetParent;close();return!r}));await shot('alone');
    await E(()=>N.save('a.gpx','<gpx/>'));ok('a GPX file goes through the Share menu',await E(()=>__i.shared.join()==='a.gpx'));
    for(const[h,id]of[['rec','rec'],['spot','mark'],['near','find']]){await load('#go='+h);ok(`shortcut ${h} opens its screen`,await until(id=>sheet.id===id,5000,id)&&await E(()=>!location.hash&&!rec.id),await E(()=>sheet.id+location.hash))}
    await load('#go=constructor');ok('an unknown shortcut does nothing',await E(()=>!sheet.id&&!location.hash));
    /* A new version. */
    await until(()=>!!navigator.serviceWorker.controller,20000);await load();await E(()=>{window.__same=1;navigator.serviceWorker.dispatchEvent(new Event('controllerchange'));const n=Date.now;let t=0;Date.now=()=>n()+t;__i.later=()=>{__i.hide(true);t+=9e4;__i.hide(false)};rec.show();__i.later()});await wait(800);ok('a new version waits while a screen is open',await E(()=>window.__same===1));
    await E(()=>{close();setTimeout(()=>__i.later(),50)});await wait(2500);ok('and comes in when the app is opened again',await E(()=>window.__same!==1));
    await ctx.close()};
  await Promise.all([android(),iphone(),alone()]);

  /* Chrome's own verdict, and a start with no signal. */
  {const pp=await rig.b.newPage(),c=await pp.createCDPSession();await pp.goto(`http://127.0.0.1:${PORT}/`);await pp.waitForFunction(()=>Native.store.site(),{timeout:30000});const m=await c.send('Page.getAppManifest'),e=await c.send('Page.getInstallabilityErrors');ok('Chrome finds nothing wrong with the manifest',!m.errors.length,JSON.stringify(m.errors));ok('and can install it',!e.installabilityErrors.length,JSON.stringify(e.installabilityErrors));
   down=true;await pp.goto(`http://127.0.0.1:${PORT}/#go=rec`).catch(()=>{});await pp.reload().catch(()=>{});ok('it starts with no signal',await pp.waitForFunction(()=>typeof map!=='undefined'&&map&&map.style&&map.style._loaded,{timeout:20000}).then(()=>true,()=>false))}
  ok('no errors',!errs.length,errs.join(' | '));await rig.b.close();rig.srv.close();srv.close();process.exit()})().catch(e=>{console.log('FAIL webapp '+e.stack);process.exit(1)});
