/* Themes: how the whole app looks. Settings > Theme picks one, and `look` puts it on.
   A theme is one entry here, one stylesheet in themes/ (loaded after app.css, and only while the theme is on), a picture of it in themes/ for the picker, and its fonts in fonts/.
   Nothing else has to know about it. What a screen holds, its words, the difficulty colours and the satellite, OpenStreetMap and US topo styles are the same in every theme.
   Loaded before app.js, whose names are only used once something is called. */
'use strict';
/* An entry:
   say: one line for the picker. tone: 'light' or 'dark' panels, for the picker's filter. dark: dark by itself. Every other theme needs colours for body.night in its stylesheet, for the Night map.
   map: colours for the Topo style, by the names in style.js. hl and cas: the picked trail or route and its edge. hi: the light side of hills. edge and cw: another colour and width for the edge of a route.
   solid: height profiles are a filled shape instead of a line. hero: what the card of a trail shows under its first line: 'hills', 'stars' (its shape), 'line' (its hills as a line), 'edge' (its hills become the top of the panel) or 'notes' (written out mile by mile). ahead: how many turns after the next one are listed while driving.
   style: the map style that belongs to the theme, 'sat' for instance. Choosing the theme turns it on, and leaving it brings the old one back. mark: hl, cas, edge and cw for every map style, where a theme has no `map` of its own.
   home: what shows while no panel is open, on a phone and on a wide screen: 'list', 'cards', 'quick', 'table', 'key', 'sentence' or nothing. See home.js.
   phone: tab: height kept free at the bottom for the buttons. foot: where panels stand. dy: how much taller the top is than in the original. bar: height of the search box where it stands on top of the buttons. side: width of a bar down the side, on the side of the hand that holds the phone, for a theme with its buttons there instead of at the bottom.
   wide, for the website from 900 px: bar: what is taken off the map for good on the left, top, right and bottom. shut and open: what lies over the map besides, without and with a panel. top: the buttons run along a bar at the top. */
const THEMES=[
  {id:'classic',name:'Original',say:'Dark green and orange',tone:'dark',phone:{tab:64,foot:64,dy:0},wide:()=>({bar:[0,0,0,0],shut:[84,0,0,0],open:[476,0,0,0]})},
  {id:'park',name:'Park map',say:'Black, white and big numbers, like a park brochure',tone:'light',solid:true,hero:'hills',home:{phone:'list',wide:'key'},phone:{tab:64,foot:64,dy:52},
    wide:()=>({top:1,bar:[0,104,0,48],shut:[0,0,0,0],open:[0,0,420,0]}),
    map:{bg:'#e9eed9',wood:'#c4d8a8',grass:'#d8e4bf',wet:'#bcd8cc',rock:'#e6e3cb',park:'#5c8f4c',water:'#9fcfe6',wline:'#5fa8cc',wtext:'#1d638c',road:'#ffffff',major:'#c8473a',case:'#9a9478',track:'#6e5a44',text:'#1c1c1a',halo:'#f8faf0',cont:'#a89a6c',bld:'#c9c4ae',bound:'#6d7a5f',area:'#4f5f45',town:'#dcd8c2',hs:'#47542f',hl:'#111111',cas:'#ffffff'}},
  {id:'signs',name:'Road signs',say:'Green for trails, brown for camping, blue for fuel',tone:'light',solid:true,hero:'hills',home:{phone:'quick',wide:''},phone:{tab:64,foot:64,dy:-52,bar:68},
    wide:()=>({bar:[0,0,0,0],shut:[0,0,0,0],open:[466,0,0,0]}),
    map:{bg:'#f1f1ec',wood:'#dfe7d9',grass:'#e8ecdf',wet:'#d6e6e2',rock:'#eae9e2',park:'#7a4a24',water:'#b5d4ea',wline:'#7db0d6',wtext:'#0b4f94',road:'#ffffff',major:'#f6c52c',case:'#4b4f4c',track:'#6b665c',text:'#111513',halo:'#ffffff',cont:'#c4beb0',bld:'#d2d0c6',bound:'#8a8a86',area:'#6a4a30',town:'#e2e1d9',hs:'#585d5c',hl:'#00694a',cas:'#ffffff'}},
  {id:'seventies',name:'Seventies truck',say:'Brown, with stripes that follow the trail\'s hills',tone:'dark',solid:true,hero:'edge',home:{phone:'cards',wide:'cards'},phone:{tab:64,foot:64,dy:4},
    wide:()=>({top:1,bar:[0,72,0,190],shut:[0,0,0,0],open:[0,0,420,0]}),
    map:{bg:'#f7dca4',wood:'#dcc583',grass:'#ead28f',wet:'#a9cdb8',rock:'#f3cf92',park:'#4f7d54',water:'#5fb0ae',wline:'#3a8f90',wtext:'#0e5557',road:'#fff6df',major:'#c93a22',case:'#8c5a2c',track:'#7a3b16',text:'#33150a',halo:'#fff1cf',cont:'#d28a3e',bld:'#d6aa6a',bound:'#8a4b2a',area:'#70401f',town:'#efcd94',hs:'#8f451a',hi:'#fff2c8',hl:'#3a1408',cas:'#fff3d6'}},
  {id:'sky',name:'Night sky',say:'Dark blue all day, almost nothing but map',tone:'dark',dark:true,solid:true,hero:'stars',phone:{tab:98,foot:10,dy:-52},
    wide:()=>({bar:[0,0,0,0],shut:[0,76,0,84],open:[0,0,404,0]}),
    map:{bg:'#1b2358',wood:'#1c2d5e',grass:'#1e2b60',wet:'#1d3a6b',rock:'#222a63',park:'#5d72c4',water:'#35589f',wline:'#4f7cc8',wtext:'#a9ccff',road:'#6c77bd',major:'#d9bd72',case:'#10153d',track:'#8d93d4',text:'#eef0ff',halo:'#141a47',cont:'#5660a8',bld:'#2f3a7c',bound:'#7f86c9',area:'#b9c0f2',town:'#252e6b',hs:'#070a28',hi:'#4a58a8',hl:'#ffe08a',cas:'#10153d'}},
  {id:'board',name:'Trail board',say:'A list of trails first, with the map beside it',tone:'light',solid:true,hero:'hills',home:{phone:'list',wide:'table'},phone:{tab:64,foot:64,dy:4},
    wide:w=>({top:1,bar:[Math.round(Math.min(840,w*.56)),72,0,0],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#f6fafd',wood:'#d9e9e8',grass:'#e6f0ef',wet:'#cfe6ee',rock:'#eaf2f8',park:'#3c8a7c',water:'#86c0ee',wline:'#4f9bdc',wtext:'#0d4fa8',road:'#ffffff',major:'#9fb4c9',case:'#8ba3ba',track:'#5c738c',text:'#0c1f3d',halo:'#ffffff',cont:'#a3bdd6',bld:'#cbd8e4',bound:'#8ca0b6',area:'#4a647f',town:'#e0eaf2',hs:'#2f5584',hl:'#1443d6',cas:'#ffffff'}},
  {id:'spruce',name:'Spruce and fireweed',say:'Dark green and pink, every button under your thumb',tone:'dark',dark:true,hero:'hills',home:{phone:'',wide:'list'},phone:{tab:0,foot:0,dy:-52,side:82},
    wide:w=>({bar:[w<1200?424:494,0,0,0],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#143a30',wood:'#0f3027',grass:'#18443a',wet:'#15464a',rock:'#1d473c',park:'#7fc08f',water:'#2d6f86',wline:'#4f9db4',wtext:'#b3e3ee',road:'#8fae9f',major:'#d8dcb2',case:'#0a231c',track:'#9dbcab',text:'#eef7ea',halo:'#0c2a22',cont:'#3c6a5a',bld:'#2a574a',bound:'#77a08f',area:'#b5d6c2',town:'#1f5042',hs:'#03130e',hi:'#3c6f5f',hl:'#ff8ac4',cas:'#0a231c'}},
  {id:'mug',name:'Camp mug',say:'Blue enamel and white plates, with a sentence to fill in',tone:'light',solid:true,hero:'hills',home:{phone:'sentence',wide:'sentence'},phone:{tab:72,foot:72,dy:8},
    wide:w=>({top:1,bar:[28,166,Math.round(Math.min(436,w*.33))+48,28],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#eef8f5',wood:'#cfe8d8',grass:'#dff0e0',wet:'#c5e6e4',rock:'#e6f2ef',park:'#2e7d5b',water:'#7cc9d1',wline:'#3fa6b2',wtext:'#07606d',road:'#ffffff',major:'#f2b84b',case:'#7ba6a3',track:'#4f7674',text:'#0e2f3d',halo:'#ffffff',cont:'#a9cfc9',bld:'#bcd9d5',bound:'#82aaa7',area:'#3d6964',town:'#d5ebe7',hs:'#1e6468',hi:'#ffffff',hl:'#123a52',cas:'#ffffff'}},
  {id:'rally',name:'Rally book',say:'The trail written out mile by mile, with a yellow highlighter',tone:'light',solid:true,hero:'notes',ahead:2,home:{phone:'list',wide:'list'},phone:{tab:76,foot:76,dy:4},
    wide:w=>({top:1,bar:[Math.round(Math.min(460,w*.4)),72,0,0],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#fbfafd',wood:'#e9eee6',grass:'#f1f3ec',wet:'#dfebee',rock:'#f3f0f6',park:'#5b7d52',water:'#bcd7ea',wline:'#7fb0d2',wtext:'#1f5b86',road:'#ffffff',major:'#b9b2c6',case:'#8d8699',track:'#6d6579',text:'#1d1429',halo:'#ffffff',cont:'#cfc8da',bld:'#dcd6e4',bound:'#9a92a8',area:'#5c5468',town:'#ece8f1',hs:'#6f667f',hl:'#4a1a8c',cas:'#ffffff',edge:'#ffe52e',cw:16}},
  {id:'above',name:'From above',say:'Satellite photos fill the screen, with the words on top',tone:'dark',dark:true,style:'sat',mark:{hl:'#35e6ff',cas:'#04222b',cw:10},solid:true,hero:'line',phone:{tab:76,foot:0,dy:60,bar:72},
    wide:()=>({top:1,bar:[0,0,0,0],shut:[0,84,0,0],open:[500,84,0,0]})}];

const look={css:null,on:'classic',
  get now(){const k=typeof S==='undefined'?look.on:S.look;return THEMES.find(t=>t.id===k)||THEMES[0]},
  /* Whether there is a map yet. Until app.js has made one, the name means the page's own box for it. */
  up(){try{return!!map&&!!map.getCenter}catch(e){return false}},
  wide:()=>!!window.SITE&&innerWidth>=900,
  foot:()=>look.now.phone.foot,dy:()=>look.now.phone.dy,
  /* Width of the bar down the side of a phone, or 0. Narrower where the screen is, and two columns where one would leave too little height for each button, as on a phone on its side. */
  side(){const n=look.now.phone.side;if(!n||look.wide())return 0;const k=typeof S==='undefined'?1:grow(1);return look.twin()?132:innerWidth/k<340?72:n},
  twin:()=>!!look.now.phone.side&&!look.wide()&&innerHeight/(typeof S==='undefined'?1:grow(1))<470,
  /* How much a panel, or the strip under a drive, covers at the bottom. What lies on the map stands on top of that. */
  low(){const h=i=>document.getElementById(i).offsetHeight;if(look.now.phone.side)document.documentElement.style.setProperty('--panel',(h('sheet')||h('dbar'))+'px')},
  /* With a bar down the side, what to do with a trail or a place stands there too. These press the real buttons in the panel. */
  acts(){if(!look.now.phone.side)return;let n=document.getElementById('acts');if(!n){const I={back:['Back','M15 5l-7 7 7 7'],share:['Share','M12 15V3M8 7l4-4 4 4M5 12v8h14v-8'],mark:['Save','M6 3h12v18l-6-5-6 5z'],to:['Route here','M12 20V4M5 11l7-7 7 7']};n=document.createElement('nav');n.id='acts';n.setAttribute('aria-label','This place');
      n.innerHTML=Object.entries(I).map(([k,[t,d]])=>`<button type="button" data-a="${k}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg><span>${t}</span></button>`).join('');n.onclick=e=>{const b=e.target.closest('[data-a]'),o=b&&document.querySelector(b.dataset.a==='back'?'#x':`#sb .row>[data-d=${b.dataset.a}]`);if(o)o.click()};document.getElementById('sheet').before(n)}
    for(const b of n.children){const o=b.dataset.a==='back'||document.querySelector(`#sb .row>[data-d=${b.dataset.a}]`);b.hidden=!o;if(o&&o!==true&&b.lastChild.textContent!==o.textContent)b.lastChild.textContent=o.textContent}},
  /* The theme's own map colours, or nothing where the map style isn't drawn by the app. A dark theme keeps them on the Night style too. */
  map(style){const t=look.now;return look.paper?null:style==='night'?t.night||t.dark&&t.map||null:style==='topo'&&t.map||null},
  /* The picked trail or route and its edge. On paper, and in themes without colours for it, the usual ones. */
  mark(style){return look.map(style)||!look.paper&&look.now.mark||{}},
  /* What directions call the route: pink only where it is. */
  line:()=>look.mark(stand.look()).hl?'marked line':'pink line',
  ground:s=>(look.map(s)||{bg:s==='night'?'#18211d':'#efe9d9'}).bg,
  /* Lengths taken by bars and panels: bar is off the map, over lies on it. Both are [left, top, right, bottom]. */
  box(open=!!sheet.id){const w=look.now.wide(innerWidth);return{bar:w.bar,over:open?w.open:w.shut}},
  /* Tells the stylesheets how much room there is, and where its middle is. */
  place(){const h=document.documentElement,s=(k,v)=>h.style.setProperty(k,v+'px'),W=look.wide(),t=look.now.phone;h.classList.toggle('wide',W);h.classList.toggle('topbar',W&&!!look.now.wide(innerWidth).top);h.classList.toggle('twin',look.twin());{/* Panels on the left: then what belongs to a drive goes to the right. */const w=look.now.wide(innerWidth);h.classList.toggle('pl',W&&(w.open[0]>0||w.bar[0]>100))}if(look.side())s('--side',look.side());else h.style.removeProperty('--side');look.low();look.acts();const m=document.getElementById('tmap');if(m)m.textContent=look.now.home&&look.now.home.wide==='table'?'Trails':'Map';
    if(!W){for(const k of['--bl','--bt','--br','--bb','--fl','--ft','--fr','--fb','--cx','--nl'])h.style.removeProperty(k);s('--tab',t.tab);s('--foot',t.foot);s('--dy',t.dy);return}
    for(const k of['--tab','--foot','--dy'])h.style.removeProperty(k);const{bar:b,over:o}=look.box();['l','t','r','b'].forEach((k,i)=>{s('--b'+k,b[i]);s('--f'+k,b[i]+o[i])});s('--nl',t===THEMES[0].phone?488:b[0]+o[0]+14);s('--cx',(b[0]+o[0]-b[2]-o[2])/2)},
  /* The spot in the middle of the map that can be seen. */
  mid(){const c=map.getCenter();if(look.now.id==='classic')return[c.lng,c.lat];const r=map.getContainer().getBoundingClientRect();let x=r.width/2,y=r.height/2;
    if(look.wide()){const{over:o}=look.box();x+=(o[0]-o[2])/2;y+=(o[1]-o[3])/2}else if(!sheet.id){const top=grow(62+look.dy());y=(top+Math.max(top+80,r.bottom-home.tall()))/2-r.top}const p=map.unproject([x,y]);return[p.lng,p.lat]},
  /* Puts the theme on. The new stylesheet is in before the old one goes, so the screen never shows without either. */
  apply(){const t=look.now;if(t.id===look.on&&document.documentElement.dataset.look===t.id)return;look.on=t.id;try{localStorage.look=t.id}catch(e){}look.sheet(t.id);look.place();look.tone()},
  sheet(id){const h=document.documentElement,old=look.css,done=()=>{/* All others, also one that was passed over before it had loaded. */for(const l of document.querySelectorAll('link[href^="themes/"]'))if(l!==look.css)l.remove();h.dataset.look=id;h.classList.remove('menu');if(look.css===n&&look.up()){map.resize();home.soon();sheet.cross()}};let n=null;
    if(id!=='classic'){n=document.createElement('link');n.rel='stylesheet';n.href='themes/'+id+'.css';n.onload=()=>look.css===n&&done();n.onerror=()=>{n.remove();if(look.css===n)look.css=old};document.head.append(n)}look.css=n;if(!n)done()},
  /* A theme with a map style of its own turns it on, and the next theme gets the old one back. S.was is that old one, emptied as soon as the user picks a style themselves. No photos are asked for with no signal or while saving data: then the map stays, and the user is told. Night at sunset goes on working, with the daytime style swapped under it. */
  swap(from,to){if(from.style&&S.was){if(S.day===from.style)S.day=S.was;else if(S.theme===from.style){S.theme=S.was;S.duskK='';if(S.dusk)dusk.tick(true)}}S.was='';const s=to.style,old=S.day||S.theme;if(!s||S.theme===s)return;
    if(s==='sat'&&(!N.online()||saver.soft()))return toast(N.online()?'Data saver is on, so your map stays. For photos, choose Satellite in Map layers.':'No signal, so your map stays. For photos, choose Satellite in Map layers.');S.was=old;S.day='';S.theme=s},
  pick(id){const was=look.mark(S.theme).hl,old=S.theme;look.swap(look.now,THEMES.find(t=>t.id===id)||THEMES[0]);S.look=id;saveS();look.apply();home.key='';if(was||look.mark(S.theme).hl||S.theme!==old)nav.on?restyle():wipe(restyle);setTimeout(()=>{if(look.up())map.resize()},400)},
  /* Dark panels. For now only the Night map asks for them, in themes that are light by themselves. A choice between light and dark for each theme would go here, and `night` in an entry would be its dark map. */
  tone(){const h=document.documentElement,n=document.body.classList.contains('night'),d=look.now.id==='classic'&&S.lit==='day'&&!n&&look.up0();h.classList.toggle('dim',n);h.classList.toggle('lite',d||look.now.tone==='light'&&!n);if(h.classList.contains('day')!==d){h.classList.toggle('day',d);for(const c of document.querySelectorAll('canvas.prof'))if(c.again)c.again();try{localStorage.day=d?1:''}catch(e){}}},
  /* The original look has light panels by day, if the user wants them: from sunrise to sunset where they are, and never on the Night map. */
  up0:()=>{const t=Date.now();return dusk.key(t,dusk.at(t))[0]==='d'},
  row:()=>`<button class="li" id="lo" type="button"><div>Themes and sizes<small>${look.now.name}${haz.WEB?'':', interface '+look.SIZE.find(s=>s[0]===S.size)[1].toLowerCase()}, text ${look.TEXT.find(s=>s[0]===S.text)[1].toLowerCase()}</small></div>›</button>`,
  SIZE:[['.85','Small'],['1','Normal'],['1.15','Large'],['1.3','Largest']],TEXT:[['1','Normal'],['1.15','Large'],['1.3','Larger'],['1.6','Largest']],
  /* A browser enlarges the website's buttons itself, so only the app has a size for them. */
  show(){const pic=t=>`<button type="button" data-v="${t.id}" aria-pressed="${t===look.now}"><img src="themes/${t.id}.jpg" alt="" width="312" height="480" loading="lazy"><b>${t.name}</b><small>${t.say}</small></button>`;
    const b=open('theme','Themes and sizes',(haz.WEB?'':pick('size','Interface size',look.SIZE))+pick('text','Text size',look.TEXT)+(haz.WEB?'<p class="dim">To make everything bigger, use the zoom of your browser.</p>':'')+
      `<div id="lit"${look.now.id==='classic'?'':' hidden'}>${pick('lit','Panels in the original theme',[['','Dark'],['day','Light by day']])}<p class="dim">Light panels are easier to read in the sun. They turn dark after sunset and on the Night map.</p></div><h3>Theme</h3><div class="chips sets tones">${[['','All'],['light','Light'],['dark','Dark']].map(([v,n])=>`<button type="button" data-t="${v}"${v?'':' class="on"'}>${n}</button>`).join('')}</div><div class="skins">${THEMES.map(pic).join('')}</div><p class="dim">Themes change colours, letters, layout and the Topo map. Satellite, OpenStreetMap and US topo look the same in all of them.</p>`);
    segs(b,(k,v)=>{S[k]=v;saveS();if(k==='lit')return look.tone();tune();if(k==='text')restyle();home.key='';home.soon()});
    b.onclick=e=>{const f=e.target.closest('[data-t]'),x=e.target.closest('.skins [data-v]');if(f){for(const o of f.parentNode.children)o.classList.toggle('on',o===f);for(const o of b.querySelectorAll('.skins [data-v]'))o.hidden=!!f.dataset.t&&THEMES.find(t=>t.id===o.dataset.v).tone!==f.dataset.t}
      else if(x&&x.dataset.v!==look.now.id){look.pick(x.dataset.v);$('#lit').hidden=look.now.id!=='classic';for(const o of b.querySelectorAll('.skins [data-v]'))o.setAttribute('aria-pressed',o===x)}}},
  start(){const ro=new ResizeObserver(look.low);for(const i of['sheet','dbar'])ro.observe(document.getElementById(i));new MutationObserver(look.acts).observe(document.getElementById('sb'),{childList:true,subtree:true,characterData:true});
    setInterval(()=>look.up()&&look.tone(),6e4);document.addEventListener('visibilitychange',()=>document.hidden||look.up()&&look.tone());addEventListener('resize',()=>{look.place();if(look.up())home.soon()});
    /* Themes without a row of buttons at the bottom of a phone fold them into a menu. */
    const h=document.documentElement,m=document.getElementById('menu'),set=v=>{h.classList.toggle('menu',v);m.setAttribute('aria-expanded',v)};m.onclick=()=>set(!h.classList.contains('menu'));
    addEventListener('click',e=>{if(h.classList.contains('menu')&&!e.target.closest('#menu'))set(false)},true);document.getElementById('rq').onclick=()=>document.querySelector(window.SITE?'#tabs [data-s=route]':'#recB').click()}};
/* The last theme, straight away: the settings take a moment to read. */
try{const k=localStorage.look;if((!k||k==='classic')&&localStorage.day)document.documentElement.classList.add('day');if(THEMES.some(t=>t.id===k)&&k!=='classic'){look.on=k;document.documentElement.dataset.look=k;look.sheet(k)}}catch(e){}
look.start();
