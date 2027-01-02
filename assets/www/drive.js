/* Driving directions over ordinary roads, to an address or any place a road reaches. Worked out on the phone from the downloaded regions: no server is told where someone is or where they are going.
   The top half only works on data and is tested in Node. It asks for map squares as the search reaches them, so a long trip never reads a whole province. The bottom half is the screen.
   Trails keep the route builder in app.js, which weighs difficulty and closures instead of time. Loaded before app.js. */
'use strict';
const Drive=(()=>{
const C=typeof module!=='undefined'?require('./core.js'):Core,Q=C.Q,rad=Math.PI/180,key=(x,y)=>(x+18e6)*4e7+(y+9e6);
/* How fast each kind of road really goes, in km/h, on an open stretch. Crossings and turns cost seconds of their own, which is what makes towns slower. */
const SPEED={motorway:98,trunk:86,primary:74,secondary:66,tertiary:58,unclassified:50,residential:36,living_street:12,service:18,road:35,track:15},LINK={motorway:65,trunk:55,primary:45,secondary:42,tertiary:40},VMAX=113/3.6;
const RANK={motorway:5,trunk:5,primary:4,secondary:3,tertiary:2},base=t=>(t.highway||'').replace('_link',''),isLink=t=>/_link$/.test(t.highway||''),big=t=>/^(motorway|trunk)/.test(t.highway||''),ring=t=>t.junction==='roundabout'||t.junction==='circular';
const limit=t=>{const m=/^(\d+)( ?mph)?$/.exec(t.maxspeed||'');return m?+m[1]*(m[2]?1.609:1):0};
/* Region files made before January 2027 don't say which roads are tolled, so those go by the name. */
const toll=t=>t.toll==='yes'||t.toll!=='no'&&big(t)&&(/\btoll\b/i.test(t.name||'')||/\bETR\b/.test(t.ref||''));
const rough=t=>/^(unpaved|gravel|fine_gravel|dirt|earth|ground|grass|sand|mud|compacted|pebblestone|rock)/.test(t.surface||'')||!!t.tracktype;
/* Whether an ordinary car can take it. Rough tracks are left to the route builder. */
function can(t){if(!(base(t)in SPEED)||!C.can(t,'truck'))return false;if(t.highway==='track')return!/^grade[345]$/.test(t.tracktype||'')&&!t['4wd_only']&&!/horrible|impassable|very_bad/.test(t.smoothness||'');return t['4wd_only']!=='yes'&&!/horrible|impassable/.test(t.smoothness||'')}
const oneway=t=>/^(yes|1|true)$/.test(t.oneway||'')||ring(t)||t.highway==='motorway'&&t.oneway!=='no'?1:t.oneway==='-1'?-1:0;
const speed=t=>{const b=base(t),d=isLink(t)?LINK[b]:SPEED[b],l=limit(t);return(l&&b!=='service'&&b!=='track'?isLink(t)?Math.min(l,d):Math.min(l*(b==='motorway'?.99:.93),113):d)*(rough(t)?.8:1)/3.6};
/* Seconds count more on roads to keep away from, without changing the arrival time that is shown. */
const weight=(t,o)=>(o.tolls===false&&toll(t)?8:1)*(o.big===false&&big(t)?8:1)*(t.highway==='track'?5:rough(t)?o.dirt===false?6:1.3:1)*(t.seasonal&&t.seasonal!=='no'||t.winter_service==='no'?2:1)*(/^(destination)$/.test(t.access||t.motor_vehicle||t.vehicle||'')?3:1);

class Net{
  /* read(id): a square as the app stores it, or null. has(id): whether the phone has it. shut(way): reported closed by the person. */
  constructor({read,has,shut=()=>0,opt={},a,b,full,wide}){Object.assign(this,{read,has,shut,opt,a,b});this.full=full||C.hav(a,b)<6e4;this.long=!full&&!wide&&C.hav(a,b)>25e4;this.W=[];this.ids=new Set;this.base=[];this.wayOf=[];this.next=[];this.head=new Map;this.cells=new Map;this.gate=new Set;this.ban=new Map;this.edge=false;this.old=false;this.n=0}
  async cell(id){if(this.cells.has(id))return;if(!this.has(id)){this.cells.set(id,0);this.edge=true;return}this.cells.set(id,1);this.n++;const c=await this.read(id);if(!c)return;
    const[x0,y0,x1,y1]=C.cellBox(id),m=[(x0+x1)/2,(y0+y1)/2],far=this.full?0:Math.min(C.hav(m,this.a),C.hav(m,this.b)),least=far>(this.long?5e4:9e4)?3:far>(this.long?2e4:3e4)?2:0;
    for(const w of c.w)if(!this.ids.has(w.i)&&(RANK[base(w.t)]||1)>=least&&can(w.t)&&!this.shut(w))this.add(w);
    for(const p of c.p)if(p.k==='gate')this.gate.add(key(p.x,p.y));
    if(!c.r)this.old=true; // made before turn bans and tolls were kept
    for(const r of c.r||[]){const k=r[0]+'|'+key(r[1],r[2]),l=this.ban.get(k);if(!l)this.ban.set(k,[r]);else if(!l.some(q=>q[3]===r[3]&&q[4]===r[4]))l.push(r)}}
  add(w){const i=this.W.length,b=this.wayOf.length;this.ids.add(w.i);this.W.push({i:w.i,t:w.t,g:w.g,n:w.g.length/2,ow:oneway(w.t),v:speed(w.t),x:weight(w.t,this.opt)});this.base.push(b);
    for(let j=0;j<w.g.length;j+=2){const k=key(w.g[j],w.g[j+1]),h=this.head.get(k);this.next.push(h===undefined?-1:h);this.wayOf.push(i);this.head.set(k,b+j/2)}}
  pt(w,i){return[w.g[2*i]/Q,w.g[2*i+1]/Q]}
  cid(w,i){return Math.floor(w.g[2*i]*4/Q)+'_'+Math.floor(w.g[2*i+1]*4/Q)}
  async around(p,m){const y=m/111195,x=y/Math.cos(p[1]*rad);for(const id of C.cellsFor([p[0]-x,p[1]-y,p[0]+x,p[1]+y]))await this.cell(id)}
  /* Places on roads close to p. The street in an address wins over a closer one behind the house. */
  snap(p,{name='',max=1500,end=0}={}){const kx=Math.cos(p[1]*rad),m=111195,lim=max/m,o=[],want=plain(name);for(let wi=0;wi<this.W.length;wi++){const w=this.W[wi],g=w.g;let b=1/0,bi=0,bf=0;
      for(let i=1;i<w.n;i++){const ax=(g[2*i-2]/Q-p[0])*kx,ay=g[2*i-1]/Q-p[1],bx=(g[2*i]/Q-p[0])*kx,by=g[2*i+1]/Q-p[1];if(Math.min(ax,bx)>lim||Math.max(ax,bx)<-lim||Math.min(ay,by)>lim||Math.max(ay,by)<-lim)continue;
        const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy,f=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0,d=Math.hypot(ax+f*dx,ay+f*dy);if(d<b){b=d;bi=i;bf=f}}
      b*=m;if(b<=max){const q=[(g[2*bi-2]+bf*(g[2*bi]-g[2*bi-2]))/Q,(g[2*bi-1]+bf*(g[2*bi+1]-g[2*bi-1]))/Q];o.push({wi,i:bi,d:b,q,big:big(w.t)})}}
    if(!o.length)return o;let l=o;
    if(end){if(want){const s=o.filter(c=>c.d<400&&onStreet(want,this.W[c.wi].t.name)).sort((a,b)=>a.d-b.d);if(s.length)return s.filter(c=>c.d<s[0].d+20).slice(0,4)}const s=o.filter(c=>!c.big);if(s.length)l=s} // nobody is dropped off on a highway if another road is there
    l.sort((a,b)=>a.d-b.d);const on=[];for(const c of l){if(on.length>7||on.length&&c.d>on[0].d+30)break;if(!this.island(c.wi))on.push(c)}if(on.length)l=on;return l.filter(c=>c.d<=l[0].d+(end?12:30)).slice(0,6)}
  /* A few metres of road that lead nowhere else, such as a lane in a car park whose way out isn't in the data. Nothing starts or ends there if a real road is near. */
  island(wi){const seen=new Set([wi]),l=[wi];for(const i of l){const w=this.W[i];if(RANK[base(w.t)]||l.length>60)return false;for(let j=0;j<w.n;j++){if(!this.cells.get(this.cid(w,j)))return false;for(let u=this.head.get(key(w.g[2*j],w.g[2*j+1]));u>=0;u=this.next[u]){const x=this.wayOf[u];if(!seen.has(x)){seen.add(x);l.push(x)}}}}return true}
  /* Ways out of a junction: [vertex, direction, angle from straight on]. */
  outs(v,dir){const wi=this.wayOf[v],w=this.W[wi],i=v-this.base[wi],o=[],k=key(w.g[2*i],w.g[2*i+1]),inn=this.bear(w,dir?i-1:i+1,i);for(let u=this.head.get(k);u>=0;u=this.next[u]){const xi=this.wayOf[u],x=this.W[xi],j=u-this.base[xi];
      for(const d of[1,0]){if(d?x.ow===-1||j===x.n-1:x.ow===1||j===0)continue;if(u===v&&d!==dir)continue;const t=turn(inn,this.bear(x,j,d?j+1:j-1));if(Math.abs(t)>172&&x.t.name===w.t.name)continue;o.push([u,d,t])}}return o}
  bear(w,i,j){return C.bearing(this.pt(w,i),this.pt(w,j))}
  banned(v,u){const a=this.W[this.wayOf[v]],b=this.W[this.wayOf[u]],i=v-this.base[this.wayOf[v]],l=this.ban.get(a.i+'|'+key(a.g[2*i],a.g[2*i+1]));return!!l&&l.some(r=>r[4]?r[3]!==b.i:r[3]===b.i)}}
const turn=(a,b)=>((b-a+540)%360)-180;
/* Street names as plain words, with the short forms governments write spelled out. */
const SHORT={st:'street',ave:'avenue',av:'avenue',rd:'road',dr:'drive',blvd:'boulevard',ln:'lane',ct:'court',cres:'crescent',cr:'crescent',pl:'place',hwy:'highway',pkwy:'parkway',ter:'terrace',cir:'circle',trl:'trail',n:'north',s:'south',e:'east',w:'west'};
const plain=s=>C.fold(String(s||'')).replace(/['’.]/g,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(w=>SHORT[w]||w).join(' '),onStreet=(want,n)=>{n=plain(n);return n.includes(' ')&&(' '+want+' ').includes(' '+n+' ')};
class Heap{constructor(){this.k=[];this.v=[]}get size(){return this.k.length}push(k,v){const K=this.k,V=this.v;let i=K.length;K.push(k);V.push(v);while(i){const p=(i-1)>>1;if(K[p]<=k)break;K[i]=K[p];V[i]=V[p];i=p}K[i]=k;V[i]=v}
  pop(){const K=this.k,V=this.v,top=V[0],k=K.pop(),v=V.pop(),n=K.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&K[c+1]<K[c])c++;if(k<=K[c])break;K[i]=K[c];V[i]=V[c];i=c}K[i]=k;V[i]=v}return top}}

/* The quickest way from a to b. o.name: the address, to end on its street. o.head: which way the car is pointing, so a new route doesn't start with a U-turn. o.left: people drive on the left here.
   Gives {c, tm (seconds at each point), len, time, steps, ...} or {why}: 'start' or 'end' when no road there is saved, 'far' when it gives up, 'none'. */
async function find(a,b,o){const net=new Net({...o,a,b}),pause=o.pause||(()=>null),stop=o.stop||(()=>0);await net.around(a,1500);await net.around(b,1500);
  const S=net.snap(a),T=net.snap(b,{name:o.name,end:1});if(!S.length)return{why:'start',edge:net.edge};if(!T.length)return{why:'end',edge:net.edge};
  const goals=new Map;T.forEach((t,n)=>{const l=goals.get(t.wi);l?l.push(n):goals.set(t.wi,[n])});
  const dist=new Map,time=new Map,prev=new Map,h=new Heap,done=new Set,H=(k=>p=>C.hav(p,b)/VMAX*k)(net.long?1.25:1), /* On a long trip it leans towards the destination, which reads far fewer squares and costs a few minutes at most. */left=o.left?1:-1;
  const relax=(s,c,t,p,at)=>{if(c<(dist.has(s)?dist.get(s):1/0)){dist.set(s,c);time.set(s,t);prev.set(s,p);h.push(c+H(at),s)}};
  /* Follows a road from a vertex, or from the start partway along it, to the next junction. Goals are negative numbers. */
  const walk=(wi,j,d,c0,t0,p,from)=>{const w=net.W[wi],G=goals.get(wi),B=net.base[wi],st=d?1:-1;let at=from||net.pt(w,j),s=0;if(from)j=d?j-1:j;
    for(;;){const k=j+st;if(k<0||k>=w.n)return;const q=net.pt(w,k);if(G)for(const n of G){const g=T[n];if((d?g.i===k:g.i===j)&&!(from&&s===0&&C.hav(q,g.q)>C.hav(q,at)+.01)){const l=s+C.hav(at,g.q);relax(-1-n,c0+l/w.v*w.x+g.d*.7,t0+l/w.v,p,g.q)}}
      s+=C.hav(at,q);at=q;j=k;const K=key(w.g[2*j],w.g[2*j+1]);if(net.gate.has(K))return;if(j===0&&d===0||j===w.n-1&&d===1||net.head.get(K)!==B+j||net.next[B+j]>=0||!net.cells.has(net.cid(w,j))){relax((B+j)*2+d,c0+s/w.v*w.x,t0+s/w.v,p,q);return}}};
  S.forEach((s,n)=>{const w=net.W[s.wi];for(const d of[1,0]){if(d?w.ow===-1:w.ow===1)continue;const wrong=o.head!=null&&Math.abs(turn(o.head,net.bear(w,d?s.i-1:s.i,d?s.i:s.i-1)))>110?120:0;walk(s.wi,s.i,d,s.d*.7+wrong,0,[null,n,d],s.q)}});
  let end=null,pops=0;while(h.size){const s=h.pop();if(done.has(s))continue;done.add(s);if(s<0){end=s;break}
    if(!(++pops&1023)){if(stop())return{why:'stop'};await pause()}
    const v=s>>1,d=s&1,wi=net.wayOf[v],w=net.W[wi],i=v-net.base[wi],id=net.cid(w,i);if(!net.cells.has(id)){if(net.n>=(o.max||240))return{why:'far'};if(o.seen)o.seen(net.n,net.pt(w,i));await net.cell(id);if(stop())return{why:'stop'}}
    const c=dist.get(s),t=time.get(s),O=net.outs(v,d),many=O.length>1;for(const[u,e,ang]of O){if(net.ban.size&&net.banned(v,u))continue;const xi=net.wayOf[u],x=net.W[xi],m=Math.abs(ang);
      let k=0;if(many||m>45){const slow=!(big(w.t)&&big(x.t)),across=ang*left>0;k=!slow||ring(w.t)||ring(x.t)?0:m<45?(RANK[base(x.t)]>RANK[base(w.t)]?7:RANK[base(x.t)]>=2?4:2):across?7:14;if(slow&&m>45&&(RANK[base(x.t)]||1)>=3&&(RANK[base(w.t)]||1)<3)k+=across?3:8;if(m>150)k+=30}
      walk(xi,u-net.base[xi],e,c+k,t+k,[s,u,e])}}
  if(end==null)return net.full?{why:'none',edge:net.edge}:find(a,b,{...o,...(net.long?{wide:true}:{full:true})}); // again with smaller roads in

  /* ---- the way back, as pieces from junction to junction ---- */
  const L=[];for(let s=end;s!=null;){const p=prev.get(s),start=p[0]==null,wi=start?S[p[1]].wi:net.wayOf[p[1]],w=net.W[wi],B=net.base[wi],d=p[2],c=[];let i=start?(d?S[p[1]].i:S[p[1]].i-1):p[1]-B;const g=s<0?T[-1-s]:null,last=g?(d?g.i-1:g.i):(s>>1)-B;
    if(start)c.push(S[p[1]].q);for(;d?i<=last:i>=last;i+=d?1:-1)c.push(net.pt(w,i));if(g)c.push(g.q);
    L.push({w:w.t,i:w.i,c,len:C.length(c),t:time.get(s)-(start?0:time.get(p[0])),v:w.v,outs:start?[]:net.outs(p[0]>>1,p[0]&1).filter(o=>!(o[0]===p[1]&&o[1]===d)&&!(net.ban.size&&net.banned(p[0]>>1,o[0]))).map(o=>({a:o[2],t:net.W[net.wayOf[o[0]]].t}))});s=p[0]}
  L.reverse();const c=[],tm=[];let t=0;for(const l of L){const extra=Math.max(0,l.t-l.len/l.v);t+=extra;let s=0;l.c.forEach((p,i)=>{if(i)s+=C.hav(l.c[i-1],p);const q=c[c.length-1];if(!q||q[0]!==p[0]||q[1]!==p[1]){c.push(p);tm.push(Math.round((t+s/l.v)*10)/10)}});t+=l.len/l.v}
  if(c.length<2){c.push(T[-1-end].q);tm.push(0);if(c.length<2)c.push(T[-1-end].q),tm.push(0)}
  const sum=f=>L.reduce((n,l)=>n+(f(l.w)?l.len:0),0),len=sum(()=>1),by=new Map;for(const l of L){const n=called(l.w);if(n&&!isLink(l.w))by.set(n,(by.get(n)||0)+l.len*(1+(RANK[base(l.w)]||1)/2))}
  return{c,tm,len,time:t,steps:steps(L,c,b),gap:T[-1-end].d,off:S.length?C.hav(a,c[0]):0,toll:sum(toll),dirt:sum(rough),hwy:sum(x=>big(x)),via:[...by].sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]),cells:net.n,edge:net.edge,old:net.old,pops}}

/* ---- saying it ---- */
const refOf=t=>{const r=String(t.ref||'').split(';')[0].trim();return/^\d+[A-Z]?$/.test(r)?(big(t)||base(t)==='primary'?'Highway ':'Road ')+r:r};
const called=t=>big(t)?refOf(t)||t.name||'':t.name||refOf(t);
const same=(a,b)=>{const x=called(a),y=called(b);return x?x===y||!!a.name&&a.name===b.name:!y};
const nth=n=>n+(n%10===1&&n!==11?'st':n%10===2&&n!==12?'nd':n%10===3&&n!==13?'rd':'th');
/* Turns to announce: {d, say, road, ic}. ic is the arrow: direction l/r/s and kind. */
function steps(L,c,to){const cum=C.cumul(c),tot=cum[cum.length-1],o=[],at=d=>{d=Math.max(0,Math.min(tot,d));let i=1;while(i<cum.length-1&&cum[i]<d)i++;const f=(d-cum[i-1])/((cum[i]-cum[i-1])||1);return[c[i-1][0]+(c[i][0]-c[i-1][0])*f,c[i-1][1]+(c[i][1]-c[i-1][1])*f]};
  const ang=(d,e=d,r=22)=>turn(C.bearing(at(d-r),at(d-1)),C.bearing(at(e+1),at(e+r))),D=[0];for(const l of L)D.push(D[D.length-1]+l.len);
  const put=(d,say,road,ic,x={})=>o.push({d,p:at(d),say,road,ic,t:0,...x}),next=i=>{for(let j=i;j<L.length;j++)if(!isLink(L[j].w))return L[j].w;return{}},onto=(n,w='onto')=>n?` ${w} ${n}`:'';
  const dest=i=>{const t=L[i].w,s=String(t.destination||'').split(';')[0].trim(),n=called(next(i));return s&&n&&s!==n?n+' toward '+s:s||n};
  const word=(t,n)=>{const m=Math.abs(t),s=t<0?'left':'right',q=t<0?'l':'r';return m>160?['Make a U-turn','u']:m>110?['Turn sharply '+s,'sh'+q]:m>45?['Turn '+s,q]:['Bear '+s,'sl'+q]};
  let hold=-1;for(let i=1;i<L.length;i++){if(i<=hold)continue;const A=L[i-1],B=L[i],a=A.w,b=B.w,d=D[i],t=ang(d),m=Math.abs(t),n=called(b),near=B.outs.filter(x=>Math.abs(x.a)<65);
    if(ring(b)&&!ring(a)){let j=i,ex=1;while(j<L.length&&ring(L[j].w)){if(j>i)ex+=L[j].outs.some(x=>!ring(x.t))?1:0;j++}if(j>=L.length)continue;const s=ang(d,D[j],18),r=called(L[j].w);put(d,`At the roundabout, take the ${nth(ex)} exit${onto(r)}`,r,'ra',{t:s,ex});hold=j;continue}
    if(isLink(b)&&!isLink(a)){let j=i;while(j<L.length&&isLink(L[j].w))j++;const e=L[j],len=D[j]-d; /* A short slip lane beside a corner is just the turn itself. */
      if(e&&!big(a)&&!big(e.w)&&len<250){const s=ang(d,D[j]),r=called(e.w);if(Math.abs(s)>25||!same(a,e.w)){const[v,ic]=word(s);put(d,Math.abs(s)>25?v+onto(r):'Continue'+onto(r),r,Math.abs(s)>25?ic:'s',{t:s})}hold=j;continue}
      const g=B.outs.filter(x=>!isLink(x.t)).map(x=>x.a),sd=m>45?t:t-(g.length?g.reduce((p,x)=>Math.abs(x)<Math.abs(p)?x:p):0),s=sd<0?'left':'right',q=dest(i);if(big(a))put(d,`Take the exit${s==='left'?' on the left':''}${onto(q,'to')}`,q,s==='left'?'exl':'exr',{t:sd});else put(d,`${m>45?'Turn '+s+' onto':'Take'} the ramp${m>45?'':' on the '+s}${onto(q,'to')}`,q,m>45?s[0]:s==='left'?'exl':'exr',{t:sd});continue}
    if(isLink(a)&&isLink(b)){if(near.length&&m<65){const s=t<near.reduce((p,x)=>Math.abs(x.a-t)<Math.abs(p-t)?x.a:p,1/0)?'left':'right',q=dest(i);put(d,`Keep ${s}${onto(q,'to')}`,q,s==='left'?'kl':'kr',{t})}else if(m>45&&B.outs.length){const[v,ic]=word(t);put(d,v,'',ic,{t})}continue}
    if(isLink(a)&&big(b)){put(d,'Merge'+onto(n),n,t<0?'mr':'ml',{t});continue}
    if(big(a)&&big(b)){const f=near.filter(x=>big(x.t)&&!isLink(x.t));if(f.length){const s=t<f[0].a?'left':'right';put(d,`Keep ${s}${onto(n)}`,n,s==='left'?'kl':'kr',{t})}continue}
    if(same(a,b)){if(n&&m>50&&B.outs.length)put(d,word(t)[0]+' to stay on '+n,n,word(t)[1],{t});else if(!n&&m>50&&B.outs.length)put(d,word(t)[0],'',word(t)[1],{t});else if(m>28&&near.some(x=>Math.abs(x.a)<m-12))put(d,word(t)[0]+(n?' to stay on '+n:''),n,word(t)[1],{t});continue}
    if(m>28){const[v,ic]=word(t);put(d,v+onto(n),n,ic,{t,one:oneway(b)&&!!B.len,bl:B.len})}else if(n&&!(i+1<L.length&&B.len<40&&!same(b,L[i+1].w)))put(d,'Continue'+onto(n),n,'s',{t,soft:1})}
  /* Crossing to the far side of a divided road gives two turns a few metres apart. They are one. */
  for(let i=1;i<o.length;i++){const x=o[i-1],y=o[i],g=y.d-x.d;if(g<45&&x.one&&/^(sl|sh)?[lr]$/.test(x.ic)&&/^(sl|sh)?[lr]$/.test(y.ic)&&x.t*y.t>0){const s=ang(x.d,y.d),[v,ic]=word(s);o.splice(i-1,2,{...x,d:x.d,say:v+onto(y.road),road:y.road,ic,t:s,one:y.one});i--}}
  for(let i=o.length-1;i>0;i--)if(o[i-1].soft&&o[i].d-o[i-1].d<150)o.splice(i-1,1);
  const q=c[c.length-1],off=C.hav(q,to),s=off>6&&tot>5?turn(C.bearing(at(tot-15),q),C.bearing(q,to)):0,sd=s&&Math.abs(s)>25&&Math.abs(s)<155?s<0?'left':'right':'';put(tot,sd?`Your destination is on the ${sd}`:'You have arrived','',sd?sd==='left'?'el':'er':'end',{end:1});
  return o.map(({one,bl,soft,...x})=>({...x,d:Math.round(x.d)}))}
const D={find,can,speed,steps,Net,toll,rough,called,turn};if(typeof module!=='undefined')module.exports=D;return D})();

if(typeof module==='undefined')window.drive=(()=>{
const ARROW={l:'M17 21V12a3 3 0 00-3-3H5M9 4L4 9l5 5',r:'M7 21V12a3 3 0 013-3h9M15 4l5 5-5 5',sll:'M16 21v-7L7 5M7 12V5h7',slr:'M8 21v-7l9-9M17 12V5h-7',shl:'M17 21V5L7 15M7 8v7h7',shr:'M7 21V5l10 10M17 8v7h-7',s:'M12 21V4M6 10l6-6 6 6',u:'M17 21V9a5 5 0 00-10 0v8M3 13l4 4 4-4',kl:'M14 21v-6L8 5M8 11V5h6M14 15l4-5',kr:'M10 21v-6l6-10M16 11V5h-6M10 15l-4-5',exl:'M15 21V4M15 15L7 8M7 13V8h5',exr:'M9 21V4M9 15l8-7M17 13V8h-5',ml:'M12 21V4M7 9l5-5 5 5M5 20l7-7',mr:'M12 21V4M7 9l5-5 5 5M19 20l-7-7',ra:'M12 21v-5M12 16a5 5 0 115-5M14 8l3 3 3-3',end:'M12 21s7-6.500 7-12a7 7 0 10-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z'};ARROW.el=ARROW.er=ARROW.end;
const pic=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARROW[k]||ARROW.s}"/></svg>`;
const mins=s=>{const m=Math.max(1,Math.round(s/60));return m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'')},clock=s=>new Date(Date.now()+s*1e3).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
/* A distance the way it is said out loud. */
const aloud=m=>{const f=(n,w)=>n+' '+w+(n==1?'':'s');if(imp()){const mi=m/MI;return mi<.19?f(Math.max(50,Math.round(m/FT/50)*50),'foot').replace('foots','feet'):mi<.3?'a quarter mile':mi<.6?'half a mile':f(mi<9.5?+mi.toFixed(1):Math.round(mi),'mile')}return m<975?f(Math.max(50,Math.round(m/50)*50),'metre'):f(m<9500?+(m/1e3).toFixed(1):Math.round(m/1e3),'kilometre')};
/* Countries this app has regions for where people drive on the left. */
const lefty=p=>p[0]>110&&p[1]<-9;
const way=()=>({tolls:S.dtoll===true,big:S.dhwy!==false,dirt:S.ddirt!==false});
const d={ARROW,lefty,aloud,held:0,sure:0,more:false,car:false,r:null,dest:null,x:null,m:null,run:0,busy:false,
  /* Whether "Route here" means driving there: an address or business always, other places when an ordinary road is at least as close as the nearest trail for vehicles. Trails keep the route builder. */
  async road(p,x={}){if(x.trail)return false;if(x.spot)return true;const y=900/111195,k=y/Math.cos(p[1]*Math.PI/180),ids=C.cellsFor([p[0]-k,p[1]-y,p[0]+k,p[1]+y]).filter(i=>cells.have.has(i));if(!ids.length)return!!x.found;let r=1/0,t=1/0;
    for(const id of ids){const c=await cells.load(id);if(c)for(const w of c.w){const h=w.t.highway,tr=h==='track'||C.kind(w.t)==='atv'||C.kind(w.t)==='track';if(!tr&&!Drive.can(w.t))continue;const g=w.g;if(Math.abs(g[0]/Q-p[0])>.3||Math.abs(g[1]/Q-p[1])>.3)continue;const n=C.nearest(g,p).d;if(tr){if(n<t)t=n}else if(n<r)r=n}}
    return r<=900&&(r<=60||r<=t)},
  find(a,b,o={}){const me=++d.run,t0=performance.now();let last=t0;return Drive.find(a,b,{read:id=>cells.mem.has(id)?cells.mem.get(id):cells.read(id),has:id=>cells.have.has(id),shut:reps.shut,opt:way(),left:lefty(a),stop:()=>me!==d.run,pause:async()=>{if(performance.now()-last>40){await sleep(0);last=performance.now()}},...o})},

  /* ---- before setting off ---- */
  async to(p,x={}){route.clear();d.dest=p;d.x={n:x.n||pos(p),street:x.street||x.n||''};d.r=null;await d.plan()},
  async plan(){clearTimeout(d.tm);const p=d.dest,from=here.at(),n=d.x.n;d.mark();
    if(!from){d.sheet(`<p>Waiting for your location to work out the way.</p><button class="btn" id="dh">Set my location by hand</button>`);$('#dh').onclick=here.show;const t=()=>{if(sheet.id!=='drive'||d.dest!==p)return;if(here.at())return d.plan();d.tm=setTimeout(t,1000)};d.tm=setTimeout(t,1000);return}
    d.sheet('<p id="dw">Finding the way</p>');let r;try{r=await d.find(from,p,{name:d.x.street,seen:n=>{const e=$('#dw');if(e&&n>8)e.textContent=`Finding the way. Map squares read: ${n}`}})}catch(e){r={why:'bad'}}
    if(r.why==='stop'||sheet.id!=='drive'||d.dest!==p)return;d.r=r.why?null:r;if(r.why)return d.fail(r);d.show(true)},
  fail(r){const gone=r.why==='end'||r.why==='start'||r.edge;d.sheet(`<div class="warn">${r.why==='end'?r.edge?'The roads around this place aren\'t on this phone.':'No road a car can take is mapped near this place.':r.why==='start'?r.edge?'The roads around your start aren\'t on this phone.':'No road a car can take is mapped near your start.':r.why==='far'?'This trip is too long to work out on the phone. Pick a place on the way first.':r.why==='bad'?'The roads here couldn\'t be read. Try again.':'No way there by road was found.'+(r.edge?' It may cross a place that isn\'t on this phone.':' It may need a ferry, which this map doesn\'t have.')}</div>`+(gone?'<p class="dim">Directions are worked out on your phone from your trail regions, so they work with no signal and nobody is told where you\'re going.</p><button class="btn a" id="dg">Choose a region to download</button>':'<button class="btn" id="da">Try again</button>'));if($('#dg'))$('#dg').onclick=()=>regions.show();if($('#da'))$('#da').onclick=()=>d.plan()},
  sheet(h){const b=open('drive',d.x.n,h);if(nav.on&&nav.o.drive)$('#cross').hidden=true;return b},
  line:c=>({...line(c),properties:{car:1}}),
  mark(){if(d.m)d.m.remove();d.m=null;const p=nav.on&&nav.o.drive?nav.o.to:d.dest;if(p&&map)d.m=new maplibregl.Marker({element:el('<div role="img" aria-label="Destination"><div class="goal"></div></div>'),anchor:'bottom'}).setLngLat(p).addTo(map)},
  /* Called when another screen opens or this one closes. */
  hide(){if(!d.dest)return;d.dest=null;d.run++;clearTimeout(d.tm);if(!(nav.on&&nav.o.drive)){if(d.m)d.m.remove();d.m=null}route.draw()},
  show(fit){const r=d.r,at=here.v?`<p class="dim">From ${E(here.name())}, the location you set</p>`:'';src('route',[d.line(r.c)]);
    const b=d.sheet(`<div class="eta"><b>${mins(r.time)}</b><span>${km(r.len)} · arrive about ${clock(r.time)}</span></div>${at}<p>${r.via.length?'By '+E(r.via.join(' and ')):''}</p>${r.off>150?`<div class="warn">The nearest road is ${km(r.off)} from your start.</div>`:''}${r.gap>60?`<div class="warn">The road ends ${km(r.gap)} from this place.</div>`:''}${r.toll>50?`<div class="warn">${km(r.toll)} is on a toll road.</div>`:''}${r.dirt>300?`<p class="dim">${km(r.dirt)} is unpaved</p>`:''}<div id="dv"></div><div id="hz"></div><button class="btn a" id="dgo">Start</button><button class="btn" id="dl">See every turn</button><h3>Ways to go</h3>${tog('dtoll','Use toll roads',S.dtoll===true)}${tog('dhwy','Use highways',S.dhwy!==false)}${tog('ddirt','Use unpaved roads',S.ddirt!==false)}<p class="dim">Worked out on your phone. Traffic, roadwork and closures that came up lately aren't known, and many water crossings aren't mapped.${r.old?' This region file is older than the toll and no-turn markings, so update it under Offline when it offers that.':''} Signs on the road always win.</p>`);
    if(fit)map.fitBounds(r.c.reduce((b,q)=>b.extend(q),new maplibregl.LngLatBounds(r.c[0],r.c[0])).extend(d.dest),{padding:{top:grow(90),...side(),bottom:tall()+30},maxZoom:16});haz.show(r.c);
    const who=S.mode==='car'?'car':'truck';acc.vet(r.c,who).then(v=>{const e=$('#dv');if(e&&d.r===r)e.innerHTML=acc.vetted(v,who)});
    $('#dgo').onclick=()=>nav.start(r.c,r.steps,d.x.n,{drive:1,mode:who,to:d.dest,street:d.x.street,tm:r.tm,dirt:r.dirt});$('#dl').onclick=()=>d.list(r.c,r.steps,()=>d.show());
    b.onchange=e=>{const k=e.target.dataset.k;if(!k)return;S[k]=e.target.checked;saveS();d.plan()}},
  list(c,L,back,from=0){const to=d.dest,b=d.sheet('<button class="btn" id="dk">Back</button>'+L.map((s,i)=>s.d<from?'':`<button class="li turn" data-i="${i}">${pic(s.ic)}<div>${E(s.say)}<small>${i&&!from?'After '+km(s.d-L[i-1].d):'In '+km(s.d-from)}</small></div></button>`).join(''));$('#dk').onclick=back;
    b.onclick=e=>{const x=e.target.closest('[data-i]');if(!x)return;me.follow('');map.easeTo({center:L[x.dataset.i].p,zoom:16,pitch:0,bearing:0,padding:{top:grow(60),left:0,right:0,bottom:tall()}})}},

  /* ---- on the road ---- */
  /* Trail routes use the same screen. `car` is for what only ordinary roads have: the tilted camera and the destination pin. */
  begin(){const was=d.car;d.car=!!nav.o.drive;d.more=false;d.calm();d.face();d.dest=d.car?nav.o.to:null;d.snap=null;d.slow=0;if(d.car||was)d.mark();if(was&&!d.car)d.flat();$('#dbar').hidden=false;$('#nav').className='drive';$('#nav').innerHTML=d.top('','Waiting for GPS','');d.bar(0);d.look()},
  look(){$('#dre').hidden=true;me.follow(d.car||S.dir==='head'?'head':'on')},
  flat(){map.easeTo({pitch:S.d3?60:0,bearing:0,padding:{top:0,bottom:0,left:0,right:0}})},
  /* Driving view hides everything but the turn, the speed, SOS and the bar. More brings the rest back until it is tapped again. */
  cls:()=>nav.on?' driving'+(d.more?' more':''):'',
  face(){document.body.classList.toggle('driving',nav.on);document.body.classList.toggle('more',nav.on&&d.more);const b=$('#dmore');if(b){b.lastChild.textContent=d.more?'Less':'More';b.setAttribute('aria-expanded',d.more)}},
  top:(ic,t,s)=>`<div class="dt">${ic?pic(ic):''}<div><b>${E(t)}</b>${s?`<span>${E(s)}</span>`:''}</div></div>`,
  /* Off the route: an arrow to the nearest part of the line, which turns with the map, and a button that shows both. */
  lost(a,t,s){const q=d.spot(a.at).p;d.near=q;d.lead=C.bearing(me.p,q);return`<div class="dt"><svg class="aim" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${d.turn()}deg)"><path d="${ARROW.s}"/></svg><div><b>${E(t)}</b><span>${E(`${km(a.d)} ${['north','north-east','east','south-east','south','south-west','west','north-west'][Math.round(d.lead/45)%8]} of you. ${s}`)}</span></div></div><div class="nv"><button id="nb" type="button">Show the way back</button></div>`},
  turn:()=>Math.round(d.lead-map.getBearing()),
  both(){if(!me.p||!d.near)return;if(sheet.id)close();me.follow('');$('#dre').hidden=false;const p=me.p.slice(0,2);map.setPadding({top:0,bottom:0,left:0,right:0});map.fitBounds(new maplibregl.LngLatBounds(p,p).extend(d.near),{padding:{top:Math.min(innerHeight*.5,$('#nav').getBoundingClientRect().bottom+grow(30)),...side(),bottom:grow(60)},maxZoom:17,bearing:0,pitch:0})},
  /* Trail turns, and routes saved before, only have words. */
  icon(t){if(t.ic)return t.ic;if(/u-turn/i.test(t.say))return'u';const m=/\b(sharp|bear|turn) (left|right)/i.exec(t.say);return m?({sharp:'sh',bear:'sl'}[m[1].toLowerCase()]||'')+m[2][0].toLowerCase():'s'},
  /* Themes with `ahead` list that many of the turns after the next one, with how far each still is from here. */
  rows:(i,at)=>nav.tn.slice(i+1,i+1+look.now.ahead).map(t=>`<div class="ahd"><b>${km(t.d-at)}</b>${pic(d.icon(t))}<span>${E(t.end?nav.n||t.say:t.say)}</span></div>`).join(''),
  then:(nx,th,g)=>th&&th.d-nx.d<250&&g<900?`<div class="then">Then ${pic(d.icon(th))}</div>`:'',
  /* Writing the banner anew while a finger is on one of its buttons would lose the tap. */
  put(h,v,at){if(Date.now()-d.held>1200)d.held=0;if(!d.held){$('#nav').className='drive'+(nav.off?' off':'');$('#nav').innerHTML=h+v}d.bar(at)},
  /* Ending takes two taps, a moment apart, so that a bump in the road or a sleeve can't do it. */
  calm(){clearTimeout(d.st);d.sure=0;const b=$('#dx');if(b){b.textContent='End';b.classList.remove('sure')}},
  quit(){const n=Date.now();if(!nav.said.end){if(!d.sure){d.sure=n;$('#dx').textContent='Tap again';$('#dx').classList.add('sure');d.st=setTimeout(d.calm,4000);return}if(n-d.sure<350)return}if(sheet.id)close();nav.stop()},
  end(){d.more=false;d.calm();d.face();$('#dbar').hidden=true;$('#dre').hidden=true;if(!d.car)return;d.car=false;d.run++;d.snap=null;d.dest=null;if(d.m)d.m.remove();d.m=null;me.follow('');d.flat()},
  /* What is left from here: m metres, t seconds, or 0 where the route has no times. */
  rest(at){const T=nav.o.tm,c=nav.cum;let i=1;while(i<c.length-1&&c[i]<at)i++;const f=Math.max(0,Math.min(1,(at-c[i-1])/((c[i]-c[i-1])||1)));return{m:c[c.length-1]-at,t:T&&T.length===c.length?T[T.length-1]-(T[i-1]+(T[i]-T[i-1])*f):0}},
  bar(at){const{m,t}=d.rest(at);
    if(!$('#dx')){$('#dbar').innerHTML=`<button id="dx">End</button><button id="de" aria-label="See every turn"><b></b><span></span></button><button id="dm"></button><button id="dmore"><svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg><span></span></button>`;$('#dx').onclick=d.quit;$('#dmore').onclick=()=>{d.more=!d.more;if(!d.more&&sheet.id)close();d.face()};d.face();
      /* A track has no turns to list, so the whole line is shown instead. */
      $('#de').onclick=()=>{if(sheet.id==='drive')return sheet.again();if(!nav.tn.length){if(sheet.id)close();me.follow('');$('#dre').hidden=false;return fit(nav.c)}d.dest=d.car?nav.o.to:null;d.x={n:nav.n,street:nav.o.street};d.list(nav.c,nav.tn.map(t=>({...t,ic:d.icon(t),p:t.p||d.spot(t.d).p})),close,nav.last||0)};$('#dm').onclick=()=>{S.voice=!S.voice;saveS();d.mute();toast(S.voice?'Voice on':'Voice off');if(S.voice)N.say('Voice on')};d.mute()}
    if(nav.said.end){$('#de b').textContent='Arrived';$('#de span').textContent='';return}$('#de b').textContent=t?mins(t):km(m);$('#de span').textContent=t?`${km(m)} · ${clock(t)}`:'left'},
  mute(){const b=$('#dm');b.setAttribute('aria-label',S.voice?'Turn voice off':'Turn voice on');b.innerHTML=`<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z${S.voice?'M16 9a4 4 0 010 6M18.500 6.500a8 8 0 010 11':'M17 9.500l5 5M22 9.500l-5 5'}"/></svg>`;b.classList.toggle('off',!S.voice)},
  /* Every GPS fix while driving. */
  at(){if(!me.p||me.old)return;const a=C.along(nav.c,nav.cum,me.p,nav.off?null:nav.last),tot=nav.cum[nav.cum.length-1],lim=35+Math.min(me.acc||0,40);
    /* Having arrived, or parked beside the place just off the road, is not being off the route. */const there=nav.said.end||a.d>lim&&(me.spd||0)<5&&nav.o.to&&C.hav(me.p,nav.o.to)<40;
    if(there)nav.bad=0;else if(a.d>lim){nav.bad++;if(nav.bad>=3&&!nav.off){nav.off=true;nav.msg='';nav.buzz()}}else{nav.bad=0;nav.off=false;nav.last=a.at}
    d.snap=a.d<25?{...d.spot(a.at),at:a.at}:null;const at=nav.off?nav.last||0:a.at,i=nav.tn.findIndex(t=>t.d>at+4||t.end),nx=nav.tn[i],end=there||!nav.off&&tot-at<30;let h;
    if(nav.said.end||end){h=d.top('end','You\'ve arrived',nav.n);if(!nav.said.end){const w=there?'':nx.say;nav.said.end=1;nav.say('You have arrived'+(/on the/.test(w)?'. '+w:''))}nav.off=false}
    else if(nav.off)h=nav.msg?d.lost(a,'Off the route',nav.msg):d.top('u','Finding a new way',km(a.d)+' off the route');
    else{const g=nx.d-at,th=nav.tn[i+1];h=d.top(nx.ic,km(g),nx.end&&!nx.road?nav.n:nx.road&&!nx.ex?nx.road:nx.say)+(look.now.ahead?d.rows(i,at):'')+d.then(nx,th,g);d.tell(nx,i,g,th)}
    d.put(h,nav.off||nav.said.end?'':acc.line(at)+calls.line(at)+haz.line(at),at);if(nav.off)d.again()},
  spot(at){const u=nav.cum;let i=1;while(i<u.length-1&&u[i]<at)i++;const f=(at-u[i-1])/((u[i]-u[i-1])||1),p=nav.c[i-1],q=nav.c[i];return{p:[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f],h:C.bearing(p,q)}},
  /* Early, closer, then right before it. Faster roads get more warning. Passing several at once says only the last. */
  tell(nx,i,g,th){const v=Math.max(me.spd||0,8),far=v>21?[2200,900,Math.max(150,v*8)]:[600,Math.max(200,v*18),Math.max(45,v*5)],n=far.filter(x=>g<=x).length,was=nav.said['t'+i]||0;
    if(!n){const prev=i?nav.tn[i-1].d:0;if(!was&&nx.d-prev>3e3&&!nav.said['k'+i]&&nx.d-g-prev>60){nav.said['k'+i]=1;nav.say('Continue for '+aloud(g))}return}
    if(n<=was)return;nav.said['t'+i]=n;if(n<3&&/^(s|ml|mr)$/.test(nx.ic))return; /* going straight on needs no early warning */if(was&&n===2&&far[0]-far[1]<150)return;const then=n===3&&th&&!th.end&&th.d-nx.d<180?', then '+low(th.say):'',s=nx.end?'You are almost there':nx.say;nav.say(n===3?s+then:nx.end?'Your destination is in '+aloud(g):`In ${aloud(g)}, ${low(nx.say)}`)},
  /* Left the route: a new one from here, at most every few seconds and less often when it keeps happening. */
  async again(){if(nav.peer)return;if(d.busy||!S.rr){if(!S.rr)nav.msg='Head back to the route';return}const t=nav.tried,now=Date.now(),n=t&&now-t.t<9e4?t.n+1:0;if(t&&n&&now-t.t<2500*2**Math.min(n,5))return;nav.tried={t:now,n};d.busy=true;const c=nav.c,moving=me.spd>2&&me.brg!=null;let r;
    try{r=await d.find(me.p.slice(0,2),nav.o.to,{name:nav.o.street,head:moving?me.brg:null})}catch(e){r={why:'bad'}}finally{d.busy=false}
    if(!nav.on||nav.c!==c||!nav.off||r.why==='stop')return;if(r.why){nav.msg='No new way found. Head back to the route';if(!nav.said.lost){nav.said.lost=1;nav.say('No new way found. Head back to the route.')}return}
    Object.assign(nav,{c:r.c,cum:C.cumul(r.c),tn:r.steps,last:0,bad:0,off:false,said:{},msg:'',shuts:[],haz:null,newAt:Date.now(),o:{...nav.o,tm:r.tm,dirt:r.dirt}});nav.keep();route.draw();nav.say('New route');d.at();acc.check();haz.check()},
  /* The map looks ahead over the car, closer in town and from further up on a highway. h: where the car points, road: where the route goes there. glide.js moves the map to this. */
  view(h,road){const v=me.spd||0,Z=[[6,16.9],[13,16.2],[21,15.4],[28,14.8]],i=Z.findIndex(z=>v<z[0]),H=innerHeight-(window.dash?dash.pad.top+dash.pad.bottom:0),o={pitch:calm?0:52,zoom:(i<0?14.8:!i?16.9:Z[i-1][1]+(Z[i][1]-Z[i-1][1])*(v-Z[i-1][0])/(Z[i][0]-Z[i-1][0]))+(window.dash&&dash.near||0),padding:{top:Math.round(H*.42),bottom:sheet.id?tall():0}},hd=road!=null&&!nav.off?road:h;if(hd!=null&&(v>1||!d.turned)){o.bearing=hd;d.turned=1}return o}};
const low=s=>s[0].toLowerCase()+s.slice(1);
document.getElementById('nav').addEventListener('click',e=>{if(e.target.closest('#nb'))d.both()});document.getElementById('nav').addEventListener('pointerdown',e=>{if(e.target.closest('button'))d.held=Date.now()});for(const n of['pointerup','pointercancel'])addEventListener(n,()=>{if(d.held)setTimeout(()=>{d.held=0},60)});return d})();
