/* Interface size: every screen at each size, on a small phone, with normal and largest text. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
(async()=>{R.ctl.inst=['testland'];const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),clk=s=>p.$eval(s,e=>e.click()),shot=n=>p.screenshot({path:`${__dirname}/tmp/z_${n}.png`});try{
await p.setViewport({width:360,height:640,deviceScaleFactor:1.5,hasTouch:true,isMobile:true});await zz(4000);await clk('#sk');
const size=async(v,t='1')=>{await ev(()=>settings());await clk(`#sb [data-k=size] [data-v="${v}"]`);await clk(`#sb [data-k=text] [data-v="${t}"]`);await zz(300)};
const gps=(q,o={})=>ev((q,o)=>nat.loc(q[0],q[1],300,o.s||0,null,6,Date.now(),false),q,o);
await gps(R.mid);await ev(q=>{map.jumpTo({center:q,zoom:13})},R.mid);await zz(1500);
ok('starts at the normal size',await ev(()=>S.size==='1'&&layersB.getBoundingClientRect().width===48));
/* Anything wider than the phone, cut off or under something else. Rows that scroll sideways are meant to be wider. */
const look=()=>ev(()=>{const bad=[],W=innerWidth,r=e=>e.getBoundingClientRect(),n=e=>(e.id||e.className||e.tagName)+':'+(e.textContent||'').trim().slice(0,24),s=r($('#sheet')),t=r($('#tabs'));
  if(Math.abs(s.bottom-t.top)>1)bad.push('gap above the tabs '+s.bottom+' '+t.top);if(s.top<0)bad.push('sheet off the top '+s.top);if(Math.abs(innerHeight-t.bottom)>1)bad.push('tabs off the bottom');if(Math.abs(sheet.top()-s.top)>1)bad.push('sheet.top '+sheet.top()+' '+s.top);
  for(const e of document.querySelectorAll('#sheet *,#tabs button,#shr:not([hidden]) *')){if(e.closest('.np,svg,.ghost')||!e.offsetWidth)continue;const q=r(e);if(q.right>W+1||q.left<-1)bad.push('wide '+n(e)+' '+Math.round(q.right));if(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+1)bad.push('cut '+n(e))}
  return[...new Set(bad)].slice(0,6)});
const screens={offline:()=>clk('#tabs [data-s=offline]'),route:()=>clk('#tabs [data-s=route]'),rec:()=>clk('#tabs [data-s=rec]'),mark:()=>clk('#tabs [data-s=mark]'),saved:()=>clk('#tabs [data-s=saved]'),settings:()=>ev(()=>settings()),about:()=>ev(()=>about()),layers:()=>ev(()=>{layers();document.querySelectorAll('#sb details').forEach(d=>d.open=true)}),find:()=>ev(()=>{finder.o.from='me';finder.show()}),search:()=>ev(()=>search.show()),detail:()=>ev(q=>void detail(q,[]),R.mid),weather:()=>ev(()=>void weather(me.p)),backup:()=>ev(()=>backup.show()),regions:()=>ev(()=>void regions.show()),here:()=>ev(()=>here.show()),sos:()=>ev(()=>sos())};
for(const[v,t]of[['1','1'],['.85','1'],['1.15','1'],['1.3','1'],['1.3','1.3']]){await size(v,t);const bad=[];for(const[k,f]of Object.entries(screens)){await f();await zz(600);const l=await look();if(l.length)bad.push(k+': '+l.join(' | '));if(t==='1.3'||v==='1.3'||v==='.85')await shot(`${v}_${t}_${k}`)}
  ok(`every screen fits at size ${v}, text ${t}`,!bad.length,'\n  '+bad.join('\n  '));
  await ev(()=>close());await zz(400);const hit=await ev(()=>[...document.querySelectorAll('header button,#side button,#tabs button')].filter(e=>{const q=e.getBoundingClientRect(),x=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return q.right>innerWidth||!e.contains(x)}).map(e=>e.id||e.dataset.s));ok(`map buttons can be pressed at size ${v}, text ${t}`,!hit.length,hit.join());await shot(`${v}_${t}_map`)}
/* sizes that are meant */
await size('1.3');const g=await ev(()=>{close();const w=s=>document.querySelector(s).getBoundingClientRect();return[w('#layersB').width,w('#tabs').height,w('#map').bottom,w('#tabs').top]});ok('buttons and bar grow, the map ends above the bar',Math.abs(g[0]-62.4)<.2&&Math.abs(g[1]-83.2)<.2&&Math.abs(g[2]-g[3])<1,g.join());
/* the map itself */
await clk('#tabs [data-s=route]');await zz(500);ok('the cross marks the spot it is drawn on',await ev(()=>{const r=$('#cross').getBoundingClientRect(),a=map.project(aim());return r.width===36&&Math.abs(a.x-innerWidth/2)<1&&Math.abs(a.y-r.top-18)<1&&r.bottom<sheet.top()}));
await ev(c=>{close();nav.start(c,[{d:1112,p:c[1],say:'Turn right onto Ridge Road'}],'x')},[[-77.9,45.05],[-77.9,45.06],[-77.89,45.06]]);await gps([-77.9,45.0575],{s:10});await zz(900);await shot('nav');
ok('directions clear the buttons and the speed box',await ev(()=>{const q=s=>document.querySelector(s).getBoundingClientRect(),n=q('#nav'),s=q('#side'),h=q('#hud');return n.right<=s.left&&n.top>=q('header').bottom-1&&n.bottom<=h.top&&h.bottom<=q('#tabs').top}));await ev(()=>{nav.stop();me.follow('')});
/* dragging a sheet follows the finger one to one */
await clk('#tabs [data-s=saved]');await zz(600);const y0=await ev(()=>$('#sheet').getBoundingClientRect().top),h=await ev(()=>{const r=$('#sh').getBoundingClientRect();return[r.left+60,r.top+20]});await p.mouse.move(...h);await p.mouse.down();await p.mouse.move(h[0],h[1]+20);await p.mouse.move(h[0],h[1]+60);const y1=await ev(()=>$('#sheet').getBoundingClientRect().top);ok('a dragged sheet stays under the finger',Math.abs(y1-y0-60)<1.5,y1-y0);await p.mouse.move(h[0],h[1]+5);await p.mouse.up();await zz(400);
/* kept and reset */
await p.reload();await zz(3500);ok('the size is kept',await ev(()=>S.size==='1.3'&&$('#layersB').getBoundingClientRect().width>62));await ev(()=>settings());await clk('#rst');await clk('#rst');await zz(600);ok('reset goes back to normal',await ev(()=>S.size==='1'&&$('#layersB').getBoundingClientRect().width===48));
ok('no errors',!(await ev(()=>T.errs)).length,(await ev(()=>T.errs)).join())}catch(e){console.log('ERR',e.stack)}await b.close();srv.close();process.exit()})();
