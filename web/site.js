'use strict';
/* What is different on the website: the tabs, the room a computer screen has, and words that only fit a phone.
   Loaded after the app. It wraps the app's own screens instead of copying them, so new ones show up here by themselves. */
(()=>{
const touch=matchMedia('(pointer:coarse)').matches;
document.documentElement.classList.toggle('touch',touch);

/* A computer screen needs 50 or more pieces of map at a time. */
lineup.max=64;ahead.MAX=24;

/* ---- tabs ---- */
(()=>{const t=$('#tabs'),add=(s,n,d)=>{const b=el(`<button data-s="${s}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${n}</button>`);t.append(b)};
  add('print','Print','M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z');
  const mb=el('<button id="tmap" type="button">Map</button>');mb.onclick=e=>{e.stopPropagation();if(sheet.id)window.close()};t.prepend(mb);
  t.append(el('<a id="app" href="https://github.com/Racial1/Bushline/releases/latest" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2"/></svg>Get the app</a>'));
  t.append(el(`<small id="ver">ver ${E(N.version())}</small>`)); // from the app's manifest when the site is built, so it follows each release
  /* On a wide screen Settings sits at the foot of the side bar, above the app link. On a narrow one it stays by the search box, as in the app. */
  const gear=$('#setB'),big=matchMedia('(min-width:900px)'),put=()=>{if(big.matches)t.insertBefore(gear,$('#app'));else $('header').append(gear);gear.classList.toggle('on',big.matches&&/^(settings|smenu)$/.test(sheet.id))};
  gear.dataset.s='settings';gear.append(el('<span>Settings</span>'));simple.label();put();big.addEventListener('change',put);
  TABS.splice(0,TABS.length,'offline','route','rec','mark','saved','print');
  const mine={print:()=>{if(sheet.id==='route')print.seen=null;print.show()},settings:()=>simple.gear()};
  t.addEventListener('click',e=>{const b=e.target.closest('button'),s=b&&b.dataset.s;if(!mine[s])return;e.stopPropagation();sheet.id===s?sheet.again():mine[s]()},true)})();

/* ---- layout ---- */
/* On a wide screen a panel sits beside the map instead of rising from below, so views are fitted next to it. */
/* There it covers no map worth showing, so dragging it down closes it instead of folding it. */
sheet.folds=()=>!wide();
{const f=sheet.top,g=sheet.cross;sheet.top=()=>wide()?innerHeight-62:f();sheet.cross=()=>{if(!wide())return g();const{bar:b,over:o}=look.box();$('#cross').style.top=(innerHeight+b[1]+o[1]-b[3]-o[3])/2+'px'}}
for(const[n,at]of[['fitBounds',1],['easeTo',0]]){const f=maplibregl.Map.prototype[n];maplibregl.Map.prototype[n]=function(...a){const o=a[at];
  /* While driving, the view looks ahead over the car, as on a phone. Taking all the room back at the end is left alone too. */const own=n==='easeTo'&&o&&o.padding&&(q=>nav.on&&!sheet.id?!!q.top:!o.center&&!q.top&&!q.bottom&&!q.left&&!q.right)(o.padding);
  if(wide()&&!own&&o&&o.padding&&o.padding.bottom!=null&&this===window.map){const{padding,...q}=o,c=look.box().over;a[at]=n==='easeTo'?q.center?{...q,offset:[(c[0]-c[2])/2,(c[1]-c[3])/2]}:q:{...q,padding:{top:40+c[1],right:(c[1]||c[2]||look.now.id!=='classic'?100:80)+c[2],bottom:40+c[3],left:c[0]+(sheet.id?24:36)}}}return f.apply(this,a)}}
{const add=(id,n,t,d)=>{const b=el(`<button id="${id}" aria-label="${n}" title="${n}"><svg viewBox="0 0 24 24"><path d="M5 12h14${d}"/></svg></button>`);b.onclick=()=>map[t]();return b};$('#side').prepend(add('zin','Zoom in','zoomIn','M12 5v14'),add('zout','Zoom out','zoomOut',''))}
for(const[id,n]of[['compass','Point north'],['layersB','Map layers'],['b3d','3D view'],['loc','My location'],['setB','Settings']])$('#'+id).title=n;simple.label();
document.body.append(el('<div id="paper"></div>'));
/* The name along the top, and a button back to the map, for themes that have a bar there. */
document.body.append(el('<div id="brand"><svg viewBox="20 34 68 42" aria-hidden="true"><path d="M24 72L46 36L58 55L65 46L84 72Z"/><path d="M40 78C58 74 42 64 56 61C68 58 58 50 62 44"/></svg><b>Bushline</b></div>'));

/* ---- mouse and keyboard ---- */
/* Right-click is the mouse's long press. It counts when the button comes up in the same spot, because a right drag turns the map. */
{let at=null;const m=$('#map');m.addEventListener('contextmenu',e=>e.preventDefault());m.addEventListener('mousedown',e=>at=e.button===2?[e.clientX,e.clientY]:null,true);
  addEventListener('mouseup',e=>{if(e.button!==2||!at)return;const far=Math.hypot(e.clientX-at[0],e.clientY-at[1])>4;at=null;if(far||!window.map||['route','mark','measure','print','move','folder'].includes(sheet.id))return;const m0=map.getContainer().getBoundingClientRect(),p=map.unproject([e.clientX-m0.left,e.clientY-m0.top]);detail([p.lng,p.lat],[])},true)}
addEventListener('keydown',e=>{if(!share.box.hidden){if(e.key==='Escape')share.hide()}else if(e.key==='Escape'){if(!$('#pop').hidden)update.hide();else if(sheet.id)close()}else if(e.key==='/'&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)&&!e.ctrlKey&&!e.metaKey){e.preventDefault();search.show()}});

/* While saving a waypoint, a click brings that spot under the cross. */
$('#map').addEventListener('click',e=>{if(touch||!window.map||sheet.id!=='mark'||$('#cross').hidden)return;const r=$('#cross').getBoundingClientRect();map.panBy([e.clientX-r.left-18,e.clientY-r.top-18])});

/* ---- screens ---- */
/* The paper's map is loaded with great care, so nothing is swapped while it is. */
stand.hold=()=>print.busy;
update.quiet=async()=>{};
/* Squares that failed to load are asked for again on the next move, but only after this round has drawn the rest. */
/* Only once no other drawing is going on, because that one would stop halfway and leave the map without trails. */
{const f=cells.view;let n=0;cells.view=async()=>{n++;try{await f()}finally{n--}if(!n&&Native.missed){Native.missed=false;cells.key=''}}}
/* The website's own privacy words: a browser and a web host are involved here. */
window.privacy=()=>'<p>Bushline has no accounts, ads, cookies or tracking. Its makers get no information about you or where you go.</p><p>Your saved spots, routes and recorded tracks stay in this browser unless you share or export them.</p>'+SEES+'<p>GitHub hosts this website and sees your internet address when you open it. If you use My location, driving, recording or SOS, your browser works out where you are, and many browsers ask a Google service to do that. You can type a place instead. A position you share can include a link to a map service you pick. If someone opens it, that service sees the position and their internet address. Google Maps and Waze both belong to Google.</p>';
/* Runs after each screen is put together. */
/* Import in My Places opens the steps for other map services, which take GPX files too. */
const extra={saved:b=>{const i=b.querySelector('#im');if(i){i.textContent='Import';i.addEventListener('click',e=>{e.stopImmediatePropagation();bring.show()},true)}b.append(el('<p class="dim">These are kept in this browser only. Clearing its data deletes them, and Safari can delete them after a week without a visit, so turn on automatic backup above. The same screen moves everything to or from the phone app, photos and folders included.</p>'))},
  region:b=>{const h=[...cells.regs].find(r=>r.name===$('#sh h2').textContent);if(h&&!Native.own(h.id))$('#dr').hidden=true},
  mark:b=>{if(!touch)setTimeout(()=>{if(b.isConnected&&sheet.id==='mark'&&!$('#cross').hidden&&!b.querySelector('.tip'))b.prepend(el('<p class="dim tip">Click the map to put a spot under the cross.</p>'))})},
  route:b=>{if(!touch&&wide())$('#cross').hidden=true;if(!route.legs.length&&b.querySelector('.dim'))b.querySelector('.dim').textContent=route.ask?'Click the map where you start.':route.via.length?'Now click the next point.':'Click the map to set your start, then each place you want to go through.'}};
{const f=open;window.open=(id,t,h)=>{const b=f(id,t,h);document.documentElement.classList.add('panel');look.place();sheet.cross();if(extra[id])extra[id](b);return b};const g=close;window.close=()=>{g();document.documentElement.classList.remove('panel');look.place()};$('#x').onclick=()=>window.close()}
/* Under a route: paper and phone first, then the map to save for it. */
{const f=strip.show;strip.show=(c,name)=>{const al=$('#al');if(!al||c.length<2)return;let x=$('#pal');if(!x)al.before(x=el('<div id="pal"></div>'));f(c,name);const n=name||'Route';x.innerHTML=`<div class="row"><button class="btn" id="pr">Print</button>${name?'':'<button class="btn" id="px">Save as GPX</button>'}</div><p class="dim">Start guides you while this page is open and the screen is on. To go on with the screen off, open the GPX file in the Bushline app: My Places, then Import GPX.</p>`;
  $('#pr').onclick=()=>{if(!name)print.seen=null;print.show(null,true)};if($('#px'))$('#px').onclick=()=>N.save(fn(n),C.gpx({routes:[{name:n,c}]}))}}
{const f=showRoute;window.showRoute=r=>{f(r);print.seen={n:r.name,c:r.c,tn:r.tn||[],k:'rte/'+r.id,gap:r.gap,mode:r.mode}};
 const t=showTrack;window.showTrack=async m=>{await t(m);const c=showTrack.cur;if(c)print.seen={n:m.name,c:Array.isArray(c[0][0])?c.flat():c,tn:[],trk:1,k:'trk/'+m.id}};
 const d=route.draw;let had='';route.draw=()=>{const k=route.via.join('|');if(print.seen&&(!print.seen.trk||k!==had))print.seen=null;had=k;d()}}
/* A list that reaches across the continent would read thousands of squares from the site, so distances for trails and camps stop at 200. */
{const f=range.html;range.html=(id,v,max)=>f(id,v,max||(id==='fr'&&finder.o.w!=='dark'?200:0));const l=finder.lim;finder.lim=()=>finder.o.w==='dark'?l():Math.min(l(),range.m(200))}
finder.o.from='map';
/* Where no region reaches, one click asks OpenStreetMap for the trails in the middle of the map. */
$('#hint').addEventListener('click',()=>{if($('#hint').dataset.load){if(live.busy)return toast('Still loading the last place');const p=map.getCenter().toArray();if(!live.cells(p).length)return toast('No trails are mapped right here. Move the map and try again.');toast('Loading trails from OpenStreetMap. This can take a minute.');live.go({n:'the middle of the map',p})}});

/* A shared link ends in #at=latitude,longitude, or in #line= or #area= for a measurement. That part of an address stays in the browser, so the web host never sees the spot. */
{const go=()=>{const m=/^#at=(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(location.hash),p=m&&[+m[2],+m[1]],ms=Geo.read(location.hash);if(!ms&&(!p||Math.abs(p[0])>180||Math.abs(p[1])>85))return;
  if(!map||!map.style||!map.style._loaded)return void setTimeout(go,100); // not isStyleLoaded(), which also waits for every slow picture
  me.start=0;if(me.mode)me.follow('');history.replaceState(history.state,'',location.pathname+location.search);if(ms){if(!share.box.hidden)share.hide();return measure.shared(ms)}map.jumpTo({center:p,zoom:14});detail(p,[],{t:'Shared place',h:'',icon:'flag'});if(sharedPin)sharedPin.remove();sharedPin=new maplibregl.Marker({color:'#e8622c'}).setLngLat(p).addTo(map)};let sharedPin=null;go();addEventListener('hashchange',go)}
share.site=()=>location.origin+location.pathname.replace(/[^/]*$/,'');

/* ---- words ---- */
/* The app's sentences are written for a phone. These are changed as they appear, so new screens are covered too. */
/* net: only while there is a connection, when a missing piece means that it didn't load. With no signal the app's own words are right: it isn't saved. */
const net=(a,b)=>[a,m=>N.online()?b:m];
const say=[[/^Records where you go, with no signal and with the screen off\./,'Records where you go while this page is open and the screen is on, also with no signal.'],[/^If your phone kills background apps.*/,touch?'The screen stays on by itself. Dark screen, which shows once you start, saves the battery. To record with the screen off, use the Bushline app for Android.':'Meant for a phone or tablet. A computer without GPS only knows roughly where it is.'],[/^Recording\. This keeps going with the screen off\./,'Recording. Keep this page open and the screen on.'],[/^If your phone doesn't ask, open its settings, then Apps, Bushline, Permissions\./,'If your browser doesn\'t ask, open the settings next to the address and allow Location there.'],[/^Location is turned off in your phone settings\./,'This browser has no location.'],
  ...(touch&&navigator.vibrate?[]:[[/^Vibration on routes$/,'Sound when you leave a route']]),
   net(/^Start here: tap .*/,'The trails couldn\'t be loaded. Check your connection and reload the page.'),[/^Start here: tap .*/,'No trails are saved here. Connect to the internet to see them.'],[/^(Tap Offline to save (the map|hills)|To keep this map for no signal).*/,''],net(/^No trails here yet\. Tap .*/,'No trails here yet. Click to load them from OpenStreetMap.'),[/^No trails here yet\. Tap .*/,'No trails are saved here.'],net(/^Map not saved here\. Lakes and roads may be missing\./,'Some map pieces haven\'t loaded. Lakes and roads may be missing.'),
  [/^Trails, camps and search for a whole region, with no signal needed\.( Each region can bring its map picture too[^.]*\.)?/,'With a connection, trails load by themselves as you move the map. Get a region to have its trails, camps and search with no signal too.'],[/^[Oo]n phone$/,m=>m[0]==='O'?'Saved':'saved'],[/^On this phone$/,'Saved in this browser'],[/^Add to this phone$/,'Add to this browser'],[/^Checking\. This can take a while on older phones$/,'Checking'],[/^Delete from phone$/,'Delete from this browser'],[/^Map picture: on phone/,'Map picture: saved'],[/^This goes on while you use other apps or turn the screen off\./,'Keep this page open until it\'s done. The screen stays on meanwhile.'],[/ on your phone from your trail regions/,' saved with your trail regions'],[/Already on your phone as/,'Already saved as'],[/weren't Bushline trail regions/,'weren\'t Bushline files'],[/^Satellite and aerial photos, lidar, steepness$/,'Satellite and aerial photos, lidar'],[/Trail regions on this phone/,'Trail regions on this website'],[/^Not enough space on this phone$/,'Not enough space in this browser'],
  [/, and everything named in your downloaded regions\. Works with no signal\./,', and every named trail, lake and camp near the middle of the map.'],net(/ isn't one of your downloaded regions, so most of its places can't be found here\./,' isn\'t on this website, so most of its places can\'t be found here.'),net(/This place may be outside your downloaded regions \([^)]*\)\. It could also be spelled/,'Trails, lakes and camps are found near the middle of the map, so try moving it closer. The name could also be spelled'),net(/ isn't one of your downloaded regions\. Get it to have all its trails and camps, also with no signal\./,' isn\'t on this website, but you can open its file.'),net(/isn't downloaded$/,'isn\'t on this website'),net(/in (your|the) (downloaded|trail) regions/g,'on this website'),
  net(/Save hills for this area to see the climb\./,'The hills didn\'t load, so the climb can\'t be shown.'),net(/No hills are saved for this spot/,'The hills for this spot didn\'t load'),net(/ Save Hills and contours for this area in the Offline tab while you have signal\./,' Check your connection and try again.'),net(/ Save a smaller area in the Offline tab to get finer ones\./,''),
  [/^(\d+) (regions?) loaded$/,'$1 $2 opened'],[/ Works with no signal\./,''],[/so they work with no signal and nobody/,'so nobody'],[/Nothing on this phone fits that\./,'Nothing here fits that.'],[/Nothing on this phone is called/,'Nothing here is called'],[/Results from your phone still work/,'The other results still work'],[/When nothing on this phone fits/,'When nothing here fits'],[/\b[Oo]n (this|your|the) phone\b/g,'in this browser'],[/on your keyboard /,''],[/in your phone settings/,'in your browser']];
if(!touch)say.push([/hold a finger on the map/,'right-click the map'],[/\bTap (?=[a-z])/g,'Click '],[/\b(to|then|or|and|I|you|again,?) tap\b/g,'$1 click'],[/, tap /g,', click '],[/^Tap$/,'Click'],[/\bTap (Add|Update|Reverse|Resume|Offline|Get)\b/g,'Click $1'],[/Tilt with two fingers/,'Tilt by dragging with the right mouse button']);
/* Names from the map and the person's own notes are left alone. */
const reword=n=>{const p=n.parentElement;if(!p||/^(TD|H2|TEXTAREA|SCRIPT|STYLE|OUTPUT)$/.test(p.tagName)||p.closest('#paper')||p.matches('.li>div'))return;let t=n.data;if(t.length<5||[...Native.mine].some(m=>t.includes(m)))return;for(const[a,b]of say)t=t.replace(a,b);if(t!==n.data)n.data=t};
const sweep=n=>{if(n.nodeType===3)return reword(n);if(n.nodeType!==1)return;const w=document.createTreeWalker(n,4);while(w.nextNode())reword(w.currentNode)};
const tidyHint=()=>{const h=$('#hint'),t=h.textContent;if(!t)h.hidden=true;h.dataset.load='';if(/Click to load them/.test(t))h.dataset.load=1;else delete h.dataset.load};
new MutationObserver(l=>{let hint=0;for(const m of l){if(m.type==='characterData')reword(m.target);else m.addedNodes.forEach(sweep);if(m.target.id==='hint'||m.target.parentElement&&m.target.parentElement.id==='hint')hint=1}if(hint)tidyHint()}).observe(document.body,{childList:true,subtree:true,characterData:true});
})();
