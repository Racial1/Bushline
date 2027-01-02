/* The Map layers screen: pictures of the map styles, one-tap sets, six main switches, and everything else in folded groups. Also the Night map that comes on at sunset.
   What the switches do is in app.js (vis, cells, restyle) and the overlays' own files. Loaded before app.js, whose names are only used once something is called. */
'use strict';
/* Each row can be folded open. A group's line says how many of its switches are on, so nothing is hidden unseen. They stay as they were left until the app closes. */
const fold={open:new Set,keep:false,
  /* The meaning of the trail colours, shown here and by the Key button on the map. */
  key(){const line=(c,n,g)=>`<span>${g?gradeIcon(g):''}<i style="background:${c}"></i>${n}</span>`;return'<div class="key">'+[[1,'Easy'],[2,'Moderate'],[3,'Hard'],[4,'Extreme'],[0,'Not rated']].map(([d,n])=>line(TRAIL.of(stand.look())[d],n,d)).join('')+line(TRAIL.gov,'Government-mapped, not rated')+line(TRAIL.snow,'Snowmobile')+line('radial-gradient(circle,#2b7a3f 0 2px,transparent 2.6px) 0 0/7px 100%','Camping beside the road allowed')+line('repeating-linear-gradient(90deg,#111 0 3px,#ede6d3 3px 7px)','Closed today or private')+'</div><p class="dim">Difficulty is estimated from map tags, not surveyed. The symbols appear as you zoom in. Green dots are only known for eight US national forests. A road without them may or may not allow camping.</p>'},
  /* Draws the screen again after something else changed it, without moving it. */
  again(){fold.keep=true;try{layers()}finally{fold.keep=false}},
  html:(id,name,body,x='')=>`<details class="g" data-g="${id}" ${fold.open.has(id)?'open':''} ${x}><summary><span>${name}<small></small></span></summary><div>${body}</div></details>`,
  say(){for(const g of document.querySelectorAll('#sb details.g')){const l=[...g.querySelectorAll('input[data-k]:not(:disabled)')].filter(i=>i.dataset.k!=='only'),n=l.filter(i=>i.checked).length;
    g.querySelector('small').textContent=!l.length?'':(g.dataset.g==='trails'?MODES.find(m=>m[0]===S.mode)[1]+' · ':'')+(n===l.length?'All on':n?`${n} of ${l.length} on`:g.dataset.g==='fire'?'Extras off':'All off')}},
  watch(b){for(const g of b.querySelectorAll('details.g'))g.ontoggle=()=>fold.open[g.open?'add':'delete'](g.dataset.g)}};

/* One tap sets what the map shows for an outing. Roads, water, names, saved spots, fires and hazards are always on in them, and the map style is left alone. S.had is what was shown before, so it can be put back. */
const sets={KEYS:['show','pg','vis','mode','only','land','contours','slope','slopeBy','lidar','sky','avy','fire','smoke'],
  L:{day:{n:'Daily driving',d:'Roads, and the unpaved roads and tracks an ordinary car can use, with fuel and hazards. Other trails are hidden.',show:['track','gravel','gov'],on:['only'],off:['land','contours'],mode:'car'},
    drive:{n:'Trail driving',d:'4x4, ATV and government trails, unpaved roads, public land, fuel and hazards.',show:['track','gravel','atv','gov']},
    camp:{n:'Camping',d:'Campsites, activities and public land, with the tracks, roads and hiking trails to reach them.',show:['track','gravel','hike','gov'],pg:['camp','act']},
    winter:{n:'Winter',d:'Snowmobile trails, steepness and avalanche forecasts, which need a connection and don\'t cover everywhere.',show:['snow','track','gravel','hike','gov'],on:['slope','avy']},
    hike:{n:'Hiking',d:'Hiking trails and the tracks that join them, activities and campsites.',show:['hike','track','gov'],pg:['camp','act'],mode:'hike'}},
  /* Everything one of these decides, by name. The kind of vehicle only changes where it has to: someone on an ATV keeps it for trail driving. */
  want(k){const p=sets.L[k],o={only:false,land:true,contours:true,lidar:false,sky:false,smoke:false,fire:true,slope:false,avy:false};for(const x of p.on||[])o[x]=true;for(const x of p.off||[])o[x]=false;if(o.slope)o.slopeBy='deg';
    for(const x in S.show)o['show.'+x]=+p.show.includes(x);for(const x in S.pg)o['pg.'+x]=+(x==='sup'||(p.pg||[]).includes(x));for(const x of['roads','rname','paths','tname','place','pins'])o['vis.'+x]=1;
    if(p.mode)o.mode=p.mode;else if(k==='drive'&&S.mode==='hike')o.mode='truck';return o},
  at:k=>k.includes('.')?S[k.split('.')[0]][k.split('.')[1]]:S[k],
  now:()=>Object.keys(sets.L).find(k=>Object.entries(sets.want(k)).every(([x,v])=>typeof v==='string'?sets.at(x)===v:!!sets.at(x)===!!v))||'',
  html:()=>`<h3>Set up the map for</h3><div class="chips sets">${Object.entries(sets.L).map(([k,p])=>`<button type="button" data-set="${k}">${p.n}</button>`).join('')}</div><div class="cov"><span id="sets"></span><button id="had" type="button" aria-label="Clear, put back what was shown before" hidden>Clear</button></div>${daily.note('sets')}`,
  say(){const on=sets.now(),p=$('#sets');if(!p)return;for(const b of document.querySelectorAll('#sb [data-set]')){b.classList.toggle('on',b.dataset.set===on);b.setAttribute('aria-pressed',b.dataset.set===on)}
    p.textContent=on?'Shows '+sets.L[on].d.replace(/^[A-Z](?=[a-z])/,c=>c.toLowerCase())+(sets.L[on].mode?` Also sets "I\'m using" to ${MODES.find(m=>m[0]===sets.L[on].mode)[1]}.`:''):'One tap picks what to show. The map style stays.';$('#had').hidden=!on||!S.had},
  /* Until someone sets up the layers, they follow the vehicle: Daily driving for an ordinary car, everything for the rest. S.auto is what was put there last, 'day' or 'all'. Once the layers differ from that, they were changed by hand and are left alone.
     base is what Bushline starts with, noted before the saved settings are read. */
  base:null,flat:o=>Object.fromEntries(Object.entries(o).flatMap(([k,v])=>v&&typeof v==='object'?Object.entries(v).map(([j,x])=>[k+'.'+j,x]):[[k,v]])),
  note(){sets.base=sets.flat(Object.fromEntries(sets.KEYS.filter(k=>k!=='mode'&&k!=='slopeBy').map(k=>[k,S[k]])))},
  auto:k=>k==='all'?sets.base:{...sets.base,...sets.want('day')},
  kept:k=>Object.entries(sets.auto(k)).every(([x,v])=>x==='mode'||x==='slopeBy'||!!sets.at(x)===!!v),
  put(o){for(const[x,v]of Object.entries(o)){const[a,b]=x.split('.');if(b)S[a][b]=v;else S[x]=v}},
  /* start: the map isn't there yet. Returns true if the layers changed. */
  follow(start){if(simple.on())return false;if(S.auto===undefined)S.auto=sets.kept('all')?'all':'';if(!S.auto)return false;if(!sets.kept(S.auto)){S.auto='';if(!start)saveS();return false}
    const k=S.mode==='car'?'day':'all';if(k===S.auto)return false;const{mode,...o}=sets.auto(k);sets.put(o);S.auto=k;if(!start)sets.done();return true},
  done(){const a=S.avy;saveS();restyle();if(a){avy.draw();avy.sync()}steep.sync();if(S.fire||S.smoke)haz.refresh(36e5);if(sheet.id==='layers')fold.again()},
  pick(k){if(sets.now()===k)return;daily.at=k==='day'?'sets':'';if(!sets.now())S.had=JSON.parse(JSON.stringify(Object.fromEntries(sets.KEYS.map(x=>[x,S[x]]))));
    /* After Hide all, the rest of the base map comes back too, or the trails would lie on little else. */
    if(!Object.values(S.show).some(Boolean))for(const x in S.vis)S.vis[x]=+(x!=='houses');
    sets.put(sets.want(k));S.auto=k==='day'&&sets.kept('day')?'day':'';sets.done()},
  back(){const h=S.had;if(!h)return;S.had=null;for(const k of sets.KEYS)if(k in h)S[k]=typeof h[k]==='object'?{...S[k],...h[k]}:h[k];sets.done()}};

/* The Night map from sunset to sunrise. It only acts when day turns to night or back, so a style picked by hand in between stays. S.day is the style to go back to, S.duskK the day or night it last acted on. */
const dusk={
  /* Height of the sun in degrees, good to about a tenth. t in ms, lon and lat in degrees. */
  sun(t,[lon,lat]){const R=Math.PI/180,d=t/864e5-10957.5,g=(357.529+.98560028*d)*R,L=(280.459+.98564736*d+1.915*Math.sin(g)+.02*Math.sin(2*g))*R,e=23.439*R,dec=Math.asin(Math.sin(e)*Math.sin(L)),ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),h=(280.46061837+360.98564736629*d+lon)*R-ra;
    return Math.asin(Math.sin(lat*R)*Math.sin(dec)+Math.cos(lat*R)*Math.cos(dec)*Math.cos(h))/R},
  /* A name for this night (n, counted from noon to noon) or this day (d). The sun sets when its top edge does, at -0.833 degrees. */
  key(t,p){const x=t/864e5+p[0]/360;return dusk.sun(t,p)<-.833?'n'+Math.floor(x-.5):'d'+Math.floor(x)},
  /* Where the person is. Without a position, the middle of the map counts if it fits the phone's time zone. Otherwise someone planning a trip overseas would get that place's night. */
  at(t){const p=me.p||here.at();if(p)return p;const z=-new Date(t).getTimezoneOffset()/4,c=S.at,off=Math.abs(((c[0]-z)%360+540)%360-180);return off<40?c:[z,0]},
  /* start: the map isn't there yet, so the style is only chosen. */
  tick(start){if(!S.dusk||!start&&(!map||stand.hold()))return;const t=Date.now(),k=dusk.key(t,dusk.at(t));if(k===S.duskK)return;S.duskK=k;const was=S.theme;
    if(k[0]==='n'){if(was!=='night'){S.day=was;S.theme='night'}}else if(S.day){if(was==='night')S.theme=S.day;S.day=''}
    saveS();if(!start&&S.theme!==was){dusk.turn();toast(k[0]==='n'?'The sun is down, so the Night map is on. Change this in Map layers.':'The sun is up, so your daytime map is back.')}},
  turn(){nasa.chip();nav.on?restyle():wipe(restyle);if(sheet.id==='layers')fold.again()},
  flip(){const was=S.theme;S.duskK='';if(S.dusk)return dusk.tick();if(S.day&&was==='night')S.theme=S.day;S.day='';saveS();if(S.theme!==was)dusk.turn()},
  start(){setInterval(()=>dusk.tick(),6e4);document.addEventListener('visibilitychange',()=>document.hidden||dusk.tick())}};

function layers(){const y=fold.keep&&sheet.id==='layers'?$('#sb').scrollTop:0,sw=(...k)=>k.map(k=>tog('show.'+k[0],k[1],S.show[k[0]])).join('');
  const b=open('layers','Map layers',`<div class="seg looks" data-k="theme">${[['topo','Topo'],['sat','Satellite'],['night','Night'],['osm','Open<wbr>StreetMap']].map(([k,n])=>`<button type="button" data-v="${k}" class="${k===S.theme?'on':''}"><img src="looks/${k}.jpg" alt=""><span>${n}</span></button>`).join('')}</div><p class="dim" id="vo" hidden></p><div id="ut" ${S.theme==='topo'?'':'hidden'}>${tog('usgs','US government map in the US',ustopo.on(),'Topo changes to it by itself when you zoom in and only the US is on screen. Turn it off for Bushline\'s own map everywhere.')}</div>`+
    fold.html('sat','Satellite photo options',nasa.html()+`<div id="pz">${tog('pinfo','Photo source, date and detail',S.pinfo,'A note on the map about the photo in the middle. Tap it for more.')}</div>`,S.theme==='sat'?'':'hidden')+
    sets.html()+
    '<div class="warn" id="vw" hidden>Some trails, roads, saved spots, wildfires or hazards are hidden. Closed and private markings are hidden along with their trails. <button type="button" id="vb">Show all</button></div><h3>Show on the map</h3>'+
    tog('land','Crown and public land',S.land,'Canada and the US. Comes with your trail regions. Tap a coloured area to see who runs it')+tog('pg.camp','Camping and picnic sites',S.pg.camp,'Green dots along a US forest road: the official map lets you drive off it to camp. Only eight forests so far')+tog('pg.sup','Supplies and hazards',S.pg.sup,'Fuel, ethanol-free gas, trailer parking, water, repairs, rest areas, crossings, closed gates')+tog('fire','Wildfires',S.fire,'US and Canada. Tap one for details')+tog('contours','Contour lines',S.contours,'Up close, one every '+(imp('H')?'20 ft':'5 m')+'. Small bumps and ledges can be missed.')+vis.html('pins')+
    fold.html('all','All layers',tog('dusk','Night map after sunset',S.dusk,'Your other style comes back at sunrise')+fold.html('key','Trail colours and symbols',fold.key())+
    fold.html('trails','Trails','<h3>I\'m using</h3>'+daily.row('layers')+tog('only','Hide what this can\'t use',S.only)+sw(['track','4x4 tracks'],['gravel','Unpaved roads'],['atv','ATV and dirt bike'],['hike','Hiking'],['bike','Cycling'],['snow','Snowmobile'],['gov','Government trails and forest roads'])+vis.html('sym'))+
    fold.html('roads','Roads and names',vis.html('roads','rname','paths','tname','rail','place','wname'))+fold.html('ground','Land',vis.html('hills','park','houses','bnd'))+
    fold.html('steep','Steepness, snow and terrain',tog('slope','Steepness and slope direction',S.slope,steep.note())+steep.html()+tog('avy','Avalanche forecasts',S.avy,'Danger ratings from the official services in Canada, the US, Norway, Switzerland, Tyrol, South Tyrol, Trentino and Carinthia. Needs a connection, then the last copy stays on this phone until it runs out.')+avy.html()+tog('lidar','Lidar ground detail',S.lidar,'Shows the bare ground under the trees: old roads, ditches, ledges. Canada only, where it has been surveyed. Zoom in to see it.')+tog('d3','3D terrain',S.d3,'Tilt with two fingers'))+
    fold.html('fire',haz.WEB?'Wildfire details':'Wildfire details and smoke',haz.html())+
    fold.html('rain','Rain and snow',radar.sw()+radar.box())+
    fold.html('more','Activities and night sky',tog('pg.act','Outdoor activities',S.pg.act,'Fishing, swimming, paddling, climbing, waterfalls, hot springs, caves, viewpoints, trailheads, off-road parks')+tog('sky','Light pollution',S.sky,'How much towns brighten the night sky on a clear, moonless night. An estimate from satellite images, 2023 to 2025. Canada, US, Mexico, Australia and New Zealand; above about 65° N it can miss towns. Works offline.')+
      `<div class="key" id="skyk" style="padding:10px 0" ${S.sky?'':'hidden'}>${sky.key.map(([c,n])=>`<span><i style="background:${c};${c==='transparent'?'box-shadow:inset 0 0 0 1px #888':''}"></i>${n}</span>`).join('')}<b id="skyh" style="width:100%"></b></div>`)+
    '<div class="row"><button class="btn" id="va">Show all</button><button class="btn" id="vn">Hide all</button></div><p class="dim">Show all leaves lidar, steepness, avalanche forecasts, light pollution, smoke and rain radar as they are. Hide all keeps a basic map on Topo and Night: water, forest, main roads and place names.</p>'));
  const say=()=>{vis.note();fold.say();sets.say()};
  sky.here();nasa.row();steep.here();avy.say();haz.key();radar.key();fold.watch(b);
  segs(b,(k,v)=>{S[k]=v;if(k==='theme')S.day=S.was='';saveS();if(k==='slopeBy'){steep.sync();sets.say();return restyle()}if(k!=='theme'){say();return cells.view()}$('#sb [data-g=sat]').hidden=v!=='sat';$('#ut').hidden=v!=='topo';nasa.row();nasa.chip();vis.flat();say();if(v==='osm'&&!N.online())toast('No signal. The OpenStreetMap style needs a connection.');wipe(restyle)});
  $('#vb').onclick=()=>vis.all(1,S.vis.houses);$('#va').onclick=()=>vis.all(1);$('#vn').onclick=()=>vis.all(0);$('#had').onclick=sets.back;b.querySelector('.sets').onclick=e=>{const k=e.target.dataset.set;if(k)sets.pick(k)};vis.flat();say();b.scrollTop=y;
  b.onchange=e=>{const k=e.target.dataset.k,v=e.target.checked;if(!k)return;if(k==='dusk'){S.dusk=v;saveS();return dusk.flip()}
    if(k.startsWith('vis.'))S.vis[k.slice(4)]=v?1:0;else if(k.startsWith('show.'))S.show[k.slice(5)]=v?1:0;else if(k.startsWith('pg.'))S.pg[k.slice(3)]=v?1:0;else S[k]=v;saveS();say();if(k.startsWith('vis.'))return vis.apply();
    if(k==='recent'){nasa.run++;S.nasa='';saveS();nasa.busy=false;nasa.key='';nasa.row();nasa.chip();return restyle()}if(k==='usgs')return S.us&&ustopo.swap();if(k==='crisp')return restyle();if(k==='pinfo')return pinfo.soon();if(k==='fire'||k==='smoke')return haz.flip();if(k==='radar')return radar.flip();if(k==='sky'){$('#skyk').hidden=!v;sky.here()}if(k==='avy')return avy.toggle();if(k==='slope')steep.sync();
    if(k==='contours'||k==='slope'||k==='lidar'||k==='sky')restyle();else if(k==='d3')view3d(v);else cells.view()}}
/* What the Key button on the map opens. */
function legend(){open('key','Trail colours',fold.key()+'<button class="btn" id="kl">Map layers</button>');$('#kl').onclick=layers}
/* The note about a NASA image leads straight to the days to pick from. */
fold.days=()=>{fold.open.add('sat');layers();const g=$('#sb [data-g=sat]');if(g)g.scrollIntoView()};
if(typeof module!=='undefined')module.exports={dusk};
