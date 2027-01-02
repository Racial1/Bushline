/* The vehicle and the map between GPS positions, in the app: one position a second, looked at in every picture drawn. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
(async()=>{R.ctl.inst=['testland'];const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),clk=s=>p.$eval(s,e=>e.click()),until=async(f,t=15000)=>{const e=Date.now()+t;while(Date.now()<e){if(await ev(f))return true;await zz(100)}return false};try{await until(()=>typeof cells!=='undefined'&&cells.pack.size>0&&map&&map.loaded());await ev(()=>{T.begin();haz.check=async()=>{}});
/* A made-up drive at 17 m/s along the highway, with a position every second. */
await ev(c=>{window.LINE=c;window.CUM=C.cumul(c);window.AT=100;window.fix=(v=17)=>{const q=Glide.spot(LINE,CUM,AT);nat.loc(q.p[0],q.p[1],300,v,q.h,5,Date.now(),false)};window.go=()=>{clearInterval(window.GT);fix();window.GT=setInterval(()=>{AT+=17;fix()},1000)};
  window.ends=0;map.on('moveend',e=>{if(!e.glide)ends++});
  window.watch=ms=>new Promise(done=>{const o=[],t0=flow.last,f=()=>{const t=flow.last,q=me.m.getLngLat(),s=map.project(q),e=me.e.getBoundingClientRect();o.push({t:t-t0,p:[q.lng,q.lat],x:s.x,y:s.y,ex:e.left+e.width/2,ey:e.top+e.height/2,b:map.getBearing(),at:C.along(LINE,CUM,[q.lng,q.lat]).at});t-t0<ms?requestAnimationFrame(f):done(o)};f()})},R.hw);
await ev(()=>{const c=LINE;nav.start(c,[{d:CUM.at(-1),p:c.at(-1),say:'You have arrived',road:'',ic:'end',end:1}],'Test',{drive:1,mode:'truck',to:c.at(-1),tm:c.map((_,i)=>i*60)});go()});await zz(5000);
const sp=(a,k)=>Math.max(...a.map(q=>q[k]))-Math.min(...a.map(q=>q[k]));
/* Distance covered in each quarter of a second, by the time each picture was worked out. Before, it was 17 m in one picture and nothing until the next second. A busy computer can hold up the made-up positions themselves, so there are three tries. */
let l,q,e0,e1;for(let i=0;i<3;i++){e0=await ev(()=>ends);l=await ev(()=>watch(4000));e1=await ev(()=>ends);q=[];for(let t=0;t<3750;t+=250){const a=l.find(z=>z.t>=t),z=l.find(z=>z.t>=t+250);if(a&&z)q.push((z.at-a.at)/(z.t-a.t)*1e3)}if(Math.min(...q)>11&&Math.max(...q)<23)break}
ok('it keeps moving evenly between positions',Math.min(...q)>11&&Math.max(...q)<23,q.map(v=>v.toFixed(1)).join());ok('never backwards',l.every((z,i)=>!i||z.at>=l[i-1].at-.02));
ok('and stays put on the screen while the map moves under it',sp(l,'x')<2&&sp(l,'y')<2&&sp(l,'ex')<3&&sp(l,'ey')<3,[sp(l,'x'),sp(l,'y'),sp(l,'ex'),sp(l,'ey')].join());ok('low on the screen, tilted, the route ahead',await ev(()=>Math.abs(map.getPitch()-52)<.5&&map.project(me.m.getLngLat()).y>innerHeight*.6));
ok('what follows a move still runs about once a second',e1-e0>=2&&e1-e0<=6,e1-e0);ok('guidance keeps to the real position',await ev(()=>{const z=Glide.spot(LINE,CUM,AT).p;return C.hav(z,me.p)<.5}));await p.screenshot({path:__dirname+'/tmp/gl_drive.png'});

/* Fingers win over the map's own movement. */
const t=p.touchscreen;await t.touchStart(200,420);for(let i=1;i<=8;i++){await t.touchMove(200+i*10,420+i*8);await zz(40)}await t.touchEnd();await zz(200);ok('a finger can still move the map',await ev(()=>me.mode===''&&!document.querySelector('#dre').hidden));const c0=await ev(()=>map.getCenter().toArray());await zz(1500);ok('which then stays where it was put',await ev(c=>C.hav(c,map.getCenter().toArray())<1,c0));
const s0=await ev(()=>{const a=me.m.getLngLat();return[a.lng,a.lat]});await zz(600);ok('while the vehicle drives on',await ev(s=>{const a=me.m.getLngLat();return C.hav(s,[a.lng,a.lat])>4},s0));await clk('#dre');await zz(3500);ok('the button goes back to it',await ev(()=>{const a=me.m.getLngLat();return me.mode==='head'&&C.hav([a.lng,a.lat],map.getCenter().toArray())<1}));
/* It stops working once the vehicle stands still, to save the battery. */
await ev(()=>{clearInterval(GT);fix(0)});ok('parked, nothing is drawn any more',await until(()=>!flow.on&&!flow.raf,12000));
/* Following without a route. Zoom is the person's own here. */
await ev(()=>{nav.stop();me.follow('on');map.jumpTo({zoom:14});go()});await zz(3000);await ev(()=>map.zoomIn());await zz(1500);ok('zoom buttons work while following',await ev(()=>Math.abs(map.getZoom()-15)<.05),await ev(()=>map.getZoom()));const m=await ev(()=>watch(2500));ok('following without a route is smooth too',sp(m,'x')<2&&sp(m,'y')<2&&m.at(-1).at-m[0].at>30,[sp(m,'x'),sp(m,'y'),m.at(-1).at-m[0].at].join());
/* The website on a wide screen: the vehicle sits beside the panel, not behind it. */
await ev(()=>{haz.WEB=true;window.wide=()=>true});await zz(2500);const w=await ev(()=>watch(1500)),X=await ev(()=>innerWidth/2+42);ok('beside the panel on a wide screen',Math.abs(w.at(-1).x-X)<1&&sp(w,'x')<2&&sp(w,'y')<2,[X,w.at(-1).x,sp(w,'x'),sp(w,'y')].join());await ev(()=>{haz.WEB=false});await zz(1200);
await clk('#b3d');await zz(4000);ok('also in 3D',await ev(()=>map.getPitch()>55&&!!me.mode),await ev(()=>map.getPitch()));await clk('#b3d');await ev(()=>clearInterval(GT));
ok('no page errors',!(await ev(()=>T.errs)).length,await ev(()=>T.errs.join('|')))}catch(e){console.log('ERR',e.stack)}await b.close();srv.close()})();
