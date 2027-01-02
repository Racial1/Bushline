/* Simple mode: three big buttons, a map with only trails and campsites on it, and a short menu. S.simple is the switch, html.simple is on while it is, and the stylesheet hides what is left out (the end of app.css).
   It is the same app underneath. Screens are not copied: the lists, cards and routes are the full version's own with fewer buttons. Warnings about fires, closures, weather and what isn't known are never left out.
   Loaded before app.js, whose names are only used once something is called. */
'use strict';
const simple={on:()=>{try{return!!S.simple}catch(e){return false}},
  /* ---- the map ---- */
  /* What the full version showed is kept in S.full as long as simple mode is on, and comes back with it. The vehicle is not part of that: a choice made in simple mode stays. */
  KEYS:()=>[...sets.KEYS.filter(k=>k!=='mode'),'d3','radar','pinfo','usgs','recent','auto','had'],
  /* Trails the vehicle can't use are left out, because there is no switch here to hide them with. */
  want(){const o={only:true,land:false,contours:true,slope:false,lidar:false,sky:false,avy:false,fire:true,smoke:false,d3:false,radar:false,pinfo:false,usgs:false,recent:false,auto:'',had:null};
    for(const k in S.show)o['show.'+k]=1;for(const k in S.pg)o['pg.'+k]=+(k==='camp');for(const k in S.vis)o['vis.'+k]=+(k!=='houses');return o},
  /* Which places are drawn. */
  place:k=>k==='camp'||k==='camp_wild',
  set(v){v=!!v;if(v===simple.on())return;const was={radar:S.radar,avy:S.avy};
    if(v){S.full=JSON.parse(JSON.stringify(Object.fromEntries(simple.KEYS().map(k=>[k,S[k]]))));sets.put(simple.want())}
    else{const h=S.full||{};if(S.full)for(const k of simple.KEYS())if(!(k in h))delete S[k];else S[k]=h[k]&&typeof h[k]==='object'&&k!=='had'?{...S[k],...h[k]}:h[k];S.full=null}
    S.simple=v;finder.f='';Object.assign(finder.o,{s:'near',ct:'',sk:'',pk:'',k:'',d:'',u:''});saveS();tune();
    if(!look.up())return;/* Less and More are not in the simple driving screen, so it starts with the short one. */if(drive.more){drive.more=false;drive.face()}simple.turn(1);if(!sets.follow())restyle();if(S.radar!==was.radar)radar.flip();if(S.avy!==was.avy)avy.toggle();steep.sync();haz.refresh(36e5);nasa.chip();pinfo.soon();home.key='';home.soon();cells.view()},
  /* There is no compass to put the map straight with, so fingers and the mouse don't turn or tilt it. Following a route still can. */
  turn(back){const on=simple.on(),f=on?'disable':'enable';map.touchZoomRotate[f+'Rotation']();map.touchPitch[f]();map.dragRotate[f]();if(on&&back&&!nav.on)map.easeTo({bearing:0,pitch:0,duration:0})},

  /* ---- the buttons ---- */
  TABS:['strail','scamp','rec','saved'],
  /* The button a screen belongs to. */
  tab:id=>!simple.on()?id:id==='find'?finder.o.w==='camp'?'scamp':'strail':id==='fd'?'strail':id==='smenu'?'settings':id,
  apply(){const on=simple.on();document.documentElement.classList.toggle('simple',on);try{localStorage.simple=on?'1':''}catch(e){}simple.label()},
  /* Settings becomes the menu. The website shows its name too. */
  label(){const b=$('#setB'),n=simple.on()?'Menu':'Settings',s=b.querySelector('span');b.setAttribute('aria-label',n);if(b.title)b.title=n;if(s&&s.textContent!==n)s.textContent=n},
  gear(){const id=simple.on()?'smenu':'settings';if(sheet.id===id)return sheet.again();simple.on()?simple.menu():settings()},
  near(w){if(sheet.id==='find'&&simple.tab('find')===(w==='camp'?'scamp':'strail'))return sheet.again();Object.assign(finder.o,{from:here.at()?'me':'map',w,any:false,pk:'',k:'',d:'',u:'',sk:'',ct:w==='camp'?'f':'',s:'near',r:50});if(N.gps()==='ok'||!here.at())finder.o.from='me';finder.f='';finder.n=60;return finder.show()},

  /* ---- the lists ---- */
  /* Easiest first goes by the hardest part, however short, and trails nobody rated come last. */
  rank(g){const n=g.by.reduce((a,x)=>a+x,0)||1,t=Math.max(...g.by.map((x,d)=>x?d:0));return!t?9:g.by[0]/n>.5?8:t},
  hard:g=>Math.max(...g.by.map((x,d)=>x?d:0)),
  head(o){return o.w==='trail'?`<p class="sh1">For your ${simple.who()}, easiest first. <button class="lk" id="sv1" type="button">Change</button></p>`:o.w==='camp'?`<p class="sh1">${o.ct==='f'?'Free places, nearest first.':o.ct==='m'?'Free, or with no price listed. Nearest first.':'Nearest first.'}</p>`:''},
  who:()=>({car:'daily driver',truck:'4x4',atv:'ATV',moto:'dirt bike',hike:'hikes'})[S.mode]||'vehicle',
  row(g){const n=g.by.reduce((a,x)=>a+x,0)||1,t=S.mode==='hike'?'':' · '+Pace.words(Pace.sum(g.by.map((len,d)=>({t:{},k:g.k==='gravel'?'gravel':'track',d,len})),S.mode));
    return`${Pace.grade(g.by.map((x,d)=>[d,x/n]).filter(x=>x[1]))}<br>${km(g.len)}${t} · ${km(g.near)} away${g.shut>.5*g.len?' · Closed today':g.shut>100?' · Partly closed today':''}`},
  icon:g=>{const d=simple.hard(g);return d?gradeIcon(d):'<span class="g0"></span>'},
  /* Which vehicle the trails are for. */
  car(){const b=open('scar','What do you use?',daily.row('setup')+'<div class="foot"><button class="btn a" id="sc1" type="button">Show the trails</button></div>');segs(b,(k,v)=>{S[k]=v;saveS();cells.view()});$('#sc1').onclick=()=>{close();simple.near('trail')}},
  /* What the map says when there is nothing on it yet. Tapping it opens the list of regions. */
  START:'Start here: tap to get trails',NONE:'No trails here yet. Tap to get this region.',SAVE:'To keep this map for no signal, open the menu and tap Save this area.',
  far:()=>finder.lim()<1/0?'<button class="btn" data-g="far">Look further away</button>':'',
  go:()=>simple.on()?'Take me there':'Route here',

  /* ---- the menu ---- */
  menu(){const I={save:'M12 3v12M7 10l5 5 5-5M4 20h16',rec:'M12 4a8 8 0 100 16 8 8 0 000-16M12 9a3 3 0 100 6 3 3 0 000-6',wx:'M7 18h10a4 4 0 000-8 6 6 0 00-11.500 1.500A3.300 3.300 0 007 18z',set:'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5'},
      li=(k,n,s='')=>`<button class="li" data-m="${k}" type="button"><svg viewBox="0 0 24 24"><path d="${I[k]}"/></svg><div>${n}${s?`<small>${s}</small>`:''}</div>›</button>`;
    const b=open('smenu','Menu',seg('look',[['map','Map'],['sat','Satellite']],S.theme==='sat'?'sat':'map')+li('save','Save this area','So the map works with no signal')+li('rec',rec.id?'Recording your drive':'Record my drive',rec.id?'Tap to see it or stop':'')+li('wx','Weather','Where you are, or the middle of the map')+li('set','Settings')+
      '<div class="box"><b>Simple mode is on</b><p>The full version has every tool and map layer, and SOS. Your saved places stay as they are.</p><button class="btn" id="sf1" type="button">Show everything</button></div>');
    segs(b,(k,v)=>{const t=v==='sat'?'sat':'topo';if(S.theme===t)return;S.theme=t;S.day=S.was='';saveS();nasa.chip();wipe(restyle);if(t==='sat'&&!N.online())toast('No signal. Only photos you saved will show.')});
    b.onclick=e=>{const x=e.target.closest('[data-m]'),k=x&&x.dataset.m;if(k==='save')offline.show();if(k==='rec')rec.show();if(k==='wx')weather(here.at()||look.mid());if(k==='set')settings()};
    $('#sf1').onclick=()=>{close();simple.set(false);toast('Everything is back. For simple mode, open Settings.')}},

  /* ---- the choice on a new install ---- */
  ask(){const o=(v,n,d)=>`<button class="li pick" data-v="${v}" type="button"><div><b>${n}</b><small>${d}</small></div>›</button>`,
      b=open('much','How much should Bushline show?',o(1,'Simple','Three big buttons: Trails, Camping and My Places. The map shows only trails and campsites.')+o('','Everything','Every tool and map layer: route builder, 3D, land ownership, measuring, SOS and more.')+'<p class="dim">You can switch at any time in Settings. Fire and closure warnings are on in both.</p>');
    b.onclick=e=>{const x=e.target.closest('[data-v]');if(x){simple.set(x.dataset.v);setup.show()}}}};
/* The last choice, straight away: the settings take a moment to read. */
try{if(localStorage.simple)document.documentElement.classList.add('simple')}catch(e){}
