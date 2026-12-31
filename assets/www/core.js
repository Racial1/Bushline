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

/* ---- access and class ---- */
const NO=/^(no|private|agricultural|forestry|delivery|customers|discouraged|use_sidepath)$/,YES=/^(yes|designated|permissive|official|permit|destination)$/;
const CHAIN={truck:['motorcar','4wd','motor_vehicle','vehicle','access'],atv:['atv','ohv','motor_vehicle','vehicle','access'],moto:['motorcycle','ohv','motor_vehicle','vehicle','access'],hike:['foot','access'],snow:['snowmobile','motor_vehicle','vehicle','access']};
const tagAccess=(t,mode)=>{for(const k of CHAIN[mode]){const v=t[k];if(!v)continue;if(NO.test(v))return'no';if(YES.test(v))return'yes'}return''};
const PATHS=/^(path|footway|bridleway|cycleway|steps)$/,BIG=/^(motorway|trunk)/;
const width=t=>parseFloat(t.maxwidth||t['maxwidth:physical']||t.width)||99;
/* What a region says about tracks with no access rule on the map. 'no': normally shut to motor vehicles there. 'ask': no reliable rule was found. Nothing: Canada, the US, Mexico, Australia, New Zealand and older regions, where such a track counts as open. */
const byRule=(t,mode,r)=>r&&t.highway==='track'&&mode!=='hike'&&mode!=='snow'&&!tagAccess(t,mode)?r:'';
/* For a way in several regions: shut wins, then the five countries above, then not known. */
const strict=l=>l.includes('no')?'no':l.some(r=>r!=='ask')?undefined:'ask';
function can(t,mode,r){const h=t.highway,a=tagAccess(t,mode);
  if(a==='no'||byRule(t,mode,r)==='no')return false;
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
const KEEP=['highway','name','ref','surface','tracktype','smoothness','4wd_only','access','vehicle','motor_vehicle','motorcar','4wd','atv','ohv','motorcycle','snowmobile','foot','bicycle','horse','oneway','width','maxwidth','maxwidth:physical','seasonal','winter_service','operator','mtb:scale','sac_scale','description','ford','bridge','incline','informal','trail_visibility','abandoned','junction','maxspeed'];
const PKEEP=['name','fee','reservation','capacity','drinking_water','toilets','power_supply','tents','caravans','backcountry','access','operator','phone','website','opening_hours','description','ele','openfire','shower','seasonal','depth','sport','climbing:grade:yds_class','wheelchair'];
function overpassQL(b){const s=[b[1],b[0],b[3],b[2]].map(v=>v.toFixed(5)).join(',');
  return`[out:json][timeout:110][maxsize:268435456][bbox:${s}];(way[highway~"^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|unclassified|residential|living_street|road|track|path|bridleway)$"];way[highway~"^(footway|cycleway|service)$"][name];way[highway=service][!service];);out tags geom qt;(nwr[tourism~"^(camp_site|camp_pitch|caravan_site|viewpoint|wilderness_hut|picnic_site)$"];node[amenity~"^(fuel|drinking_water|shelter)$"];nwr[leisure~"^(slipway|fishing|swimming_area)$"];node[amenity=toilets];nwr[amenity~"^(sanitary_dump_station|ranger_station)$"];nwr[natural~"^(beach|hot_spring|cave_entrance)$"];nwr[waterway=waterfall];node[highway=trailhead];nwr[information~"^(trailhead|office|visitor_centre)$"];nwr[canoe~"put_in|egress"];nwr[whitewater~"put_in|egress"];nwr[sport~"climbing|motocross|atv|4wd|4x4"];node[ford];node[barrier~"^(gate|lift_gate|swing_gate|bollard|block)$"][access~"^(no|private)$"];node[natural~"^(spring|peak)$"];node[place~"^(city|town|village|hamlet|locality)$"];nwr[natural=water][name];nwr[leisure~"^(park|nature_reserve)$"][name];);out tags center qt;`}
function poiKind(t){const u=t.tourism,a=t.amenity;
  if(t.waterway==='waterfall')return'falls';if(t.natural==='hot_spring')return'hot';if(t.natural==='cave_entrance')return'cave';if(t.highway==='trailhead'||t.information==='trailhead')return'trailhead';
  if(a==='toilets')return'wc';if(a==='sanitary_dump_station')return'dump';if(a==='ranger_station'||/^(office|visitor_centre)$/.test(t.information))return'info';
  if(t.leisure==='fishing')return'fish';if(t.leisure==='swimming_area'||t.natural==='beach')return'swim';if(/^(put_in|put_in;egress|egress)$/.test(t.canoe||t.whitewater))return'paddle';
  if(/climbing/.test(t.sport)&&t.leisure!=='sports_centre'&&!t.building)return'climb';if(/motocross|\batv\b|4wd|4x4|off.?road|karting.dirt/.test(t.sport))return'ohv';
  if(/^(camp_site|camp_pitch|caravan_site)$/.test(u))return t.backcountry==='yes'?'camp_wild':'camp';if(a==='shelter'&&/public_transport|bus/.test(t.shelter_type))return'';if(u==='wilderness_hut'||t.amenity==='shelter')return'shelter';
  if(u==='viewpoint')return'view';if(u==='picnic_site')return'picnic';if(t.amenity==='fuel')return'fuel';if(t.amenity==='drinking_water'||t.natural==='spring')return'water';
  if(t.leisure==='slipway')return'launch';if(t.ford)return'ford';if(t.barrier)return'gate';if(t.natural==='peak')return'peak';
  if(t.place)return'place';if(t.natural==='water')return'lake';if(t.leisure)return'park';return''}
function parseOverpass(j){if(j.remark&&/error|timed out|out of memory/i.test(j.remark))throw Error('Map data server ran out of time');
  const w=[],p=[],pick=(t,k)=>{const o={};for(const x of k)if(t[x])o[x]=t[x];return o};
  for(const e of j.elements||[]){const t=e.tags||{};
    if(e.type==='way'&&t.highway&&e.geometry){const g=[];for(const c of e.geometry)if(c)g.push(Math.round(c.lon*Q),Math.round(c.lat*Q));if(g.length>3)w.push({i:e.id,t:pick(t,KEEP),g})}
    else{const k=poiKind(t),c=e.center||e;if(k&&c.lon!=null)p.push({i:e.type[0]+e.id,k,x:Math.round(c.lon*Q),y:Math.round(c.lat*Q),t:pick(t,PKEEP)})}}
  return{w,p}}
/* One square can come from the person's saved copy (id '') and several regions. Same thing twice is kept once. A saved copy already holds its own government lines, so a region adds only sources it lacks. Each item keeps the date its copy was made, and each way the track rule of the region it came from: rule(id) gives it, or a best guess for the saved copy. */
function mergeCells(ps,rule){if(rule){const R=new Map;for(const{id,c}of ps)if(id)for(const w of c.w)R.set(w.i,(R.get(w.i)||[]).concat([rule(id)]));for(const{c}of ps)for(const w of c.w){const r=R.has(w.i)?strict(R.get(w.i)):rule('');if(r)w.r=r}}
  for(const{c}of ps)for(const k of['w','p','g'])for(const x of c[k])if(!x.at)x.at=c.t;
  for(const{c}of ps)if(c.v===2)for(const k of['w','g'])for(const w of c[k])for(let i=2;i<w.g.length;i++)w.g[i]+=w.g[i-2];
  if(ps.length<2)return ps[0].c;const o={...ps[0].c,w:ps[0].c.w.slice(),p:ps[0].c.p.slice(),g:ps[0].c.g.slice()},own=ps[0].id===''?new Set(o.g.map(g=>g.who)):new Set,S={w:new Set(o.w.map(w=>w.i)),p:new Set(o.p.map(w=>w.i)),g:new Set(o.g.map(w=>w.i))};
  for(const{c}of ps.slice(1))for(const k of['w','p','g'])for(const x of c[k])if(!S[k].has(x.i)&&!(k==='g'&&own.has(x.who))){S[k].add(x.i);o[k].push(x)}
  return o}
const lineCoords=g=>{const c=[];for(let i=0;i<g.length;i+=2)c.push([g[i]/Q,g[i+1]/Q]);return c};
/* Cuts a ring to a box so that a county-sized polygon is not stored once per cell. */
function clipRing(r,b){let o=r;for(let s=0;s<4;s++){const ax=s&1,lim=b[[0,1,2,3][s]],ins=p=>s<2?p[ax]>=lim:p[ax]<=lim,n=[];
    for(let i=0;i<o.length;i++){const p=o[i],q=o[(i+1)%o.length],a=ins(p),c=ins(q);if(a)n.push(p);if(a!==c){const f=(lim-p[ax])/(q[ax]-p[ax]);n.push(ax?[p[0]+f*(q[0]-p[0]),lim]:[lim,p[1]+f*(q[1]-p[1])])}}
    o=n;if(!o.length)return[]}
  return o.concat([o[0]])}
function clipPolys(geom,b){const ps=geom.type==='Polygon'?[geom.coordinates]:geom.type==='MultiPolygon'?geom.coordinates:[],o=[];
  for(const p of ps){const rs=p.map(r=>clipRing(r.slice(0,-1),b)).map(r=>r.map(c=>[+c[0].toFixed(5),+c[1].toFixed(5)]));if(rs[0].length>3)o.push(rs.filter(r=>r.length>3))}return o}

/* ---- routing ---- */
const key=(x,y)=>(x+18e6)*4e7+(y+9e6);
const SPEED={motorway:95,trunk:85,primary:75,secondary:70,tertiary:60,unclassified:50,residential:35,living_street:15,service:20,road:40,track:22};
function buildGraph(ways,mode){const use=new Map(),ok=[],seen=new Set();
  for(const w of ways){if(seen.has(w.i)||!can(w.t,mode,w.r))continue;seen.add(w.i);ok.push(w);
    for(let i=0;i<w.g.length;i+=2){const k=key(w.g[i],w.g[i+1]);use.set(k,(use.get(k)||0)+(i===0||i===w.g.length-2?2:1))}}
  const node=new Map(),pos=[],adj=[],edges=[],nid=(x,y)=>{const k=key(x,y);let n=node.get(k);if(n===undefined){n=pos.length;node.set(k,n);pos.push([x/Q,y/Q]);adj.push([])}return n};
  for(const w of ok){const c=lineCoords(w.g),ow=mode==='hike'?0:w.t.oneway==='yes'||w.t.junction==='roundabout'?1:w.t.oneway==='-1'?-1:0;let s=0;
    for(let i=1;i<c.length;i++)if(i===c.length-1||use.get(key(w.g[2*i],w.g[2*i+1]))>1){
      const seg=c.slice(s,i+1),a=nid(w.g[2*s],w.g[2*s+1]),b=nid(w.g[2*i],w.g[2*i+1]),e={a,b,w,c:seg,len:length(seg),ow},id=edges.push(e)-1;adj[a].push(id);if(a!==b)adj[b].push(id);s=i}}
  return{pos,adj,edges,mode}}
function factor(w,mode,pref){const k=kind(w.t);
  if(pref==='short')return 1;
  if(pref==='trail')return k==='road'?4:k==='gravel'?1.4:1;
  const v=mode==='hike'?4.5:(SPEED[(w.t.highway||'').replace('_link','')]||12)*(k==='gravel'?0.8:1)/(grade(w.t)>=3&&k!=='road'?2:1);return 95/v}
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
function route(g,from,to,pref='trail'){const S=near(g,from),T=near(g,to);if(!S.length||!T.length)return null;
  const head=(e,s)=>e.c.slice(0,s.i).concat([s.q]),tail=(e,s)=>[s.q].concat(e.c.slice(s.i)),rev=c=>c.slice().reverse(),F=e=>factor(e.w,g.mode,pref),PEN=6;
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
function turns(legs){const o=[];let d=0;const at=(c,m,fromEnd)=>{const r=fromEnd?c.slice().reverse():c;let s=0;for(let i=1;i<r.length;i++){s+=hav(r[i-1],r[i]);if(s>=m)return r[i]}return r[r.length-1]};
  for(let i=1;i<legs.length;i++){const a=legs[i-1],b=legs[i];d+=a.len;if(!a.w||!b.w)continue;const p=b.c[0],t=((bearing(p,at(b.c,25))-bearing(at(a.c,25,true),p)+540)%360)-180,m=Math.abs(t),ch=label(a.w.t)!==label(b.w.t);
    if(!(m>35&&(ch||a.j))&&!(ch&&b.w.t.name&&m>20))continue;const side=t<0?'left':'right';
    o.push({d,p,say:(m>150?'Make a U-turn':m>100?`Sharp ${side}`:m>45?`Turn ${side}`:`Bear ${side}`)+` onto ${label(b.w.t)}`,t})}
  return o}
/* Nearest point on a line, searching near the last known position first so that crossing tracks do not jump. */
function along(c,cum,p,last){const kx=Math.cos(p[1]*rad),m=111195;const scan=(lo,hi)=>{let b={d:Infinity};for(let i=1;i<c.length;i++){if(cum[i]<lo||cum[i-1]>hi)continue;const ax=(c[i-1][0]-p[0])*kx,ay=c[i-1][1]-p[1],dx=(c[i][0]-c[i-1][0])*kx,dy=c[i][1]-c[i-1][1],l=dx*dx+dy*dy,f=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0,d=Math.hypot(ax+f*dx,ay+f*dy)*m;if(d<b.d)b={d,at:cum[i-1]+f*(cum[i]-cum[i-1])}}return b};
  if(last!=null){const b=scan(last-150,last+600);if(b.d<50)return b}return scan(-1,Infinity)}
const cumul=c=>{const o=[0];for(let i=1;i<c.length;i++)o.push(o[i-1]+hav(c[i-1],c[i]));return o};
/* Climb with a 5 m threshold so sensor noise is not counted as hills. */
function climb(e){let up=0,dn=0,r=e[0];for(const v of e){if(v-r>=5){up+=v-r;r=v}else if(r-v>=5){dn+=r-v;r=v}}return{up,dn}}

/* ---- GPX ---- */
const esc=s=>String(s==null?'':s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
function gpx({wps=[],routes=[],tracks=[]}){const P=(n,p)=>`<${n} lat="${p[1].toFixed(6)}" lon="${p[0].toFixed(6)}">`;
  return`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Bushline" xmlns="http://www.topografix.com/GPX/1/1">\n`+
  wps.map(w=>`${P('wpt',[w.x,w.y])}<name>${esc(w.name)}</name><desc>${esc(w.note)}</desc><sym>${esc(w.type)}</sym></wpt>\n`).join('')+
  routes.map(r=>`<rte><name>${esc(r.name)}</name>${r.c.map(p=>P('rtept',p)+'</rtept>').join('')}</rte>\n`).join('')+
  tracks.map(t=>`<trk><name>${esc(t.name)}</name><trkseg>${t.pts.map(p=>`${P('trkpt',p)}<ele>${(p[2]||0).toFixed(1)}</ele>${p[3]?`<time>${new Date(p[3]).toISOString()}</time>`:''}</trkpt>`).join('')}</trkseg></trk>\n`).join('')+'</gpx>\n'}
/* Accepts decimal pairs, N/W letters, and degrees-minutes(-seconds). */
function parseCoord(s){const m=s.trim().toUpperCase().replace(/[°º'′"″,;]/g,' ').match(/^([NS])?\s*(-?[\d.]+)(?:\s+([\d.]+))?(?:\s+([\d.]+))?\s*([NS])?\s+([EW])?\s*(-?[\d.]+)(?:\s+([\d.]+))?(?:\s+([\d.]+))?\s*([EW])?$/);if(!m)return null;
  if((m[3]===undefined)!==(m[8]===undefined))return null;
  const f=(d,a,b,neg)=>{const v=Math.abs(+d)+(+a||0)/60+(+b||0)/3600;return+d<0||neg?-v:v},y=f(m[2],m[3],m[4],(m[1]||m[5])==='S'),x=f(m[7],m[8],m[9],(m[6]||m[10])==='W');return Math.abs(y)<=85&&Math.abs(x)<=180?[x,y]:null}
/* The number for the SOS screen. The network says which country it is; without one, a rough box around the GPS position does, then the SIM. 112 works from mobile phones in most of the world. */
const SOS={us:911,ca:911,mx:911,pr:911,vi:911,gu:911,mp:911,as:911,au:'000',nz:111};
/* No country is listed as unreachable on 112 without a source that says so. */
const homeBox=([x,y])=>{const b=(w,s,e,n)=>x>=w&&x<=e&&y>=s&&y<=n;return b(-170,14.5,-50,84)?'us':b(112,-44,154,-10.5)?'au':b(166,-48,180,-34)||b(-180,-45,-175,-43)?'nz':''};
/* The track rule for a square saved without a region: from the listed regions whose box it is in, else not known. The far Aleutians are the US, though Russia's box takes them in. */
const ruleAt=(b,regs)=>{const p=[(b[0]+b[2])/2,(b[1]+b[3])/2],l=regs.filter(r=>r.bbox&&r.bbox[0]<b[2]&&r.bbox[2]>b[0]&&r.bbox[1]<b[3]&&r.bbox[3]>b[1]).map(r=>r.tracks);return p[0]>170&&p[1]>51&&p[1]<54?undefined:l.length?strict(l):homeBox(p)?undefined:'ask'};
function sosNumber(net,p){let c=/^[a-z]{2}$/i.test(net)?net.toLowerCase():'';const s=/^sim:([a-z]{2})$/i.exec(net);
  if(!c&&p)c=homeBox(p)||'-';
  if(!c&&s)c=s[1].toLowerCase();return String(SOS[c]||112)}
/* Crown and public land shading comes from Ontario and US servers only. */
const landHere=b=>(b[2]>-95.2&&b[0]<-74.3&&b[3]>41.6&&b[1]<56.9)||(b[2]>-125&&b[0]<-66.8&&b[3]>24&&b[1]<49.6);
G.Core={byRule,ruleAt,sosNumber,landHere,hav,bearing,length,cellsFor,cellBox,tilesFor,countTiles,can,kind,grade,tagAccess,overpassQL,parseOverpass,mergeCells,lineCoords,clipPolys,buildGraph,route,join,turns,label,along,cumul,climb,gpx,parseCoord,Q};
if(typeof module!=='undefined')module.exports=G.Core})(typeof window!=='undefined'?window:globalThis);
