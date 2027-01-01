/* Daily driver, for someone in an ordinary road car: where the reminder shows, and that the car is never sent, or switched, onto a 4x4 trail. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
(async()=>{R.ctl.inst=['testland'];const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),clk=s=>p.$eval(s,e=>e.click()),txt=s=>p.$eval(s,e=>e.innerText),shot=n=>p.screenshot({path:`${__dirname}/tmp/dd_${n}.png`}),seen=()=>ev(()=>{const d=document.querySelector('#sb .dd');return!!d&&!d.hidden&&d.offsetHeight>0});try{
await p.setViewport({width:360,height:740,deviceScaleFactor:2,hasTouch:true,isMobile:true});await zz(4000);await ev(()=>T.begin());await ev(q=>map.jumpTo({center:q,zoom:13}),R.mid);await zz(1200);
// route builder
await clk('#tabs [data-s=route]');await zz(400);ok('no reminder for a 4x4',!await seen());await clk('[data-k=mode] [data-v=car]');await zz(500);ok('route builder: the reminder shows when it is picked',await seen());await shot('route');
await ev(async(a,c)=>{await route.add(a);await route.add(c)},R.hw[24],R.hw[34]);await zz(800);ok('it makes room once the route begins',!await seen());ok('a road is fine',await ev(()=>route.legs.flat().length&&route.legs.flat().every(l=>l.w&&Core.kind(l.w.t)==='road')));ok('the time says which car',/by ordinary car/.test(await txt('#tm')),await txt('#sb'));
await ev(async(a,c)=>{route.clear();await route.add(a);await route.add(c)},R.hw[24],R.t2[15]);await zz(800);ok('no leg uses a 4x4 trail',await ev(()=>route.legs.flat().every(l=>!l.w||Core.can(l.w.t,'car'))));ok('and it says why it falls short',/isn't mapped as fit for ordinary cars/.test(await ev(()=>route.legs.flatMap(l=>l.notes||[]).join()+sb.innerText)),await txt('#sb'));await shot('short');
await clk('[data-k=mode] [data-v=truck]');await zz(900);ok('the reminder goes with another vehicle',!await seen());ok('which can use the trail',await ev(()=>route.legs.flat().some(l=>l.w&&l.w.t.name==='Rock Ledge Trail')));await ev(()=>{route.clear();close()});
// near me
await ev(()=>{finder.o.from='map';return finder.show()});await zz(600);await clk('[data-f=m]');await clk('#ff [data-v=car]');await zz(600);ok('Near me: the reminder shows and 4x4 trails go',await seen()&&!/Rock Ledge/.test(await txt('#fl')),await txt('#sb'));await shot('near');
// trail facts
await ev(async q=>{const x=await cells.load(Math.floor(q[0]*4)+'_'+Math.floor(q[1]*4));await facts.show(x.w.find(w=>w.t.name==='Rock Ledge Trail'),q)},R.t2[15]);await zz(1200);ok('a 4x4 trail is not listed for ordinary cars',/Not listed for ordinary cars/.test(await txt('#xo')),await txt('#xo'));await shot('facts');await clk('[data-d=to]');await zz(900);ok('Route here keeps the car',await ev(()=>S.mode==='car'));
// layers
await ev(()=>{route.clear();S.mode='truck';layers();document.querySelectorAll('#sb details').forEach(d=>d.open=true)});await clk('[data-k=mode] [data-v=car]');await zz(300);ok('Map layers shows it too',await seen());
ok('no errors',!(await ev(()=>T.errs)).length,(await ev(()=>T.errs)).join())}catch(e){console.log('ERR',e.stack)}await b.close();srv.close();process.exit()})();
