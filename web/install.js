'use strict';
/* The website as an app on the home screen: offering that, and what a page without a browser around it needs. Loaded after open.js and before site.js. What the installed site is called and which icons it has is in app.webmanifest. */
const pwa=(()=>{
const ua=navigator.userAgent,touch=matchMedia('(pointer:coarse)').matches,apple=/iP(hone|ad|od)/.test(ua)||/Macintosh/.test(ua)&&navigator.maxTouchPoints>1,safari=/Safari\//.test(ua)&&!/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Android/.test(ua);
/* A page inside another iPhone app, such as a message or a social network, can't be put on the home screen. Real browsers there all say Safari. */
const inside=apple&&!/Safari\//.test(ua);
const on=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;

/* ---- the offer ---- */
/* Browsers offer to install a page at a moment of their own. It is kept until the person asks. */
let offer=null;const heard=[],tell=()=>{for(const f of heard)f();const r=$('#inr');if(r)r.hidden=!able()};
const able=()=>!on()&&!!(offer||touch);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();offer=e;tell()});
addEventListener('appinstalled',()=>{offer=null;hide(true);tell();if(sheet.id==='install')close();toast('Bushline is installed. Open it from its own icon.')});
/* Each offer can be used once. The browser makes a new one if the person says no. */
const ask=async()=>{const o=offer;if(!o)return show();offer=null;hide(true);try{await o.prompt();await o.userChoice}catch(e){}tell()};

/* ---- how to do it ---- */
const list=l=>`<ol class="how">${l.map(t=>`<li>${t}</li>`).join('')}</ol>`,SHARE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
function show(){const b=open('install','Install Bushline','<p>Bushline gets its own icon on your home screen, fills the whole screen and also opens with no signal.</p>'+
    (offer?'<button class="btn a" id="in" type="button">Install</button>'
    :inside?list(['Open this page in Safari. The menu of the app you are in usually has Open in Safari or Open in browser.','Come back to this screen there, under Settings.'])
    :apple?list([`Tap the browser's Share button ${SHARE}. In Safari it can be behind the button with three dots.`,'Choose <b>Add to Home Screen</b>. If you don\'t see it, scroll down or tap View More.','If there is a switch called Open as Web App, leave it on. Then tap <b>Add</b>.'])
    :list(['Open your browser\'s menu, usually the three dots.','Choose <b>Install app</b> or <b>Add to Home screen</b>.'])+'<p class="dim">If neither is there, look for the Bushline icon among your apps. It may be installed already.</p>')+
    (apple&&!inside?'<p class="dim">The installed copy starts empty. To bring your saved places along, make a file first under Settings, Backup and phone, and open it there. Save your offline areas in the installed copy too.</p>':'')+
    (/Android/.test(ua)?'<p class="dim">There is also a <a href="https://github.com/Racial1/Bushline/releases/latest" target="_blank" rel="noopener">Bushline app for Android</a>. It can record with the screen off, which a website can\'t.</p>':''));
  if($('#in'))$('#in').onclick=ask}
/* Its place in Settings, for whoever said no at first. */
{const f=opened.row;opened.row=()=>`<button class="li" id="inr" type="button"${able()?'':' hidden'}><div>Install Bushline<small>Its own icon, the whole screen, and no browser around it</small></div>›</button>`+f()}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#inr'))show()});

/* ---- one card on a phone ---- */
/* Shown once, when the map has been in view for a while with nothing else going on. Any answer is the last word: after that it is only in Settings. */
/* A phone where Bushline is installed already makes no offer, so Chrome and its relatives only get the card together with one. */
const card=document.createElement('div');card.id='inst';card.hidden=true;card.setAttribute('role','note');let timer=0,calm=0;
const hide=done=>{card.hidden=true;if(done){clearInterval(timer);put('set/inst',1)}};
const free=()=>!document.hidden&&!sheet.id&&!nav.on&&!rec.id&&!offline.busy&&!regions.q.length&&!$('#splash')&&$('#safe').hidden&&$('#tip').hidden&&$('#pop').hidden&&share.box.hidden;
/* Some themes have round buttons low on the map. The card keeps to the side of a column of them and above a row. */
const place=()=>{const s=card.style;s.left=s.right=s.marginBottom='';for(let i=0;i<6;i++){const c=card.getBoundingClientRect(),b=[...document.querySelectorAll('#side button,#tabs button,#home')].filter(b=>b.offsetParent||b.id==='home'&&!b.hidden).map(b=>b.getBoundingClientRect()).find(r=>r.width&&r.bottom>c.top+1&&r.top<c.bottom-1&&r.right>c.left+1&&r.left<c.right-1);if(!b)return;
  if(b.left-c.left>=240)s.right=innerWidth-b.left+8+'px';else if(c.right-b.right>=240)s.left=b.right+8+'px';else s.marginBottom=(parseFloat(s.marginBottom)||0)+c.bottom-b.top+8+'px'}};
addEventListener('resize',()=>{if(!card.hidden)place()});
const offerIt=()=>{if(on())return hide();if(!free()||!(offer||apple&&!inside||/Android.*Firefox/.test(ua))){calm=0;card.hidden=true;return}if(!card.hidden)return place();if(++calm<5)return;
  card.innerHTML='<div><b>Use Bushline like an app</b><small>Its own icon, the whole screen, and it opens with no signal.</small></div><div class="row"><button class="btn" id="i0" type="button">Not now</button><button class="btn a" id="i1" type="button">'+(offer?'Install':'Show me how')+'</button></div>';
  card.hidden=false;place();$('#i0').onclick=()=>{hide(true);toast('You can still do it in Settings')};$('#i1').onclick=()=>{hide(true);ask()}};
document.body.append(card);
if(touch&&!on())opened.ready(async()=>{if(!await kv('set/inst'))timer=setInterval(offerIt,3000)});

/* ---- running as an app ---- */
document.documentElement.classList.toggle('inst',on());
/* The bar with the clock takes the colour of the theme. */
const bar=document.querySelector('meta[name=theme-color]'),paint=()=>{const c=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();if(bar&&c&&bar.content!==c)bar.content=c};
/* A theme's colours count from the moment its file is there, which shows in the page's own attributes. */
paint();new MutationObserver(()=>{paint();if(!card.hidden)place()}).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-look']});
/* What holding the icon offers. Another page can link to these too, so they only open a screen: Record doesn't start by itself as it does in the Android app. */
const go={rec:()=>rec.show(),spot:()=>mark(),near:()=>opened.NEAR()},hash=()=>{const m=/^#go=(\w+)$/.exec(location.hash);if(!m)return;history.replaceState(history.state,'',location.pathname+location.search);if(Object.hasOwn(go,m[1]))opened.ready(()=>{if(!share.box.hidden)share.hide();if(typeof steps!=='undefined')steps.fresh();go[m[1]]()})};
/* An installed site stays open for days and has no button to reload it. So it looks for a new version when it comes back to the front, and changes over the next time it does, if nothing is going on. */
let newer=false,seen=Date.now(),left=0;const sw=navigator.serviceWorker;
if(sw){if(sw.controller)sw.addEventListener('controllerchange',()=>newer=true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){left=Date.now();return}if(!on()||navigator.onLine===false)return;
    if(newer&&Date.now()-left>6e4&&free()&&!route.via.length&&!print.busy&&!live.busy&&!maps.id&&!N.busy.on)return location.reload();
    if(Date.now()-seen>36e5){seen=Date.now();sw.getRegistration().then(r=>r&&r.update()).catch(()=>{})}})}
/* On an iPhone a page without a browser around it has no downloads to show, so files go through the Share menu, which has Save to Files. */
if(apple){const f=N.save;Object.assign(N,{save(n,t){const x=new File([t],n,{type:'application/gpx+xml'});if(!on()||!navigator.canShare||!navigator.canShare({files:[x]}))return f(n,t);navigator.share({files:[x]}).catch(e=>{if(e.name!=='AbortError')f(n,t)})}})}
hash();addEventListener('hashchange',hash);
return{on,able,ask,show,apple,safari,touch,get offer(){return offer},hear:f=>heard.push(f)}})();
