/* Pure logic: no DOM and no Android, so it runs under node for tests. Coordinates inside cells are integers, degrees x 1e5 (about 1 m). */
(function(G){'use strict';
const R=6371008.8,rad=Math.PI/180,Q=1e5,CELL=4; // cells are 1/4 degree
const hav=(a,b)=>{const s=Math.sin((b[1]-a[1])*rad/2),t=Math.sin((b[0]-a[0])*rad/2);return 2*R*Math.asin(Math.sqrt(s*s+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*t*t))};
const bearing=(a,b)=>{const y=Math.sin((b[0]-a[0])*rad)*Math.cos(b[1]*rad),x=Math.cos(a[1]*rad)*Math.sin(b[1]*rad)-Math.sin(a[1]*rad)*Math.cos(b[1]*rad)*Math.cos((b[0]-a[0])*rad);return(Math.atan2(y,x)/rad+360)%360};
const length=c=>{let d=0;for(let i=1;i<c.length;i++)d+=hav(c[i-1],c[i]);return d};
const cellsFor=b=>{const o=[];for(let x=Math.floor(b[0]*CELL);x<=Math.floor(b[2]*CELL-1e-9);x++)for(let y=Math.floor(b[1]*CELL);y<=Math.floor(b[3]*CELL-1e-9);y++)o.push(x+'_'+y);return o};
const cellBox=id=>{const[x,y]=id.split('_').map(Number);return[x/CELL,y/CELL,(x+1)/CELL,(y+1)/CELL]};
const tx=(lon,z)=>Math.floor((lon+180)/360*2**z),ty=(lat,z)=>Math.floor((1-Math.asinh(Math.tan(lat*rad))/Math.PI)/2*2**z);
const tilesFor=(b,z0,z1)=>{const o=[];for(let z=z0;z<=z1;z++)for(let x=tx(b[0],z);x<=tx(b[2],z);x++)for(let y=ty(b[3],z);y<=ty(b[1],z);y++)o.push(z+'/'+x+'/'+y);return o};
const countTiles=(b,z0,z1)=>{let n=0;for(let z=z0;z<=z1;z++)n+=(tx(b[2],z)-tx(b[0],z)+1)*(ty(b[1],z)-ty(b[3],z)+1);return n};
/* Boxes that follow a line and reach m metres to each side and past both ends. Together they cover the ground beside the line without the empty corners of one big box. */
const boxesAlong=(c,m)=>{const o=[],put=p=>{const y=m/111195,x=y/Math.cos(Math.min(85,Math.abs(p[1]))*rad),k=(v,l)=>Math.max(-l,Math.min(l,v));o.push([k(p[0]-x,179.9999),k(p[1]-y,85),k(p[0]+x,179.9999),k(p[1]+y,85)])};put(c[0]);
  let left=m/2;for(let i=1;i<c.length;i++){const a=c[i-1],b=c[i],d=hav(a,b);let at=left;for(;at<d;at+=m/2)put([a[0]+(b[0]-a[0])*at/d,a[1]+(b[1]-a[1])*at/d]);left=at-d}
  put(c[c.length-1]);return o};
const tilesAlong=(bs,z0,z1)=>{const o=new Set;for(let z=z0;z<=z1;z++)for(const b of bs)for(const t of tilesFor(b,z,z))o.add(t);return[...o]};
const cellsAlong=bs=>[...new Set(bs.flatMap(cellsFor))];
/* Drops points closer than m metres to the last one kept. The ends always stay. */
const thin=(c,m)=>{const o=[c[0]];for(const p of c)if(hav(o[o.length-1],p)>=m)o.push(p);const e=c[c.length-1],l=o[o.length-1];if(l[0]!==e[0]||l[1]!==e[1])o.push(e);return o.map(p=>[+p[0].toFixed(5),+p[1].toFixed(5)])};

/* ---- access and class ---- */
const NO=/^(no|private|agricultural|forestry|delivery|customers|discouraged|use_sidepath)$/,YES=/^(yes|designated|permissive|official|permit|destination)$/;
const CHAIN={car:['motorcar','motor_vehicle','vehicle','access'],truck:['motorcar','4wd','motor_vehicle','vehicle','access'],atv:['atv','ohv','motor_vehicle','vehicle','access'],moto:['motorcycle','ohv','motor_vehicle','vehicle','access'],hike:['foot','access'],snow:['snowmobile','motor_vehicle','vehicle','access']};
const tagAccess=(t,mode)=>{for(const k of CHAIN[mode]){const v=t[k];if(!v)continue;if(NO.test(v))return'no';if(YES.test(v))return'yes'}return''};
const PATHS=/^(path|footway|bridleway|cycleway|steps)$/,BIG=/^(motorway|trunk)/;
const width=t=>parseFloat(t.maxwidth||t['maxwidth:physical']||t.width)||99;
/* An ordinary road car. Access alone isn't enough: a track counts only when the map says something good about its surface, and nothing with a ford, deep ruts or a 4x4 tag counts. */
function easy(t){const h=t.highway,g=/^grade([1-5])$/.exec(t.tracktype||''),n=g?+g[1]:0;
  if(PATHS.test(h)||width(t)<2||t['4wd_only']&&t['4wd_only']!=='no'||t.ford&&t.ford!=='no'||/very_bad|horrible|impassable/.test(t.smoothness||'')||grade(t)>=3||n>3)return false;
  return h!=='track'||n<3&&(n>0||/^(excellent|good|intermediate)$/.test(t.smoothness||'')||/^(asphalt|concrete|paved|compacted|fine_gravel)/.test(t.surface||''))}
function can(t,mode){const h=t.highway,a=tagAccess(t,mode);
  if(a==='no')return false;if(mode==='car')return easy(t);
  if(mode==='hike')return!BIG.test(h)&&(h!=='cycleway'||a!=='no');
  if(mode==='snow')return a==='yes'&&!!t.snowmobile;
  if(h==='steps'||h==='footway')return false;
  if(PATHS.test(h)){ // a path is only motorised when a mapper said so for this kind of vehicle
    const own=mode==='truck'?['motorcar','4wd','motor_vehicle']:mode==='atv'?['atv','ohv','motor_vehicle']:['motorcycle','ohv','motor_vehicle'];
    if(!own.some(k=>YES.test(t[k]||'')))return false}
  if(mode!=='truck'&&BIG.test(h))return false;
  return width(t)>=(mode==='truck'?2:mode==='atv'?1.25:0.5)}
const UNPAVED=/^(unpaved|gravel|fine_gravel|dirt|earth|ground|grass|sand|mud|compacted|pebblestone|rock|stone|snow|ice|woodchips)/;
function kind(t){const h=t.highway;
  if(h==='track')return'track';
  if(PATHS.test(h)){if(can(t,'truck'))return'track';if(can(t,'atv')||can(t,'moto'))return'atv';
    if(YES.test(t.snowmobile||''))return'snow';if(h==='cycleway'||(t['mtb:scale']||t.bicycle==='designated')&&t.foot!=='designated')return'bike';return'hike'}
  if(UNPAVED.test(t.surface||'')||t.tracktype||t['4wd_only']==='yes')return'gravel';
  return'road'}
/* 0 unrated, 1 easy, 2 moderate, 3 hard, 4 extreme. An estimate from map tags, never a survey. */
function grade(t){let d=0;const up=n=>{if(n>d)d=n};
  const s={excellent:1,good:1,intermediate:1,bad:2,very_bad:2,horrible:3,very_horrible:4,impassable:4}[t.smoothness];if(s)up(s);
  const g={grade1:1,grade2:1,grade3:2,grade4:2,grade5:3}[t.tracktype];if(g)up(g);
  if(t['4wd_only']==='yes'||t['4wd_only']==='recommended')up(3);
  if(/^(mud|sand|rock|stone)/.test(t.surface||''))up(3);else if(/^(compacted|gravel|fine_gravel|asphalt|concrete|paved)/.test(t.surface||''))up(1);
  const o=parseInt(t['mtb:scale']);if(o>=0)up(Math.min(4,o+1));
  const sac={hiking:1,mountain_hiking:2,demanding_mountain_hiking:3,alpine_hiking:4,demanding_alpine_hiking:4,difficult_alpine_hiking:4}[t.sac_scale];if(sac)up(sac);
  return d}

/* ---- map data in ---- */
const KEEP=['highway','name','ref','surface','tracktype','smoothness','4wd_only','access','vehicle','motor_vehicle','motorcar','4wd','atv','ohv','motorcycle','snowmobile','foot','bicycle','horse','oneway','width','maxwidth','maxwidth:physical','seasonal','winter_service','operator','mtb:scale','sac_scale','description','ford','bridge','incline','informal','trail_visibility','abandoned','junction','maxspeed','destination','toll'];
const PKEEP=['name','fee','reservation','capacity','drinking_water','toilets','power_supply','tents','caravans','backcountry','access','operator','phone','website','opening_hours','description','ele','openfire','shower','seasonal','depth','sport','climbing:grade:yds_class','wheelchair','fuel:diesel','fuel:propane','fuel:lpg','compressed_air','sanitary_dump_station','trailer','caravan','motorhome','hgv','capacity:trailer','capacity:caravan','capacity:motorhome','maxstay','surface','brand'];
function overpassQL(b){const s=[b[1],b[0],b[3],b[2]].map(v=>v.toFixed(5)).join(',');
  return`[out:json][timeout:110][maxsize:268435456][bbox:${s}];(way[highway~"^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|unclassified|residential|living_street|road|track|path|bridleway)$"];way[highway~"^(footway|cycleway|service)$"][name];way[highway=service][!service];);out tags geom qt;(nwr[tourism~"^(camp_site|camp_pitch|caravan_site|viewpoint|wilderness_hut|picnic_site)$"];nwr[amenity~"^(fuel|water_point|shower|compressed_air)$"];node[amenity~"^(drinking_water|shelter)$"];node[man_made=water_tap][drinking_water=yes];nwr[amenity=parking][~"^(trailer|caravan|motorhome|hgv)$"~"^(yes|designated|permissive)$"];nwr[amenity=parking][~"^capacity:(trailer|caravan|motorhome)$"~"^[1-9]"];nwr[amenity=parking][name~"trailer|staging|sno-?w? ?park|snowmobile|sled",i];nwr[highway~"^(rest_area|services)$"];nwr[shop~"^(gas|car_repair|tyres)$"];node[vending=gas];nwr[leisure~"^(slipway|fishing|swimming_area)$"];node[amenity=toilets];nwr[amenity~"^(sanitary_dump_station|ranger_station)$"];nwr[natural~"^(beach|hot_spring|cave_entrance)$"];nwr[waterway=waterfall];node[highway=trailhead];nwr[information~"^(trailhead|office|visitor_centre)$"];nwr[canoe~"put_in|egress"];nwr[whitewater~"put_in|egress"];nwr[sport~"climbing|motocross|atv|4wd|4x4"];node[ford];node[barrier~"^(gate|lift_gate|swing_gate|bollard|block)$"][access~"^(no|private)$"];node[natural~"^(spring|peak)$"];node[place~"^(city|town|village|hamlet|locality)$"];nwr[natural=water][name];nwr[leisure~"^(park|nature_reserve)$"][name];);out tags center qt;`}
/* A car park that says it takes trailers, motorhomes or trucks, or is called a staging area or the like. Lots kept for heavy trucks alone don't count. build_pack.py has the same rule. */
const towable=t=>!/^(no|private|customers|permit|delivery|residents)$/.test(t.access||'')&&t.trailer!=='no'&&(['trailer','caravan','motorhome'].some(k=>/^(yes|designated|permissive)$/.test(t[k]||'')||/^[1-9]/.test(t['capacity:'+k]||''))||t.hgv==='yes'||/\b(trailers?|staging|sno-?park|snow ?park|snowmobile|sled)\b/i.test(t.name||''));
function poiKind(t){const u=t.tourism,a=t.amenity;
  if(t.waterway==='waterfall')return'falls';if(t.natural==='hot_spring')return'hot';if(t.natural==='cave_entrance')return'cave';if(t.highway==='trailhead'||t.information==='trailhead')return'trailhead';
  if(a==='toilets')return'wc';if(a==='sanitary_dump_station')return'dump';if(a==='ranger_station'||/^(office|visitor_centre)$/.test(t.information))return'info';
  if(t.leisure==='fishing')return'fish';if(t.leisure==='swimming_area'||t.natural==='beach')return'swim';if(/^(put_in|put_in;egress|egress)$/.test(t.canoe||t.whitewater))return'paddle';
  if(/climbing/.test(t.sport)&&t.leisure!=='sports_centre'&&!t.building)return'climb';if(/motocross|\batv\b|4wd|4x4|off.?road|karting.dirt/.test(t.sport))return'ohv';
  if(/^(camp_site|camp_pitch|caravan_site)$/.test(u))return t.backcountry==='yes'?'camp_wild':'camp';if(a==='shelter'&&/public_transport|bus/.test(t.shelter_type))return'';if(u==='wilderness_hut'||t.amenity==='shelter')return'shelter';
  if(a==='shower')return'shower';if(t.highway==='rest_area'||t.highway==='services')return'rest';if(a!=='fuel'&&(t.shop==='gas'||t.vending==='gas'))return'propane';if(a!=='fuel'&&(t.shop==='car_repair'||t.shop==='tyres'))return'repair';
  if(a==='compressed_air')return/^(yes|designated)$/.test(t.bicycle)||t.motor_vehicle==='no'?'':'air';if(a==='water_point'||t.man_made==='water_tap'&&t.drinking_water==='yes')return'water';
  if(u==='viewpoint')return'view';if(u==='picnic_site')return'picnic';if(t.amenity==='fuel')return'fuel';if(t.amenity==='drinking_water'||t.natural==='spring')return'water';
  if(t.leisure==='slipway')return'launch';if(t.ford)return'ford';if(t.barrier)return'gate';if(t.natural==='peak')return'peak';if(a==='parking'&&towable(t))return'trailer';
  if(t.place)return'place';if(t.natural==='water')return'lake';if(t.leisure)return'park';return''}
function parseOverpass(j){if(j.remark&&/error|timed out|out of memory/i.test(j.remark))throw Error('Map data server ran out of time');
  const w=[],p=[],pick=(t,k)=>{const o={};for(const x of k)if(t[x])o[x]=t[x];return o};
  for(const e of j.elements||[]){const t=e.tags||{};
    if(e.type==='way'&&t.highway&&e.geometry){const g=[];for(const c of e.geometry)if(c)g.push(Math.round(c.lon*Q),Math.round(c.lat*Q));if(g.length>3)w.push({i:e.id,t:pick(t,KEEP),g})}
    else{const k=poiKind(t),c=e.center||e;if(k&&c.lon!=null)p.push({i:e.type[0]+e.id,k,x:Math.round(c.lon*Q),y:Math.round(c.lat*Q),t:pick(t,PKEEP)})}}
  return{w,p}}
/* One square can come from the person's saved copy (id '') and several regions. Same thing twice is kept once. A saved copy already holds its own government lines, so a region adds only sources it lacks. Each item keeps the date its copy was made. */
function mergeCells(ps){for(const{c}of ps)for(const k of['w','p','g'])for(const x of c[k])if(!x.at)x.at=c.t;
  for(const{c}of ps)if(c.v===2)for(const k of['w','g'])for(const w of c[k])for(let i=2;i<w.g.length;i++)w.g[i]+=w.g[i-2];
  if(ps.length<2)return ps[0].c;const o={...ps[0].c,...(ps.some(p=>p.c.r)?{r:ps.flatMap(p=>p.c.r||[])}:{}),l:mergeLand(ps),w:ps[0].c.w.slice(),p:ps[0].c.p.slice(),g:ps[0].c.g.slice()},own=ps[0].id===''?new Set(o.g.map(g=>g.who)):new Set,S={w:new Set(o.w.map(w=>w.i)),p:new Set(o.p.map(w=>w.i)),g:new Set(o.g.map(w=>w.i))};
  for(const{c}of ps.slice(1))for(const k of['w','p','g'])for(const x of c[k])if(!S[k].has(x.i)&&!(k==='g'&&own.has(x.who))){S[k].add(x.i);o[k].push(x)}
  if(o.noland)o.noland=ps.every(p=>p.c.noland);return o}
/* Regions with US land, and Ontario's region with Crown land, carry it for the whole square, so an older copy saved from the live map isn't drawn on top of it. Two regions that share a square hold the same areas under the same ids. */
function mergeLand(ps){const us=ps.some(({c})=>c.v===2&&!c.noland),on=ps.some(({c})=>(c.l||[]).some(x=>x.s==='on'&&x.i)),S=new Set,o=[];for(const{c}of ps)for(const x of c.l||[]){if((us&&x.s==='us'||on&&x.s==='on')&&!x.i||x.i&&S.has(x.i))continue;if(x.i)S.add(x.i);o.push(x.at?x:{...x,at:c.t})}return o}
/* The edge of an area as lines, without the sides that only come from cutting it into squares. */
function landEdges(polys){const o=[],side=(a,b,k)=>a[k]===b[k]&&Number.isInteger(a[k]*4);for(const p of polys)for(const r of p){let l=[r[0]];for(let i=1;i<r.length;i++){const a=r[i-1],b=r[i];if(side(a,b,0)||side(a,b,1)){if(l.length>1)o.push(l);l=[b]}else l.push(b)}if(l.length>1)o.push(l)}return o}
const lineCoords=g=>{const c=[];for(let i=0;i<g.length;i+=2)c.push([g[i]/Q,g[i+1]/Q]);return c};
/* Cuts a ring to a box so that a county-sized polygon is not stored once per cell. */
function clipRing(r,b){let o=r;for(let s=0;s<4;s++){const ax=s&1,lim=b[[0,1,2,3][s]],ins=p=>s<2?p[ax]>=lim:p[ax]<=lim,n=[];
    for(let i=0;i<o.length;i++){const p=o[i],q=o[(i+1)%o.length],a=ins(p),c=ins(q);if(a)n.push(p);if(a!==c){const f=(lim-p[ax])/(q[ax]-p[ax]);n.push(ax?[p[0]+f*(q[0]-p[0]),lim]:[lim,p[1]+f*(q[1]-p[1])])}}
    o=n;if(!o.length)return[]}
  return o.concat([o[0]])}
/* ArcGIS servers send some holes as areas of their own, drawn the other way round. They go back into the area around them, or private land inside a forest would be filled in. */
function holes(ps,b){let A=ps.map(p=>p[0].reduce((s,q,i,r)=>i?s+(q[0]-r[i-1][0])*(q[1]+r[i-1][1]-2*r[0][1]):0,0));const big=A.reduce((m,a)=>Math.abs(a)>Math.abs(m)?a:m,0);if(!A.some(a=>a*big<0))return ps;
  /* Only areas that reach the box, as a shape can have thousands. Whatever is around a hole in the box reaches it too. */
  const near=ps.map(p=>{let w=1e9,e=-1e9,s=1e9,n=-1e9;for(const q of p[0]){w=Math.min(w,q[0]);e=Math.max(e,q[0]);s=Math.min(s,q[1]);n=Math.max(n,q[1])}return w<=b[2]&&e>=b[0]&&s<=b[3]&&n>=b[1]});A=A.filter((a,i)=>near[i]);ps=ps.filter((p,i)=>near[i]);
  const out=ps.map((p,i)=>({p:[...p],a:A[i]})).filter(o=>o.a*big>=0),inn=(r,q)=>{let v=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][1]>q[1]!==r[j][1]>q[1]&&q[0]<(r[j][0]-r[i][0])*(q[1]-r[i][1])/(r[j][1]-r[i][1])+r[i][0])v=!v;return v},own=out.map(o=>o.p[0]);
  ps.forEach((p,i)=>{if(A[i]*big>=0)return;let best=null;out.forEach((o,k)=>{if(Math.abs(o.a)>Math.abs(A[i])&&(!best||Math.abs(o.a)<Math.abs(best.a))&&2*p[0].filter(q=>inn(own[k],q)).length>p[0].length)best=o});best?best.p.push(p[0]):out.push({p,a:0})});return out.map(o=>o.p)}
function clipPolys(geom,b){const ps=geom.type==='Polygon'?[geom.coordinates]:geom.type==='MultiPolygon'?holes(geom.coordinates,b):[],o=[];
  for(const p of ps){const rs=p.map(r=>clipRing(r.slice(0,-1),b)).map(r=>r.map(c=>[+c[0].toFixed(5),+c[1].toFixed(5)]));if(rs[0].length>3)o.push(rs.filter(r=>r.length>3))}return o}

/* ---- routing ---- */
const key=(x,y)=>(x+18e6)*4e7+(y+9e6);
const SPEED={motorway:95,trunk:85,primary:75,secondary:70,tertiary:60,unclassified:50,residential:35,living_street:15,service:20,road:40,track:22};
function buildGraph(ways,mode){const use=new Map(),ok=[],seen=new Set();
  for(const w of ways){const u=w.k||w.i;if(seen.has(u)||!w.ok&&!can(w.t,mode))continue;seen.add(u);ok.push(w); // k: one of several pieces of a way, ok: access already checked
   
    for(let i=0;i<w.g.length;i+=2){const k=key(w.g[i],w.g[i+1]);use.set(k,(use.get(k)||0)+(i===0||i===w.g.length-2?2:1))}}
  const node=new Map(),pos=[],adj=[],edges=[],nid=(x,y)=>{const k=key(x,y);let n=node.get(k);if(n===undefined){n=pos.length;node.set(k,n);pos.push([x/Q,y/Q]);adj.push([])}return n};
  for(const w of ok){const c=lineCoords(w.g),ow=mode==='hike'?0:w.t.oneway==='yes'||w.t.junction==='roundabout'?1:w.t.oneway==='-1'?-1:0;let s=0;
    for(let i=1;i<c.length;i++)if(i===c.length-1||use.get(key(w.g[2*i],w.g[2*i+1]))>1){
      const seg=c.slice(s,i+1),a=nid(w.g[2*s],w.g[2*s+1]),b=nid(w.g[2*i],w.g[2*i+1]),e={a,b,w,c:seg,len:length(seg),ow},id=edges.push(e)-1;adj[a].push(id);if(a!==b)adj[b].push(id);s=i}}
  return{pos,adj,edges,mode}}
function factor(w,mode,pref){const k=kind(w.t),x=w.pen||1; // pen: a stated restriction, so other ways come first
  if(pref==='short')return x;
  if(pref==='trail')return x*(k==='road'?4:k==='gravel'?1.4:1);
  const v=mode==='hike'?4.5:(SPEED[(w.t.highway||'').replace('_link','')]||12)*(k==='gravel'?0.8:1)/(grade(w.t)>=3&&k!=='road'?2:1);return x*95/v}
function near(g,p,max=2000){const kx=Math.cos(p[1]*rad),m=111195,out=[],lim=max/m;
  for(let id=0;id<g.edges.length;id++){const c=g.edges[id].c;let bd=Infinity,bi=0,bf=0;
    for(let i=1;i<c.length;i++){const ax=(c[i-1][0]-p[0])*kx,ay=c[i-1][1]-p[1],bx=(c[i][0]-p[0])*kx,by=c[i][1]-p[1];
      if(Math.min(ax,bx)>lim||Math.max(ax,bx)<-lim||Math.min(ay,by)>lim||Math.max(ay,by)<-lim)continue;
      const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy,f=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0,d=Math.hypot(ax+f*dx,ay+f*dy);if(d<bd){bd=d;bi=i;bf=f}}
    bd*=m;if(bd<=max){const a=c[bi-1],b=c[bi],q=[a[0]+bf*(b[0]-a[0]),a[1]+bf*(b[1]-a[1])];out.push({id,i:bi,d:bd,q})}}
  out.sort((a,b)=>a.d-b.d);return out.filter(o=>o.d<=out[0].d+120).slice(0,6)}
class Heap{constructor(){this.a=[]}push(k,v){const a=this.a;let i=a.push([k,v])-1;while(i){const p=(i-1)>>1;if(a[p][0]<=a[i][0])break;[a[p],a[i]]=[a[i],a[p]];i=p}}
  pop(){const a=this.a,t=a[0],l=a.pop();if(a.length){a[0]=l;let i=0;for(;;){let c=2*i+1;if(c>=a.length)break;if(c+1<a.length&&a[c+1][0]<a[c][0])c++;if(a[i][0]<=a[c][0])break;[a[c],a[i]]=[a[i],a[c]];i=c}}return t}get size(){return this.a.length}}
/* Returns {legs:[{w,c,len}]} or null. Off-line distance is penalised so the closest usable way wins. */
function route(g,from,to,pref='trail',max=2000){const[ms,mt]=[].concat(max,max),S=near(g,from,ms),T=near(g,to,mt);if(!S.length||!T.length)return null;
  const head=(e,s)=>e.c.slice(0,s.i).concat([s.q]),tail=(e,s)=>[s.q].concat(e.c.slice(s.i)),rev=c=>c.slice().reverse(),F=e=>factor(e.w,g.mode,pref),PEN=40; // well above the dearest road, or stopping short of a house would look cheaper than driving round the block to it
  let best=Infinity,end=null;const dist=new Map(),prev=new Map(),h=new Heap(),goal=new Map(),H=n=>hav(g.pos[n],to)*1;
  for(const s of S)for(const t of T)if(s.id===t.id){const e=g.edges[s.id],fwd=t.i>s.i||t.i===s.i&&hav(e.c[s.i-1],t.q)>=hav(e.c[s.i-1],s.q);
    if(fwd?e.ow===-1:e.ow===1)continue;const c=fwd?[s.q,...e.c.slice(s.i,t.i),t.q]:[s.q,...rev(e.c.slice(t.i,s.i)),t.q],k=length(c)*F(e)+(s.d+t.d)*PEN;if(k<best){best=k;end={direct:[{w:e.w,c,len:length(c)}]}}}
  for(const t of T){const e=g.edges[t.id];const add=(n,c)=>{const o={k:length(c)*F(e)+t.d*PEN,leg:{w:e.w,c,len:length(c)}};if(!goal.has(n)||goal.get(n).k>o.k)goal.set(n,o)};
    if(e.ow!==-1)add(e.a,head(e,t));if(e.ow!==1)add(e.b,rev(tail(e,t)))}
  const relax=(n,k,p)=>{if(k<(dist.has(n)?dist.get(n):Infinity)){dist.set(n,k);prev.set(n,p);h.push(k+H(n),n)}};
  for(const s of S){const e=g.edges[s.id];if(e.ow!==-1){const c=tail(e,s);relax(e.b,length(c)*F(e)+s.d*PEN,{leg:{w:e.w,c,len:length(c)}})}if(e.ow!==1){const c=rev(head(e,s));relax(e.a,length(c)*F(e)+s.d*PEN,{leg:{w:e.w,c,len:length(c)}})}}
  const done=new Set();
  while(h.size){const[f,n]=h.pop();if(f>=best)break;if(done.has(n))continue;done.add(n);const d=dist.get(n),q=goal.get(n);if(q&&d+q.k<best){best=d+q.k;end={n,leg:q.leg}}
    for(const id of g.adj[n]){const e=g.edges[id];if(e.a===n&&e.ow!==-1)relax(e.b,d+e.len*F(e),{n,id,f:1});if(e.b===n&&e.ow!==1)relax(e.a,d+e.len*F(e),{n,id,f:0})}}
  if(!end)return null;if(end.direct)return{legs:end.direct};
  const legs=[end.leg];let n=end.n;for(;;){const p=prev.get(n);if(p.leg){legs.push(p.leg);break}const e=g.edges[p.id];legs.push({w:e.w,c:p.f?e.c:rev(e.c),len:e.len,j:g.adj[n].length>2});n=p.n}
  legs.reverse();return{legs:legs.filter(l=>l.len>0.5)}}
const label=t=>t.name||t.ref||({track:'unnamed track',path:'unnamed path',service:'service road'}[t.highway]||'unnamed road');
function join(legs){const c=[];for(const l of legs)for(const p of l.c){const q=c[c.length-1];if(!q||q[0]!==p[0]||q[1]!==p[1])c.push(p)}return c}
/* Turn list: distance along the route and what to do there. */
function turns(legs){const o=[];let d=0;{const m=[];let pre=null;for(const l of legs){if(l.w&&l.w.link){pre=pre?{...pre,c:pre.c.concat(l.c),len:pre.len+l.len}:l;continue}m.push(pre?{...l,c:pre.c.concat(l.c),len:l.len+pre.len}:l);pre=null}legs=m} // a link of a few metres is part of the way it leads onto
  const at=(c,m,fromEnd)=>{const r=fromEnd?c.slice().reverse():c;let s=0;for(let i=1;i<r.length;i++){s+=hav(r[i-1],r[i]);if(s>=m)return r[i]}return r[r.length-1]};
  for(let i=1;i<legs.length;i++){const a=legs[i-1],b=legs[i];d+=a.len;if(!a.w||!b.w)continue;const p=b.c[0],t=((bearing(p,at(b.c,25))-bearing(at(a.c,25,true),p)+540)%360)-180,m=Math.abs(t),ch=label(a.w.t)!==label(b.w.t);
    if(!(m>35&&(ch||a.j))&&!(ch&&b.w.t.name&&m>20))continue;const side=t<0?'left':'right';
    o.push({d,p,say:(m>150?'Make a U-turn':m>100?`Sharp ${side}`:m>45?`Turn ${side}`:`Bear ${side}`)+` onto ${label(b.w.t)}`,t})}
  return o}
/* Nearest point on a line, searching near the last known position first so that crossing tracks do not jump. */
function along(c,cum,p,last){const kx=Math.cos(p[1]*rad),m=111195;const scan=(lo,hi)=>{let b={d:Infinity};for(let i=1;i<c.length;i++){if(cum[i]<lo||cum[i-1]>hi)continue;const ax=(c[i-1][0]-p[0])*kx,ay=c[i-1][1]-p[1],dx=(c[i][0]-c[i-1][0])*kx,dy=c[i][1]-c[i-1][1],l=dx*dx+dy*dy,f=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0,d=Math.hypot(ax+f*dx,ay+f*dy)*m;if(d<b.d)b={d,at:cum[i-1]+f*(cum[i]-cum[i-1])}}return b};
  if(last!=null){const b=scan(last-150,last+600);if(b.d<50)return b}return scan(-1,Infinity)}
/* Closest point of a stored line (whole numbers, as in the squares) to a place. */
function nearest(g,p){const kx=Math.cos(p[1]*rad),X=p[0]*Q,Y=p[1]*Q;let b=Infinity,x=g[0],y=g[1];for(let i=2;i<g.length;i+=2){const ax=(g[i-2]-X)*kx,ay=g[i-1]-Y,dx=(g[i]-g[i-2])*kx,dy=g[i+1]-g[i-1],l=dx*dx+dy*dy,f=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0,e=(ax+f*dx)**2+(ay+f*dy)**2;if(e<b){b=e;x=g[i-2]+f*(g[i]-g[i-2]);y=g[i-1]+f*dy}}const q=[x/Q,y/Q];return{d:hav(p,q),q}}
/* Shortest distance from a place to a box of latitudes and longitudes, 0 inside it. Along a side, the closest point is a little poleward of the place itself. */
function boxDist(p,b){let x=p[0];const mid=(b[0]+b[2])/2;if(x-mid>180)x-=360;if(mid-x>180)x+=360;const lon=Math.max(b[0],Math.min(b[2],x)),d=Math.abs(lon-x),y=d>=90?(p[1]>=0?90:-90):Math.atan(Math.tan(p[1]*rad)/Math.cos(d*rad))/rad;return hav([x,p[1]],[lon,Math.max(b[1],Math.min(b[3],y))])}
const cumul=c=>{const o=[0];for(let i=1;i<c.length;i++)o.push(o[i-1]+hav(c[i-1],c[i]));return o};
/* Climb with a 5 m threshold so sensor noise is not counted as hills. */
function climb(e){let up=0,dn=0,r=e[0];for(const v of e){if(v-r>=5){up+=v-r;r=v}else if(r-v>=5){dn+=r-v;r=v}}return{up,dn}}

/* ---- recorded tracks ----
   A track is a list of [lon, lat, height, time]. A fifth value of 1 starts a new piece after a pause, and nothing is counted across that gap. */
const HOT=.4; // m/s. Phones report less than this when standing still
/* Turns the raw GPS log into a track, one point at a time. The log on disk is never thinned, so this can always be worked out again.
   Parked means 5 minutes within 25 m of one spot with no real speed. Only then is GPS wander dropped, so a slow crawl keeps its line and its time.
   With `park`, such a stop is also a pause, from when it began until the last moment before driving off. It is worked out from the log and GPS never stops, so nothing of the way on is missed. `auto` is when it began, or 0. */
function trip(park){const o={pts:[],paused:0,off:0,top:0,still:0,auto:0};let brk=0,ai=0,hot=null,cold=0,stay=false,ls=null,seen=0;const P=o.pts;
  o.add=([,t,lon,lat,ele,spd,acc])=>{
    if(acc<0){if(o.auto){o.off+=Math.max(0,t-o.auto);o.auto=0}if(acc===-1)o.paused=o.paused||t;else if(o.paused){o.off+=t-o.paused;o.paused=0}brk=1;stay=false;hot=ls=null;return}
    if(o.paused)return;const l=P[P.length-1],p=[lon,lat,ele,t],dt=l?(t-l[3])/1000:1,s=l?hav(l,p):0,put=q=>{P.push(q);o.still=q[3]};if(dt<=0)return;const quiet=park&&seen&&t-seen>6e4;seen=t;if(quiet)hot=null; // some browsers say nothing while the phone stands still
    if(!l||brk){if(l)p.push(1);brk=0;put(p);ai=P.length-1;cold=t;return}
    if(s/dt>70)return;
    if(ls&&t-ls[0]<=15e3)o.top=Math.max(o.top,Math.min(spd,ls[1]));ls=[t,spd]; // two readings in a row, so one bad one can't set the record
    const a=P[ai],fast=spd>=HOT,far=hav(a,p)>Math.max(25,acc);
    if(far||(fast&&hot)){if(o.auto){o.off+=cold-o.auto;o.auto=0}if(stay&&hot)put(hot);stay=false;if(fast||hav(P[P.length-1],p)>=12)put(p);ai=P.length-1;hot=fast?p:null;cold=t;return}
    hot=fast?p:null;if(!fast||quiet)cold=t;
    if(t-a[3]>=3e5){stay=true;if(park)o.auto=a[3];P.length=ai+1;if(cold>a[3])P.push(park?[a[0],a[1],a[2],cold,1]:[a[0],a[1],a[2],cold]);o.still=a[3];return}
    if(fast||s>=12)put(p)};
  return o}
/* Distance, time and moving time. A stop is over a minute at under 0.1 m/s; a hard crawl is several times faster than that. */
function sum(pts){let d=0,s=0,mv=0;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];if(b[4])continue;const m=hav(a,b),dt=a[3]&&b[3]>a[3]?(b[3]-a[3])/1000:0;d+=m;s+=dt;if(dt<=60||m/dt>=.1)mv+=dt}return{d,s,mv}}
/* Where a track was at a time: [lon, lat], or null when that is more than 5 minutes before its start or after its end. In a pause it is the nearer end of it. */
function when(pts,t){const n=pts.length;if(!n||!(t>=pts[0][3]-3e5&&t<=pts[n-1][3]+3e5))return null;const i=pts.findIndex(p=>p[3]>=t);if(i<1)return(i?pts[n-1]:pts[0]).slice(0,2);const a=pts[i-1],b=pts[i],f=(t-a[3])/(b[3]-a[3]||1);if(b[4])return(f<.5?a:b).slice(0,2);return[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]}
/* When a photo was taken, from the first part of a JPEG file, or 0. Cameras write their own local time, and newer ones also how far it is from UTC. Nothing else in there is looked at. */
function shotAt(buf){try{const d=new DataView(buf),str=(o,n)=>{let s='';for(let i=0;i<n;i++)s+=String.fromCharCode(d.getUint8(o+i));return s};if(d.getUint16(0)!==0xFFD8)return 0;
  for(let o=2;d.getUint8(o)===0xFF;o+=2+d.getUint16(o+2)){if(d.getUint8(o+1)!==0xE1||str(o+4,4)!=='Exif')continue;const T=o+10,le=d.getUint16(T)===0x4949,u2=x=>d.getUint16(x,le),u4=x=>d.getUint32(x,le);
    const dir=at=>{const m={};for(let i=0,n=u2(at);i<n;i++){const e=at+2+i*12;m[u2(e)]=e}return m},sub=dir(T+u4(T+4))[0x8769];if(!sub)return 0;const m=dir(T+u4(sub+8)),txt=(k,n)=>m[k]?str(T+u4(m[k]+8),n):'';
    const s=/^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)$/.exec(txt(0x9003,19)),z=txt(0x9011,6);return s&&+new Date(`${s[1]}-${s[2]}-${s[3]}T${s[4]}${/^[+-]\d\d:\d\d$/.test(z)?z:''}`)||0}}catch(e){}return 0}
/* The pieces of a track as lines to draw. */
const parts=pts=>{const o=[];for(const p of pts){if(p[4]||!o.length)o.push([]);o[o.length-1].push(p.slice(0,2))}return o.filter(c=>c.length>1)};

/* ---- GPX ---- */
const esc=s=>String(s==null?'':s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
/* The line of a saved trail, a measurement, the folder something is in and the colour of a spot. OsmAnd reads the colour too. */
const ext=x=>{const t=(n,v)=>v?`<${n} xmlns="https://github.com/Racial1/Bushline">${esc(v)}</${n}>`:'',s=t('trail',x.tr&&JSON.stringify(x.tr))+t('measure',x.ms&&JSON.stringify(x.ms))+t('folder',typeof x.f==='string'?x.f:'')+t('color',/^#[0-9a-f]{6}$/.test(x.col)?x.col:'');return s&&`<extensions>${s}</extensions>`};
function gpx({wps=[],routes=[],tracks=[]}){const P=(n,p)=>`<${n} lat="${p[1].toFixed(6)}" lon="${p[0].toFixed(6)}">`;
  return`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Bushline" xmlns="http://www.topografix.com/GPX/1/1">\n`+
  wps.map(w=>`${P('wpt',[w.x,w.y])}<name>${esc(w.name)}</name><desc>${esc(w.note)}</desc><sym>${esc(w.type)}</sym>${ext(w)}</wpt>\n`).join('')+
  routes.map(r=>`<rte><name>${esc(r.name)}</name>${ext({f:r.f})}${r.c.map(p=>P('rtept',p)+'</rtept>').join('')}</rte>\n`).join('')+
  tracks.map(t=>`<trk><name>${esc(t.name)}</name>${ext({f:t.f})}<trkseg>${t.pts.map((p,i)=>`${p[4]&&i?'</trkseg><trkseg>':''}${P('trkpt',p)}<ele>${(p[2]||0).toFixed(1)}</ele>${p[3]?`<time>${new Date(p[3]).toISOString()}</time>`:''}</trkpt>`).join('')}</trkseg></trk>\n`).join('')+'</gpx>\n'}
/* Accepts decimal pairs, N/W letters, degrees-minutes(-seconds), UTM and MGRS. */
const Grid=G.Grid||require('./grid.js');
function parseCoord(s){const g=Grid.read(s);if(g)return Math.abs(g.p[1])<=85?g.p:null;const m=s.toUpperCase().replace(/−/g,'-').replace(/[°º'′"″,;()]/g,' ').trim().match(/^([NS])?\s*(-?[\d.]+)(?:\s+([\d.]+))?(?:\s+([\d.]+))?\s*([NS])?\s+([EW])?\s*(-?[\d.]+)(?:\s+([\d.]+))?(?:\s+([\d.]+))?\s*([EW])?$/);if(!m)return null;
  if((m[3]===undefined)!==(m[8]===undefined))return null;
  const f=(d,a,b,neg)=>{const v=Math.abs(+d)+(+a||0)/60+(+b||0)/3600;return+d<0||neg?-v:v},y=f(m[2],m[3],m[4],(m[1]||m[5])==='S'),x=f(m[7],m[8],m[9],(m[6]||m[10])==='W');return Math.abs(y)<=85&&Math.abs(x)<=180?[x,y]:null}
/* The number for the SOS screen. The network says which country it is; without one, a rough box around the GPS position does, then the SIM. 112 works from mobile phones in most of the world. */
const SOS={us:911,ca:911,mx:911,pr:911,vi:911,gu:911,mp:911,as:911,au:'000',nz:111};
function sosNumber(net,p){let c=/^[a-z]{2}$/i.test(net)?net.toLowerCase():'';const s=/^sim:([a-z]{2})$/i.exec(net);
  if(!c&&p){const[x,y]=p,b=(w,s,e,n)=>x>=w&&x<=e&&y>=s&&y<=n;c=b(-170,14.5,-50,84)?'us':b(112,-44,154,-10.5)?'au':b(166,-48,180,-34)||b(-180,-45,-175,-43)?'nz':'-'}
  if(!c&&s)c=s[1].toLowerCase();return String(SOS[c]||112)}
/* Where Crown and public land can be fetched live: Ontario and the US. The rest of Canada has it in its regions. */
const landHere=b=>(b[2]>-95.2&&b[0]<-74.3&&b[3]>41.6&&b[1]<56.9)||(b[2]>-125&&b[0]<-66.8&&b[3]>24&&b[1]<49.6);
/* Where the government aerial photos are: a box, and the zooms worth using. Below z0 the Sentinel-2 images are just as sharp. Alaska is left out because its images are licensed. */
const PHOTOS={...(G.MorePhotos||require('./photos.js')),on:{n:'Ontario',c:'Ontario Imagery Web Map Service, © King\'s Printer for Ontario',b:[-95.2,41.6,-74.3,56.9],z0:13,z1:19},us:{n:'US',c:'USDA and USGS, The National Map: Orthoimagery',when:'2017 to 2021',res:1,b:[-125,24,-66.8,49.6],z0:13,z1:16,key:1,black:1},
  /* Sharper US photos, about 0.6 m, with Hawaii and Puerto Rico. Drawn on request in 1 to 3 seconds, so us stays under them. px: pixels per tile, twice the usual, for a quarter of the requests. */
  naip:{n:'US',c:'USDA National Agriculture Imagery Program, served by the US Forest Service and GeoPlatform',b:[-160.6,17.6,-64.5,49.6],z0:14,z1:18,px:512,when:'2021 to 2023',res:.6},
  /* Where the US topo map has close-up pictures: the lower 48 states, a little past the Canadian border and looser at sea and in Mexico, then Alaska, Hawaii, Puerto Rico and the Pacific islands. Further out it is drawn nowhere. */
  ustopo:{parts:[[-123.4,49.12,-95.3,49.12,-95.3,49.5,-94.5,48.85,-93,48.75,-92.3,48.4,-90.8,48.35,-89.5,48.12,-88.4,48.4,-85,47,-84.5,46.65,-84,46.4,-83.3,46.1,-82.4,45.4,-82.3,43,-82.4,42.6,-83,42.1,-82.6,41.7,-81,42.1,-78.9,42.95,-79,43.25,-79.1,43.65,-76.8,43.75,-76.2,44.42,-75.3,44.98,-74.7,45.12,-71.5,45.12,-71.3,45.4,-70.7,45.5,-70.2,46,-69.9,46.8,-69.2,47.56,-68.3,47.46,-67.65,47.15,-67.65,45.75,-67.2,45.3,-66.8,44.8,-66.8,44.4,-69.5,41,-75,35,-79.8,27,-79.8,24.3,-83.1,24.3,-84,28,-90,28.5,-96.5,27,-97,25.7,-99.3,26.2,-101.4,29.6,-103,28.8,-104.5,29.4,-106.5,31.2,-111,31.2,-114.8,32.4,-117.3,32.4,-119,32.6,-121,34,-125,40,-125,48.5,-123.2,48.3],
    [-180,51,-180,72,-140.9,70,-140.9,60.4,-137.7,59,-136.5,59.6,-135.4,59.9,-133.4,58.5,-129.9,56.1,-129.9,54.6,-134,54.6,-150,55,-165,51],[172,51,172,53.5,180,53.5,180,51],[-160.6,18.8,-160.6,22.4,-154.7,22.4,-154.7,18.8],[-68.1,17.6,-68.1,18.6,-64.5,18.6,-64.5,17.6],[144.5,13.1,144.5,15.4,146.2,15.4,146.2,13.1],[-171.2,-14.7,-171.2,-14,-169.3,-14,-169.3,-14.7]]},
  /* Quebec's service fills everything past its own photos with a very coarse picture, so it is cut to this outline: the province up to where the photos end. Border from Natural Earth. */
  qc:{n:'Quebec',c:'Inventaire écoforestier, © Gouvernement du Québec, CC BY 4.0',when:'retaken about every 10 years',res:.3,b:[-79.55,44.999,-61.4,52.0],z0:13,z1:19,inner:1,cut:[-79.55,47.517,-79.517,47.566,-79.513,47.597,-79.521,47.82,-79.521,50.455,-78.2,50.7,-77.2,50.9,-75.202,50.85,-73.705,50.95,-73.2,51.25,-71.899,51.45,-69.702,51.65,-68.9,52.0,-68.1,52.0,-67.101,51.401,-66.202,50.951,-64.6,50.75,-64.001,50.5,-64.0,50.1,-61.4,49.5,-61.4,48.9,-64.2,48.0,-64.48,48.0,-64.484,48.02,-64.511,48.034,-64.526,48.021,-64.534,48.0,-65.4,48.0,-66.0,48.05,-66.271,48.084,-66.279,48.067,-66.29,48.065,-66.307,48.078,-66.325,48.081,-66.331,48.091,-66.487,48.116,-66.517,48.102,-66.543,48.059,-66.579,48.059,-66.6,48.045,-66.635,48.051,-66.663,48.034,-66.698,48.024,-66.785,48.006,-66.827,48.005,-66.843,47.997,-66.868,47.998,-66.919,47.981,-66.939,47.968,-66.949,47.949,-66.939,47.917,-66.942,47.902,-66.962,47.895,-67.03,47.927,-67.05,47.929,-67.095,47.921,-67.145,47.896,-67.187,47.885,-67.234,47.894,-67.32,47.896,-67.334,47.889,-67.351,47.85,-67.364,47.839,-67.391,47.85,-67.402,47.871,-67.415,47.881,-67.521,47.92,-67.606,47.938,-67.613,47.998,-68.113,47.998,-68.113,47.928,-68.378,47.928,-68.379,47.589,-68.387,47.558,-68.408,47.536,-68.552,47.437,-68.585,47.422,-68.765,47.363,-68.983,47.315,-69.064,47.291,-69.066,47.33,-69.054,47.418,-69.07,47.432,-69.222,47.46,-69.251,47.453,-70.008,46.704,-70.024,46.661,-70.062,46.445,-70.074,46.42,-70.188,46.358,-70.202,46.306,-70.224,46.301,-70.236,46.288,-70.281,46.212,-70.285,46.192,-70.263,46.183,-70.249,46.163,-70.244,46.141,-70.25,46.121,-70.264,46.107,-70.313,46.08,-70.292,46.049,-70.306,46.035,-70.316,45.983,-70.304,45.969,-70.263,45.957,-70.257,45.95,-70.263,45.922,-70.283,45.891,-70.312,45.868,-70.39,45.825,-70.415,45.804,-70.417,45.794,-70.404,45.771,-70.402,45.75,-70.419,45.717,-70.439,45.706,-70.485,45.7,-70.59,45.652,-70.687,45.573,-70.73,45.508,-70.732,45.492,-70.723,45.471,-70.707,45.456,-70.65,45.427,-70.641,45.409,-70.654,45.396,-70.697,45.389,-70.772,45.43,-70.795,45.43,-70.813,45.423,-70.834,45.393,-70.835,45.31,-70.87,45.283,-70.874,45.246,-70.892,45.235,-70.907,45.246,-70.952,45.332,-70.968,45.345,-70.993,45.348,-71.017,45.343,-71.054,45.31,-71.095,45.301,-71.142,45.252,-71.16,45.246,-71.209,45.255,-71.293,45.292,-71.334,45.289,-71.395,45.242,-71.449,45.227,-71.407,45.205,-71.413,45.186,-71.442,45.151,-71.457,45.111,-71.505,45.053,-71.504,45.014,-74.713,44.999,-74.633,45.015,-74.471,45.068,-74.438,45.086,-74.412,45.11,-74.4,45.145,-74.347,45.166,-74.335,45.19,-74.346,45.221,-74.478,45.317,-74.394,45.573,-74.457,45.595,-74.504,45.598,-74.544,45.609,-74.644,45.656,-74.665,45.656,-74.692,45.643,-74.775,45.633,-74.938,45.638,-74.966,45.633,-75.053,45.596,-75.284,45.577,-75.361,45.544,-75.592,45.48,-75.683,45.469,-75.707,45.456,-75.753,45.407,-75.776,45.394,-75.841,45.387,-75.869,45.393,-75.925,45.434,-75.959,45.469,-76.01,45.488,-76.023,45.505,-76.049,45.515,-76.128,45.53,-76.223,45.52,-76.235,45.513,-76.251,45.491,-76.289,45.474,-76.355,45.477,-76.402,45.503,-76.404,45.511,-76.433,45.522,-76.596,45.556,-76.647,45.58,-76.666,45.621,-76.698,45.662,-76.707,45.708,-76.715,45.722,-76.754,45.741,-76.765,45.759,-76.778,45.799,-76.786,45.862,-76.797,45.876,-76.818,45.886,-76.878,45.896,-76.923,45.884,-76.93,45.868,-76.918,45.811,-76.936,45.794,-76.964,45.788,-76.994,45.79,-77.138,45.839,-77.227,45.891,-77.271,45.929,-77.282,45.947,-77.289,46.0,-77.358,46.059,-77.407,46.078,-77.469,46.115,-77.658,46.184,-77.921,46.236,-78.046,46.238,-78.111,46.263,-78.244,46.272,-78.321,46.266,-78.345,46.289,-78.423,46.294,-78.693,46.336,-78.72,46.347,-78.737,46.386,-78.754,46.401,-78.891,46.47,-78.964,46.532,-78.992,46.574,-79.014,46.638,-79.073,46.676,-79.096,46.704,-79.164,46.824,-79.25,46.889,-79.291,46.928,-79.356,47.015,-79.431,47.087,-79.447,47.132,-79.436,47.225,-79.439,47.257,-79.456,47.29,-79.55,47.388]}};
/* Whether a box is inside an outline (1), outside (0) or across its edge (2). */
const inOutline=(p,x0,y0,x1,y1)=>{const mx=(x0+x1)/2,my=(y0+y1)/2;let inn=0;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[c,d]=p[j];let t0=0,t1=1,hit=1;for(const[q,lo,hi]of[[a-c,x0-c,x1-c],[b-d,y0-d,y1-d]]){if(!q){if(lo>0||hi<0)hit=0;continue}let u=lo/q,w=hi/q;if(u>w)[u,w]=[w,u];t0=Math.max(t0,u);t1=Math.min(t1,w)}if(hit&&t0<=t1)return 2;if(b>my!==d>my&&mx<(c-a)*(my-b)/(d-b)+a)inn^=1}return inn};
/* The same for a place in several pieces, such as a mainland and its islands. */
const rings=cut=>Array.isArray(cut[0])?cut:[cut],inAny=(ps,...b)=>{let a=0;for(const p of ps){const h=inOutline(p,...b);if(h===2)return 2;a^=h}return a};
/* The same for one tile, with the outlines in that tile's 256 pixels. */
const cutTile=(cut,z,x,y)=>{const n=2**z*256,p=rings(cut).map(c=>{const o=[];for(let i=0;i<c.length;i+=2)o.push([(c[i]+180)/360*n-x*256,(1-Math.asinh(Math.tan(c[i+1]*Math.PI/180))/Math.PI)/2*n-y*256]);return o});
  /* near: within about 2 km of the edge, since the outline is not exact. */const m=2000*n/(40075017*Math.cos(Math.atan(Math.sinh(Math.PI*(1-2*(y+.5)*256/n)))));
  /* edge: the outline passes through the tile or close by, where photos fade. by: the tile is wanted, for itself or for the fade. */const at=inAny(p,0,0,256,256),soft=inAny(p,-64,-64,320,320);
  return{p,at,edge:soft===2,by:at||(soft===2?3:0),near:inAny(p,-m,-m,256+m,256+m)===2}};
/* The sharper US photos are only asked for inside the outline of the US topo map, without Alaska and the Pacific islands. */
PHOTOS.naip.cut=[0,3,4].map(i=>PHOTOS.ustopo.parts[i]);
const pairs=c=>{const o=[];for(let i=0;i<c.length;i+=2)o.push([c[i],c[i+1]]);return o};
const photoHere=(s,b)=>{const{b:p,cut,parts}=PHOTOS[s];if(parts)return parts.some(c=>inOutline(pairs(c),...b)>0);if(!(b[2]>p[0]&&b[0]<p[2]&&b[3]>p[1]&&b[1]<p[3]))return false;return!cut||inAny(rings(cut).map(pairs),...b)>0};
/* A light blur for a terrain tile that only holds whole metres. Tiles with finer heights are left alone. */
const smooth=t=>{const{width:w,height:h,data:d}=t;for(let i=0;i<d.length;i+=7)if(d[i]%1)return t;const k=[.18,.64,.18],m=new Float32Array(d.length),o=new Float32Array(d.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const r=y*w;m[r+x]=k[0]*d[r+Math.max(0,x-1)]+k[1]*d[r+x]+k[2]*d[r+Math.min(w-1,x+1)]}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)o[y*w+x]=k[0]*m[Math.max(0,y-1)*w+x]+k[1]*m[y*w+x]+k[2]*m[Math.min(h-1,y+1)*w+x];return{...t,data:o}};
/* ---- matching names to what was typed ---- */
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),words=s=>s.replace(/['\u2019\u02bb\u02bc.]/g,'').split(/[^\p{L}\p{Nd}]+/u).filter(Boolean);
/* Words that say what a place is rather than which one, so a wrong one costs little. */
const PLAIN=new Set('park parc national provincial regional state county conservation reserve preserve area lake lac river road trail forest place the of and de du la'.split(' '));
/* Single-letter slips between two words, counting a swapped pair as one. Anything over k comes back as k+1. */
const slips=(a,b,k)=>{const n=a.length,m=b.length;if(Math.abs(n-m)>k)return k+1;let p2=[],p=Array.from({length:m+1},(_,j)=>j);for(let i=1;i<=n;i++){const c=[i];let lo=i;for(let j=1;j<=m;j++){c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])c[j]=Math.min(c[j],p2[j-2]+1);lo=Math.min(lo,c[j])}if(lo>k)return k+1;p2=p;p=c}return Math.min(p[m],k+1)};
/* How well a folded name fits the typed words: cost 0 is perfect, null is no match, miss counts typed words that were not found. Match.java holds the same rules for names in region files: change both together. */
const match=(q,name)=>{if(!q.length)return null;const w=typeof name==='string'?words(name):name,used=[],rare=q.filter(t=>!PLAIN.has(t)).length;let cost=0,miss=0;
  for(let i=0;i<q.length;i++){const t=q[i],n=t.length,last=i===q.length-1,k=n<4||/^\p{Nd}/u.test(t)?0:n<6?1:2;let best=999,at=-1;
    for(let j=0;j<w.length&&best>0;j++){const x=w[j];let c=999,d;if(x===t)c=0;else if(x.startsWith(t)&&(last||n>2))c=last?5:10;else if(n>2&&x.includes(t))c=30;
      else if(k&&x[0]===t[0]){d=slips(t,x,k);if(d<=k)c=35*d;else if(last&&n>4&&x.length>n&&(d=slips(t,x.slice(0,n),k))<=k)c=35*d+10}
      if(c<best){best=c;at=j}}
    if(at>=0){cost+=best;used[at]=1}else if(PLAIN.has(t)){if(!rare)return null;cost+=30}else{miss++;cost+=100}}
  if(rare&&(miss*2>rare||miss===rare))return null;return{cost:cost+Math.min(45,w.reduce((s,x,j)=>s+(used[j]?0:PLAIN.has(x)?3:15),0)),miss}};
/* A quick look at the letters, so that match() only has to read the few names that could fit. It may let a wrong name through but never stops a right one. Match.java does the same.
   A name is boiled down to two sets of letters: all it has, and those its words start with. A slip changes one letter, so a word with k slips allowed can miss at most k of its letters. Only plain letters and digits count. */
const bit=c=>c>96&&c<123?1<<c-97:c>47&&c<58?1<<26+c%6:0,pop=n=>{let c=0;for(;n;n&=n-1)c++;return c};
const marks=(s,o,i,from=0,to=s.length)=>{let all=0,first=0,gap=true;for(let j=from;j<to;j++){const b=bit(s.charCodeAt(j));if(b){all|=b;if(gap)first|=b}gap=!b}o.a[i]=all;o.f[i]=first};
const sift=q=>{const t=q.map(w=>{let m=0;for(let i=0;i<w.length;i++)m|=bit(w.charCodeAt(i));const c=w.charCodeAt(0),b=bit(c);return{m,b,odd:!b,k:w.length<4||/^\p{Nd}/u.test(w)?0:w.length<6?1:2,plain:PLAIN.has(w)}}),rare=t.filter(x=>!x.plain).length;
  return(all,first)=>{let miss=0;for(const x of t){if(rare&&x.plain)continue;const n=x.m&~all;if(!n||x.k&&(x.odd||first&x.b)&&pop(n)<=x.k)continue;if(!rare)return false;miss++}return t.length>0&&!(rare&&(miss*2>rare||miss===rare))}};
const far=m=>Math.min(30,m/5e4);
/* Takes "dark sky", "stargazing" and the like out of a search. Returns null if there was nothing like that, else the words left over. */
const darkWords=q=>{const o=[];let hit=false;for(let i=0;i<q.length;i++){const t=q[i],n=q[i+1]||'';if(/^(dark|night)?sk(y|ys|ies|yes)$/.test(n)&&(slips(t,'dark',1)<2||t==='night')||t==='star'&&/^gaz(e|ing)$/.test(n)){hit=true;i++}else if(/^(darksk(y|ies)|stargaz(e|ing)|astronomy)$/.test(t))hit=true;else o.push(t)}
  return hit?o.filter(t=>!PLAIN.has(t)&&!/^(sanctuary|community|places?|spots?|near|me|in|international|preserves|parks|reserves)$/.test(t)):null};
/* Kinds of place someone can ask for: the words, what to call them, the kinds in region files, and for parks what the name must hold. The first that fits is used. */
const PARKISH='\\b(parks?|parc|parque)\\b',WANT=[
  ['national park','national parks','park','\\bnational (\\w+ )?park\\b|\\bparc national\\b|\\bparque nacional\\b'],['provincial park','provincial parks','park','\\bprovincial (\\w+ )?park\\b|\\bparc provincial\\b'],['state park','state parks','park','\\bstate (\\w+ )?park\\b|\\bparque estatal\\b'],
  ['territorial park','territorial parks','park','\\bterritorial (\\w+ )?park\\b'],['regional park','regional parks','park','\\bregional (\\w+ )?park\\b|\\bparc regional\\b'],['marine park','marine parks','park','\\bmarine\\b|\\bparc marin\\b'],['conservation park','conservation parks','park','\\bconservation park\\b'],
  ['national forest','national forests','park','\\bnational forest\\b'],['state forest','state forests','park','\\bstate forest\\b'],['provincial forest','provincial forests','park','\\bprovincial forest\\b'],['forest|woods','forests','park','\\bforest\\b'],
  ['national monument','national monuments','park','\\bnational (\\w+ )?monument\\b'],['national recreation area','national recreation areas','park','\\bnational recreation area\\b'],['(state |provincial )?recreation area','recreation areas','park','\\brecreation(al)? area\\b'],['national (sea|lake)shore','national seashores and lakeshores','park','\\bnational (sea|lake)shore\\b'],['grassland|national grassland','grasslands','park','\\bgrassland\\b'],
  ['wilderness( area)?','wilderness areas','park','\\bwilderness\\b'],['(national )?wildlife (refuge|area|reserve)|refuge','wildlife refuges and areas','park','\\bwildlife\\b|\\brefuge\\b'],['conservation (area|reserve)','conservation areas and reserves','park','\\bconservation\\b'],['biosphere reserve','biosphere reserves','park','\\bbiosphere\\b'],['(nature |provincial |state |national |forest )?(reserve|preserve)','reserves and preserves','park','\\b(reserve|preserve|reserva)\\b'],['(big |public |nature )?park','parks','park',PARKISH],
  ['waterfall|fall','waterfalls','falls'],['(free|dispersed|crown land|public land|blm) (camp|campsite|camping|campground|camping spot|camp spot)|boondocking','backcountry campsites','camp_wild','',0,true],['(backcountry|wild|remote|canoe) (camp|campsite|camping|campground)|wild ?camping','backcountry campsites','camp_wild'],['camp|campsite|campground|camping|camping (spot|site|area|place)|camp ?(site|ground)|(rv|trailer) (park|camp|campground)','campgrounds and campsites','camp,camp_wild'],
  ['lake','lakes','lake'],['peak|mountain|summit|mountain (peak|top)','peaks','peak'],['trail ?head','trailheads','trailhead'],['hot ?spring','hot springs','hot'],['cave|caving','caves','cave'],['beach|swimming|swim|swimming (spot|hole|place|area)','beaches and swimming spots','swim'],['boat (launch|ramp)|launch|boating','boat launches','launch'],['canoe|canoeing|kayak|kayaking|paddling|(canoe|kayak) (access|launch|route)','canoe and kayak access points','paddle,launch'],
  ['fishing|fishing (spot|hole|place)','fishing spots','fish'],['climbing|rock climbing|climbing (area|spot|wall)','climbing areas','climb'],['view ?point|look ?out|view|scenic (view|viewpoint|lookout)','viewpoints','view'],['picnic|picnic (site|area|spot|table)','picnic sites','picnic'],['shelter|cabin|hut','shelters','shelter'],['(ethanol free|non ethanol|no ethanol|e0|pure|recreational|rec 90) ?(gas|gasoline|fuel|petrol)? ?(station|pump)?|(gas|gasoline|fuel)( station)? (without|with no) ethanol','stations with ethanol-free gas','e0'],['(gas|fuel|petrol) ?(station)?|service station','fuel stations','fuel'],['(trailer|rv|truck|snowmobile) parking|parking for (trailer|rv)|(ohv|atv|off road)? ?staging area','trailer parking','trailer','',0,false,true],['(rest|service) (area|stop)|rest ?stop','rest areas','rest','',0,false,true],['propane|propane (tank|refill|station)|lpg','propane','propane','',0,false,true],['(tire|tyre|car|auto|truck) (shop|repair|service)|mechanic|garage','tire and car repair','repair','',0,false,true],['(compressed )?air( for tire)?|tire (air|pump|inflator)( pump)?|air (pump|station|compressor)','air for tires','air','',0,false,true],['shower','showers','shower','',0,false,true],['(rv |trailer )?(dump|sani) ?(station|dump)|(rv|trailer) dump','RV dump stations','dump','',0,false,true],['toilet|washroom|bathroom|restroom|outhouse','toilets','wc'],['water|drinking water|water (source|tap|fountain)','water sources','water'],['visitor (cent(er|re)|information)|ranger station','ranger stations and visitor centres','info'],['city','cities','place','',3],['town|village|hamlet|community|settlement|place|(city|town) and (town|city)','towns','place'],
  ['(ohv|orv|off ?road|motocross|atv) (park|area)','off-road and motocross parks','ohv'],['(atv|quad|dirt ?bike|motorbike|motorcycle|side by side|utv|ohv|orv)( trail| riding)?','ATV and dirt bike trails','atv'],['(4x4|4wd|jeep|off ?road|offroading|off ?roading|overlanding|four wheel drive)( trail| track| route| road)?','4x4 tracks','track'],['(snowmobile|snowmobiling|sled)( trail)?','snowmobile trails','snow'],['(bike|biking|cycling|mountain bike|mountain biking|mtb|bicycle)( trail)?','cycling trails','bike'],['(hike|hiking|walking|hiking and walking)( trail| path| track)?','hiking trails','hike'],['(gravel|dirt|unpaved|forest|logging|forestry) road','unpaved roads','gravel'],['trail|track','trails','track,atv,hike,bike,snow']].map(x=>[RegExp('^('+x[0]+')$'),...x.slice(1)]);
const VOCAB=[...new Set('national provincial state territorial regional conservation recreation wilderness wildlife reserve preserve monument forest waterfall campground campsite camping mountain trailhead beach swimming fishing climbing viewpoint lookout snowmobile hiking cycling backcountry shelter trail lake'.split(' '))];
const one=t=>/^(wilderness|access|wildlife|gas)$/.test(t)?t:/ies$/.test(t)&&t.length>4?t.slice(0,-3)+'y':/(ch|sh|x)es$/.test(t)?t.slice(0,-2):t.length>3&&/[^s]s$/.test(t)?t.slice(0,-1):t;
/* What kind of place these words ask for, allowing a slip in the longer words. Null if they say anything else as well. */
const wanted=q=>{if(!q.length||q.length>4)return null;const w=q.map(t=>{const o=one(t);return o.length<5||VOCAB.includes(o)?o:VOCAB.find(x=>x[0]===o[0]&&slips(o,x,1)<2)||o}),t=w.join(' '),k=WANT.find(x=>x[0].test(t));
  return k?{n:k[1],k:k[2].split(','),re:k[3]||'',least:k[4]||0,free:!!k[5],stop:!!k[6],many:w[w.length-1]!==q[q.length-1]&&!/^falls$/.test(q[q.length-1])||/ing$|^(propane|lpg|mechanic|compressed air)$/.test(t),two:q.length>1}:null};
const ABBR={},CODE={};'ab alberta|bc british columbia|mb manitoba|nb new brunswick|nl newfoundland and labrador|newfoundland newfoundland and labrador|labrador newfoundland and labrador|ns nova scotia|nt northwest territories|nwt northwest territories|nu nunavut|on ontario|ont ontario|pe prince edward island|pei prince edward island|qc quebec|sk saskatchewan|yt yukon|al alabama|ak alaska|az arizona|ar arkansas|ca california|co colorado|ct connecticut|de delaware|dc district of columbia|fl florida|ga georgia|hi hawaii|id idaho|il illinois|in indiana|ia iowa|ks kansas|ky kentucky|la louisiana|me maine|md maryland|ma massachusetts|mi michigan|mn minnesota|ms mississippi|mo missouri|mt montana|ne nebraska|nv nevada|nh new hampshire|nj new jersey|nm new mexico|ny new york|nc north carolina|nd north dakota|oh ohio|ok oklahoma|or oregon|pa pennsylvania|ri rhode island|sc south carolina|sd south dakota|tn tennessee|tx texas|ut utah|vt vermont|va virginia|wa washington|wv west virginia|wi wisconsin|wy wyoming|nsw new south wales|qld queensland|tas tasmania|vic victoria|nz new zealand|us united states|usa united states|america united states'.split('|').forEach(x=>{const i=x.indexOf(' ');ABBR[x.slice(0,i)]=x.slice(i+1);if(i===2)CODE[x.slice(3)]=x.slice(0,2).toUpperCase()});
/* The province, state or country these words name, out of the folded names given. free: nothing like "in" came before, so only whole names and clear short forms count. */
const areaOf=(q,names,free)=>{const t=q.join(' ');if(!t)return null;if(names.includes(t))return t;const a=ABBR[t];if(a&&names.includes(a)&&!(free&&/^(in|or|me|hi|ok|la|de|id|pa|ma|al|co|on|mo|us|oh|america)$/.test(t)))return a;
  const k=t.length<6?0:t.length<9?1:2,n=k?names.filter(x=>x[0]===t[0]&&slips(t,x,k)<=k):[];if(n.length===1)return n[0];if(free||t.length<3)return null;const s=names.filter(x=>x.startsWith(t));return s.length===1?s[0]:null};
/* Reads a search as a question: what kind of place, and where. Null when the words are only a name.
   want: the kind, or null with head holding the name words. area: a folded province, state or country. near: 'me' or the words of a place. soft: only if no name fits well, because it reads as a name too. */
const ask=(q,names)=>{q=q.slice();while(q.length>1&&/^(show|find|list|all|any|the|what|where|are|is|of|best|good|some|every|search|for|a|get)$/.test(q[0])&&!(q[0]==='show'&&q.length<2))q.shift();if(q[0]==='me'&&q.length>1)q.shift();
  let me=false;while(q.length>1&&/^(nearest|closest|nearby|local)$/.test(q[0])){me=true;q.shift()}while(q.length>1&&/^(nearby|closest|nearest)$/.test(q[q.length-1])){me=true;q.pop()}if(q.length>1&&q[0]==='to'){q.shift()}
  let i=-1,w=0;for(let j=1;j<q.length;j++){if(/^(in|inside|within|near|around|by|at)$/.test(q[j])){i=j;w=1;break}if(/^(close|next)$/.test(q[j])&&q[j+1]==='to'){i=j;w=2;break}}
  if(i<0&&q.length>2&&q[q.length-1]==='me')return null;
  if(i>0){const head=q.slice(0,i),by=!/^(in|inside|within|at)$/.test(q[i]);let tail=q.slice(i+w);while(tail.length>1&&/^(the|to|of|province|state)$/.test(tail[0]))tail.shift();if(tail.length>1&&/^(province|state)$/.test(tail[tail.length-1]))tail.pop();const want=wanted(head);if(!tail.length||/^(to|the)$/.test(tail.join(' ')))return want&&(want.many||want.two)?{want,head,area:null,near:null,soft:false}:null;
    if(/^(me|here|my (location|position|area)|this area|us)$/.test(tail.join(' '))&&!(tail[0]==='us'&&!by))return{want,head,area:null,near:'me',soft:false};
    const area=areaOf(tail,names,false);if(area)return{want,head,area,near:null,soft:!want};let near=tail;for(let n=Math.min(3,tail.length-1);n>0;n--)if(areaOf(tail.slice(-n),names,true)){near=tail.slice(0,-n);break}
    return want||by?{want,head,area:null,near,soft:!want||!by&&!want.many}:null}
  let want=wanted(q);if(want)return want.many||want.two||me?{want,head:q,area:null,near:me?'me':null,soft:false}:null;
  for(let n=Math.min(4,q.length-1);n>0;n--)for(const end of[true,false]){const area=areaOf(end?q.slice(-n):q.slice(0,n),names,true),head=end?q.slice(0,-n):q.slice(n);if(area&&(want=wanted(head)))return{want,head,area,near:null,soft:!want.many&&!want.two}}
  for(let n=Math.min(4,q.length-1);n>0;n--)for(const end of[true,false]){want=wanted(end?q.slice(-n):q.slice(0,n));if(want&&want.many)return{want,head:end?q.slice(-n):q.slice(0,n),area:null,near:end?q.slice(0,-n):q.slice(n),soft:true}}
  /* A name, then its province or state: Moab Utah. */
  for(let n=Math.min(4,q.length-1);n>0;n--){const area=areaOf(q.slice(-n),names,true);if(area)return{want:null,head:q.slice(0,-n),area,near:null,soft:true}}
  return null};
G.Core={ask,code:n=>CODE[n]||'',wanted,areaOf,plain:t=>PLAIN.has(t),fold,words,slips,match,marks,sift,far,darkWords,sosNumber,landHere,PHOTOS,photoHere,smooth,cutTile,hav,bearing,length,cellsFor,cellBox,tilesFor,countTiles,boxesAlong,tilesAlong,cellsAlong,thin,can,kind,grade,tagAccess,overpassQL,parseOverpass,mergeCells,landEdges,lineCoords,clipPolys,buildGraph,route,join,turns,label,along,nearest,boxDist,cumul,climb,trip,sum,when,shotAt,parts,gpx,parseCoord,Q};
if(typeof module!=='undefined')module.exports=G.Core})(typeof window!=='undefined'?window:globalThis);
