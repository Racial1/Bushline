/* Recent satellite images: NASA's Harmonized Landsat and Sentinel-2, about 30 m per pixel, one picture for each day a satellite passed over. A picture is named by satellite and day, such as S-2026-12-29.
   Shares S, C, N, map and the small helpers with app.js. */
const nasa={DAYS:21,MAX:8,key:'',found:[],run:0,ok:v=>/^[LS]-\d{4}-\d\d-\d\d$/.test(v||''),
  /* A calendar day from its name, without shifting it to the phone's time zone. */
  day(v){const[y,m,d]=v.slice(2).split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString(undefined,{month:'short',day:'numeric',...(y!==new Date().getFullYear()?{year:'numeric'}:{})})},
  by:v=>v[0]==='L'?'Landsat':'Sentinel-2',
  /* The square of about 30 km around a place that a small picture shows. */
  spot([lon,lat]){const n=2**10;return'10/'+Math.floor((lon+180)/360*n)+'/'+Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n)},
  /* Newest first. A day is published two to four days after the pass. */
  names(now=Date.now()){const o=[];for(let i=1;i<=nasa.DAYS;i++)for(const s of'SL')o.push(s+'-'+new Date(now-i*864e5).toISOString().slice(0,10));return o},
  /* One picture, or null where the satellite saw less than a third of the square. Empty tiles are a few hundred bytes. */
  async get(v,at){const r=await fetch('/tile/nasa-'+v+'/'+at).catch(()=>null);if(!r||!r.ok)return null;const b=await r.blob().catch(()=>null);if(!b||b.size<400)return null;
    try{const i=await createImageBitmap(b),g=new OffscreenCanvas(32,32).getContext('2d');g.drawImage(i,0,0,32,32);i.close();const d=g.getImageData(0,0,32,32).data;let n=0;for(let k=3;k<d.length;k+=4)if(d[k]>127)n++;return n>341?{v,u:URL.createObjectURL(b)}:null}catch(e){return null}},
  clear(){for(const f of nasa.found)URL.revokeObjectURL(f.u);nasa.found=[]},
  /* Pictures already kept with a saved area that reaches this square. They are the only ones to offer without a signal. */
  async saved(at){return[...new Set((await Promise.all(keys('area/').map(kv))).filter(a=>a&&a.opt&&a.opt.nasa&&nasa.ok(a.nd)&&C.tilesFor(a.b,10,10).includes(at)).map(a=>a.nd))]},
  async load(){const c=map.getCenter().toArray(),at=nasa.spot(c),key=at+N.online();if(key===nasa.key)return nasa.draw();const run=++nasa.run;nasa.key='';nasa.clear();nasa.busy=true;nasa.draw();
    const kept=await nasa.saved(at),l=[...new Set([...(N.online()?nasa.names():[]),...kept])].sort((a,b)=>a.slice(2)<b.slice(2)?1:a.slice(2)>b.slice(2)?-1:0);
    /* A day picked weeks ago gives way to the newest, unless it is kept on the phone. */
    const old=nasa.ok(S.nasa)&&N.online()&&!l.includes(S.nasa);if(old)S.nasa='';
    /* Four at a time, so the map's own tiles are not held up for long, and no further than needed. */
    for(let i=0;i<l.length&&nasa.found.length<nasa.MAX;i+=4){const g=(await Promise.all(l.slice(i,i+4).map(v=>nasa.get(v,at)))).filter(Boolean);if(run!==nasa.run){g.forEach(f=>URL.revokeObjectURL(f.u));return}if(!S.recent||S.theme!=='sat')break;nasa.found.push(...g);if(g.length){if(!nasa.ok(S.nasa))nasa.pick(g[0].v);nasa.draw()}}
    nasa.busy=false;if(old&&!nasa.ok(S.nasa)){saveS();restyle();nasa.chip()}if(S.recent&&S.theme==='sat'&&nasa.found.length)nasa.key=key;nasa.draw()},
  pick(v){S.nasa=v;saveS();restyle();nasa.draw();nasa.chip()},
  /* The switch and the row of small pictures under the map styles. */
  html:()=>`<div id="ns" ${S.theme==='sat'?'':'hidden'}>${tog('crisp','Sharpen photos',S.crisp,'Light sharpening and contrast. Turn it off to see the photos softer, closer to how they came.')}${tog('recent','Recent images from NASA',S.recent,'Usually 2 to 4 days behind. About '+(imp()?'100 ft':'30 m')+' detail, so they show snow, floods and burned areas, not trails. They replace the sharper photos while this is on.')}<div id="nl"></div></div>`,
  row(){const n=$('#ns');if(!n)return;n.hidden=S.theme!=='sat';if(!n.hidden&&S.recent)nasa.load();else nasa.draw()},
  draw(){const e=$('#nl');if(!e)return;if(!S.recent)return e.innerHTML='';const f=nasa.found;
    e.innerHTML=(f.length?`<div class="np">${f.map(p=>`<button type="button" data-v="${p.v}" class="${p.v===S.nasa?'on':''}" aria-pressed="${p.v===S.nasa}"><img src="${p.u}" alt=""><b>${nasa.day(p.v)}</b><small>${nasa.by(p.v)}</small></button>`).join('')}</div>`:'')+
      `<p class="dim">${nasa.busy?'Looking for passes over the middle of the map':f.length?'Pick a day. White can be cloud or snow.':N.online()?`No pass over the middle of the map in the last ${nasa.DAYS} days. Far north there is too little light in winter.`:'No signal, and no NASA image is saved for this place.'}</p>`;
    e.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>nasa.pick(b.dataset.v))},
  /* Whether a day has a picture at one spot. The tile is only read again once the spot leaves it. Zoomed-out copies are tried too, because a large saved area holds nothing finer. */
  async has(v,[lon,lat]){for(const z of N.online()?[12]:[12,11,10]){const n=2**z,X=(lon+180)/360*n,Y=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n,k=v+'/'+z+'/'+Math.floor(X)+'/'+Math.floor(Y)+N.online();
      if(nasa.near.k!==k){const t={k,d:null};try{const r=await fetch('/tile/nasa-'+v+'/'+z+'/'+Math.floor(X)+'/'+Math.floor(Y));if(r.ok){const i=await createImageBitmap(await r.blob()),g=new OffscreenCanvas(32,32).getContext('2d');g.drawImage(i,0,0,32,32);i.close();t.d=g.getImageData(0,0,32,32).data}}catch(e){}nasa.near=t}
      const d=nasa.near.d;if(d)return d[(Math.floor(Y%1*32)*32+Math.floor(X%1*32))*4+3]>0}return false},near:{},
  /* Whether a day has anything at all in these tiles. A few spread over the list are enough. */
  async any(v,l){const q=l.filter(t=>t.split('/')[0]===l[l.length-1].split('/')[0]),s=[0,.25,.5,.75,1].map(f=>q[Math.round(f*(q.length-1))]);return(await Promise.all([...new Set(s)].map(t=>fetch('/tile/nasa-'+v+'/'+t).then(async r=>r.ok&&(await r.arrayBuffer()).byteLength>=400).catch(()=>false)))).some(Boolean)},
  /* Says on the map itself which day is shown, or that this day has nothing in the middle of the map. The words change only once the answer is known. */
  async chip(){const e=$('#nd'),v=S.nasa,on=()=>S.theme==='sat'&&S.recent&&nasa.ok(v)&&v===S.nasa,say=t=>{if(e.textContent!==t)e.textContent=t;e.hidden=false};if(!on()){if(S.theme!=='sat'||!S.recent||!nasa.ok(S.nasa))e.hidden=true;return}
    if(e.hidden||map.getZoom()<8)say('NASA image, '+nasa.day(v));if(map.getZoom()<8)return;const run=++nasa.chips,h=await nasa.has(v,map.getCenter().toArray());if(run!==nasa.chips||!on())return;
    say(h?'NASA image, '+nasa.day(v):N.online()?`No NASA image here on ${nasa.day(v)}. Pick another day`:`NASA image of ${nasa.day(v)} isn't saved here`)},chips:0};
