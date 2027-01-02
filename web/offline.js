'use strict';
/* The app's Offline screens on the website. Two things differ from the phone: trails are read from the site as the map moves, so only regions that were saved work with no signal,
   and the browser may clear what a page keeps, so the screen says how to stop that. What is kept, and how, is in store.js. Loaded after site.js. */
(()=>{
const saved=()=>cells.regs.filter(r=>!r.web||r.kept).map(r=>r.kept?{...r,date:r.kept,bytes:r.held}:r),whole=()=>cells.regs.filter(r=>!r.web||r.kept);
/* The regions of the site that hold trails in these squares and aren't saved here, with what each would take. */
const wanted=cs=>cells.regs.filter(r=>r.web&&!r.kept&&cs.some(c=>r.set.has(c)));
const names=l=>l.length>1?l.slice(0,-1).map(r=>r.name).join(', ')+' and '+l[l.length-1].name:l[0].name,size=l=>l.reduce((a,r)=>a+r.bytes,0);

/* ---- regions ---- */
/* Saved ones are listed as such, at the date they were saved. */
regions.mine=saved;
/* A map picture is a file the browser saves by itself, so it can't come along with the trails as on a phone. */
regions.ask=r=>regions.add(r.id);
/* With no signal only what is here counts. With signal the site's own regions do too. */
{let t;const f=()=>{clearTimeout(t);t=setTimeout(async()=>{if(!map||!map.style)return;await cells.sync();cells.view();if(sheet.id==='offline'&&!offline.busy)offline.est();else if(sheet.id==='regions')regions.list()},300)};addEventListener('online',f);addEventListener('offline',f)}

/* ---- areas ---- */
/* Trails are saved by the region: one file that search works with too. */
/* Sharp steepness comes from files that only the phone can read. */
const off=['hca','hus'];
{const f=offline.plan;offline.plan=b=>{const p=f(b),cs=p.trails&&C.cellsFor(b);for(const k of off)p[k]={by:0,none:1};if(!cs)return p;const l=p.regs=wanted(cs);if(l.length)p.trails={by:p.trails.by+size(l),need:p.trails.need+l.length};if(p.land&&p.land.have&&l.length)p.land={by:0,have:1,comes:1};return p};
 const g=offline.est;offline.est=()=>{g();const p=offline.p,d=$('#d_trails');if(!d||!p||!p.regs||!p.regs.length)return;d.textContent=`All of ${names(p.regs)}, with search`;if(p.land&&p.land.comes&&$('#d_land')){$('#d_land').textContent='Comes with the trails';$('#sz_land').textContent=''}};
 const h=strip.plan;strip.plan=c=>{const p=h(c),l=p.trails?wanted(C.cellsAlong(p.bs)):[];return l.length?{...p,by:p.by+size(l)}:p}}
/* Runs at the start of saving an area. Returns what didn't work. fresh: also get newer copies of regions that are here. */
offline.first=async(a,fresh)=>{const cs=offline.cells(a),l=[...wanted(cs),...(fresh?cells.regs.filter(r=>r.kept&&cs.some(c=>r.set.has(c))):[])],miss=[];let n=0;if(!l.length)return miss;if(!regions.cat)await regions.refresh();
  for(const r of l){if(offline.stop)break;const j=offline.job=jid++,c=regions.cat&&regions.cat.regions.find(c=>c.id===r.id);
    const e=await new Promise(ok=>{regions.side[j]=(s,x)=>{if(s==='p')offline.tell(`Trails of ${r.name}: ${mb(x)} of ${mb(r.bytes)}`,45*(n+x/r.bytes)/l.length);else{delete regions.side[j];ok(s==='err'?x:'')}};N.packGet(j,c?regions.url(c.file):r.id+'.blp',r.bytes,c?c.sha256:'')});
    if(e&&!offline.stop)miss.push(`trails of ${r.name}, because ${e}`);n++}
  offline.job=0;await cells.sync();search.stale=true;return miss};
/* Regions are fetched by the list of regions or by an area, and each hears only its own. */
regions.side={};{const f=nat.pk;nat.pk=(j,s,x)=>regions.side[j]?regions.side[j](s,x):f(j,s,x)}
/* On a wide screen the box is the map beside the panel, which some themes have on the right, and clear of the buttons. Counted from the map's own corner. */
const room=()=>{const m=map.getContainer().getBoundingClientRect(),q={l:14,t:16,r:m.width-14,b:m.height-34};
  for(const id of['#sheet','#side']){const r=$(id).getBoundingClientRect(),l=r.left-m.left,e=r.right-m.left,wide=r.width>r.height;if(!r.width||e<=0||l>=m.width||id==='#side'&&(wide||r.bottom<=m.top||r.top>=m.bottom))continue;/* The panel may still be on its way up from below. */if((l+e)/2<(q.l+q.r)/2)q.l=Math.max(q.l,e+14);else q.r=Math.min(q.r,l-14)}
  return q.r-q.l<120||q.b-q.t<120?{l:14,t:16,r:m.width-14,b:m.height-34}:q};
{const f=offline.bounds;offline.bounds=()=>{if(!wide())return f();const q=room(),a=map.unproject([q.l,q.t]),b=map.unproject([q.r,q.b]);return[a.lng,b.lat,b.lng,a.lat].map(v=>+v.toFixed(5))};
 const g=prep.here;prep.here=()=>{const p=here.at();if(!p||!wide())return g();const q=room(),m=map.getContainer();map.easeTo({center:p,zoom:9.3,bearing:0,pitch:0,duration:0,offset:[(q.l+q.r-m.clientWidth)/2,(q.t+q.b-m.clientHeight)/2]})}}
{const f=offline.show;offline.show=async()=>{const n=sheet.n;await N.measure();if(n===sheet.n)return f()}}

/* ---- ready for no signal? ---- */
prep.NAME.site='this website';
{const f=prep.trails,g=prep.check;
 /* Squares the site has trails for only count once their region is saved. */
 prep.trails=async b=>{const own=whole();return C.cellsFor(b).some(c=>cells.covers(c)&&!cells.covers(c,own))?true:f(b)};
 prep.check=async b=>{const l=await g(b);if(l&&!await N.store.site())l.push('site');return l}}

/* ---- keeping it ---- */
/* Browsers offer to install a page at a moment of their own. It is kept until the person asks. */
let offer=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();offer=e;if($('#ins'))advice()});addEventListener('appinstalled',()=>{offer=null;if($('#ins'))advice()});
const app=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true,apple=/iP(hone|ad|od)/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1,safari=/Safari\//.test(navigator.userAgent)&&!/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Android/.test(navigator.userAgent);
const advice=async()=>{const b=$('#sb');if(!$('#go'))return;const safe=await N.store.safe();if(!$('#go'))return;let x=$('#ins');if(!x)b.append(x=el('<div id="ins"></div>'));
  const t=app()?'':apple?'To keep saved areas on an iPhone or iPad, tap Share in the browser, then Add to Home Screen. Open Bushline from there and save your areas in that copy. Safari can delete what a page keeps after a week without a visit.':safari?'Safari can delete what a page keeps after a week without a visit. To stop that, choose File, then Add to Dock, and save your areas in that copy.':safe?'':'This browser may clear saved areas when the device runs low on space.'+(offer?' Installing Bushline makes that less likely.':'');
  x.innerHTML=(t||offer?'<h3>Keep it ready</h3>':'')+(t?`<p class="dim">${t}</p>`:'')+(offer?'<button class="btn" id="in" type="button">Install Bushline</button><p class="dim">It opens from its own icon, also with no signal.</p>':'');
  if($('#in'))$('#in').onclick=async()=>{const o=offer;offer=null;o.prompt();await o.userChoice.catch(()=>{});advice()}};
const extra={offline:b=>{if(!b.querySelector('#go'))return; // the same screen also shows a download that is going on
  for(const k of off)b.querySelector(`[data-k=${k}]`).closest('label').hidden=true;advice()},area:b=>{const a=$('#u');if(a&&whole().length)b.append(el('<p class="dim">Trails are saved by the region. To free their space too, delete the region under Offline, Download trails.</p>'))}};
{const f=window.open;window.open=(id,t,h)=>{const b=f(id,t,h);if(extra[id])extra[id](b);return b}}
})();
