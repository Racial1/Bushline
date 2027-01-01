/* Themes: how the whole app looks. Settings > Theme picks one, and `look` puts it on.
   A theme is one entry here, one stylesheet in themes/ (loaded after app.css, and only while the theme is on), a picture of it in themes/ for the picker, and its fonts in fonts/.
   Nothing else has to know about it. What a screen holds, its words, the difficulty colours and the satellite, OpenStreetMap and US topo styles are the same in every theme.
   Loaded before app.js, whose names are only used once something is called. */
'use strict';
/* An entry:
   say: one line for the picker. tone: 'light' or 'dark' panels, for the picker's filter. dark: dark by itself. Every other theme needs colours for body.night in its stylesheet, for the Night map.
   map: colours for the Topo style, by the names in style.js. hl and cas: the picked trail or route and its edge. hi: the light side of hills.
   solid: height profiles are a filled shape instead of a line. hero: what the card of a trail shows under its first line: 'hills', 'stars' (its shape), 'edge' (its hills become the top of the panel), 'scene' (a landscape with its hills in front) or 'lines' (its hills drawn with thin upright lines).
   home: what shows while no panel is open, on a phone and on a wide screen: 'list', 'cards', 'quick', 'table', 'key' or nothing. See home.js.
   phone: tab: height kept free at the bottom for the buttons. foot: where panels stand. dy: how much taller the top is than in the original. bar: height of the search box where it stands on top of the buttons.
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
  {id:'poster',name:'Park poster',say:'Plum and peach, with a landscape made from the trail\'s hills',tone:'dark',solid:true,hero:'scene',home:{phone:'cards',wide:'cards'},phone:{tab:64,foot:64,dy:8},
    wide:w=>({bar:[Math.round(Math.max(360,Math.min(440,w*.31))),0,0,0],shut:[0,w<1280?140:76,0,0],open:[0,w<1280?140:76,0,0]}),
    map:{bg:'#f2c8b6',wood:'#9db596',grass:'#cfc6a0',wet:'#a5c0b4',rock:'#edb9a3',park:'#2f6b5c',water:'#4f929a',wline:'#2f7882',wtext:'#0f4a55',road:'#fff1e2',major:'#b8452f',case:'#9a5d5c',track:'#6a3350',text:'#351733',halo:'#fbe3d5',cont:'#d2937f',bld:'#d09a88',bound:'#8d5568',area:'#5f3152',town:'#e9b7a2',hs:'#6a3a63',hi:'#ffe9da',hl:'#3d1a3f',cas:'#fff1e2'},
    night:{bg:'#3c2048',wood:'#443453',grass:'#402a4e',wet:'#413259',rock:'#462a4f',park:'#62807d',water:'#484c70',wline:'#506b8c',wtext:'#b5c2c7',road:'#9e8591',major:'#f2946a',case:'#211228',track:'#ad959d',text:'#ffe9da',halo:'#2a1632',cont:'#634865',bld:'#573c5c',bound:'#9e8591',area:'#d0b9b7',town:'#4c3054',hs:'#000000',hi:'#775c74',hl:'#ffcf9a',cas:'#211228'}},
  {id:'gazette',name:'Trail gazette',say:'A small-town newspaper, trails as headlines',tone:'light',solid:true,hero:'lines',home:{phone:'list',wide:'list'},phone:{tab:64,foot:64,dy:8},
    wide:w=>({top:1,bar:[Math.round(Math.max(390,Math.min(560,w*.39))),146,0,0],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#efefec',wood:'#dadad5',grass:'#e6e6e1',wet:'#d8dbdb',rock:'#e9e8e4',park:'#4e4e4a',water:'#bcc3c6',wline:'#8b979c',wtext:'#3b474c',road:'#ffffff',major:'#9a9a95',case:'#7a7a75',track:'#555550',text:'#111110',halo:'#f7f7f4',cont:'#bdbdb7',bld:'#c6c6c0',bound:'#7d7d78',area:'#45453f',town:'#dededa',hs:'#383835',hl:'#111110',cas:'#ffffff'},
    night:{bg:'#262625',wood:'#3e3e3b',grass:'#323230',wet:'#393c3c',rock:'#30302f',park:'#94948c',water:'#545a5c',wline:'#758083',wtext:'#ccd3d2',road:'#8b8b87',major:'#a9a9a2',case:'#151514',track:'#9b9b96',text:'#f0efe8',halo:'#1b1b1a',cont:'#4e4e4c',bld:'#424240',bound:'#8b8b87',area:'#c0bfb9',town:'#363635',hs:'#000000',hi:'#636260',hl:'#ffffff',cas:'#151514'}}];

const look={css:null,on:'classic',
  get now(){const k=typeof S==='undefined'?look.on:S.look;return THEMES.find(t=>t.id===k)||THEMES[0]},
  /* Whether there is a map yet. Until app.js has made one, the name means the page's own box for it. */
  up(){try{return!!map&&!!map.getCenter}catch(e){return false}},
  wide:()=>!!window.SITE&&innerWidth>=900,
  foot:()=>look.now.phone.foot,dy:()=>look.now.phone.dy,
  /* The theme's own map colours, or nothing where the map style isn't drawn by the app. A dark theme keeps them on the Night style too. */
  map(style){const t=look.now;return look.paper?null:style==='night'?t.night||t.dark&&t.map||null:style==='topo'&&t.map||null},
  ground:s=>(look.map(s)||{bg:s==='night'?'#18211d':'#efe9d9'}).bg,
  /* Lengths taken by bars and panels: bar is off the map, over lies on it. Both are [left, top, right, bottom]. */
  box(open=!!sheet.id){const w=look.now.wide(innerWidth);return{bar:w.bar,over:open?w.open:w.shut}},
  /* Tells the stylesheets how much room there is, and where its middle is. */
  place(){const h=document.documentElement,s=(k,v)=>h.style.setProperty(k,v+'px'),W=look.wide(),t=look.now.phone;h.classList.toggle('wide',W);h.classList.toggle('topbar',W&&!!look.now.wide(innerWidth).top);const m=document.getElementById('tmap');if(m)m.textContent=look.now.home&&look.now.home.wide==='table'?'Trails':'Map';
    if(!W){for(const k of['--bl','--bt','--br','--bb','--fl','--ft','--fr','--fb','--cx','--nl'])h.style.removeProperty(k);s('--tab',t.tab);s('--foot',t.foot);s('--dy',t.dy);return}
    for(const k of['--tab','--foot','--dy'])h.style.removeProperty(k);const{bar:b,over:o}=look.box();['l','t','r','b'].forEach((k,i)=>{s('--b'+k,b[i]);s('--f'+k,b[i]+o[i])});s('--nl',t===THEMES[0].phone?488:b[0]+o[0]+14);s('--cx',(b[0]+o[0]-b[2]-o[2])/2)},
  /* The spot in the middle of the map that can be seen. */
  mid(){const c=map.getCenter();if(look.now.id==='classic')return[c.lng,c.lat];const r=map.getContainer().getBoundingClientRect();let x=r.width/2,y=r.height/2;
    if(look.wide()){const{over:o}=look.box();x+=(o[0]-o[2])/2;y+=(o[1]-o[3])/2}else if(!sheet.id){const top=grow(62+look.dy());y=(top+Math.max(top+80,r.bottom-home.tall()))/2-r.top}const p=map.unproject([x,y]);return[p.lng,p.lat]},
  /* Puts the theme on. The new stylesheet is in before the old one goes, so the screen never shows without either. */
  apply(){const t=look.now;if(t.id===look.on&&document.documentElement.dataset.look===t.id)return;look.on=t.id;try{localStorage.look=t.id}catch(e){}look.sheet(t.id);look.place()},
  sheet(id){const h=document.documentElement,old=look.css,done=()=>{if(old)old.remove();h.dataset.look=id;h.classList.remove('menu');if(look.css===n&&look.up()){map.resize();home.soon();sheet.cross()}};let n=null;
    if(id!=='classic'){n=document.createElement('link');n.rel='stylesheet';n.href='themes/'+id+'.css';n.onload=()=>look.css===n&&done();n.onerror=()=>{n.remove();if(look.css===n)look.css=old};document.head.append(n)}look.css=n;if(!n)done()},
  pick(id){const was=look.map(S.theme);S.look=id;saveS();look.apply();home.key='';if(was||look.map(S.theme))nav.on?restyle():wipe(restyle);setTimeout(()=>{if(look.up())map.resize()},400)},
  /* Dark panels. For now only the Night map asks for them, in themes that are light by themselves. A choice between light and dark for each theme would go here, and `night` in an entry would be its dark map. */
  tone(){document.documentElement.classList.toggle('dim',document.body.classList.contains('night'))},
  row:()=>`<button class="li" id="lo" type="button"><div>Themes and sizes<small>${look.now.name}${haz.WEB?'':', interface '+look.SIZE.find(s=>s[0]===S.size)[1].toLowerCase()}, text ${look.TEXT.find(s=>s[0]===S.text)[1].toLowerCase()}</small></div>›</button>`,
  SIZE:[['.85','Small'],['1','Normal'],['1.15','Large'],['1.3','Largest']],TEXT:[['1','Normal'],['1.15','Large'],['1.3','Largest']],
  /* A browser enlarges the website's buttons itself, so only the app has a size for them. */
  show(){const pic=t=>`<button type="button" data-v="${t.id}" aria-pressed="${t===look.now}"><img src="themes/${t.id}.jpg" alt="" width="312" height="480" loading="lazy"><b>${t.name}</b><small>${t.say}</small></button>`;
    const b=open('theme','Themes and sizes',(haz.WEB?'':pick('size','Interface size',look.SIZE))+pick('text','Text size',look.TEXT)+(haz.WEB?'<p class="dim">To make everything bigger, use the zoom of your browser.</p>':'')+
      `<h3>Theme</h3><div class="chips sets tones">${[['','All'],['light','Light'],['dark','Dark']].map(([v,n])=>`<button type="button" data-t="${v}"${v?'':' class="on"'}>${n}</button>`).join('')}</div><div class="skins">${THEMES.map(pic).join('')}</div><p class="dim">Themes change colours, letters, layout and the Topo map. Satellite, OpenStreetMap and US topo look the same in all of them.</p>`);
    segs(b,(k,v)=>{S[k]=v;saveS();tune();if(k==='text')restyle();home.key='';home.soon()});
    b.onclick=e=>{const f=e.target.closest('[data-t]'),x=e.target.closest('.skins [data-v]');if(f){for(const o of f.parentNode.children)o.classList.toggle('on',o===f);for(const o of b.querySelectorAll('.skins [data-v]'))o.hidden=!!f.dataset.t&&THEMES.find(t=>t.id===o.dataset.v).tone!==f.dataset.t}
      else if(x&&x.dataset.v!==look.now.id){look.pick(x.dataset.v);for(const o of b.querySelectorAll('.skins [data-v]'))o.setAttribute('aria-pressed',o===x)}}},
  start(){addEventListener('resize',()=>{look.place();if(look.up())home.soon()});
    /* Themes without a row of buttons at the bottom of a phone fold them into a menu. */
    const h=document.documentElement,m=document.getElementById('menu'),set=v=>{h.classList.toggle('menu',v);m.setAttribute('aria-expanded',v)};m.onclick=()=>set(!h.classList.contains('menu'));
    addEventListener('click',e=>{if(h.classList.contains('menu')&&!e.target.closest('#menu'))set(false)},true);document.getElementById('rq').onclick=()=>document.querySelector(window.SITE?'#tabs [data-s=route]':'#recB').click()}};
/* The last theme, straight away: the settings take a moment to read. */
try{const k=localStorage.look;if(THEMES.some(t=>t.id===k)&&k!=='classic'){look.on=k;document.documentElement.dataset.look=k;look.sheet(k)}}catch(e){}
look.start();
