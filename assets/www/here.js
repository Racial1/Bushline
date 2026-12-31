/* A location set by hand, for when GPS is off, refused or simply not where someone is planning from.
   It stands in for "me" in distances, Near me and the start of new routes. `me` stays the real GPS position, and SOS, recording,
   guidance, Share my position and waypoints at "My position" only ever use that. Loaded before app.js, whose names are only used once something is called. */
'use strict';
const here={v:null,m:null,
  /* Where distances are counted from: the place set by hand, else GPS, else null. */
  at:()=>here.v?here.v.p.slice():me.p?me.p.slice(0,2):null,
  /* A bare spot has no name, so its coordinates are written the way Settings says at that moment. */
  name:()=>here.v.n||pos(here.v.p),
  far(p){const q=here.at();return q?` · ${km(C.hav(q,p))} ${here.v?'from '+E(here.name()):'away'}`:''},
  async load(){const v=await kv('set/here');if(v&&Array.isArray(v.p)&&v.p.length===2&&v.p.every(Number.isFinite)&&Math.abs(v.p[1])<=90)here.v={n:String(v.n||''),p:v.p}},
  put(p,n=''){here.v={n:n.slice(0,80),p:[+(((p[0]+180)%360+360)%360-180).toFixed(6),+p[1].toFixed(6)]};put('set/here',here.v);here.draw();if(me.mode&&!nav.on&&!rec.id)me.follow('')},
  clear(){here.v=null;N.del('set/here');here.draw()},
  draw(){if(here.m)here.m.remove();here.m=here.v?new maplibregl.Marker({element:el('<div class="mine" role="img" aria-label="The location you set"></div>')}).setLngLat(here.v.p).addTo(map):null},
  look(){map.easeTo({center:here.v.p,zoom:Math.max(12,map.getZoom()),offset:haz.WEB&&wide()?[238,0]:[0,-$('#sheet').offsetHeight/2]})},
  row:()=>`My location<small>${here.v?'Set by hand: '+E(here.name()):`From ${haz.WEB?'your browser':'GPS'}. Tap to set it by hand.`}</small>`,
  top:()=>(here.v?`<p>Set by hand: <b>${E(here.name())}</b></p>${here.v.n?`<p class="dim">${pos(here.v.p)}</p>`:''}`:'<p>Type a place or coordinates.</p>'),
  btns:()=>`<div class="row"><button class="btn" id="hm">Use the middle of the map</button>${here.v?`<button class="btn" id="hg">${haz.WEB?'Use my browser\'s location':'Use GPS again'}</button>`:''}</div>`,
  help:()=>`<p class="dim">Used for distances, Near me and the start of new routes.${haz.WEB?' Kept in this browser only.':' SOS, track recording, spoken directions and Share my position always use GPS.'}</p>`,
  /* The search screen does the looking up. Opened from Near me, it goes back there. */
  show(){const near=sheet.id==='find',done=()=>{if(near){finder.o.from='me';finder.n=60;return finder.show()}close();if(here.v)map.jumpTo({center:here.v.p,zoom:Math.max(12,map.getZoom())})};
    const set=(p,n)=>{here.put(p,n);done();if(!near)toast('Your location is set to '+here.name())};
    search.show(x=>set(x.p,x.k==='Coordinates'?'':x.k==='camps'?x.go.at?x.go.at.n:'':x.n));
    $('#hm').onclick=()=>set(map.getCenter().toArray());
    if($('#hg'))$('#hg').onclick=()=>{here.clear();done();if(N.gps()==='denied')N.askLoc();else toast('Using '+(haz.WEB?'your browser\'s location':'GPS')+' again')}}};
