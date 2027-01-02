/* Free camping: what a campsite costs, which public land usually allows camping, and how both join the Camping list in Near me.
   Loaded before near.js and app.js, whose names are only used once something is called. */
'use strict';
const camp={
  /* Free: the source says so. likely: public land where camping is usually free. unk: nothing about a price. The rest are not free, or not simply open to anyone. */
  SAY:{free:'Free',likely:'Usually free',unk:'Price not listed',permit:'Permit needed',park:'Park rules and fees',paid:'Paid',shut:'Private'},
  OK:['free','likely'],SITE:/^camp(_wild)?$/,
  /* What the source says about the price. Words such as "no garbage pick-up, so no camping fees" are read before "fee" alone. */
  cost(p){const t=p.t,acc=t.access||'',fee=(t.fee||'').trim().toLowerCase();
    if(/^(no|private|members|residents)$/.test(acc))return'shut';const none=/^(no|none|free|[$]?0+(\.0+)?( ?[a-z$]{1,3})?)$/.test(fee);
    if(fee&&!none&&!/^(unknown|donation)$/.test(fee))return'paid';if(/^permit$/.test(acc))return'permit';if(acc==='customers')return none?'unk':'paid';if(none)return'free';
    if(t.Fees!=null){const f=t.Fees.trim();if(/[$]\s*0*[1-9]|[$]\s*0*\.\d*[1-9]/.test(f))return'paid';return/^(free|none|no|n\/a|[$]?0(\.0+)?)[\s.!]*$/i.test(f)||/^((there (is|are)|this is a) )?(no[ -](camping |use |overnight )?(fees?|charge)\b(?! (for|to) (day|park))|free([,.;]| (of charge|camping|dispersed)\b))/i.test(f)?'free':/\b(fees?|charge|cost|price|pric(es|ing)|per night|rates?)\b/i.test(f)?'paid':'unk'}
    if(/^BC /.test(t.source||'')){const a=t.About||'';if(/[$]\s*\d/.test(a))return'paid';const no=/\b(no|without)[\s-]+((camping|user|overnight)\s+)?fees?\b(?!\s+(for|to)\s+(day|park))/gi,b=a.replace(no,'');return/\bfees?\b/i.test(b)?'paid':b!==a?'free':'unk'}
    return'unk'},
  /* What kind of land this is for a camper: ok where camping is usually free, park where a park's own rules apply, no where camping is barred or has rules of its own, or nothing certain. */
  land(l){const d=l.d||'';if(l.s==='on')return/^(general use|enhanced management)/i.test(d)?'ok':/^provincial park/i.test(d)?'park':/reserve|wilderness|wildlife|protected|recommended/i.test(d)?'no':'';
    if(l.s==='us'){if(/^(XA|RA)$/.test(l.x||''))return'no';if(/^NPS\b/i.test(d))return'park';return/^(BLM|USFS|FS)\b/i.test(d)?'ok':'no'}if(l.s==='ca'){const k=caLand.kind(l);return k==='crown'?(caLand.RULES[l.r]||{}).ok?'ok':'':k==='park'?'park':'no'}return''}, // agencies' records can overlap, and then the stricter one counts,
  type:l=>l.s==='on'||l.s==='ca'?'Crown land':/^BLM/i.test(l.d)?'BLM land':'National forest land',
  /* Is a point inside these polygons? The first ring of each is its outline and the rest are holes. */
  within(ps,x,y){for(const p of ps){let inn=false;for(const r of p)for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if(a[1]>y!==b[1]>y&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inn=!inn}if(inn)return true}return false},
  box(ps){const b=[180,90,-180,-90];for(const p of ps)for(const c of p[0]){if(c[0]<b[0])b[0]=c[0];if(c[1]<b[1])b[1]=c[1];if(c[0]>b[2])b[2]=c[0];if(c[1]>b[3])b[3]=c[1]}return b},
  /* The land in one square, ready for many "is this inside?" questions. */
  areas(ls){const o={ok:[],park:[],no:[]};ls.forEach((l,i)=>{const k=camp.land(l);if(k)o[k].push({l,i,ps:l.p.map(p=>({p:[p],b:camp.box([p])}))})});return o},
  hit:(a,x,y)=>a.ps.some(({p,b})=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]&&camp.within(p,x,y)),
  /* The closest place to c where one of these ways runs inside each named area. Land with no mapped way in it is left out: nobody could drive there. */
  reach(A,ways,c,most=4000){if(!A.ok.length)return[];let n=0;for(const w of ways)n+=w.g.length/2;const step=Math.max(1,Math.ceil(n/most)),P=[],kx=Math.cos(c[1]*Math.PI/180);
    for(const w of ways)for(let i=Math.min(step>>1,w.g.length/2-1);i<w.g.length/2;i+=step){const x=w.g[2*i]/1e5,y=w.g[2*i+1]/1e5;P.push({x,y,w,d:((x-c[0])*kx)**2+(y-c[1])**2})}
    P.sort((a,b)=>a.d-b.d);const U=new Map;for(const a of A.ok){const k=camp.key(a.l);if(!U.has(k))U.set(k,[]);U.get(k).push(a)}
    const o=[];for(const[k,L]of U)for(const p of P){const a=L.find(a=>camp.hit(a,p.x,p.y));if(a&&!A.park.concat(A.no).some(b=>camp.hit(b,p.x,p.y))){o.push({key:k,l:a.l,i:a.i,q:[p.x,p.y],w:p.w});break}}return o},
  LAND:/land$/,
  key:l=>l.s+'|'+(l.id||l.n||'')+'|'+l.d,
  /* The same campsite is often in two sources under nearly the same name. One line is kept, and a price in either counts. */
  plain:n=>n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(recreation|rec|forest service|provincial|dispersed|the)\b|\b(site|area|campground|campsite|campgrounds|campsites|camping|camp)s?\b/g,' ').replace(/[^\p{L}\p{Nd}]+/gu,' ').trim(),
  RANK:['shut','paid','permit','park','free','likely','unk'],
  twins(L,hav,far=800){const M=new Map,o=[];for(const e of L){const n=camp.SITE.test(e.p.k)&&e.p.t.name?camp.plain(e.p.t.name):'';if(!n){o.push(e);continue}
      let l=M.get(n);if(!l)M.set(n,l=[]);const i=l.findIndex(j=>(o[j].p.t.source||'')!==(e.p.t.source||'')&&hav(o[j].q,e.q)<far);if(i<0){l.push(o.push(e)-1);continue}
      const g=o[l[i]],best=camp.RANK.indexOf(e.cost)<camp.RANK.indexOf(g.cost)?e.cost:g.cost,keep=e.p.t.source&&!g.p.t.source?e:g;o[l[i]]={...keep,cost:best,d:g.d}}return o},

  /* ---- in the Camping list ---- */
  /* Called once for each square as it is read: prices for its campsites, and an entry for each piece of public land a vehicle can reach. */
  take(X,x,e,P){const A=camp.areas(x.l||[]);const miss=(x.miss||[]).some(m=>camp.LAND.test(m));if(miss||e.half&&camp.source(e.id)==='on'||x.noland&&!camp.got(e.id,x.l||[]))X.bare.push({...e,miss}); // half: the region brought US land, but Ontario's side isn't here yet
    for(const s of P){if(!camp.SITE.test(s.p.k))continue;s.cost=camp.cost(s.p);if(s.cost!=='unk')continue;if(A.park.some(a=>camp.hit(a,...s.q)))s.cost='park';else if(s.p.k==='camp_wild'&&A.ok.some(a=>camp.hit(a,...s.q))&&!A.no.some(a=>camp.hit(a,...s.q)))s.cost='likely'}
    if(!A.ok.length)return;const V=['truck','atv','moto'],W=x.w.filter(w=>{const k=C.kind(w.t);return k!=='road'&&!reps.shut(w)&&V.some(m=>C.can(w.t,m))}).concat(x.g.filter(w=>!w.x&&!reps.shut(w)&&V.some(m=>Rules.usable(w,m))));
    for(const r of camp.reach(A,W,X.c)){const n=r.w.t&&(r.w.t.name||r.w.t.ref)||r.w.n||'';X.P.push({p:{k:'land',i:r.key,t:{name:r.l.n||camp.type(r.l)}},q:r.q,d:C.hav(X.c,r.q),cost:'likely',land:r.key,r:e.id+'|l|'+r.i,ty:camp.type(r.l),s:r.l.s,r0:r.l.r,q0:r.l.q,by:n||'an unnamed '+(r.w.t&&C.kind(r.w.t)==='gravel'?'road':'track')})}
    /* The closest stretch of a forest road where the official map allows camping beside it. */
    const F={...A,ok:A.ok.filter(a=>roadcamp.FS.test(a.l.d))},M=F.ok.length?roadcamp.ways(x.g.filter(w=>!reps.shut(w)&&!acc.mark(w)&&V.some(m=>Rules.usable(w,m)))):[];
    if(M.length)for(const r of camp.reach(F,M,X.c)){const g=r.w.rc,key='road|'+r.key;X.P.push({p:{k:'land',i:key,t:{name:r.w.n||'Forest road '+roadcamp.id(g)}},q:r.q,d:C.hav(X.c,r.q),cost:'likely',land:key,r:e.id+'|l|'+r.i,ty:'Beside a forest road',s:r.l.s,rc:g,by:r.w.n||'a forest road'})}},
  /* How dark the sky is at each entry not looked at yet. */
  skies:X=>X.sp=(X.sp||Promise.resolve()).then(async()=>{for(;X.sk<X.P.length;X.sk++){const e=X.P[X.sk];if(e.cost)e.sky=sky.covers(e.q)?await sky.at(e.q).catch(()=>-1):-1}}), // one at a time: a new search can start while the last one still looks
  /* A closure the source reports. Forest Service sites are often closed only for the winter, so those stay in the Free list with a note. */
  shut:e=>{const t=e.p.t;return/\w{3}/.test(t.Closure||'')?'Closure notice':/closed/i.test(t.Status||'')?'Closed when copied':''},
  fits:(e,o)=>(!o.ct||!/clos(ed|ure)/i.test(e.p.t.Closure||''))&&(!o.ct||camp.OK.includes(e.cost)||o.ct==='m'&&e.cost==='unk')&&(!o.sk||e.sky>=0&&e.sky<=+o.sk),
  /* What the list shows, nearest first. The same land comes up again only when it is over 15 km further on. */
  list(X,o,sure){const key=X.P.length+'|'+sure;if(X.cl&&X.cl.key===key)return X.cl.L.filter(e=>(!o.pk||e.p.k===o.pk)&&camp.fits(e,o));
    const U=new Map,L=camp.twins(X.P.filter(e=>(PG[e.p.k]==='camp'||e.land)&&e.d<=sure).sort((a,b)=>a.d-b.d),C.hav).filter(e=>{if(!e.land)return true;let l=U.get(e.land);if(!l)U.set(e.land,l=[]);if(l.some(q=>C.hav(q,e.q)<15e3))return false;l.push(e.q);return true});
    X.cl={key,L};return camp.list(X,o,sure)},
  more:(X,o,sure)=>o.ct==='f'?camp.list(X,{...o,ct:'m'},sure).filter(e=>e.cost==='unk').length:0,
  dark:e=>e.sky>=0&&e.sky<3?sky.key[e.sky][1]+' sky':'',
  row(e){const t=e.p.t,shut=camp.shut(e);
    return[e.land?e.ty===t.name?'':e.ty:KN[e.p.k],e.cost?camp.SAY[e.cost]:'',shut,e.land&&!e.rc?'reached by '+E(e.by):'',camp.dark(e),km(e.d)+' away'].filter(Boolean).join(' · ')},
  /* Opens a line of the list, with what is known about camping there first. */
  async open(e){if(e.land&&!await cells.item(e.r).catch(()=>0)){toast('That land is no longer on this phone');finder.X=null;return finder.show()}
    const c=e.cost,t=e.p.t.name||KN[e.p.k],sk=e.sky>=0?`<p class="dim">Night sky: ${sky.key[e.sky][1].toLowerCase()}</p>`:'',W={free:'Marked as free to camp. Check the sign on site.',likely:e.land?'':'On public land where camping is usually free. Some wilderness areas need a paid permit, so check before you go.',unk:'No price is listed. It may be free or not.',permit:'You need a permit to camp here.',park:'Inside a park, so its permits and fees apply.',paid:'There is a fee to camp here.',shut:'Marked as private or closed to the public.'}[c]||'';
    if(!e.land)return place(e.p,c?{t,h:`${camp.shut(e)?`<div class="warn">${camp.shut(e)}. ${E(e.p.t.Closure||'It may only be closed for the season.')}</div>`:''}<p><b>${camp.SAY[c]}.</b> ${W}</p>${sk}`}:null);
    if(e.rc)return detail(e.q,[{layer:{id:'land'},properties:{r:e.r}}],{t,h:`<p><b>Usually free to camp beside.</b> This is a spot along the road, not a marked campsite.</p>${roadcamp.html(e.rc,e.q)}<p>Look for private land signs before you set up.</p>${sk}`});
    const us=e.s==='us',blm=e.ty==='BLM land';
    detail(e.q,[{layer:{id:'land'},properties:{r:e.r}}],{t,h:`<p><b>${e.ty}, usually free to camp on.</b> This is where ${E(e.by)} runs through it, not a marked campsite.</p>`+
      (e.s==='ca'?caLand.rule({r:e.r0})+(e.q0?caLand.ROUGH:''):us?blm?'<p>Usually up to 14 days in any 28, unless posted. <a href="https://www.blm.gov/programs/recreation/camping">BLM camping rules</a></p>':'<p>Often up to 14 days, but each forest sets its own limit and how far you may drive off the road. Some wilderness areas need a paid permit. Its motor vehicle use map says where.</p>':
        '<p>Up to 21 days on one site each year. North of the French and Mattawa rivers, most visitors from outside Canada need a paid permit, about $11 a night each, and can\'t camp in the green zones. <a href="https://www.ontario.ca/page/recreational-activities-on-crown-land">Ontario\'s rules</a></p>')+'<p>Look for private land signs and fire bans before you set up.</p>'+sk})},
  /* What the list can't know here, and a way to load the land when there is a signal. */
  note(X){if(camp.busy)return`<p class="dim">${camp.busy}</p>`;if(!X.q.length||X.q[0].d>3e4)return'';const here=Math.floor(X.c[0]*4)+'_'+Math.floor(X.c[1]*4),own=cells.regs.filter(r=>r.set.has(here)),ca=own.some(r=>r.country==='Canada'),L=camp.near(X),has=(own.some(r=>r.country==='United States')||caLand.has(here))&&!X.bare.some(e=>e.id===here); // has: the region brought its land, as in Alaska, where there is no live source
    if(!has&&!camp.source(here)&&(ca||!L.length))return`<p class="dim">${ca?'Crown land here comes with a newer copy of your trail region. Update the region under Offline to add it.':'Public land is only known for Canada and the US, so this lists campsites only.'}</p>`;
    if(has&&!L.length){const rs=own.map(r=>caLand.CODE[r.id]),r=rs[0];if(rs.length&&rs.every(r=>r&&!(caLand.RULES[r]||{}).ok))return`<p class="dim">${r==='AB'?'Alberta asks for a pass to camp on much of its public land, so that land isn\'t listed as free.':`This lists campsites only, because Bushline doesn\'t have ${caLand.NAME[r]}\'s rules for camping on Crown land.`}</p>`}
    if(!L.length)return'';const e=L[0],on=N.online(),mb=L.reduce((a,e)=>a+(camp.source(e.id)==='us'?2.5:.1),0),go=e.miss?'Try again':e.d?'Load more':'Load it';
    return`<div class="cov"><span>${e.miss?`Some public land ${e.d?`from about ${km(e.d)} away`:'near here'} couldn\'t be loaded.`:e.d?`Public land is only listed up to about ${km(e.d)} away.`:'Public land near here isn\'t on this phone yet.'}${on?mb<2?'':` ${e.miss?'That':e.d?'Loading more':'Loading it'} takes about ${Math.round(mb)} MB.`:' You can load it when you have a signal.'}</span>${on?`<button data-g="land">${go}</button>`:''}</div>`},
  /* Whether this square's land is here. A region in Canada brings its own side of a border square, and the other side may still be missing. */
  got(id,l){const s=camp.source(id);return s?l.some(o=>o.s===s):l.length>0||caLand.has(id)},
  /* Which government server has land for a square: the same split as fetchCell, less the squares of regions that lie elsewhere. */
  source(id){const b=C.cellBox(id),m=(b[0]+b[2])/2,top=usTop(m),own=cells.regs.filter(r=>r.set.has(id)),all=f=>own.length&&own.every(f);
    if(b[1]<top&&m>-125&&m<-66.8&&b[3]>24&&!usLand.has(id)&&!all(r=>/^(Canada|Mexico)$/.test(r.country)))return'us';
    return!caLand.on(id)&&b[2]>-95.2&&b[0]<-74.3&&b[3]>41.6&&b[1]<56.9&&b[3]>top-.6&&!all(r=>r.country!=='Canada'||/^(quebec|manitoba)$/.test(r.id))?'on':''},
  /* The closest squares without land, a few at a time. */
  near:X=>X.bare.filter(e=>e.d<=Math.min(finder.lim(),1e5)&&camp.source(e.id)).slice(0,9),
  /* Land squares inside a region are small, so many are kept, on a list of their own: they must not push out trails loaded around a searched place. Squares of saved offline areas are never dropped. */
  KEEP:200,
  async drop(o,L){if(!L.length)return;const used=new Set((await Promise.all(keys('area/').map(kv))).filter(Boolean).flatMap(offline.cells)),lv=await kv('sys/live')||{};
    for(const c of L){delete o[c];if(used.has(c)||lv[c])continue;N.del('cell/'+c);N.del('idx/'+c);if(!cells.pack.has(c))cells.have.delete(c);cells.mem.delete(c)}put('sys/land',o);cells.gen++;cells.key='';search.stale=true},
  /* After a region is deleted, its land squares have no trails left, so they go too. */
  async sweep(){const o=await kv('sys/land');if(o)await camp.drop(o,Object.keys(o).filter(c=>!cells.covers(c)))},
  async load(X){const L=camp.near(X);if(camp.busy||!L.length)return;if(offline.busy||live.busy)return toast('Wait for the other download to finish');offline.stop=false;live.busy='public land';let bad=0,n=0;const tell=s=>{camp.busy=s;if(sheet.id==='find')finder.note()};
    try{for(const e of L){tell(`Loading public land, part ${n+1} of ${L.length}. You can use the list meanwhile.`);
      try{const m=await fetchCell(e.id,true,()=>{});if(m.some(v=>camp.LAND.test(v)))bad++;if(cells.covers(e.id)){const o=await kv('sys/land')||{};o[e.id]=Date.now();put('sys/land',o)}}catch(x){bad++;if(offline.stop)break}if(++n<L.length)await sleep(500)}
      const o=await kv('sys/land')||{};await camp.drop(o,Object.keys(o).sort((a,b)=>o[b]-o[a]).slice(camp.KEEP))}
    finally{camp.busy='';live.busy=''}
    cells.key='';route.g=null;cells.view();if(bad)toast('Some public land couldn\'t be loaded');if(sheet.id!=='find')return;if(finder.o.w!=='camp')return finder.note();
    /* The list is read again where it was, once no finger is on it. */
    while(Date.now()-finder.hold<400)await sleep(100);if(sheet.id!=='find')return;const y=$('#sb').scrollTop,k=finder.n,r=finder.show();finder.n=k;await r;if(sheet.id==='find'&&finder.o.w==='camp')$('#sb').scrollTop=y}};
if(typeof module!=='undefined')module.exports=camp;
