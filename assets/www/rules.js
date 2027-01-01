/* Who may use a trail and when, and a road network that respects it. Pure logic, runs under node for tests.
   The rule throughout: what a source doesn't say is "unknown", never "open". */
(function(G){'use strict';
const C=typeof module!=='undefined'?require('./core.js'):G.Core,Q=C.Q;
const VN={car:'ordinary cars',truck:'4x4s',atv:'ATVs',moto:'dirt bikes',hike:'hikers'},OFF=['truck','atv','moto'];

/* ---- dates ---- */
const MON='jan feb mar apr may jun jul aug sep oct nov dec'.split(' '),okDay=(m,d)=>m>=1&&m<=12&&d>=1&&d<=[31,29,31,30,31,30,31,31,30,31,30,31][m-1];
const md=d=>(d.getMonth()+1)*100+d.getDate();
/* "05/01-11/30,12/20-12/31" to [[501,1130],[1220,1231]]. Anything it can't read in full gives null, so a typo never counts as open. */
function windows(s){const o=[];s=String(s||'');const rest=s.replace(/(\d{1,2})\/(\d{1,2})\/?\s*-\s*(\d{1,2})\/(\d{1,2})(?!\d)/g,(_,a,b,c,d)=>{o.push([+a,+b,+c,+d]);return' '});
  if(!o.length||/[^\s,;]/.test(rest)||!o.every(w=>okDay(w[0],w[1])&&okDay(w[2],w[3])))return null;return o.map(w=>[w[0]*100+w[1],w[2]*100+w[3]])}
/* Both end days count as inside. A window can run over New Year. */
const inside=(ws,d)=>{const x=md(d);return ws.some(([a,b])=>a<=b?x>=a&&x<=b:x>=a||x<=b)};
/* The first day after d when the answer changes, or null if it never does. */
function change(isOpen,d){const now=isOpen(d),t=new Date(d.getFullYear(),d.getMonth(),d.getDate(),12);for(let i=0;i<366;i++){t.setDate(t.getDate()+1);if(isOpen(t)!==now)return new Date(t)}return null}
const DAY='(?:([a-z]{3,9})\\.? +(\\d{1,2})|(\\d{1,2})\\/(\\d{1,2}))',SPAN=RegExp(`^(?:[a-z]+, )?(?:seasonally )?(closed|open)(?: from)? +${DAY} *(?:-|to|thru|through) *${DAY}$`,'i');
/* Land management routes give seasons as free text. Only plain sentences such as "Closed December 1 - May 1" are read. "December 1 - April 15" alone doesn't say which, so it isn't. */
function seasonText(s){const o=String(s||'').split(/\.\s+|\.$/).filter(x=>x.trim()).map(x=>{const m=SPAN.exec(x.trim());if(!m)return null;const f=(a,b,c,d)=>{const mo=a?MON.indexOf(a.slice(0,3).toLowerCase())+1:+c,da=+(a?b:d);return okDay(mo,da)?mo*100+da:0},a=f(m[2],m[3],m[4],m[5]),b=f(m[6],m[7],m[8],m[9]);return a&&b?{open:/open/i.test(m[1]),w:[[a,b]]}:null});
  return o.length&&o.every(Boolean)?o[0]:null}

/* ---- what one government line says ---- */
const FS=[['fourwd','4x4 over 50 in','fourwd_gt50inches','fourwd_gt50_datesopen'],['high','4x4 (high clearance)','highclearancevehicle','highclearancevehicle_datesopen'],['car','Cars','passengervehicle','passengervehicle_datesopen'],['atv','ATV','atv','atv_datesopen'],['moto','Dirt bike','motorcycle','motorcycle_datesopen'],['sxs','Side-by-side','other_ohv_gt50inches','other_ohv_gt50_datesopen']];
/* Region files say "Open, 05/01-11/30"; squares fetched straight from the server have the raw columns. Both come out as {v, dates}. */
function fsClasses(t){const o={};for(const[k,label,col,dc]of FS){if(t[label]!=null){const m=/^([^,]*),?\s*(.*)$/s.exec(t[label]);if(m[1].trim())o[k]={v:m[1].trim().toLowerCase(),d:m[2].trim(),raw:0}}else if(String(t[col]||'').trim())o[k]={v:String(t[col]).trim().toLowerCase(),d:String(t[dc]||'').trim(),raw:1}}return o}
const BLM_USE={ALL_MOTO_VEH:OFF,TECH_VEH_SHARED:['truck','atv','moto'],TECH_HI_CLEAR_VEH_ONLY:['truck'],STRT_LGL_VEH:['truck'],MTC_ONLY:['moto'],MTC_SHARED:['moto'],MTC_ATV_ONLY:['atv','moto'],MTC_ATV_SHARED:['atv','moto'],MTC_ATV_UTV_ONLY:['atv','moto'],MTC_ATV_UTV_SHARED:['atv','moto'],HIK_ONLY:[],EQU_HIK_ONLY:[],BIKE_HIK_ONLY:[],BIKE_ONLY:[],NON_MOTO_SHARED:[],SNOW_MOTO_SHARED:[]};
const unk=(why,lim)=>({s:'unk',why,lim:!!lim}),no=why=>({s:'no',why}),yes=v=>/^(y|yes|true|1)$/i.test(String(v||'').trim());
const memo=new Map,once=(k,d,f)=>{k+='|'+d.getFullYear()+'|'+md(d);if(!memo.has(k)){if(memo.size>4000)memo.clear();memo.set(k,f())}return memo.get(k)}; // a square holds thousands of lines with the same few seasons
function timed(isOpen,d,all){const n=change(isOpen,d);return isOpen(d)?{s:'open',until:n&&new Date(n.getFullYear(),n.getMonth(),n.getDate()-1),why:n?'':all}:{s:'closed',opens:n,why:''}}
/* soft: this list of trail uses leaves the vehicle out, which isn't a ban on a road that shares the ground. */
/* s: open, closed (by date or outright), no (not for this vehicle, or private), unk. lim marks an unknown with a stated restriction. */
function status(g,mode,d){const t=g.t||{},who=g.who||'';
  if(/Forest Service/.test(who)){if(mode==='hike')return unk('This map covers motor vehicles only.');
    const c=fsClasses(t),any=Object.keys(c).length,k=mode==='truck'?c.high||c.fourwd||c.car:c[mode];
    if(!any)return unk('The Forest Service data doesn\'t say who may use it.');if(!k)return no(`The Forest Service map doesn't list it for ${VN[mode]}.`);if(k.v!=='open')return unk('The Forest Service entry can\'t be read.');
    const rule=String(t.Rule||t.mvum_symbol_name||''),w=k.d?windows(k.d):null,seasonal=/seasonal/i.test(rule);
    if(w){const f=x=>inside(w,x),s=once(k.d,d,()=>timed(f,d));if(s.s==='closed'||s.until)return s;return seasonal?unk('It is marked seasonal, but its dates cover the whole year.'):{s:'open',why:'Listed open all year.'}}
    if(k.d||k.raw)return unk('No dates that can be read.');
    return/yearlong/i.test(rule)?{s:'open',why:'Listed open all year.'}:unk(seasonal?'It is marked seasonal, but no dates are given.':'No dates are given.')}
  if(/Land Management/.test(who)){const des=String(t['Off-road use']||'').toLowerCase(),al=String(t.Allowed||'').toUpperCase(),det=t.Details||'',lim=String(t.Limit||'');
    if(mode==='hike')return unk(des==='closed'?'Closed to motor vehicles. The data doesn\'t say more about walking.':'The data covers off-road vehicles, not walking.');
    if(des==='closed')return no('Closed to motor vehicles.');if(/authorized|admin/i.test(t.Access||''))return no('Only for people with permission.');
    if(mode==='car'){if(BLM_USE[al]&&!/^(ALL_MOTO_VEH|STRT_LGL_VEH)$/.test(al)||/4WD|4X4|HIGH CLEAR|ATV|UTV|OHV|SINGLE|MOTORCYCLE|IMPASS/i.test(t.Type||''))return no('The Bureau of Land Management lists it for other vehicles than ordinary cars.')}
    else if(BLM_USE[al]&&!BLM_USE[al].includes(mode)&&!(al==='STRT_LGL_VEH'&&mode==='moto'))return no(`The Bureau of Land Management doesn't list it for ${VN[mode]}.`);
    if((mode==='truck'||mode==='car')&&/\b(atvs?|motorcycles?|single.?track|sgl trk|e-?bikes?)\b.*(only|single|trk)|singletrack|(5\d|6[0-6]) ?(in|")|under50|limited width|two tires|2 tires/i.test(det))return no(`Too narrow or not allowed for ${VN[mode]}.`);
    if(/aircraft/i.test(det))return no('Not for road vehicles.');
    const s=seasonText(det);if(s){const f=x=>inside(s.w,x)===s.open;return once(det,d,()=>timed(f,d))}
    if(/season/i.test(lim)||/^yes$/i.test(t['Seasonal closure']||'')||/season|winter|\bclosed\b/i.test(det))return unk('It has a seasonal closure, but the dates aren\'t clear'+(det?`: "${det}"`:'')+'.',1);
    return unk(/vehicle/i.test(lim)&&!BLM_USE[al]?'It is limited by type of vehicle, but the data doesn\'t say which.':'Listed for off-road use, but with no dates.',/vehicle/i.test(lim)&&!BLM_USE[al])}
  if(/^Ontario forest road/.test(who)){const st=String(t.Status||t.STATUS||'').toLowerCase(),re=t.Restrictions||t.USE_RESTRICTION_DETAIL||'',pv=t.Private||t.PRIVATE_ROAD_IND,known=re&&!/^(none|no|n\/a|unknown)$/i.test(re)&&!/unknown|not (available|avialable|known|specified)/i.test(re);
    if(yes(pv)||/^(other )?private( land)?$/i.test(re.trim()))return no('Listed as private.');if(st==='closed')return{s:'closed',opens:null,why:'Ontario lists this road as closed.'+(known?` Reason given: "${re}".`:'')};
    if(g.x||/^no?$/i.test(t.Passable||t.PASSABLE_IND||'')||yes(t['Water crossing removed']||t.WATER_CROSSING_REMOVED_IND)||yes(t.BERM_IND)||yes(t.ROADBED_DESTROYED_IND)||yes(t.ROADBED_PLANTED_IND))return{s:'closed',opens:null,why:'Listed as not passable.'};
    const gate=yes(t.Gate||t.GATE_IND);if(st==='restricted')return unk('Ontario lists this road as restricted'+(known?`: "${re}"`:', without saying how')+'.',1);
    return unk((gate?'There is a gate. ':'')+(known?`Restriction noted: "${re}". `:'')+'Ontario gives no season dates for forest roads.',gate||known)}
  if(/^Ontario Trail/.test(who)){const u=String(t['Allowed uses']||t.PERMITTED_USES||'').trim();if(!u)return unk('The data doesn\'t say who may use it.');
    const may={car:/\bcars?\b|automobile/i,truck:/4x4|4wd|four.wheel/i,atv:/\batv\b|all.terrain/i,moto:/motorcycl|dirt bike/i,hike:/hik|walk/i}[mode].test(u);return may?unk('Allowed, but Ontario gives no season dates.'):{...no(`Ontario's trail data doesn't list it for ${VN[mode]}.`),soft:1}}
  if(g.x)return{s:'closed',opens:null,why:'Listed as closed, private or not passable.'};
  if(/^BC forest road/.test(who))return unk('BC gives no season dates here, and doesn\'t say who may drive it.');
  if(/^BC /.test(who))return unk('BC gives no season dates here, and doesn\'t say who may use it.');
  return unk('No dates are given.')}
/* The season one government line gives for a vehicle, in words, or '' when it gives none that can be read. */
function season(g,mode){const t=g.t||{},who=g.who||'',say=x=>{const m=Math.floor(x/100);return MON[m-1].replace(/^./,c=>c.toUpperCase())+' '+x%100},span=w=>w.map(([a,b])=>a===101&&b===1231?'':say(a)+' to '+say(b)),out=(w,what)=>{const s=span(w);return s.includes('')?what==='Open'?'Open all year':'':what+' '+s.join(' and ')};
  if(/Forest Service/.test(who)){if(mode==='hike')return'';const c=fsClasses(t),k=mode==='truck'?c.high||c.fourwd||c.car:c[mode];if(!k||k.v!=='open')return'';const w=k.d?windows(k.d):null,rule=String(t.Rule||t.mvum_symbol_name||''),seasonal=/seasonal/i.test(rule);if(!w)return!k.d&&!k.raw&&/yearlong/i.test(rule)?'Open all year':'';const s=out(w,'Open');return s==='Open all year'&&seasonal?'':s}
  if(/Land Management/.test(who)&&mode!=='hike'&&status(g,mode,new Date(2025,6,1)).s!=='no'){const s=seasonText(t.Details);return s?out(s.w,s.open?'Open':'Closed'):''}return''}
/* Which vehicles a line is worth offering to. Paddling routes run over water, so they never count as a way to walk. */
function usable(g,mode){const s=status(g,mode,new Date(2025,6,1)).s;if(s==='no')return false;const who=g.who||'';
  if(/Forest Service/.test(who))return mode!=='hike'&&!!Object.keys(fsClasses(g.t||{})).length;
  if(/^Ontario Trail/.test(who)){const u=(g.t||{})['Allowed uses']||(g.t||{}).PERMITTED_USES||'';return!!u&&!(mode==='hike'&&/paddl/i.test(u))}
  if(mode==='car')return/Land Management/.test(who)&&/2WD/i.test((g.t||{}).Type||''); // only where the source says an ordinary car will do
  return g.m?g.m.includes(mode):/^Ontario forest road/.test(who)&&mode!=='hike'}
const dated=g=>/Forest Service|Land Management/.test(g.who||'');

/* ---- lines that run along each other ---- */
const TOL=25,STEP=20,M=1.11195; // metres; one stored unit is 1.11 m north-south
class Grid{constructor(kx){this.k=kx;this.m=new Map}
  add(g,o){const S=100,P=TOL/M+6;for(let i=2;i<g.length;i+=2){const s=[g[i-2],g[i-1],g[i],g[i+1],o,i],dx=s[2]-s[0],dy=s[3]-s[1],n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/S)),px=P/this.k;
    for(let j=0;j<n;j++){const x0=s[0]+dx*j/n,x1=s[0]+dx*(j+1)/n,y0=s[1]+dy*j/n,y1=s[1]+dy*(j+1)/n;for(let x=Math.floor((Math.min(x0,x1)-px)/S),X=Math.floor((Math.max(x0,x1)+px)/S);x<=X;x++)for(let y=Math.floor((Math.min(y0,y1)-P)/S),Y=Math.floor((Math.max(y0,y1)+P)/S);y<=Y;y++){const k=x*1e6+y,b=this.m.get(k);if(!b)this.m.set(k,[s]);else if(b[b.length-1]!==s)b.push(s)}}}}
  at(x,y){return this.m.get(Math.floor(x/100)*1e6+Math.floor(y/100))}
  touches(g){for(let i=2;i<g.length;i+=2){const dx=g[i]-g[i-2],dy=g[i+1]-g[i-1],n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/50));for(let j=0;j<=n;j++)if(this.at(g[i-2]+dx*j/n,g[i-1]+dy*j/n))return true}return false}}
const metres=(g,kx)=>{let l=0;for(let i=2;i<g.length;i+=2)l+=Math.hypot((g[i]-g[i-2])*kx,g[i+1]-g[i-1])*M;return l};
/* Walks a line in 20 m steps and asks pick(owners running alongside here) what applies. Returns stretches [{g, o}], joined end to end. Contacts under 40 m are crossings, not shared ground. */
function stretches(g,kx,grid,pick){if(!grid.touches(g))return[{g,o:null}];const P=[];
  for(let i=2;i<g.length;i+=2){const dx=(g[i]-g[i-2])*kx,dy=g[i+1]-g[i-1],l=Math.hypot(dx,dy),n=Math.max(1,Math.round(l*M/STEP));if(!l)continue;
    for(let j=0;j<n;j++){const f=(j+.5)/n,x=g[i-2]+(g[i]-g[i-2])*f,y=g[i-1]+dy*f,near=[];for(const s of grid.at(x,y)||[]){const ex=(s[2]-s[0])*kx,ey=s[3]-s[1],m=ex*ex+ey*ey;if(!m)continue;const ax=(x-s[0])*kx,ay=y-s[1],q=(ax*ex+ay*ey)/m,slack=6/M/Math.sqrt(m);if(q<-slack||q>1+slack||Math.abs(dx*ex+dy*ey)<.9*l*Math.sqrt(m))continue;const d=Math.abs(ax*ey-ay*ex)/Math.sqrt(m)*M;if(d<=TOL)near.push([d,s[4]])}
      near.sort((a,b)=>a[0]-b[0]);const o=near.length?pick(near.map(q=>q[1]),near.map(q=>q[0])):null;P.push({i,a:j/n,b:(j+1)/n,l:l*M/n,o,d:o?(near.find(q=>q[1]===o)||[0])[0]:0})}}
  if(!P.length)return[{g,o:null}];
  let R=[];const join=()=>{const o=[];for(const r of R){const p=o[o.length-1];if(p&&p.o===r.o){p.l+=r.l;p.e=r.e}else o.push({...r})}R=o};R=P.map((p,n)=>({o:p.o,l:p.l,s:n,e:n}));join();
  const total=P.reduce((a,p)=>a+p.l,0);
  R.forEach((r,n)=>{const a=R[n-1],b=R[n+1];if(!r.o&&r.l<40&&a&&b&&a.o&&b.o)r.o=a.o.bad?a.o:b.o});join(); // a gap in a shared stretch is wobble between two surveys
  /* One closed road is often stored as many short pieces, so the length that counts is the whole closed run, not each piece. */
  const kindOf=r=>r.o?r.o.bad?2:1:0;for(let i=0;i<R.length;){let j=i,l=0;while(j<R.length&&kindOf(R[j])===kindOf(R[i]))l+=R[j++].l;/* A closed side trail that leaves at a narrow angle runs beside the main one for a while, getting further away. That is a fork, not the same trail. */
    const d0=P[R[i].s].d,d1=P[R[j-1].e].d,fork=R[i].o&&R[i].o.bad&&l<200&&Math.min(d0,d1)<8&&Math.max(d0,d1)>16;if(R[i].o&&(l<40||fork)&&l<.6*total)for(let n=i;n<j;n++)R[n].o=null;i=j}join();if(R.length===1)return[{g,o:R[0].o}];
  const pt=(p,f)=>[Math.round(g[p.i-2]+(g[p.i]-g[p.i-2])*f),Math.round(g[p.i-1]+(g[p.i+1]-g[p.i-1])*f)];
  return R.map((r,n)=>{const a=P[r.s],b=P[r.e],o=n?pt(a,a.a):[g[0],g[1]];for(let i=a.i;i<b.i;i+=2)o.push(g[i],g[i+1]);o.push(...(n<R.length-1?pt(b,b.b):[g[g.length-2],g[g.length-1]]));return{g:o,o:r.o}})}
const ROADISH=t=>!/^(track|path|footway|bridleway|cycleway|steps)$/.test(t.highway),trailLayer=g=>/^(mvt|blm[2-5]_)/.test(String(g.i))||/^Ontario Trail|^BC recreation trail/.test(g.who||'')||/^(trails|wheeled)/i.test((g.t||{}).Rule||(g.t||{}).mvum_symbol_name||'');
/* The closed line that applies here. Where the same agency has an open line clearly closer, that one is the trail and the closed one is its neighbour. */
const firstBad=(l,ds,fits)=>{const n=l.findIndex(r=>r.bad&&fits(r));if(n<0)return null;const m=l.findIndex(r=>!r.bad&&r.g&&r.g.who&&r.g.who===(l[n].g||{}).who&&fits(r));return m>=0&&ds[n]-ds[m]>3?null:l[n]};
const uniq=l=>{const s=new Set;return l.filter(x=>!s.has(x.i)&&s.add(x.i))},scale=l=>{const g=l.find(x=>x.g.length>3);return g?Math.cos(g.g[1]/Q*Math.PI/180):1};
const rate=(gs,mode,day,shut)=>gs.map(g=>{const st=shut(g)?{s:'closed',opens:null,why:'You reported it closed.',own:1}:status(g,mode,day);return{g,st,bad:st.s==='closed'||st.s==='no'&&!st.soft,soft:st.soft&&{s:'unk',lim:true,why:st.why},may:usable(g,mode)}});

/* The ways a vehicle can use on a day: OpenStreetMap's, cut wherever a government map says closed or not for this vehicle, plus government lines that OpenStreetMap doesn't have, joined on.
   late:1 keeps what is only closed by date, to find out whether a closure is what stands in the way. */
function network(ws,gs,{mode,day=new Date(),shut=()=>0,late=0}){const kx=scale(ws.length?ws:gs),W=uniq(ws),R=rate(uniq(gs),mode,day,shut);if(late)for(const r of R)if(r.st.s==='closed'&&r.st.opens)r.bad=false;
  const out=[],blocked=[],gov=new Grid(kx),osm=new Grid(kx),priv=new Grid(kx),bad=new Grid(kx);for(const r of R)gov.add(r.g.g,r);
  for(const w of W){if(C.tagAccess(w.t,mode)==='no'||shut(w)){const why=shut(w)?'You reported it closed.':'Marked no access or private in OpenStreetMap.';blocked.push({g:w.g,n:w.t.name||w.t.ref||'',s:shut(w)?'closed':'no',why});(shut(w)?bad:priv).add(w.g,{bad:1,why,g:w});continue}
    if(!C.can(w.t,mode)){if(mode==='car'&&C.can(w.t,'truck'))blocked.push({g:w.g,n:w.t.name||w.t.ref||'',s:'no',rough:1,why:''});continue}osm.add(w.g,w);
    const road=ROADISH(w.t),big=/^(motorway|trunk)/.test(w.t.highway),P=big?[{g:w.g,o:null}]:stretches(w.g,kx,gov,(l,ds)=>{const b=firstBad(l,ds,r=>!(road&&trailLayer(r.g)));return b||l.find(r=>r.may&&!r.bad)||!road&&l.find(r=>r.soft)||null});
    P.forEach((p,n)=>{if(p.o&&p.o.bad)blocked.push({g:p.g,n:p.o.g.n||w.t.name||'',s:p.o.st.s,st:p.o.st,why:p.o.st.why});else out.push({i:w.i,k:n?w.i+'#'+n:w.i,t:w.t,g:p.g,...(p.o?{st:p.o.soft||p.o.st,gov:p.o.g,...(p.o.soft||p.o.st.lim?{pen:3}:{})}:{})})})}
  /* Government lines OpenStreetMap lacks. */
  const only=[],mine=new Grid(kx);for(const r of R)if(r.bad){bad.add(r.g.g,r);blocked.push({g:r.g.g,n:r.g.n||'',s:r.st.s,st:r.st,why:r.st.why})}
  for(const r of R){if(r.bad||!r.may)continue;let P=[r.g.g];const drop=(grid,f)=>{P=P.flatMap(g=>stretches(g,kx,grid,l=>f(l)).filter(p=>!p.o).map(p=>p.g))};
    drop(osm,l=>l[0]);drop(bad,l=>l.find(b=>!(trailLayer(b.g)&&!trailLayer(r.g)))||null);drop(mine,l=>l[0]);if(r.st.s!=='open')drop(priv,l=>l[0]);
    P=P.filter(g=>g.length>3&&metres(g,kx)>(g===r.g.g?1:30));
    const paved=/^(AC|BST|P|PCC) - |^paved|solid surface/i.test(r.g.t.Surface||r.g.t.surfacetype||''),clash=r.st.s==='open'&&P.some(g=>stretches(g,kx,priv,l=>l[0]).some(p=>p.o));
    P.forEach((g,n)=>{const w={i:'gov'+r.g.i,k:'gov'+r.g.i+'#'+n,ok:1,t:{highway:mode==='hike'?'path':paved?'unclassified':'track',...(r.g.n?{name:r.g.n}:{})},g,gov:r.g,only:1,st:clash?{s:'unk',lim:true,why:'The Forest Service lists it open, but OpenStreetMap marks part of it as no access.'}:r.st};if(w.st.lim)w.pen=3;only.push(w);mine.add(g,w)})}
  /* Join them on: loose ends to the nearest way within 30 m, and wherever two lines cross on the ground. */
  const all=new Grid(kx),ins=new Map,put=(w,i,f,x,y)=>{if(!ins.has(w))ins.set(w,[]);ins.get(w).push([i,f,x,y])};
  if(only.length){for(const w of out)if(!/^(motorway|trunk)/.test(w.t.highway)&&!(w.t.bridge&&w.t.bridge!=='no'))all.add(w.g,w);for(const w of only)all.add(w.g,w)}
  const vert=(s,f,x,y)=>Math.hypot((x-s[0])*kx,y-s[1])<3?[s[0],s[1]]:Math.hypot((x-s[2])*kx,y-s[3])<3?[s[2],s[3]]:(put(s[4],s[5],f,x,y),[x,y]);
  const ends=new Map;
  const links=[];
  for(const w of only){const g=w.g,e=[null,null];[[g[0],g[1]],[g[g.length-2],g[g.length-1]]].forEach(([x,y],n)=>{const best=[null,null],seen=new Set;for(let a=-1;a<2;a++)for(let c=-1;c<2;c++)for(const s of all.at(x+a*30,y+c*30)||[]){if(s[4]===w||seen.has(s))continue;seen.add(s);const ex=(s[2]-s[0])*kx,ey=s[3]-s[1],m=ex*ex+ey*ey,f=m?Math.max(0,Math.min(1,((x-s[0])*kx*ex+(y-s[1])*ey)/m)):0,d=Math.hypot((x-s[0])*kx-f*ex,y-s[1]-f*ey),q=s[4].only?1:0;if(d<=30/M&&(!best[q]||d<best[q].d))best[q]={d,s,f}}
      /* An OpenStreetMap way first. A second government line that ends nearby gets a short link of its own. */
      best.forEach((q,m)=>{if(!q)return;const p=vert(q.s,q.f,Math.round(q.s[0]+(q.s[2]-q.s[0])*q.f),Math.round(q.s[1]+(q.s[3]-q.s[1])*q.f));if(p[0]===x&&p[1]===y)return;if(!e[n])e[n]=p;else links.push({...w,k:w.k+'~'+n+m,g:[x,y,...p],link:1})})});
    ends.set(w,e);
    for(let i=2;i<g.length;i+=2){const a=[g[i-2],g[i-1],g[i],g[i+1],w,i],hit=new Set,dx=a[2]-a[0],dy=a[3]-a[1],n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/20));
      for(let j=0;j<=n;j++)for(const s of all.at(a[0]+dx*j/n,a[1]+dy*j/n)||[]){if(s[4]===w||hit.has(s)||s[4].only&&s[4].k>w.k)continue;hit.add(s);const ex=s[2]-s[0],ey=s[3]-s[1],z=dx*ey-dy*ex;if(!z)continue;const f=((s[0]-a[0])*ey-(s[1]-a[1])*ex)/z,h=((s[0]-a[0])*dy-(s[1]-a[1])*dx)/z;if(f<0||f>1||h<0||h>1)continue;
        const p=vert(s,h,Math.round(a[0]+dx*f),Math.round(a[1]+dy*f));if(!(p[0]===a[0]&&p[1]===a[1]||p[0]===a[2]&&p[1]===a[3]))put(w,i,f,p[0],p[1])}}}
  const fin=[...out,...only,...links];for(const w of fin){const l=ins.get(w),e=ends.get(w);if(!l&&!(e&&(e[0]||e[1])))continue;const g=[];if(l)l.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(e&&e[0])g.push(...e[0]);g.push(w.g[0],w.g[1]);let k=0;
    for(let i=2;i<w.g.length;i+=2){while(l&&k<l.length&&l[k][0]===i){const p=l[k++];if(p[2]!==g[g.length-2]||p[3]!==g[g.length-1])g.push(p[2],p[3])}if(w.g[i]!==g[g.length-2]||w.g[i+1]!==g[g.length-1])g.push(w.g[i],w.g[i+1])}
    if(e&&e[1])g.push(...e[1]);w.g=g}
  return{ways:fin,blocked}}

/* What an existing line, such as a saved route, runs along that is closed or not allowed on a day. */
function vet(c,ws,gs,{mode,day=new Date(),shut=()=>0}){const g=c.flatMap(p=>[Math.round(p[0]*Q),Math.round(p[1]*Q)]);if(g.length<4)return[];const kx=scale([{g}]),grid=new Grid(kx);
  for(const r of rate(uniq(gs),mode,day,shut))if(r.bad)grid.add(r.g.g,{bad:1,road:!trailLayer(r.g),n:r.g.n||'',st:r.st,g:r.g});else grid.add(r.g.g,{g:r.g});
  for(const w of uniq(ws)){const sh=shut(w),a=C.tagAccess(w.t,mode);if(sh||a==='no')grid.add(w.g,{bad:1,road:1,n:w.t.name||w.t.ref||'',st:{s:sh?'closed':'no',why:sh?'You reported it closed.':'Marked no access or private in OpenStreetMap.'}});else if(C.can(w.t,mode))grid.add(w.g,{fine:1,road:ROADISH(w.t),big:/^(motorway|trunk)/.test(w.t.highway)})}
  const o=[];let at=0;for(const p of stretches(g,kx,grid,(l,ds)=>{const f=l.find(x=>x.fine);if(f&&f.big)return null;return firstBad(l,ds,x=>!x.bad||!(f&&(f.road&&!x.road||/OpenStreetMap/.test(x.st.why))))})){const len=metres(p.g,kx);if(p.o)o.push({n:p.o.n,s:p.o.st.s,st:p.o.st,why:p.o.st.why,len,at});at+=len}return o}
/* The closest thing that is off limits, for explaining why no route starts or ends here. */
function nearBlocked(blocked,p,max=40){let b=null;for(const x of blocked){const d=C.nearest(x.g,p).d;if(d<=max&&(!b||d<b.d))b={...x,d}}return b}
/* The government lines that run along an OpenStreetMap trail, longest first, with what each says. */
function beside(w,gs,mode,day,shut=()=>0){const kx=scale([w]),R=rate(uniq(gs),mode,day,shut),grid=new Grid(kx),by=new Map;for(const r of R)if(!(ROADISH(w.t)&&trailLayer(r.g)))grid.add(r.g.g,r);
  for(const p of stretches(w.g,kx,grid,(l,ds)=>firstBad(l,ds,()=>true)||l.find(r=>!r.bad)||l[0]))if(p.o)by.set(p.o,(by.get(p.o)||0)+metres(p.g,kx));return[...by].map(([r,len])=>({g:r.g,st:r.st,len})).sort((a,b)=>b.len-a.len)}
G.Rules={Grid,season,beside,windows,inside,seasonText,status,usable,dated,network,vet,nearBlocked,stretches,VN};
if(typeof module!=='undefined')module.exports=G.Rules})(typeof window!=='undefined'?window:globalThis);
