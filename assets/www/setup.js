'use strict';
/* The first minutes with Bushline: the guided setup, the check whether an area is ready for no signal, and the one-time tips.
   Loaded before app.js, whose names are only used once something is called. */

/* ---- guided setup ---- */
/* Opens after the safety note on a new install, and from Settings. Every choice is saved as it is tapped, so leaving halfway loses nothing. */
const setup={got:null,tm:0,
  /* Units to begin with on a new install. The phone's network says the country, else its language does. Both are only looked at here. */
  guess(){const c=String(N.country()||'').replace('sim:','')||(/-([a-z]{2})$/i.exec(navigator.language||'')||[])[1]||'';return/^(us|lr|mm)$/i.test(c)?'imp':'met'},
  start(){S.units=setup.guess();saveS();if(imp('H'))restyle();put('set/tips',tips.seen={});simple.ask()},
  show(){const web=!!window.SITE,b=open('setup','Set up Bushline',`<h3>What do you use most?</h3>${daily.row('setup')}<p class="dim">Routes and Near me start with this.</p><h3>Units</h3>${seg('units',[['met','Metric'],['imp','Imperial'],...(S.units==='mix'?[['mix','Custom']]:[])],S.units)}<p class="dim">You can change both at any time.</p><div class="foot"><button class="btn a" id="s1">${web?'Done':'Next: your trails'}</button></div>`);
    segs(b,(k,v)=>{S[k]=v;saveS();if(k==='units'){restyle();me.h=0;me.draw()}else cells.view()});$('#s1').onclick=()=>web?close():setup.region()},
  /* The same list as under Offline, Download trails. regions.ask() comes back here when it was opened from here. */
  region(){regions.f='';open('setup','Get your trails',`<p>Choose where you go. Its trails, camps and search then work with no signal.</p><button class="btn" id="sl" hidden>Use my location to find it</button><input class="f" id="rf" autocomplete="off" placeholder="Find a country, province or state"><div id="rl"></div><div class="foot"><button class="btn a" id="s2"></button></div>`);
    $('#rf').oninput=e=>{regions.f=e.target.value;regions.list()};$('#sl').onclick=()=>N.askLoc();$('#s2').onclick=setup.last;regions.refresh();maps.refresh();setup.tick()},
  any:()=>cells.regs.length||regions.q.length,
  last(){open('setup','Save the map too',`<div id="sd"></div><p>Trails are saved by region. The map under them and the hills are saved for each area you're going to. Do it for your first area now, or later ${simple.on()?'from the menu, with Save this area':'under Offline'}.</p><div class="foot"><button class="btn a" id="s3"></button><button class="btn" id="s4">Go to the map</button></div>`);
    $('#s3').onclick=async()=>{setup.go(true);await offline.show();prep.here()};$('#s4').onclick=()=>{close();setup.go()};setup.tick()},
  /* Shows the person's surroundings, or the region they chose when there is no position. */
  go(near){const p=here.at(),r=setup.got&&cells.regs.find(r=>r.id===setup.got);if(p){if(!near)map.jumpTo({center:p,zoom:Math.max(10,map.getZoom())})}else if(r)map.fitBounds(r.bbox,{padding:30,animate:false})},
  /* Follows the position and the downloads while a setup screen is open. */
  tick(){clearTimeout(setup.tm);if(sheet.id!=='setup')return;if(regions.q.length)setup.got=regions.q[0];
    if($('#rl')){regions.list();const g=$('#s2'),any=setup.any();g.textContent=any?'Next':'Skip for now';g.classList.toggle('a',!!any);$('#sl').hidden=!!here.at()||N.gps()!=='denied'}
    else if($('#s3')){const r=regions.q.length&&regions.cat.regions.find(r=>r.id===regions.q[0]),g=$('#s3');
      /* Fetching the same trails a second time for the area would be slow, so the region goes first. */
      const t=r?`<p class="dim">Downloading ${E(r.name)}. You can use other apps meanwhile.</p><div class="bar"><i style="width:${100*regions.got/r.size}%"></i></div>`:'';if($('#sd').innerHTML!==t)$('#sd').innerHTML=t;g.disabled=!!r;g.textContent=r?'Ready when the trails are':'Choose my first area'}
    else return;setup.tm=setTimeout(setup.tick,700)}};

/* ---- ready for no signal? ---- */
/* Asks the phone which pieces of the map and hills it keeps for good, and which squares of trails it has, for the box on the Offline screen.
   A piece counts when it, or a coarser one that still shows side roads and the shape of the hills, is saved. What was only looked at doesn't count: it gets cleared. */
const prep={tm:0,run:0,Z:{base:[14,12],dem:[12,10]},NAME:{trails:'trails',base:'map',dem:'hills'},
  lacks(s,b){const[hi,lo]=prep.Z[s];let l=C.tilesFor(b,hi,hi);if(s==='base')l=l.filter(t=>!maps.whole(t));
    for(let z=hi;l.length;z--){const q=l.map(t=>t.split('/').map(Number)),r=i=>{let a=Infinity,o=-Infinity;for(const t of q){if(t[i]<a)a=t[i];if(t[i]>o)o=t[i]}return[a,o]},have=new Set(N.held(s,z,...r(1),...r(2)).split(','));
      const left=q.filter(t=>!have.has(t[1]+'/'+t[2]));if(z===lo)return left.length>0;l=[...new Set(left.map(t=>`${z-1}/${t[1]>>1}/${t[2]>>1}`))]}
    return false},
  /* false when all are here, true when some squares are missing, else the names of the sources that didn't answer when they were saved. */
  async trails(b){const part=new Set;for(const c of C.cellsFor(b)){if(cells.covers(c))continue;if(!cells.have.has(c))return true;const o=await cells.load(c);if(!o)return true;for(const m of o.miss||[])part.add(m)}return part.size?[...part]:false},
  /* null when the box is too big to look through. */
  async check(b){/* A box without any room holds nothing, so nothing would be missing. */if(b[2]<=b[0]||b[3]<=b[1]||C.countTiles(b,14,14)>3000)return null;const o=[],t=prep.part=await prep.trails(b);if(t)o.push('trails');for(const s in prep.Z)if(prep.lacks(s,b))o.push(s);return o},
  soon(){clearTimeout(prep.tm);prep.tm=setTimeout(prep.draw,250)},
  async draw(){const n=++prep.run,b=offline.b;if(!$('#rdy')||!b)return;const l=await prep.check(b),x=$('#rdy');if(!x||n!==prep.run)return;const say=(l,out)=>{l=l.map(k=>out&&k==='trails'&&Array.isArray(prep.part)?`some trails (${E(prep.part.join(', '))})`:prep.NAME[k]);return l.length>1?l.slice(0,-1).join(', ')+' and '+l[l.length-1]:l[0]},all=Object.keys(prep.NAME);
    x.className=l&&!l.length?'rdy ok':'rdy';
    x.innerHTML=!l?'<b>Zoom in to check this area</b><small>It is too big to say whether it is ready for no signal.</small>':!l.length?`<b>Ready for no signal</b><small>Trails, map and hills are saved here.${S.theme==='topo'||S.theme==='night'?'':' That is for the Topo and Night styles.'}</small>`
      :`<b>Not ready yet</b><small>Missing with no signal: ${say(l,true)}.${l.length<3?` Saved: ${say(all.filter(k=>!l.includes(k)))}.`:''}</small>`;
    const p=here.at(),w=$('#ow');if(w)w.hidden=!p||p[0]>b[0]&&p[0]<b[2]&&p[1]>b[1]&&p[1]<b[3]},
  /* Puts the box around the person, about 30 km wide: small enough for full detail. */
  here(){const p=here.at(),h=map.getContainer().clientHeight;if(p)map.easeTo({center:p,zoom:9.3,bearing:0,pitch:0,duration:0,offset:[look.side()?0:S.left?28:-28,(72+Math.max(190,sheet.top()-14)-h)/2]})}};

/* ---- one-time tips ---- */
/* Each shows once, and only on installs that began with the guided setup: everyone else knows their way around. One at a time, never over a drive, a recording or a popup. */
const tips={seen:null,tm:0,on:'',
  TEXT:{hold:()=>'To see what\'s at a spot, save it or go there, hold a finger on the map.',cross:()=>`The cross marks the spot. Move the map until it is where you want, then tap ${sheet.id==='route'?'Add point':'Save'}.`,layers:()=>'Map styles, satellite photos and everything the map shows are behind this button.'},
  async load(){tips.seen=await kv('set/tips');new MutationObserver(tips.soon).observe($('#sheet'),{attributes:true,attributeFilter:['class','hidden']});tips.soon()},
  done(...l){if(!tips.seen)return;for(const k of l){tips.seen[k]=1;if(tips.on===k)tips.hide()}put('set/tips',tips.seen)},
  hide(){tips.on='';$('#tip').hidden=true},
  soon(){const k=sheet.id;if(tips.on&&(tips.on==='cross'?!['route','mark'].includes(k):k))tips.hide();clearTimeout(tips.tm);tips.tm=setTimeout(tips.look,700)},
  next(){const k=sheet.id;if(k)return['route','mark'].includes(k)&&!$('#cross').hidden?['cross']:[];return simple.on()?['hold']:['hold','layers']},
  async look(){if(!tips.seen)tips.seen=await kv('set/tips');if(!tips.seen||tips.on)return;if(sheet.id==='layers')tips.done('layers');
    if(nav.on||rec.id||!$('#safe').hidden||!$('#pop').hidden||!share.box.hidden)return;const k=tips.next().find(k=>!tips.seen[k]);if(k)tips.show(k)},
  show(k){const t=$('#tip'),s=t.style,z=grow(1),at=(l,r,y)=>{s.left=l;s.right=r;s.top=y/z+'px'};t.className=k;t.innerHTML=`<p>${tips.TEXT[k]()}</p><button id="tk1">Got it</button>`;t.hidden=false;
    const r=$(k==='layers'?'#layersB':'#cross').getBoundingClientRect();if(k==='layers')S.left?at(r.right/z+12+'px','auto',r.top):at('auto',(innerWidth-r.left)/z+12+'px',r.top);else at('0','0',k==='cross'?r.bottom+10:Math.round(innerHeight*.36));
    $('#tk1').onclick=tips.hide;tips.done(k);tips.on=k}};
