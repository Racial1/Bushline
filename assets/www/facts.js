'use strict';
/* A page of measured facts for any trail: length, climb, steepest part, surface, water crossings, season, and the closest camping and fuel.
   Facts is plain maths and wording rules, so it runs under node for tests. `facts` is the screen.
   The rule throughout: what the data doesn't say is shown as not recorded or not known, never guessed. */
const Facts=((C,Geo,Rules)=>{const Q=C.Q,GAP=500,JOIN=15,MAX=60,TILES=160; // metres, metres, squares, terrain tiles
  const clean=s=>String(s||'').replace(/\s*<null>\s*/gi,' ').trim(),name=w=>w.who?clean(w.n):w.t.name||w.t.ref||'',flat=s=>s.trim().toLowerCase(),ends=g=>[[g[0]/Q,g[1]/Q],[g[g.length-2]/Q,g[g.length-1]/Q]],len=w=>C.length(C.lineCoords(w.g));
  /* Names that say nothing about which trail it is. */
  const VAGUE=/^(unk(nown)?|un-?named\b.*|no[ -]?name( (road|trail|route))?|none|n\/?a|null|0+)$/i,known=w=>{const n=name(w).trim();return VAGUE.test(n)?'':n};
  const apart=(a,b)=>{let d=1/0;for(const[p,q]of[[a,b],[b,a]])for(const e of ends(p.g))d=Math.min(d,C.nearest(q.g,e).d);return d};
  const box=(g,m)=>{const b=[1/0,1/0,-1/0,-1/0];for(let i=0;i<g.length;i+=2){b[0]=Math.min(b[0],g[i]);b[1]=Math.min(b[1],g[i+1]);b[2]=Math.max(b[2],g[i]);b[3]=Math.max(b[3],g[i+1])}const y=m/1.11195,x=y/Math.max(.05,Math.cos(b[1]/Q*Math.PI/180));return[b[0]-x,b[1]-y,b[2]+x,b[3]+y]};
  const meet=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
  /* The squares a line runs through, and those within reach of its ends, where the next piece could be. */
  const squares=(w,m=0)=>{const o=new Set,S=Q/4;for(let i=0;i<w.g.length;i+=2)o.add(Math.floor(w.g[i]/S)+'_'+Math.floor(w.g[i+1]/S));if(m)for(const e of ends(w.g)){const y=m/111195,x=y/Math.cos(e[1]*Math.PI/180);for(const c of C.cellsFor([e[0]-x,e[1]-y,e[0]+x,e[1]+y]))o.add(c)}return o};
  /* All pieces of the trail that w belongs to. Maps cut a trail into many pieces, so ones from the same source with the same name count as one trail while the gaps between them stay under GAP.
     Its paved stretches count too, or a road that is half paved would come out half as long.
     A trail with no name is followed only while it is the one way on, up to the next junction.
     load(square) gives its contents, or null if it isn't saved. cut: too big to follow to the end. edge: it runs into a square that isn't saved. */
  async function gather(w,load){const n=flat(known(w)),L=[w],B=[box(w.g,GAP)],seen=new Set([w.i]),read=new Set,pool=new Map,all=[];let cut=false,edge=false;const line=g=>{const e=[g[0]+','+g[1],g[g.length-2]+','+g[g.length-1]].sort();return e.join()+Math.round(len({g})/5)},drawn=new Set([line(w.g)]);
    const fits=o=>o.who===w.who&&flat(name(o))===n,own=(o,l=line(o.g))=>drawn.has(l)?0:drawn.add(l); // some sources list the same line twice
    const read1=async o=>{for(const c of squares(o,GAP)){if(read.has(c))continue;if(read.size>=MAX){cut=true;return}read.add(c);const x=await load(c);if(!x)continue;for(const p of w.who?x.g:x.w){if(seen.has(p.i))continue;if(n){if(fits(p))pool.set(p.i,p)}else{seen.add(p.i);all.push(p)}}}};
    if(n)for(let k=0;k<L.length;k++){await read1(L[k]);for(const[i,p]of pool){if(!meet(B[k],box(p.g,0))||apart(L[k],p)>GAP)continue;pool.delete(i);seen.add(i);if(!own(p))continue;L.push(p);B.push(box(p.g,GAP))}}
    else if(!w.who){await read1(w);for(const end of[0,1]){let at=w,e=end;for(let k=0;k<200;k++){const i=e?at.g.length-2:0,x=at.g[i],y=at.g[i+1],on=all.filter(o=>o!==at&&o.g.some((v,j)=>!(j&1)&&v===x&&o.g[j+1]===y));if(on.length!==1)break;const o=on[0],m=o.g.length;
        if(L.includes(o)||name(o)||C.kind(o.t)==='road'||C.kind(o.t)!==C.kind(w.t))break;const a=o.g[0]===x&&o.g[1]===y,b=o.g[m-2]===x&&o.g[m-1]===y;if(a===b)break;L.push(o);at=o;e=a?1:0;await read1(o)}}}
    else await read1(w);
    for(const p of L)for(const c of squares(p))if(read.has(c)&&!await load(c))edge=true;
    return{L,n:known(w),cut,edge}}
  /* How many separate parts the pieces make, counting ones that touch anywhere as joined. */
  function parts(L){const p=L.map((_,i)=>i),top=i=>p[i]===i?i:p[i]=top(p[i]),B=L.map(w=>box(w.g,JOIN));for(let i=0;i<L.length;i++)for(let j=0;j<i;j++)if(top(i)!==top(j)&&meet(B[i],B[j])&&apart(L[i],L[j])<=JOIN)p[top(i)]=top(j);return new Set(L.map((_,i)=>top(i))).size}
  const OVER=t=>!!t.bridge&&t.bridge!=='no';
  /* Joins the pieces end to end into the longest lines they make, longest first. Where more than two meet, the straightest two go together.
     over: the stretches on a bridge, in metres from the start, where the ground under it isn't the trail. */
  function chains(L){const E=L.flatMap((w,i)=>{const c=C.lineCoords(w.g);return[{i,e:0,p:c[0],b:C.bearing(c[0],c[1])},{i,e:1,p:c[c.length-1],b:C.bearing(c[c.length-1],c[c.length-2])}]}),mate=new Map,k=x=>x.i*2+x.e,P=[];
    for(let i=0;i<E.length;i++)for(let j=0;j<i;j++){const a=E[i],b=E[j];if(a.i===b.i||Math.abs(a.p[1]-b.p[1])>.0002)continue;const d=C.hav(a.p,b.p);if(d<=JOIN)P.push([Math.abs(Math.abs((a.b-b.b+540)%360-180)-180)+d*3,a,b])}
    P.sort((x,y)=>x[0]-y[0]);for(const[,a,b]of P)if(!mate.has(k(a))&&!mate.has(k(b))){mate.set(k(a),b);mate.set(k(b),a)}
    const used=new Set,out=[],walk=(i,e)=>{const c=[],over=[];let at=0,first=1;for(;;){used.add(i);const w=L[i],g=C.lineCoords(w.g);if(e)g.reverse();if(!first)at+=C.hav(c[c.length-1],g[0]);first=0;const l=C.length(g);if(OVER(w.t))over.push([at,at+l]);at+=l;for(const q of g){const z=c[c.length-1];if(!z||z[0]!==q[0]||z[1]!==q[1])c.push(q)}const m=mate.get(i*2+(e?0:1));if(!m||used.has(m.i))break;i=m.i;e=m.e}out.push({c,over,len:at})};
    for(let i=0;i<L.length;i++)for(const e of[0,1])if(!used.has(i)&&!mate.has(i*2+e))walk(i,e);for(let i=0;i<L.length;i++)if(!used.has(i))walk(i,0);
    return out.filter(x=>x.c.length>1).sort((a,b)=>b.len-a.len)}
  /* Heights along a bridge go straight from one end to the other. */
  function bridge(e,step,over){for(const[a,b]of over){const i=Math.max(0,Math.floor(a/step)),j=Math.min(e.length-1,Math.ceil(b/step));for(let k=i+1;k<j;k++)e[k]=e[i]+(e[j]-e[i])*(k-i)/(j-i)}return e}
  /* A road along a cliff often seems to jump into the canyon and straight back out, because the map line or the terrain is some metres off. No road does that: over 30% down and up again, 25 m or more, inside 400 m.
     Such spots are bridged over, and returned as [start, end, depth] so that the page can say so. Works for jumps up onto a cliff as well. */
  function jumps(e,step){const o=[],k=Math.max(1,Math.ceil(100/step-1e-6)),far=Math.floor(400/step),steep=(a,b)=>{for(let i=a;i<b;i++){const j=Math.min(b,i+k);if(Math.abs(e[j]-e[i])>=.3*(j-i)*step&&Math.abs(e[j]-e[i])>=20)return true}return false};
    const from=i=>{let b=null;for(const s of[1,-1]){let m=i;for(let j=i+1;j<e.length&&j<=i+far;j++){if((e[j]-e[m])*s<0)m=j;const d=Math.min((e[i]-e[m])*s,(e[j]-e[m])*s);if(m>i&&j>m&&d>=25&&(!b||d>b.d+1)&&steep(i,m)&&steep(m,j))b={i,m,j,d}}}return b};
    for(let i=0;i<e.length-2;i++){let b=from(i);if(!b)continue;for(let q=i+1,m=b.m;q<m;q++){const c=from(q);if(c&&c.d>=b.d)b=c} // the edge itself, not the flat road before it
      for(let q=b.i+1;q<b.j;q++)e[q]=e[b.i]+(e[b.j]-e[b.i])*(q-b.i)/(b.j-b.i);o.push([b.i,b.j,b.d]);i=b.j-1}return o}
  const COMPASS=['north','northeast','east','southeast','south','southwest','west','northwest'],side=(a,b)=>COMPASS[Math.round(C.bearing(b,a)/45)%8];
  /* What the heights say. H: one {e,step,p,len} for each chain, longest first; px: metres to a terrain pixel. Climb is for the longest line only, from its lower-climb end up, because across branches it would mean nothing. */
  function hills(H,px){let lo=1/0,hi=-1/0,st=null;H.forEach((h,i)=>{for(const v of h.e){if(v<lo)lo=v;if(v>hi)hi=v}const s=Geo.steep(h.e,h.step,Math.max(100,3.5*px));if(s&&(!st||Math.abs(s.g)>Math.abs(st.g)))st={...s,h:i}});
    const m=H[0],k=Geo.climb(m.e),a=m.p[0],b=m.p[m.p.length-1],loop=C.hav(a,b)<50,turn=!loop&&k.dn>k.up;
    return{lo,hi,st,up:turn?k.dn:k.up,dn:turn?k.up:k.dn,turn,loop,from:loop?'':turn?side(b,a):side(a,b),to:loop?'':turn?side(a,b):side(b,a)}}
  /* Lengths of each thing, longest first: [[what, share of the whole, metres]]. */
  function share(L,f){const m=new Map;let t=0;for(const w of L){const l=len(w),k=f(w);t+=l;m.set(k,(m.get(k)||0)+l)}return[...m].map(([k,l])=>[k,t?l/t:0,l]).sort((a,b)=>b[1]-a[1])}
  /* Surfaces in plain words. The kinds of map tag and government code that mean the same are put together. '' is not recorded. */
  const SURF=[[/^(asphalt|concrete|paved|paving_stones|sett|chipseal|cement)|^(ac|bst|p|pcc) - |^solid surface/,'paved'],[/^(gravel|fine_gravel|pebblestone)|^agg/,'gravel'],[/^compacted|^csoil/,'compacted'],[/^natural improved|^imp /,'improved natural ground'],[/^(ground|natural|unsurfaced)|^nat /,'natural ground'],[/^(dirt|earth|soil)$/,'dirt'],[/^(wood|boardwalk)/,'wood'],[/^unpaved/,'unpaved']];
  function surface(w){const s=String((w.who?w.t.Surface||w.t.surfacetype||w.t.SURFACE_TYPE:w.t.surface)||'').trim().toLowerCase();if(!s||/^(unk|unknown|none|n\/a|other)\b/.test(s))return'';const f=SURF.find(x=>x[0].test(s));return f?f[1]:s.replace(/^[a-z]+ - /,'').replace(/_/g,' ')}
  /* Places where the trail goes through water. Pt: mapped crossings, each {x,y}. A crossing drawn both as a point and as a piece of trail is one. */
  const FORD=/^(yes|stepping_stones|intermittent|seasonal|tidal)$/;
  function fords(L,Pt){const o=[],put=p=>{if(!o.some(q=>C.hav(p,q)<30))o.push(p)};for(const w of L)if(FORD.test(w.t.ford||'')){const m=w.g.length>>2<<1;put([w.g[m]/Q,w.g[m+1]/Q])}
    const B=L.map(w=>box(w.g,JOIN));for(const p of Pt){const q=[p.x/Q,p.y/Q];if(L.some((w,i)=>meet(B[i],[p.x,p.y,p.x,p.y])&&C.nearest(w.g,q).d<=10))put(q)}return o}
  /* Government lists often hold two copies of a stretch, a few metres apart. A piece that runs along longer ones for most of its length adds nothing to the trail's length. */
  function once(L){const kx=Math.cos(L[0].g[1]/Q*Math.PI/180),grid=new Rules.Grid(kx),o=[];for(const w of L.slice().sort((a,b)=>len(b)-len(a))){const l=len(w),t=Rules.stretches(w.g,kx,grid,x=>x[0]).reduce((s,p)=>s+(p.o?C.length(C.lineCoords(p.g)):0),0);if(t>.8*l&&l>50)continue;grid.add(w.g,{});o.push(w)}return o}
  /* Distance from a place to the closest point of the trail. */
  function off(L,q){let b={d:1/0};for(const w of L){const n=C.nearest(w.g,q);if(n.d<b.d)b=n}return b}
  return{side,GAP,TILES,clean,name,known,flat,gather,parts,chains,bridge,jumps,hills,share,surface,fords,once,off,len,squares,OVER,box,meet}})(typeof module!=='undefined'?require('./core.js'):Core,typeof module!=='undefined'?require('./measure.js'):Geo,typeof module!=='undefined'?require('./rules.js'):Rules);
if(typeof module!=='undefined')module.exports=Facts;

const facts={w:null,L:[],red:null,odd:[],turn:0,
  /* Where the climb and the steepest part come from. Finest terrain first, and one level for the whole trail: mixing two would leave a false step where they meet. A trail too long for the finest uses the next one. */
  async heights(H,on){const all=H.flatMap(h=>h.p),lat=all[0][1];let any=0;
    for(const z of[12,11,10]){const k=Geo.tiles(all,z),T=new Map;if(k.length>Facts.TILES)continue;for(let i=0;i<k.length;i+=8){await Promise.all(k.slice(i,i+8).map(async t=>{const d=await elev.tile(...t.split('/').map(Number));if(d)T.set(t,d)}));if(!on())return null;if(!T.size&&i>=24)break}
      if(!T.size)continue;any=1;let ok=true;for(const h of H){h.e=h.p.map(q=>Geo.height(q,z,T));if(h.e.includes(null)){ok=false;break}h.e=Facts.bridge(h.e.map((v,i)=>Geo.sea(h.p[i],v)),h.step,h.over);h.jumps=h.road?Facts.jumps(h.e,h.step):[]}
      if(ok)return{z,px:Geo.pixel(lat,z)}}
    return{why:any?'part':'none'}},

  /* Which vehicle the type and time are for: the chosen one, or the first that can use the trail if that one can't.
     Someone in an ordinary car still gets the open or closed answer for that car, and is never switched to another vehicle. */
  mode(L){const can=m=>L.some(w=>w.who?Rules.usable(w,m):C.can(w.t,m));return[S.mode,...MODES.map(m=>m[0])].find(can)||S.mode},
  /* Today's answer for the whole trail, added up by length, and the season dates behind it. An OpenStreetMap trail goes by the government lines along it. */
  async season(L,gs,mode,on){const d=new Date(),o={open:0,closed:0,no:0,unk:0},st={},src=new Set,when=new Map;let tot=0,dated=false,hard=false,own=false;const add=(s,l,g)=>{const k=s.s==='no'&&s.soft?'unk':s.s,b=st[k];o[k]+=l;if(!s.soft&&k==='unk')hard=true;
        if(!b)st[k]={...s,len:l};else{for(const x of['until','opens'])if(+(b[x]||0)!==+(s[x]||0))b.mix=x;if(s.until&&(!b.until||s.until<b.until))b.until=s.until;if(k==='closed')b.opens=b.opens&&s.opens?new Date(Math.max(b.opens,s.opens)):null;if(l>b.len){b.len=l;b.why=s.why;b.s=s.s;b.soft=s.soft}}
        if(g){dated=dated||Rules.dated(g);const t=Rules.season(g,mode);if(t)when.set(t,(when.get(t)||0)+l);if(k!=='unk')src.add(g.who)}};
    for(let i=0;i<L.length;i++){const w=L[i],l=Facts.len(w);tot+=l;if(i%15===14){await sleep(0);if(!on())return null}
      if(reps.shut(w))own=true;if(w.who||reps.shut(w)){add(acc.st(w,mode,d),l,w.who&&!reps.shut(w)?w:null);continue}
      if(C.tagAccess(w.t,mode)==='no'){add({s:'no',why:'OpenStreetMap marks it as private or no access.'},l);continue}
      const b=Facts.box(w.g,40);let left=l;for(const x of Rules.beside(w,gs.filter(g=>Facts.meet(b,g._b)),mode,d,reps.shut)){const n=Math.min(left,x.len);left-=n;if(reps.shut(x.g))own=true;add(x.st.s==='unk'&&acc.unfit(w,mode)?acc.UNFIT:x.st,n,reps.shut(x.g)?null:x.g)}
      if(left>1)add(acc.unfit(w,mode)?acc.UNFIT:{s:'unk',why:C.can(w.t,mode)?w.t.seasonal&&w.t.seasonal!=='no'?'It is marked seasonal, but OpenStreetMap gives no dates.':'The map data gives no opening dates.':`OpenStreetMap doesn't list it for ${acc.MO[mode]}.`},left)}
    if(st.unk&&st.unk.soft&&hard)st.unk.s='unk'; // "not listed" only when all of it is
    for(const k in st){const x=st[k];if(x.mix==='until'){x.why=`The first part of it closes after ${acc.dm(x.until)}.`;x.until=null}else if(x.mix==='opens'){x.why=x.opens?`The last part of it opens on ${acc.dm(x.opens)}.`:'Some parts have no opening date.';x.opens=null}}
    return{o,st,tot,own,known:[...when.values()].reduce((a,b)=>a+b,0),src:[...src],dated,when:[...when].sort((a,b)=>b[1]-a[1]).map(x=>x[0])}},
  badge(r,mode){const{o,st,tot}=r,bad=o.closed+o.no,src=r.src.length?`From the ${E(r.src.join(' and the '))}`:'',d=new Date(),note=r.dated?acc.NOTE:'';/* One answer for all of it only when that is true. However short a closed piece is, it gets said. */
    for(const k of['closed','no','open','unk'])if(o[k]>0&&(k==='closed'||k==='no'?o[k]>=.97*tot:tot-o[k]<20&&!(bad&&r.own)))return acc.badge(st[k],mode,d,src)+note;
    if(o.open>=.97*tot&&bad<20&&!(bad&&r.own))return acc.badge({...st.open,why:(st.open.why?st.open.why+' ':'')+`Not known for ${km(tot-o.open)} of it.`},mode,d,src)+note;
    const say=[[o.closed,'closed'],[o.no,'not open to '+acc.MO[mode]],[o.open,'listed open'],[o.unk,'not known']].filter((x,i)=>x[0]>=20||i<2&&x[0]&&r.own).map(x=>km(Math.max(10,x[0]))+' '+x[1]).join(', '),k=bad>=20||bad&&r.own?'closed':'unk';
    return`<div class="st ${k}"><i aria-hidden="true">${acc.IC[k]}</i><div><b>${k==='closed'?`Partly closed or off limits for ${acc.MO[mode]} today`:'Not known if all of it is open today'}</b><small>${E(say)}</small>${src?`<small>${src}</small>`:''}</div></div>`+note},

  /* The closest saved places of one group, in a straight line from the closest point of the trail. Squares are read from the nearest outward, until nothing closer can turn up. */
  async near(L,groups,on){const pts=L.flatMap(w=>C.thin(C.lineCoords(w.g),2000)),b=pts.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[180,90,-180,-90]),far=Math.max(...groups.map(g=>g.max)),q=[],apart=(i,j)=>Math.max(0,Math.max(i[0],j[0])-Math.min(i[2],j[2]))*Math.cos(b[3]*Math.PI/180)*111195,up=(i,j)=>Math.max(0,Math.max(i[1],j[1])-Math.min(i[3],j[3]))*111195;
    const reach=c=>{const x=C.cellBox(c);if(Math.max(apart(b,x),up(b,x))>far)return 1/0;let d=1/0;for(const p of pts)d=Math.min(d,C.boxDist(p,x));return Math.max(0,d-1100)}; // points are up to 2 km apart, so the line itself can be a little closer
    for(const id of cells.have){const d=reach(id);if(d<=far)q.push({id,d})}q.sort((a,b)=>a.d-b.d);const seen=new Set;for(const g of groups){g.l=[];g.raw=[]}
    const last=g=>g.l.length>=g.n?g.l[g.n-1].d:g.max;let t=Date.now();
    for(const e of q){if(groups.every(g=>e.d>=last(g)))break;const x=await(e.d<3e4?cells.load(e.id):cells.read(e.id)).catch(()=>null);if(!on())return null;if(!x)continue;
      for(const p of x.p){if(seen.has(p.i)||/^(no|private)$/.test(p.t.access||''))continue;const g=groups.find(g=>g.k.includes(p.k));if(!g)continue;seen.add(p.i);const at=[p.x/Q,p.y/Q];if(C.boxDist(at,b)>last(g))continue;const f=Facts.off(L,at);if(f.d>g.max)continue;g.raw.push({p:p.at?p:{...p,at:x.t},q:at,d:f.d})}
      for(const g of groups)g.l=finder.merge(g.raw.sort((a,b)=>a.d-b.d),g.n);if(Date.now()-t>40){await sleep(0);t=Date.now();if(!on())return null}}
    /* Whether a closer one could lie in a square that isn't saved. */
    for(const g of groups){const d=last(g),y=d/111195,x=y/Math.cos(b[3]*Math.PI/180),box=[b[0]-x,b[1]-y,b[2]+x,b[3]+y];g.gap=C.cellsFor(box).some(c=>!cells.have.has(c)&&!cells.covers(c)&&reach(c)<d)}return groups},

  /* The trail in blue and its steepest part in red. The layers are added when first needed, and again after a change of map look. */
  draw(){if(sheet.id!=='facts'&&sheet.id!=='detail'||!facts.L.length)return;if(!map.getSource('facts')){try{map.addSource('facts',{type:'geojson',data:FCol([])})}catch(e){return} // look still loading: ready() draws again
      const add=(id,k,w,c)=>map.addLayer({id,type:'line',source:'facts',filter:['==',['get','k'],k],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c,'line-width':w}},'box');const o=look.map(stand.look())||{};add('fx_0','l',o.cw||7,o.edge||o.cas||'#fff');add('fx_l','l',o.hl?4.6:3.8,o.hl||'#1f7bff');add('fx_o','o',6,'#ff9f1a');add('fx_s','s',6,'#e23d3d')}
    const f=(k,c)=>({type:'Feature',properties:{k},geometry:{type:'LineString',coordinates:c}});src('facts',[...facts.L.map(w=>f('l',C.lineCoords(w.g))),...facts.odd.map(c=>f('o',c)),...(facts.red?[f('s',facts.red)]:[])])},
  hide(){facts.turn++;facts.L=[];facts.odd=[];facts.red=null;if(map&&map.getSource('facts'))src('facts',[])},

  /* Opens the page for a search result, which only knows a name and a place. */
  async find(x,back){const from=sheet.id,w=await facts.seek(x);if(sheet.id!==from)return;if(!w)return toast('That trail\'s region isn\'t on this phone');return facts.show(w,x.p,back)},
  /* The piece of trail closest to that place, by that name. */
  async seek(x){const c=await cells.load(Math.floor(x.p[0]*4)+'_'+Math.floor(x.p[1]*4)),l=c?(x.k==='gov'?c.g:c.w.filter(w=>C.kind(w.t)!=='road')):[],n=Facts.flat(Facts.clean(x.n));let b=null;for(const w of l){if(Facts.flat(Facts.name(w))!==n)continue;const d=C.nearest(w.g,x.p).d;if(d<100&&(!b||d<b.d))b={d,w}}
    return b&&b.w},
  /* w: any piece of the trail. p: where it was picked. back: what the Back button opens. */
  async show(w,p,back){const name0=Facts.known(w)||KN[w.who?'gov':C.kind(w.t)];if(me.mode)me.follow('');const b=open('facts',name0,'<p class="dim">Putting the trail together</p>'),t=++facts.turn,on=()=>t===facts.turn&&sheet.id==='facts',put=(id,h)=>{const e=$('#'+id);if(e)e.innerHTML=h};facts.L=[];facts.odd=[];facts.red=null;
    const{L,n,cut,edge}=await Facts.gather(w,id=>cells.load(id));if(!on())return;facts.L=L;
    const M=w.who?Facts.once(L):L,tot=M.reduce((a,x)=>a+Facts.len(x),0),H=Facts.chains(M),parts=Facts.parts(L),mode=facts.mode(L),who=S.mode==='car'?'car':mode,pc=v=>v>=.995?'':v<.005?' under 1%':' '+Math.round(v*100)+'%',list=(f,blank)=>{const l=Facts.share(M,f).filter((x,i)=>!i||x[1]>=.005||/hard|extreme/.test(x[0])),s=l.map(([k,v])=>(k||blank)+pc(v)).join(', ');return s.replace(/^./,c=>c.toUpperCase())};
    const cs=new Set(L.flatMap(x=>[...Facts.squares(x)])),gs=[],pt=[],si=new Set;for(const id of cs){const x=await cells.load(id);if(!on())return;if(!x)continue;for(const q of x.p)if(q.k==='ford'&&!si.has(q.i)){si.add(q.i);pt.push(q)}if(!w.who)for(const g of x.g)if(!si.has(g.i)){si.add(g.i);gs.push({...g,_b:Facts.box(g.g,0)})}}
    const gone=c=>!cells.have.has(c)&&!cells.covers(c),rim=!edge&&H.some(h=>[h.c[0],h.c[h.c.length-1]].some(e=>{const x=Math.floor(e[0]*4),y=Math.floor(e[1]*4);return cells.pack.has(x+'_'+y)?[-1,0,1].some(i=>[-1,0,1].some(j=>gone((x+i)+'_'+(y+j)))):C.cellsFor(C.boxesAlong([e],Facts.GAP)[0]).some(gone)})); // region files hold only part of a border square
    const wet=Facts.fords(L,pt).length,over=L.filter(x=>Facts.OVER(x.t)).length,own=L.some(x=>(reps.m[reps.key(x)]||{}).d),line=(k,v,id='')=>`<tr><td>${k}</td><td${id?` id="${id}"`:''}>${v}</td></tr>`,wait='<span class="dim">Looking</span>';
    const note=[!n&&!w.who?'It has no name on the map, so this covers the stretch up to the next junction.':!n?'It has no name in the data, so this covers only the piece you picked.':'',parts>1?`It is mapped in ${parts} parts with gaps between them. The length leaves the gaps out.`:'',edge?'It runs past your saved trails, so the real one may be longer.':rim?'It ends near the edge of your saved trails, so the real one may go on.':'',cut?'It is very long, so only the part around where you picked it is counted.':''].filter(Boolean);
    const T=glance.trail(M,mode);b.innerHTML=`<div class="big"><div><b id="xl">${km(tot)}</b><span>length</span></div><div><b id="xu">…</b><span id="xv">climb</span></div><div><b id="xg">…</b><span id="xw">steepest part</span></div></div>${note.map(s=>`<p class="dim">${s}</p>`).join('')}<div id="xh"></div><div id="xo"></div><table>`+
      line('Type',E(list(x=>x.who?KN.gov:KN[C.kind(x.t)]||'Paved or unspecified road','')))+line('Surface',E(list(Facts.surface,'not recorded')))+line('Difficulty',!L.some(x=>reps.grade(x))?'Not rated':E(list(x=>GR[reps.grade(x)].toLowerCase(),''))+`<br><small class="dim">${own?'Estimated from map tags, with your own reports':'Estimated from map tags'}</small>`)+
      line('Time',E(glance.say(T))+'<br><small class="dim">Without stops. An estimate from the kind of trail and its difficulty.</small>','xm')+line('Water crossings',(wet?`${wet} mapped`:'None mapped')+'<br><small class="dim">Fords on the map. Many are missing from it.</small>')+(over?line('Bridges',over+' mapped'):'')+line('Season',wait,'xs')+line('Highest point','…','xt')+line('Lowest point','…','xb')+
      `</table><h3>Closest camping</h3><div id="xc"><p class="dim">Looking</p></div><h3>Closest fuel</h3><div id="xf"><p class="dim">Looking</p></div>${from(w)}<p class="dim">Worked out on your phone from map and terrain data. Nobody has driven it to check. Signs and gates on the ground override this page.</p><div class="row"><button class="btn a" data-d="to">Route here</button><button class="btn" data-d="save">${places.same(p,'',w)?'Saved ✓':'Save'}</button>${back?'<button class="btn" data-d="back">Back</button>':''}</div>`;
    let groups=[];b.onclick=e=>{const d=e.target.dataset.d,l=e.target.closest('[data-n]');if(d==='to'){if(S.mode!==mode&&S.mode!=='car'){S.mode=mode;saveS()}rec.id?rec.draw():src('track',[]);route.to(p)}if(d==='save')places.keep(p,name0,{way:w});if(d==='back')back();if(l){const[i,j]=l.dataset.n.split('_'),x=groups[i].l[j];map.easeTo({center:x.q,zoom:Math.max(13,map.getZoom())});place(x.p)}};
    facts.draw();fit(L.flatMap(x=>C.lineCoords(x.g)));
    /* Each of these fills in its own part of the page when it is ready, so one that fails leaves the rest. */
    const oops=(ids,h)=>e=>{if(on())for(const i of ids)put(i,h);throw e};
    if(mode==='hike')glance.hills(T,H.map(h=>h.c),1).then(t=>{const e=$('#xm');if(on()&&e)e.firstChild.textContent=glance.say(t)}).catch(()=>{});
    await Promise.allSettled([facts.hills(H,tot,w.who?!/^blm[45]_/.test(w.i)&&(!/^(Ontario Trail|BC recreation trail)/.test(w.who)||['truck','atv','moto'].some(m=>Rules.usable(w,m))):!/^(hike|bike)$/.test(C.kind(w.t)),on,put).catch(oops(['xu','xg','xt','xb'],'–')),
      facts.season(L,gs,who,on).then(r=>{if(!r||!on())return;put('xo',facts.badge(r,who));const v=r.when.slice(0,3).map((x,i)=>i?x.replace(/^./,c=>c.toLowerCase()):x),more=r.when.length-3;put('xs',E(v.length?`${v.join(', ')}${more>0?`, and ${more} more`:''} for ${acc.MO[who]}`+(v.length>1?'. It differs along the trail.':'')+(r.known<.97*r.tot?(v.length>1?' ':'. ')+'No dates for the rest.':''):L.some(x=>x.t.seasonal&&x.t.seasonal!=='no')?'Marked seasonal, with no dates':'No dates in the map data'))}).catch(oops(['xs'],'Not known')),
      facts.near(L,[{k:['camp','camp_wild'],n:3,max:1e5,w:'camping'},{k:['fuel'],n:2,max:2e5,w:'fuel'}],on).then(r=>{if(!r||!on())return;groups=r;r.forEach((g,i)=>put(i?'xf':'xc',(g.l.map((e,j)=>`<button class="li" data-n="${i}_${j}"><img alt="" width="30" height="30" src="${iconURL(e.p.k,1)}"><div>${E(e.p.t.name||KN[e.p.k]+(e.n>1?' × '+e.n:''))}<small>${e.p.t.name?KN[e.p.k]:'No name on the map'} · ${e.d<100?'on the trail':km(e.d)+' away in a straight line'}</small></div>›</button>`).join('')||`<p>No ${g.w} within ${km(g.max)} in your saved trails.</p>`)+(g.gap?'<p class="dim">There may be others outside your saved regions.</p>':'')+(i&&g.l.length?'<p class="dim">Check that it is open before you count on it.</p>':'')))}).catch(oops(['xc','xf'],'<p class="dim">Couldn\'t be worked out.</p>'))])},

  async hills(H,tot,road,on,put){for(const h of H)Object.assign(h,Geo.spread(h.c),{road});const r=await facts.heights(H,on);if(!r||!on())return;
    if(r.why){for(const i of['xu','xg','xt','xb'])put(i,'–');return put('xh',`<div class="warn">${r.why==='part'?'Hills are saved for only part of this trail':'No hills are saved for this trail'}, so its climb and steepest part can't be shown. Save Hills and contours for this area in the Offline tab while you have signal.</div>`)}
    const k=Facts.hills(H,r.px),s=k.st,m=H[0],deg=s?Math.round(s.deg):0,main=!s||s.h===0,all=m.len>=.97*tot,J=H.flatMap(h=>h.jumps);put('xu',hgt(k.up));put('xg',s?deg+'°':'–');put('xt',hgt(k.hi));put('xb',hgt(k.lo));
    if(!all)put('xv',`climb, longest ${km(m.len)}`);if(J.length)put('xw',`steepest part, leaving out ${J.length>1?J.length+' spots':'1 spot'}`);facts.odd=H.flatMap(h=>h.jumps.map(j=>h.p.slice(j[0],j[1]+1)));if(facts.odd.length)facts.draw();
    if(s&&deg){facts.red=H[s.h].p.slice(s.at,s.at+s.k+1);facts.draw()}
    put('xh',`<p>${k.loop?`Climb ${hgt(k.up)} and descent ${hgt(k.dn)} all the way around.`:`Climb ${hgt(k.up)} and descent ${hgt(k.dn)} from the ${k.from} end to the ${k.to} end.`}${all?'':` That is for its longest unbroken line, ${km(m.len)} of the ${km(tot)}.`}</p><canvas class="prof"></canvas><p class="dim">${s?deg?`The steepest part is ${deg}° (${Math.round(Math.abs(s.g)*100)}%), in red${main?'':' on the map, on a side branch'}. It is averaged over about ${imp()?Math.round(s.win/FT/50)*50+' ft':Math.round(s.win/10)*10+' m'}, so short ledges don't show.`:'Flat all the way.':'This trail is too short to work out a steepest part.'}${r.z<12?' The terrain used here is less detailed, so the real climb is likely higher.':''}</p>${J.length?`<div class="warn">In ${J.length>1?J.length+' places':'one place'} the terrain data jumps ${J.length>1?'up to ':''}${hgt(Math.max(...J.map(j=>j[2])))} and straight back, more steeply than anything shown above. It could be a real steep dip, or only a cliff beside the trail. It isn't counted in the climb or the steepest part, and is orange on the map.${J.length>1?' Look at them':' Look at it'} before you go.</div>`:''}`);
    const e=k.turn?m.e.slice().reverse():m.e,cv=$('#xh canvas');elev.draw(cv,e);const g=cv.getContext('2d'),W=cv.width/(e.length-1),band=(a,n,c)=>{look.now.solid&&(g.globalCompositeOperation='source-atop');g.fillStyle=look.now.solid?c.slice(0,7):c;g.fillRect((k.turn?e.length-1-a-n:a)*W,0,Math.max(3,n*W),cv.height)};for(const j of m.jumps)band(j[0],j[1]-j[0],'#ff9f1a66');if(s&&deg&&main)band(s.at,s.k,'#e23d3d66')}};
