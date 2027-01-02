/* Makes the pictures in the theme picker: assets/www/themes/<id>.jpg, the phone map screen of each theme around Moab. Uses the live website with the files of a local build in place of its own, so it needs the internet.
   python3 web/build.py OUT (see docs/DEVELOPERS.md), then: node test/themeshots.js OUT [theme,theme-dark]. Needs Playwright and, for the small size, python3 with Pillow. */
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),O=process.argv[2],only=process.argv[3]&&process.argv[3].split(','),www=path.join(__dirname,'../assets/www/themes/'),site='https://racial1.github.io/Bushline/';
const type={'.js':'text/javascript','.css':'text/css','.html':'text/html','.woff2':'font/woff2','.json':'application/json','.jpg':'image/jpeg','.svg':'image/svg+xml'};
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']}),p=await(await b.newContext({viewport:{width:390,height:600},hasTouch:true})).newPage();
await p.route(site+'**',r=>{const f=new URL(r.request().url()).pathname.replace('/Bushline/','')||'index.html',q=path.join(O,f);return/^(packs|catalog)\.json|^trails|^config\.js/.test(f)||!fs.existsSync(q)?r.continue():r.fulfill({status:200,contentType:type[path.extname(q)]||'application/octet-stream',body:fs.readFileSync(q)})});
await p.goto(site);await p.waitForFunction(()=>typeof map!=='undefined'&&map&&map.isStyleLoaded&&map.isStyleLoaded(),null,{timeout:60000});
await p.evaluate(()=>{const s=document.querySelector('#sk');s&&s.click();close();tips.done('hold','cross','layers');map.jumpTo({center:[-109.5,38.585],zoom:12.4})});
/* A tip or the Key button would cover the small map in the picture. */
await p.addStyleTag({content:'#tip,#keyB{display:none!important}'});
const ids=(await p.evaluate(()=>THEMES.flatMap(t=>t.night?[t.id,t.id+'-dark']:t.day?[t.id,t.id+'-light']:[t.id]))).filter(i=>!only||only.includes(i));
for(const id of ids){await p.evaluate(i=>{const[k,d]=i.split('-');look.pick(k);if(look.two(look.now))look.set(d||look.own(look.now));look.redo()},id);let n=0;for(let i=0;i<12&&n<150;i++){await p.evaluate(i=>map.panBy([i%2?2:-2,0],{duration:0}),i);await p.waitForTimeout(3000);n=await p.evaluate(()=>map.getStyle().sources.trails.data.features.length)}
  await p.waitForTimeout(3000);await p.evaluate(()=>{const k=document.querySelector('#sk');if(k)k.click();if(sheet.id)close();document.querySelectorAll('#tip button,#safe button').forEach(e=>e.click());document.querySelector('#toast').hidden=true});await p.waitForTimeout(4000);
  const t=`/tmp/theme-${id}.png`;await p.screenshot({path:t});execFileSync('python3',['-c',"import sys;from PIL import Image;Image.open(sys.argv[1]).convert('RGB').resize((312,480),Image.LANCZOS).save(sys.argv[2],quality=82,optimize=True)",t,www+id+'.jpg']);console.log(id,n,'trails')}
await b.close()})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
