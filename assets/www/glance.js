'use strict';
/* A trail or route at a glance: one plain line such as "Moderate, 12 km, open for 4x4s today", and how long it is likely to take.
   Pace is plain maths, so it runs under node for tests. `glance` puts it on the screens. Loaded before app.js, whose names are only used once something is called. */
const Pace=((C,Drive)=>{
  /* Usual speeds off the pavement in km/h, by difficulty: not rated, easy, moderate, hard, extreme. These are judgement, not measurements. The one figure guides agree on is 2 to 5 km/h (1 to 3 mph) over rocks.
     On ordinary roads the driving directions' own speeds count. Walking is 4 km/h, 300 m up or 500 m down an hour (DIN 33466), and slower on rough ground. */
  const OFF={car:[12,20,12,6,3],truck:[15,25,15,8,4],atv:[18,25,18,10,5],moto:[20,30,20,12,6],hike:[4,4,3.7,3,2.5]},TOP={atv:50,moto:80},GRAVEL=[40,45,30,10,5];
  /* How far off the guess can be either way. Widest where nobody has rated the trail. */
  const wide=(k,d,mode)=>mode==='hike'?[.8,1.3]:k==='road'?[.9,1.2]:d?[.75,1.4]:[.6,1.8];
  /* One piece in km/h. x: its tags, kind and difficulty. */
  const speed=(x,mode)=>mode==='hike'?OFF.hike[x.k==='road'||x.k==='gravel'?0:x.d]:Math.min(TOP[mode]||999,x.k==='road'?Drive.speed(x.t)*3.6||35:x.k==='gravel'?GRAVEL[x.d]:OFF[mode][x.d]);
  /* Adds up pieces [{t,k,d,len}] into the shortest and longest likely time in seconds. */
  function sum(l,mode){const r={lo:0,hi:0,len:0,mode};for(const x of l){const s=x.len/speed(x,mode)*3.6,[a,b]=wide(x.k,x.d,mode);r.lo+=s*a;r.hi+=s*b;r.len+=x.len}return r}
  /* Climbing slows walkers: the longer of the two times, and half of the shorter one (DIN 33466). flip: the way it is walked isn't known, so both count. */
  function climb(r,up,dn,flip){const v=(u,d)=>(u/300+d/500)*3600,add=(h,v)=>Math.max(h,v)+Math.min(h,v)/2,a=v(up,dn),b=flip?v(dn,up):a;return{...r,lo:add(r.lo,Math.min(a,b)*.8),hi:add(r.hi,Math.max(a,b)*1.3)}}
  const one=m=>m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'');
  /* "35 min to 1 h". Rounded to what such a guess is good for. */
  function words(r){const f=(s,up)=>{const m=s/60,k=m<60?5:m<240?15:m<1200?30:60;return Math[up?'ceil':'floor'](m/k-(up?.2:-.2))*k},a=f(r.lo,0),b=Math.max(5,f(r.hi,1));return!a?'under '+one(Math.max(10,b)):a>=b?'about '+one(b):b<60?`${a} to ${b} min`:`${one(a)} to ${one(b)}`}
  /* What one map line counts as. Government lists have no kind of road, so those go by what they are for. */
  const of=(w,d,len,mode)=>{const gov=w.who,paved=gov&&/^(AC|BST|P|PCC) - |^paved|solid surface/i.test(w.t.Surface||w.t.surfacetype||'');return{t:gov?{highway:paved?'unclassified':'track'}:w.t,k:gov?paved?'road':/^Ontario forest road/.test(gov)?'gravel':'track':C.kind(w.t),d,len}};
  /* Difficulty of the whole trail in words, from [[grade 0 to 4, share of the length]]. The hardest part is always said, however short. */
  const NAME=['Not rated','Easy','Moderate','Hard','Extreme'];
  function grade(s){const rated=s.filter(x=>x[0]),un=1-rated.reduce((a,x)=>a+x[1],0);if(!rated.length)return'Difficulty not rated';const top=Math.max(...rated.map(x=>x[0])),main=rated.slice().sort((a,b)=>b[1]-a[1])[0][0];
    return un>.5?`${NAME[top]} in parts, the rest not rated`:top>main?`${NAME[main]}, ${NAME[top].toLowerCase()} in parts`:NAME[main]}
  return{speed,sum,climb,words,of,grade}})(typeof module!=='undefined'?require('./core.js'):Core,typeof module!=='undefined'?require('./drive.js'):Drive);
if(typeof module!=='undefined')module.exports=Pace;

const glance={BY:{car:'by ordinary car',truck:'by 4x4',atv:'by ATV',moto:'by dirt bike',hike:'on foot'},
  say:r=>'About '.repeat(!/^(about|under)/.test(Pace.words(r)))+Pace.words(r).replace(/^[au]/,c=>c.toUpperCase())+' '+glance.BY[r.mode],
  /* The card itself. It opens Trail facts. fill() completes it. */
  slot:(b='Trail facts',s='Length, climb, surface and season')=>`<button class="li gl" data-d="facts" id="gl" type="button"><div><b>${E(b)}</b><small>${E(s)}</small></div><span>Trail facts ›</span></button>`,
  first:w=>glance.slot(Pace.grade([[reps.grade(w),1]]),'Adding up the whole trail'),
  /* Whether the whole trail is open today, by the same limits as the Trail facts page. r: from facts.season. can: whether any of it is for that vehicle. */
  open(r,mode,can=true){const{o,st,tot}=r,bad=o.closed+o.no,who=acc.MO[mode];if(o.closed>=.97*tot)return st.closed.opens?'closed until '+acc.dm(st.closed.opens):'closed';if(o.no>=.97*tot)return'not open to '+who;if(bad>=20||bad&&r.own)return'partly closed or off limits';
    return o.open>=.97*tot?`open for ${who} today`:o.open>=20?'only partly listed as open':!can||st.unk&&st.unk.s==='no'?'not listed for '+who:'not known if open'},
  fill(w){return glance.work(w).catch(e=>{const s=$('#gl small');if(s)s.textContent='Length, climb, surface and season';throw e})},
  async work(w){const el=$('#gl'),on=()=>el&&el.isConnected;if(!on())return;
    const r=await Promise.race([Facts.gather(w,id=>cells.load(id)).catch(()=>null),sleep(8000)]);if(!on())return;
    const L=r?r.L:[w],M=w.who?Facts.once(L):L,tot=M.reduce((a,x)=>a+Facts.len(x),0),gs=[],seen=new Set;
    if(!w.who)for(const id of new Set(L.flatMap(x=>[...Facts.squares(x)]))){const x=await cells.load(id);if(!on())return;for(const g of x?x.g:[])if(!seen.has(g.i)){seen.add(g.i);gs.push({...g,_b:Facts.box(g.g,0)})}}
    const s=await facts.season(L,gs,S.mode,on);if(!s||!on())return;
    const how=Pace.grade(Facts.share(M,x=>reps.grade(x))),put=t=>{el.querySelector('div').innerHTML=`<b>${E(`${how}, ${km(tot)}${!r||r.cut||r.edge?' or more':''}, ${glance.open(s,S.mode,facts.mode(L)===S.mode)}`)}</b><small>${t?E(glance.say(t))+', without stops. ':''}Difficulty${t?' and time are estimates':' is an estimate'}.</small>`},t=glance.trail(M,facts.mode(L));put(t);
    if(t.mode==='hike'){const u=await glance.hills(t,Facts.chains(M).map(h=>h.c),1);if(on())put(u)}},
  trail:(L,mode)=>Pace.sum(L.map(w=>Pace.of(w,reps.grade(w),Facts.len(w),mode)),mode),
  /* Adds the climb for walkers, where hills are saved. */
  async hills(t,cs,flip){let up=0,dn=0;for(const c of cs.slice(0,20)){const e=c.length>1&&await elev.profile(c);if(!e)continue;const k=C.climb(e);up+=k.up;dn+=k.dn}return Pace.climb(t,up,dn,flip)},

  /* The line under a route. t: the time, miss: metres that could not be counted. */
  async put(at,t,miss,cs,flip){const x=$(at);if(!x)return;if(!t||t.len<50||miss>.5*(miss+t.len))return x.remove();
    const say=t=>{x.innerHTML=`<b>${E(glance.say(t))}</b>, without stops. An estimate${miss>100?` that leaves out ${km(miss)} that isn't on a mapped trail`:''}.`};say(t);if(t.mode==='hike'){const u=await glance.hills(t,cs,flip);if(x.isConnected)say(u)}},
  /* A route just built: l are its pieces. */
  route(at,l){return glance.put(at,Pace.sum(l.filter(x=>x.w).map(x=>Pace.of(x.w.gov&&x.w.only?x.w.gov:x.w,C.grade(x.w.t),x.len,S.mode)),S.mode),l.reduce((a,x)=>a+(x.w?0:x.len),0),[route.coords()])},
  /* A line saved earlier, or from a file: it is matched with the trails it runs along. */
  async line(at,cs,mode,flip){const ids=[...new Set(cs.flat().map(p=>Math.floor(p[0]*4)+'_'+Math.floor(p[1]*4)))].filter(i=>cells.have.has(i)).slice(0,60),W=new Map;for(const i of ids){const x=await cells.load(i);if(x)for(const w of[...x.w,...x.g])W.set(w.i,w)}
    if(!$(at))return;await sleep(10);const kx=Math.cos(cs[0][0][1]*Math.PI/180);
    for(const m of new Set([mode,...MODES.map(m=>m[0])])){const grid=new Rules.Grid(kx),l=[];for(const w of W.values())if(w.who?Rules.usable(w,m):C.can(w.t,m))grid.add(w.g,w);let miss=0;
      for(const c of cs)for(const p of Rules.stretches(c.flatMap(q=>[Math.round(q[0]*Q),Math.round(q[1]*Q)]),kx,grid,o=>o.find(w=>!w.who)||o[0])){const len=C.length(C.lineCoords(p.g));if(p.o)l.push(Pace.of(p.o,reps.grade(p.o),len,m));else miss+=len}
      const t=Pace.sum(l,m);if(miss<=.5*(miss+t.len)||!flip)return glance.put(at,t,miss,cs,flip)} // a saved trail may be for another vehicle than the chosen one, a route is not
    const x=$(at);if(x)x.remove()}};
