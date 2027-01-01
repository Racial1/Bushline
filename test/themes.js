/* Every theme in the list, on the screens people use most. What no theme may break: SOS in reach, buttons that can be pressed, words that fit and can be read, and the original look. See docs/THEMES.md. */
const fs=require('fs'),path=require('path'),R=require('./rig'),www=path.join(__dirname,'../assets/www/'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
(async()=>{R.ctl.inst=['testland'];const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),clk=s=>p.$eval(s,e=>e.click());try{await zz(4000);await ev(()=>T.begin());
const all=await ev(()=>THEMES.map(t=>({id:t.id,tone:t.tone,dark:!!t.dark})));
ok('nobody\'s app changes by itself',await ev(()=>S.look==='classic'&&!document.querySelector('link[href^="themes/"]')&&$('#home').hidden));
ok('each theme has its files',all.every(t=>fs.existsSync(www+`themes/${t.id}.jpg`)&&(t.id==='classic'||fs.existsSync(www+`themes/${t.id}.css`))),all.filter(t=>!fs.existsSync(www+`themes/${t.id}.jpg`)).map(t=>t.id).join());
const lic=fs.readFileSync(www+'fonts/LICENSES.txt','utf8'),used=new Set;for(const t of all.slice(1))for(const m of fs.readFileSync(www+`themes/${t.id}.css`,'utf8').matchAll(/url\(([^)]+\.woff2)['"]?\)/g))used.add(path.basename(m[1].replace(/['"]/g,'')));
ok('every font is shipped, and none is left over',[...used].every(f=>fs.existsSync(www+'fonts/'+f))&&fs.readdirSync(www+'fonts').every(f=>f==='LICENSES.txt'||used.has(f)),fs.readdirSync(www+'fonts').filter(f=>!used.has(f)).join());
ok('themes load nothing from elsewhere',all.slice(1).every(t=>!/url\((["']?)https?:|@import/.test(fs.readFileSync(www+`themes/${t.id}.css`,'utf8'))));ok('the licence goes with them',/SIL OPEN FONT LICENSE/.test(lic));
await ev(q=>{nat.loc(q[0],q[1],300,0,null,6,Date.now(),false);map.jumpTo({center:q,zoom:13})},R.mid);await zz(1500);
/* Runs in the page: what is cut off, covered or too faint. */
const look=()=>ev(()=>{const bad=[],r=e=>e.getBoundingClientRect(),n=e=>(e.id||e.className||e.tagName)+':'+(e.textContent||'').trim().slice(0,22),num=c=>(c.match(/[\d.]+/g)||[]).map(Number),lum=c=>{const[a,b,d]=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a+.7152*b+.0722*d};
  /* The colour behind some words, or null over a picture, a shade or the map. */
  const back=e=>{let over=[];for(;e;e=e.parentElement){const s=getComputedStyle(e);if(s.backgroundImage!=='none')return null;const c=num(s.backgroundColor),a=c.length>3?c[3]:1;if(a>0)over.push([c,a]);if(a>=.99)break}if(!e)return null;let o=over.pop()[0].slice(0,3);while(over.length){const[c,a]=over.pop();o=o.map((v,i)=>v*(1-a)+c[i]*a)}return o};
  for(const e of document.querySelectorAll('#sheet:not([hidden]) *,header button,#side button,#tabs button,#home:not([hidden]) *,#nav:not([hidden]) *,#dbar:not([hidden]) *')){const q=r(e);if(!q.width||!q.height||e.closest('svg,.ghost,.np,.hl,select'))continue;const st=getComputedStyle(e);if(st.visibility==='hidden'||+st.opacity<.9||e.closest(':disabled,.na'))continue;
    if(q.right>innerWidth+1||q.left<-1)bad.push('wide '+n(e));if(e.tagName==='BUTTON'&&e.id!=='q'&&e.scrollWidth>e.clientWidth+2)bad.push('cut '+n(e));
    if([...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim())&&parseFloat(st.fontSize)>0){const B=back(e);if(B){const a=lum(num(st.color)),b=lum(B),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),big=parseFloat(st.fontSize)>=24||parseFloat(st.fontSize)>=18.6&&+st.fontWeight>=700;if(k<(big?3:4.5)-.05)bad.push(`faint ${k.toFixed(1)} `+n(e))}}}
  const s=[...document.querySelectorAll('#sos,#sos2')].filter(e=>{const q=r(e);if(!q.width)return false;const x=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return e.contains(x)});
  if(!s.length)bad.push('SOS out of reach');for(const e of s){const c=num(getComputedStyle(e).backgroundColor),q=r(e);if(S.look!=='classic'&&!(c[0]>150&&c[1]<60&&c[2]<80))bad.push('SOS not red '+c);if(q.width<43||q.height<40)bad.push('SOS too small')}
  return[...new Set(bad)].slice(0,8)});
/* Screens slide in, and a busy machine takes longer over it. */
const still=()=>p.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'||a.effect.getTiming().iterations===Infinity),{timeout:5000}).catch(()=>{});
const hit=()=>ev(()=>[...document.querySelectorAll('header button,#side button,#tabs button')].filter(e=>{const q=e.getBoundingClientRect(),x=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return q.width&&(q.width<43||q.height<43||q.right>innerWidth+1||q.bottom>innerHeight+1||!e.contains(x))}).map(e=>e.id||e.dataset.s));
const screens={home:()=>close(),layers:()=>layers(),settings:()=>settings(),themes:()=>look.show(),offline:()=>offline.show(),route:()=>route.show(),mark:()=>mark(),saved:()=>saved(),near:()=>finder.show(),about:()=>about()};
const only=process.env.THEMES?process.env.THEMES.split(','):null;
for(const t of all.slice(1)){if(only&&!only.includes(t.id))continue;const say=[],see=async k=>{await still();const l=await look();if(l.length)say.push(k+': '+l.join(' | '))};
  await ev(id=>look.pick(id),t.id);await p.waitForFunction(id=>document.documentElement.dataset.look===id,{timeout:8000},t.id);await zz(1600);
  for(const k in screens){await ev(new Function('return('+screens[k]+')()'));await zz(450);await see(k);if(k==='home'){const h=await hit();if(h.length)say.push('can\'t be pressed: '+h);await p.screenshot({path:`${__dirname}/tmp/th_${t.id}.png`})}}
  /* The card of a trail, also left-handed and at the largest sizes. */
  const card=async k=>{await ev(()=>close());await zz(300);await ev(async()=>{const id=[...cells.mem.keys()].find(i=>cells.mem.get(i).w.some(w=>w.t.name==='Rock Ledge Trail')),i=cells.mem.get(id).w.findIndex(w=>w.t.name==='Rock Ledge Trail'),w=cells.mem.get(id).w[i];await detail([w.g[0]/Q,w.g[1]/Q],[{layer:{id:'thit'},properties:{r:id+'|w|'+i,k:'track'}}])});await zz(1500);await see(k)};
  await card('trail');await ev(()=>{S.theme='night';restyle()});await zz(900);await card('trail at night');await ev(()=>settings());await zz(400);await see('settings at night');
  await ev(()=>{S.theme='topo';S.left=true;S.size='1.3';S.text='1.3';tune();restyle();close()});await zz(1200);await see('largest, left-handed');await card('trail, largest');await ev(()=>{S.left=false;S.size='1';S.text='1';tune();close()});await zz(300);
  /* A drive, and the calm screen it has. */
  const k0=await ev(()=>document.documentElement.style.getPropertyValue('--home'));
  await ev(c=>nav.start(c,[{d:1112,p:c[1],say:'Turn right onto Ridge Road'}],'x'),[R.mid,[R.mid[0]+.01,R.mid[1]+.005],[R.mid[0]+.02,R.mid[1]+.02]]);await ev(q=>nat.loc(q[0],q[1],300,8,null,6,Date.now(),false),R.mid);await zz(900);await see('driving');await p.screenshot({path:`${__dirname}/tmp/th_${t.id}_drive.png`});await ev(()=>nav.stop());await zz(300);
  if(parseFloat(k0)>0&&!await p.waitForFunction(()=>parseFloat(document.documentElement.style.getPropertyValue('--home'))>0,{timeout:5000}).catch(()=>0))say.push('the home part did not come back after the drive');
  ok(t.id+' can be used everywhere',!say.length,'\n  '+say.join('\n  '))}
/* Kept for the next start, and back to the original without a trace. */
await ev(()=>{look.pick('park')});await zz(2200);await p.reload();await zz(4000);ok('the theme is kept',await ev(()=>S.look==='park'&&document.documentElement.dataset.look==='park'&&!!document.querySelector('link[href="themes/park.css"]')));
await ev(()=>{look.pick('sky');look.pick('board');look.pick('classic')});await zz(1500);ok('back to the original',await ev(()=>!document.querySelector('link[href^="themes/"]')&&$('#home').hidden&&getComputedStyle($('#sheet')).getPropertyValue('--bg').trim()==='#16231c'&&$('#layersB').offsetWidth===48));
await ev(()=>look.show());await clk('[data-t=light]');ok('the picker sorts light and dark',await ev(()=>[...document.querySelectorAll('.skins [data-v]')].every(e=>e.hidden===(THEMES.find(t=>t.id===e.dataset.v).tone!=='light'))));
const errs=await ev(()=>T.errs);ok('no errors',!errs.length,errs.join(' | '));
}catch(e){console.log('ERR',e.stack||e);await p.screenshot({path:__dirname+'/tmp/th_err.png'})}await b.close();srv.close()})();
