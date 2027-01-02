/* What themes show while no panel is open: the trails in view as a list, cards or a table, quick search buttons, a sentence to fill in, or the map key. Also the extra part some themes put on the card of a trail (`hero`).
   Which theme shows what is in themes.js. Every figure comes from the same sums as Trail facts. Loaded before app.js. */
'use strict';
const home={key:'',rows:[],turn:0,t:0,got:new Map,sort:'near',up:1,d:'',len:'',MAX:{list:12,cards:12,table:40},
  kind(){const h=look.now.home;return h?look.wide()?h.wide:simple.on()?'':h.phone:''},
  /* How much of the bottom it covers on a phone, with the buttons under it. */
  tall:()=>grow(look.now.phone.tab+home.h),on:false,h:0,
  hide(){home.turn++;if(!look.wide()){home.on=false;$('#home').hidden=true;home.size()}look.place();if(look.wide()&&home.on)home.mark()},
  soon(){clearTimeout(home.t);home.t=setTimeout(home.draw,160);look.place()},
  /* On a wide screen it stays beside or under a panel. On a phone it makes way, and for a drive too. */
  draw(){const k=home.kind(),e=$('#home'),W=look.wide(),show=!!k&&look.up()&&!nav.on&&(W||!sheet.id)&&(W&&k==='sentence'||$('#safe').hidden);
    if(!show){home.on=false;home.key='';e.hidden=true;e.className='';home.size();return}
    home.on=true;if(e.className!==k){e.className=k;e.innerHTML='';home.key=''}e.hidden=false;
    if(k==='quick')home.quick(e);else if(k==='key')home.legend(e);else if(k==='sentence')home.ask(e);else home.trails(e,k);home.size()},
  size(){home.h=look.wide()||sheet.id||nav.on?0:$('#home').offsetHeight+(look.now.phone.bar||0);document.documentElement.style.setProperty('--home',home.h+'px')},
  legend(e){if(!e.firstChild)e.innerHTML=[1,2,3,4].map(d=>`<span>${gradeIcon(d)}${GR[d]}</span>`).join('')},
  quick(e){if(e.firstChild)return;const near=(w,x={})=>{Object.assign(finder.o,{from:here.at()?'me':'map',w,pk:'',k:'',d:'',ct:'',sk:'',...x});finder.f='';finder.show()},word=v=>{search.show();const q=$('#sq');q.value=v;q.dispatchEvent(new Event('input'))};
    const B=[['trail','Trails','M2 16V8h11v8M13 11h5l3 3v2h-2M6 16h9M4.500 18a2 2 0 104 0 2 2 0 10-4 0M15 18a2 2 0 104 0 2 2 0 10-4 0',()=>near('trail')],['camp','Camping','M3 20L12 5l9 15zM12 12l-4 8h8z',()=>near('camp')],['fuel','Fuel','M5 20V5h9v15zM7 8h5M14 11h3v6a1.500 1.500 0 003 0V9l-3-3M4 20h11',()=>word('fuel')],['water','Water','M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z',()=>word('water')]];
    for(const[c,n,d,f]of B){const b=el(`<button type="button" class="${c}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${n}</button>`);b.onclick=f;e.append(b)}},

  /* ---- "Show me any trail for my 4x4 within 15 mi of Moab, Utah" ----
     Each underlined word is a select laid over its own text. They set the same choices as the finder in near.js, which does the looking up: in its own panel on a phone, and in a list beside the map on a wide screen. */
  spot:null,began:false,
  /* Where it looks: 'map', 'me' or 'at', a place from Search. spot stands for the middle of the map as it was when the finder's panel opened. */
  from:()=>{const o=finder.o;return o.from==='at'&&o.at!==home.spot?'at':o.from==='me'&&here.at()?'me':'map'},
  WORDS:{d:()=>['Difficulty',finder.o.d,finder.opts('d').map(([v,n])=>[v,{'':'any trail','0':'trails not rated'}[v]||n.toLowerCase()+' trails'])],
    m:()=>['Vehicle',S.mode,MODES.map(([v,n])=>[v,v==='hike'?'hiking':'my '+(v==='moto'||v==='car'?n.toLowerCase():n)])],
    r:()=>['Distance',String(finder.o.r),[...new Set([5,10,15,25,50,100,finder.o.r])].filter(v=>v).sort((a,b)=>a-b).concat(0).map(v=>[String(v),v?range.u(v):'any distance'])],
    p:()=>['Place',home.from(),[['map',home.where()||'the middle of the map'],...(here.at()?[['me',here.v?here.name():'my location']]:[]),...(finder.o.at&&finder.o.at!==home.spot?[['at',finder.o.at.n]]:[]),['new','Another place']]]},
  ask(e){const o=finder.o,W=look.wide();if(!home.began){home.began=true;if(o.r===50)o.r=imp()?15:25;if(o.from==='me'&&!here.v)o.from='map'}
    const word=k=>{const[n,v,l]=home.WORDS[k]();return`<span class="w ${k}"><span aria-hidden="true">${E(l.find(x=>x[0]===v)[1])}</span><select data-w="${k}" aria-label="${n}">${l.map(([a,b])=>`<option value="${E(a)}"${a===v?' selected':''}>${E(b)}</option>`).join('')}</select></span>`};
    const h=`<div class="say">Show me ${word('d')} for ${word('m')} within ${word('r')} of ${word('p')}</div>`,key=W+h;
    if(home.key!==key){/* Only the words change, so the list stays, and so does the keyboard's place. */const was=document.activeElement&&document.activeElement.dataset.w;home.key=key;if(!e.firstChild||!!e.querySelector('.got')!==W)e.innerHTML='<div class="ask"></div>'+(W?'<div class="got"><p class="hn" role="status">Looking</p></div>':'<button type="button" class="btn">Show trails</button>');
      e.querySelector('.ask').innerHTML=h;if(was)e.querySelector(`[data-w="${was}"]`).focus();e.onchange=v=>home.said(v.target);e.onclick=v=>{const r=v.target.closest('[data-i]');if(r)home.pick(home.rows[+r.dataset.i]);else if(v.target.closest('.btn'))home.full()}}
    if(W&&!sheet.id)home.seek(e)},
  said(t){const k=t.dataset.w,v=t.value,o=finder.o;if(k==='p'&&v==='new'){t.value=home.from();return search.show(x=>{o.at={n:x.k==='camps'&&x.go.at?x.go.at.n:x.k==='Coordinates'?pos(x.p):x.n,p:x.p};o.from='at';close();map.jumpTo({center:x.p,zoom:Math.max(10,Math.min(13,map.getZoom()))});home.soon()},'Trails near','<p>Type a place or coordinates.</p>','')}
    if(k==='d')o.d=v;if(k==='r')o.r=+v;if(k==='p')o.from=v;if(sheet.id)close();if(k==='m'){S.mode=v;saveS();daily.home(v);cells.key='';cells.view()}if(k==='p'&&v!=='map')map.easeTo({center:v==='at'?o.at.p:here.at()});home.draw()},
  plain:()=>Object.assign(finder.o,{w:'trail',any:false,k:'',u:'',s:'near'}),
  /* The finder's own panel, with the choices in the sentence. */
  full(){const o=home.plain();o.from=home.from();if(o.from==='map'){o.at=home.spot={n:home.where()||'the middle of the map',p:look.mid()};o.from='at'}finder.f='';finder.show()},
  seeking:'',
  async seek(e){const o=finder.o,f=home.from(),c=f==='me'?here.at():f==='at'?o.at.p:look.mid(),key=[S.mode,o.d,o.r,S.units,S.uD,S.uH,reps.n,cells.gen,cells.have.size,c.map(v=>v.toFixed(3))].join('|'),x=e.querySelector('.got');if(x.dataset.key===key||home.seeking===key)return;home.seeking=key;
    const on=()=>home.seeking===key&&x.isConnected&&!sheet.id;home.plain();o.from=f;finder.begin(c);let L=[];
    try{if(!await finder.run({on,n:20}))return;let B=finder.best();/* Stubs and campground loops would crowd out the trails. The button under the list has them all. */if(B.some(g=>g.len>=800))B=B.filter(g=>g.len>=800);const names=new Set(B.filter(g=>g.k!=='gov').map(g=>Facts.flat(g.n)));
      /* A government copy of the same trail adds nothing. */
      for(const g of B.filter(g=>g.k!=='gov'||!names.has(Facts.flat(g.n))).slice(0,12)){const q=g.L.reduce((a,b)=>b.near<a.near?b:a),s=await cells.load(q.at),i=s?(g.k==='gov'?s.g:s.w).findIndex(w=>w.i===q.ids[0]):-1;if(!on())return;if(i>=0)L.push({n:g.n,w:(g.k==='gov'?s.g:s.w)[i],k:g.k,at:g.p,r:q.at+'|'+(g.k==='gov'?'g':'w')+'|'+i,g:g.d,len:g.len,near:g.near})}
      x.dataset.key=key;home.rows=L;x.scrollTop=0;
      x.innerHTML=L.map((t,i)=>`<button type="button" class="ht" data-i="${i}">${t.g?gradeIcon(t.g):'<i class="g0"></i>'}<span class="n">${E(t.n)}<small>${GR[t.g]||'Not rated'}, ${km(t.near)} away</small></span><b>${km(t.len)}</b></button>`).join('')+(L.length?'':`<p class="hn" role="status">${finder.X.q.length?`No trails like that ${finder.where()}.`:'No trails here yet.'}</p>`)+'<button type="button" class="btn">All trails and filters</button>';
      home.mark();for(const[i,t]of L.entries()){const a=await home.info(t.w).catch(()=>null),b=x.querySelector(`[data-i="${i}"] b`);if(x.dataset.key!==key||!b)return;if(a)b.textContent=km(a.len)+(a.more?'+':'')}
    }finally{if(home.seeking===key)home.seeking=''}},

  /* ---- the trails in view ---- */
  /* Named trails the chosen vehicle can use, closest to the middle of the map first. null: too far out to say. */
  find(){const b=map.getBounds(),B=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()];if(map.getZoom()<9)return null;const ids=C.cellsFor(B).filter(i=>cells.have.has(i));if(ids.length>30)return null;
    const mid=look.mid(),kx=Math.cos(mid[1]*Math.PI/180),q=B.map(v=>v*Q),G=new Map,seen=new Set;
    for(const id of ids){const c=cells.mem.get(id);if(!c)continue;for(const[l,gov]of[[c.w,0],[c.g,1]])l.forEach((w,i)=>{if(seen.has(w.i))return;const n=Facts.known(w),k=gov?'gov':C.kind(w.t);if(!n||k==='road'||!S.show[k]||!(gov?!w.x&&Rules.usable(w,S.mode):C.can(w.t,S.mode))||gov&&/\b(parking|office|admin|driveway)\b/i.test(n))return;
      let d=1/0,at=0;for(let j=0;j<w.g.length;j+=2){const x=w.g[j],y=w.g[j+1];if(x<q[0]||x>q[2]||y<q[1]||y>q[3])continue;const e=Math.hypot((x/Q-mid[0])*kx,y/Q-mid[1]);if(e<d){d=e;at=j}}if(d===1/0)return;seen.add(w.i);
      const f=Facts.flat(n),g=G.get(f),o={n,w,k,d,at:[w.g[at]/Q,w.g[at+1]/Q],r:id+'|'+(gov?'g':'w')+'|'+i,g:reps.grade(w),len:Facts.len(w)};
      if(!g)G.set(f,o);else{/* A government copy of the same trail adds nothing. */const len=g.k==='gov'===(k==='gov')?g.len+o.len:Math.max(g.len,o.len);if(g.k==='gov'&&k!=='gov'||g.k==='gov'===(k==='gov')&&d<g.d)G.set(f,{...o,len,d:Math.min(d,g.d)});else{g.len=len;g.d=Math.min(d,g.d)}}})}
    /* Stubs and campground loops would crowd out the trails. */
    return[...G.values()].filter(x=>x.len>=400).sort((a,b)=>a.d-b.d)},
  /* The whole trail: length, difficulty, whether it is open, time, and with `hills` its climb and heights. Kept, because the map comes back to the same trails. */
  info(w,hills){const k=[w.i,S.mode,reps.n,cells.gen,new Date().toDateString()].join('|'),m=home.got;let o=m.get(k);if(!o){o={a:home.sum(w)};m.set(k,o);if(m.size>300)m.delete(m.keys().next().value);o.a.catch(()=>m.delete(k))}
    if(!hills)return o.a;return o.b=o.b||o.a.then(x=>home.hills(x)).then(x=>{if(x.why)o.b=null;return x})},
  async sum(w){const r=await Facts.gather(w,id=>cells.load(id)),L=r.L,M=w.who?Facts.once(L):L,len=M.reduce((a,x)=>a+Facts.len(x),0),gs=[],seen=new Set,yes=()=>true;
    if(!w.who)for(const id of new Set(L.flatMap(x=>[...Facts.squares(x)]))){const x=await cells.load(id);for(const g of x?x.g:[])if(!seen.has(g.i)){seen.add(g.i);gs.push({...g,_b:Facts.box(g.g,0)})}}
    const s=await facts.season(L,gs,S.mode,yes),mode=facts.mode(L),rated=Facts.share(M,x=>reps.grade(x)).filter(x=>x[0]);
    return{L,M,len,more:r.cut||r.edge,g:rated.length?rated[0][0]:0,how:Pace.grade(Facts.share(M,x=>reps.grade(x))),open:home.state(s),words:glance.open(s,S.mode,mode===S.mode),t:glance.trail(M,mode),w}},
  /* Same limits as glance.open(). */
  state({o,tot,own}){const bad=o.closed+o.no;return o.closed>=.97*tot?'closed':o.no>=.97*tot?'no':bad>=20||bad&&own?'some':o.open>=.97*tot?'open':o.open>=20?'part':'unk'},
  ST:{open:['✓','Open'],closed:['✕','Closed'],no:['✕','Not allowed'],some:['!','Partly closed'],part:['?','Partly listed'],unk:['?','Not known']},
  async hills(x){const H=Facts.chains(x.M);for(const h of H)Object.assign(h,Geo.spread(h.c),{road:!/^(hike|bike)$/.test(x.w.who?'gov':C.kind(x.w.t))});const r=await facts.heights(H,()=>true);if(!r||r.why)return{...x,H,why:1};
    const k=Facts.hills(H,r.px),m=H[0];return{...x,H,up:k.up,lo:Math.min(...m.e),hi:Math.max(...m.e),deg:k.st?Math.round(k.st.deg):null,e:k.turn?m.e.slice().reverse():m.e,ends:k.loop?null:k.turn?[k.from,k.to]:[k.from,k.to]}},

  where:()=>$('#at').textContent.split(', ').slice(0,2).join(', '),
  title:k=>k==='cards'?'Trails near here for your '+MODES.find(m=>m[0]===S.mode)[1].replace(/^(Dirt|Hike|Daily)/,c=>c.toLowerCase()):look.now.id==='board'?(k==='table'?'Trails around ':'Around ')+(home.where()||'here'):'Trails in view',
  trails(e,k){const l=home.find(),key=[k,S.mode,S.units,S.uD,S.uH,home.sort,home.up,home.d,home.len,l&&l.map(x=>x.w.i).join()].join('|');const h=e.querySelector('h2');if(key===home.key){if(h)h.textContent=home.title(k);return}home.key=key;
    const y=e.querySelector('.hl')&&e.querySelector('.hl').scrollTop,turn=++home.turn;let L=l||[];if(k==='table')L=home.sift(L);const cut=L.length-home.MAX[k];L=home.rows=L.slice(0,home.MAX[k]);
    const none=!l?'Zoom in to see trails.':!l.length?cells.have.size?'No named trails here for what you drive. Move the map or zoom out.':window.SITE?'No trails here yet.':'Get trails under Offline, then they are listed here.':'Nothing fits these filters.';
    const sel=(id,n,o,v)=>`<select id="${id}" aria-label="${n}">${o.map(([a,b])=>`<option value="${a}"${a===v?' selected':''}>${b}</option>`).join('')}</select>`,lens=imp()?[['','Any length'],['0-8047','Under 5 mi'],['8047-32187','5 to 20 mi'],['32187-1e9','Over 20 mi']]:[['','Any length'],['0-10000','Under 10 km'],['10000-30000','10 to 30 km'],['30000-1e9','Over 30 km']];
    const head=`<div class="hh"><h2>${E(home.title(k))}</h2>${k==='list'?sel('hm','Vehicle',MODES,S.mode):''}</div>`+(k==='table'?`<div class="hf">${sel('hm','Vehicle',MODES,S.mode)}${sel('hd','Difficulty',[['','Any difficulty'],['1','Easy'],['2','Moderate'],['3','Hard'],['4','Extreme'],['0','Not rated']],home.d)}${sel('hn','Length',lens,home.len)}</div>`:'');
    const sign=g=>g?gradeIcon(g):'<i class="g0"></i>',cols=[['n','Trail'],['g','Difficulty'],['len','Length'],['up','Climb'],['deg','Steepest'],['open','Open today']];
    e.innerHTML=head+(!L.length?`<p class="hn">${none}</p>`:k==='table'?`<div class="hl"><table><thead><tr>${cols.map(([c,n])=>`<th${home.sort===c?` aria-sort="${home.up>0?'ascending':'descending'}"`:''}>${/^(up|deg|open)$/.test(c)?n:`<button type="button" data-c="${c}">${n}</button>`}</th>`).join('')}</tr></thead><tbody>${L.map((x,i)=>`<tr data-i="${i}"><td><button type="button">${E(x.n)}</button></td><td>${sign(x.g)}<span>${GR[x.g]||'Not rated'}</span></td><td>${km(x.len)}</td><td>…</td><td>…</td><td>…</td></tr>`).join('')}</tbody></table>${cut>0?`<p class="dim">And ${cut} more. Zoom in to see them.</p>`:''}<p class="dim">"Not known" means the map data gives no dates. Signs and gates on the ground override this board.</p></div>`:
      `<div class="hl">${L.map((x,i)=>`<button type="button" class="ht" data-i="${i}">${k==='list'?sign(x.g):''}<span class="n">${E(x.n)}</span><span class="s">${k==='cards'?sign(x.g)+`<span>${GR[x.g]||'Not rated'}</span>`:''}<b>${km(x.len)}</b><em></em></span><i class="lamp" hidden></i></button>`).join('')}</div>`);
    if(y)e.querySelector('.hl').scrollTop=y;const on=(q,f)=>{const x=e.querySelector(q);if(x)x.onchange=()=>f(x.value)};
    on('#hm',v=>{S.mode=v;saveS();daily.home(v);cells.key='';cells.view()});on('#hd',v=>{home.d=v;home.draw()});on('#hn',v=>{home.len=v;home.draw()});
    e.onclick=v=>{const c=v.target.closest('[data-c]'),r=v.target.closest('[data-i]');if(c){home.up=home.sort===c.dataset.c?-home.up:1;home.sort=c.dataset.c;return home.draw()}if(r)home.pick(home.rows[+r.dataset.i])};
    home.mark();home.fill(e,k,turn)},
  sift(l){const[a,b]=(home.len||'0-1e9').split('-').map(Number),s=home.sort;l=l.filter(x=>(home.d===''||x.g===+home.d)&&x.len>=a&&x.len<b);if(s!=='near')l=l.slice().sort((x,y)=>home.up*(s==='n'?x.n.localeCompare(y.n):x[s]-y[s]));return l},
  /* The rows are on screen at once with what the map knows. The rest is added one trail at a time. */
  async fill(e,k,turn){await sleep(250);const on=()=>turn===home.turn&&home.on;for(let i=0;i<home.rows.length&&on();i++){const x=home.rows[i],r=()=>e.querySelector(`[data-i="${i}"]`);try{let a=await home.info(x.w);if(!on())return;
      const say=km(a.len)+(a.more?'+':''),[c,n]=home.ST[a.open],lamp=`<i class="lamp ${a.open}" aria-hidden="true">${c}</i>`;
      if(k==='table'){const t=r().cells;t[2].textContent=say;t[5].innerHTML=lamp+`<span>${n}</span>`;a=await home.info(x.w,1);if(!on())return;const u=r().cells;u[3].textContent=a.why?'–':hgt(a.up);u[4].textContent=a.deg==null?'–':a.deg+'°'}
      else{r().querySelector('.s b').textContent=say;r().querySelector('em').textContent=k==='list'&&look.now.id==='board'?', '+Pace.words(a.t):'';const l=r().querySelector('.lamp');if(l){l.className='lamp '+a.open;l.textContent=c;l.title=n;l.hidden=k!=='list'}}}catch(z){if(on()&&k==='table')for(const t of[...r().cells].slice(3))if(t.textContent==='…')t.textContent='–'}await sleep(0)}},
  /* Opens the card of a trail and shows all of it on the map. */
  async pick(x){home.cur=x.w.i;home.mark();me.follow('');await detail(x.at,[{layer:{id:'thit'},properties:{r:x.r,k:x.k}}]);const a=await home.info(x.w).catch(()=>null);if(a&&sheet.id==='detail'&&home.cur===x.w.i)fit(a.L.flatMap(w=>C.lineCoords(w.g)))},
  mark(){for(const b of document.querySelectorAll('#home [data-i]'))b.classList.toggle('on',!!sheet.id&&home.rows[+b.dataset.i]&&home.rows[+b.dataset.i].w.i===home.cur)}};

/* The part of a trail's card that only themes have: three big figures and the trail's hills or shape. The trail itself is drawn on the map. */
const hero={clear(){document.querySelectorAll('#edge,#scene').forEach(x=>x.remove())},
  async fill(w){const t=look.now;hero.clear();if(!t.hero)return;home.cur=w.i;home.mark();const at=$('#gl');if(!at)return;if(t.hero==='notes')return hero.notes(w,at);const b=el(`<div id="hero" class="${t.hero}"><div class="big"><div><b>…</b><span>long</span></div><div><b>…</b><span>climb</span></div><div><b>…</b><span>steepest</span></div></div><div id="hs"></div></div>`);at.after(b);const on=()=>b.isConnected,put=(i,v)=>b.querySelectorAll('.big b')[i].textContent=v;
    try{const a=await home.info(w);if(!on())return;put(0,km(a.len)+(a.more?'+':''));at.dataset.open=a.open;facts.L=a.L;facts.draw();if(t.hero==='stars')hero.stars(a);if(t.hero==='scene')hero.scene();
      const h=await home.info(w,1);if(!on())return;put(1,h.why?'–':hgt(h.up));put(2,h.deg==null?'–':h.deg+'°');if(h.why)return;if(t.hero==='hills')hero.hills(h);if(t.hero==='line')hero.line(h);if(t.hero==='edge')hero.edge(h);if(t.hero==='scene')hero.scene(h);if(t.hero==='lines')hero.lines(h);if(t.hero==='blocks')hero.blocks(h)}catch(e){if(on())for(const x of b.querySelectorAll('.big b'))if(x.textContent==='…')x.textContent='–'}},
  /* The trail written out mile by mile, or kilometre by kilometre, like a co-driver's notes. Only its longest line, from the end that the climb is counted from.
     a: from home.info. Each piece: from and to in units, its points, and its own climb, descent and heights, or none of those where no hills are saved. */
  legs(a,unit=imp()?MI:1e3){const h=a.H[0],e=!a.why&&h.e,back=!!e&&a.e!==h.e,p=back?h.p.slice().reverse():h.p,n=p.length-1,N=Math.max(1,Math.ceil(h.len/unit-.1)),o=[];
    for(let i=0;i<N;i++){const f=v=>Math.round(Math.min(1,v*unit/h.len)*n),s=i===N-1?n:f(i+1),g=f(i),q=e&&a.e.slice(g,s+1);o.push({a:i,b:i===N-1?h.len/unit:i+1,p:p.slice(g,s+1),...(e?{...Geo.climb(q),e0:q[0],e1:q[q.length-1]}:{})})}return o},
  /* Heights are only good to about 10 feet, so the notes don't pretend to know more. */
  near:m=>imp('H')?(Math.round(m/FT/10)*10).toLocaleString():(Math.round(m/5)*5).toLocaleString(),
  leg(x,last){const u=imp()?' mi':' km',H=imp('H')?' ft':' m',N=hero.near,k=Math.cos(x.p[0][1]*Math.PI/180),c=C.thin(x.p,20),X=c.map(p=>p[0]*k),Y=c.map(p=>p[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),s=Math.min(40/(x1-x0||1e-9),40/(y1-y0||1e-9)),P=c.map((_,i)=>[(32+(X[i]-(x0+x1)/2)*s).toFixed(1),(24-(Y[i]-(y0+y1)/2)*s).toFixed(1)]),d='M'+P.map(p=>p.join(' ')).join('L'),
      go=Facts.side(x.p[0],x.p[x.p.length-1]),end=last&&Math.abs(x.b-Math.round(x.b))>=.05?`ends at ${x.b.toFixed(1)}${u}`:'';
    const say=x.up==null?[`Heads ${go}`,end]:[x.up<5&&x.dn<5?'Nearly flat':`Up ${N(x.up)}${H}, down ${N(x.dn)}${H}`,`${N(x.e0)} to ${N(x.e1)}${H}${end?', '+end:''}`];
    return`<li><b class="no"><span class="sr">${imp()?'Mile':'Kilometre'} </span>${x.a}</b><svg viewBox="0 0 64 48" role="img" aria-label="Its shape. It heads ${go}"><path class="u" d="${d}"/><path d="${d}"/><circle cx="${P[0][0]}" cy="${P[0][1]}" r="4"/></svg><div><b>${say[0]}</b><small>${say[1].replace(/^./,c=>c.toUpperCase())}</small></div></li>`},
  async notes(w,at){const t=$('#sh h2');t.innerHTML=`<span class="pen">${E(t.textContent)}</span>`;const b=el('<div id="hero" class="notes"><div class="sum"><p><b>Adding up the whole trail</b></p></div><div id="hs"></div></div>'),on=()=>b.isConnected;at.before(b);/* The link to Trail facts and a report of one's own stay above the list, which can be long. */const hs=b.lastChild;let z=at;while(z.nextElementSibling&&z.nextElementSibling.matches('.warn'))z=z.nextElementSibling;z.after(hs);
    try{const a=await home.info(w);if(!on())return;facts.L=a.L;facts.draw();const[c,n]=home.ST[a.open],put=h=>{b.firstChild.innerHTML=`<p class="g">${a.g?gradeIcon(a.g):''}<b>${E(a.how)}, ${Pace.words(a.t)}</b></p><p>${km(a.len)}${a.more?' or more':''} long${h?`, ${hgt(h.up)} climb${h.deg==null?'':`, ${h.deg}° at its steepest`}`:''}</p><p class="g"><i class="lamp ${a.open}" title="${n}" aria-hidden="true">${c}</i><b>${E(a.words.replace(/^./,c=>c.toUpperCase()))}</b></p>`;at.classList.add('slim')};put();
      const h=await home.info(w,1);if(!on())return;if(!h.why)put(h);const L=hero.legs(h),MAX=L.length>8?6:8,m=h.H[0],cap=s=>s.replace(/^./,c=>c.toUpperCase()),ends=h.ends||(C.hav(m.p[0],m.p[m.p.length-1])<50?null:[Facts.side(m.p[0],m.p[m.p.length-1]),Facts.side(m.p[m.p.length-1],m.p[0])].reverse());
      const main=m.len<.97*h.len?`, longest line, ${km(m.len)}`:'';
      hs.innerHTML=`<div class="cols" aria-hidden="true"><span>${imp()?'Mile':'Km'}</span><span>Shape</span><span>${ends?cap(ends[0])+' to '+ends[1]:'All the way around'}${main}</span></div><ol>${L.slice(0,MAX).map((x,i)=>hero.leg(x,i===L.length-1)).join('')}</ol>${L.length>MAX?`<button type="button" class="btn all">Show the whole trail, ${km(m.len)}</button>`:''}<p class="dim">${h.why?'No hills are saved for all of this trail, so the heights are left out. ':''}Estimates, worked out from map and terrain data. Nobody has driven it to check.</p>`;
      const more=hs.querySelector('.all');if(more)more.onclick=()=>{hs.querySelector('ol').insertAdjacentHTML('beforeend',L.slice(MAX).map((x,i)=>hero.leg(x,i+MAX===L.length-1)).join(''));more.remove()}}
    catch(e){if(on()&&!at.classList.contains('slim'))b.remove()}},
  /* The height line as points in a box w by h. */
  path(e,w,h){const lo=Math.min(...e),hi=Math.max(...e,lo+20),n=Math.min(90,e.length-1);return Array.from({length:n+1},(_,i)=>[(i/n*w).toFixed(1),(h*(1-(e[Math.round(i/n*(e.length-1))]-lo)/(hi-lo))).toFixed(1)].join(' ')).join('L')},
  hills(a){$('#hs').innerHTML=`<svg class="hill" viewBox="0 0 360 66" preserveAspectRatio="none" role="img" aria-label="Height along the trail, ${hgt(a.lo)} to ${hgt(a.hi)}"><path d="M0 70L0 4L${hero.path(a.e,360,58).replace(/ ([\d.]+)/g,(_,y)=>' '+(+y+4))}L360 70Z"/></svg><div class="he"><span>${a.ends?a.ends[0].replace(/^./,c=>c.toUpperCase())+' end':'Start'}</span><span>${hgt(a.lo)} to ${hgt(a.hi)}</span><span>${a.ends?a.ends[1].replace(/^./,c=>c.toUpperCase())+' end':'Back at the start'}</span></div>`},
  /* The same as a line with a dot where the trail ends. */
  line(a){hero.hills(a);const p=hero.path(a.e,360,58),s=$('#hs .hill');s.classList.add('ln');s.innerHTML=`<path d="M${p.replace(/ ([\d.]+)/g,(_,y)=>' '+(+y+4))}"/>`;s.insertAdjacentHTML('afterend',`<i class="end" style="top:${+p.split(' ').pop()+4}px"></i>`)},
  /* The same hills as `hills`, in square blocks with a dark one on top of each column. */
  blocks(a){hero.hills(a);const s=$('#hs svg'),R=look.wide()?17:8,lo=Math.min(...a.e),hi=Math.max(...a.e,lo+20),y=Array.from({length:44},(_,i)=>Math.round((1-(a.e[Math.round((i+.5)/44*(a.e.length-1))]-lo)/(hi-lo))*(R-1)));
    s.setAttribute('viewBox','0 0 44 '+R);s.innerHTML=y.map((v,i)=>`<path d="M${i} ${v}h1V${R}h-1z"/><path class="t" d="M${i} ${v}h1v1h-1z"/>`).join('')},
  /* The same hills as `hills`, shaded with upright lines like an old engraving. */
  lines(a){hero.hills(a);const p=hero.path(a.e,360,60).split('L').map(q=>{const[x,y]=q.split(' ');return[+x,+y+3]}),gap=1260/($('#hs').offsetWidth||360);let d='',i=0;for(let x=1;x<360;x+=gap){while(i<p.length-2&&p[i+1][0]<x)i++;const[u,v]=p[i],[s,t]=p[i+1];d+=`M${x.toFixed(1)} ${(v+(t-v)*(x-u)/(s-u)).toFixed(1)}V66`}$('#hs .hill').innerHTML=`<path class="v" d="${d}"/><path class="l" d="M${p.map(q=>q.join(' ')).join('L')}"/>`},
  /* A landscape over the trail's name: sky, sun and three ranges, and in front the trail's own hills. Flat until its heights are known. Its colours are in the stylesheet. */
  scene(a){if(sheet.id!=='detail')return;const W=look.wide(),w=$('#sheet').offsetWidth,h=W?300:150,far=(amp,base,f,o)=>'M0 '+h+Array.from({length:25},(_,i)=>{const x=i/24,y=Math.sin(x*f+o)+.5*Math.sin(x*f*2.3+o*2)+(Math.sin(x*f*1.4+o)>.3?.9:0);return`L${(x*w).toFixed(1)} ${(h*(base-amp*y)).toFixed(1)}`}).join('')+`L${w} ${h}Z`,d=a?hero.path(a.e,w,h*.27).replace(/ ([\d.]+)/g,(_,y)=>' '+(+y+h*.7).toFixed(1)):`0 ${h*.94}L${w} ${h*.94}`;hero.clear();
    $('#sheet').append(el(`<svg id="scene" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><circle class="s" cx="${w*.72}" cy="${h*.34}" r="${h*.17}"/><path class="a" d="${far(.07,.62,6,.4)}"/><path class="b" d="${far(.06,.76,7.5,2.2)}"/><path class="c" d="${far(.05,.86,5,4)}"/><path class="f" d="M-2 ${h+2}L-2 ${h*.95}L${d}L${w+2} ${h+2}Z"/></svg>`))},
  /* The three stripes along the top of the panel rise and fall with the trail. */
  edge(a){if(sheet.id!=='detail')return;const W=look.wide(),w=W?innerWidth-look.box().over[2]:$('#sheet').offsetWidth,h=W?84:50,d=`M-9 ${h}L`+hero.path(a.e,w+18,h).split('L').map(p=>{const[x,y]=p.split(' ');return(+x-9).toFixed(1)+' '+y}).join('L');hero.clear();
    (W?document.body:$('#sheet')).append(el(`<svg id="edge" style="height:${h+34}px" viewBox="0 0 ${w} ${h+34}" aria-hidden="true"><path class="f" d="${d}L${w+9} ${h+34}L-9 ${h+34}Z" transform="translate(0 7)"/><path class="c" d="${d}" transform="translate(0 25)"/><path class="b" d="${d}" transform="translate(0 16)"/><path class="a" d="${d}" transform="translate(0 7)"/></svg>`))},
  /* The trail as a constellation: its line, with stars at the ends and along the way. */
  stars(a){const H=Facts.chains(a.M).map(h=>h.c),all=H.flat(),k=Math.cos(all[0][1]*Math.PI/180),x=all.map(p=>p[0]*k),y=all.map(p=>p[1]),x0=Math.min(...x),y1=Math.max(...y),sx=Math.max(...x)-x0||1e-6,sy=y1-Math.min(...y)||1e-6,s=Math.min(300/sx,104/sy),q=p=>[(p[0]*k-x0)*s+(300-sx*s)/2+14,(y1-p[1])*s+(104-sy*s)/2+14].map(v=>v.toFixed(1)),thin=c=>c.filter((_,i)=>i%Math.ceil(c.length/80)===0||i===c.length-1),m=H[0],star=(p,r)=>{const[a,b]=q(p).map(Number),z=r*.24;return`<path class="s" d="M${a} ${b-r}L${a+z} ${b-z} ${a+r} ${b} ${a+z} ${b+z} ${a} ${b+r} ${a-z} ${b+z} ${a-r} ${b} ${a-z} ${b-z}Z"/>`};
    $('#hs').innerHTML=`<svg class="con" viewBox="0 0 328 132" role="img" aria-label="Shape of the trail">${H.slice(0,20).map(c=>`<path d="M${thin(c).map(p=>q(p).join(' ')).join('L')}"/>`).join('')}${[0,.3,.55,.78,1].map((f,i)=>star(m[Math.round(f*(m.length-1))],i%4?7:11)).join('')}</svg>`}};
