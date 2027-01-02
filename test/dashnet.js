/* The car's screen with no region on the phone: trails and routes come from Bushline's website, and from the trail server where no region reaches. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':typeof x==='string'?x:JSON.stringify(x));
(async()=>{R.ctl.inst=[];R.ctl.far=['testland'];let down=0;const asked=[];const way=(id,name,g)=>({type:'way',id,tags:{highway:name?'unclassified':'track',...(name?{name}:{})},geometry:g.map(([lon,lat])=>({lon,lat}))});
R.ctl.web=u=>{if(!/overpass/.test(u))return null;asked.push(u);if(down)return[429,''];const m=/\[bbox:([-\d.,]+)\]/.exec(decodeURIComponent(u)),[s,w]=m[1].split(',').map(Number);return[200,JSON.stringify({elements:[way(9e6+Math.round(w*400),'Back Road',[[w-.05,s+.1],[w+.05,s+.1],[w+.1,s+.1],[w+.2,s+.1],[w+.3,s+.1]])]})]};
const{b,p,srv}=await R.start();try{await p.evaluateOnNewDocument(()=>{T.dash=[];T.ans={};T.sig=T.online=true;Native.dash=j=>T.dash.push(JSON.parse(j));Native.answer=(i,j)=>T.ans[i]=JSON.parse(j);const o=Native.online;Native.online=()=>T.sig&&o();if(!T.kv.has('set/safe'))T.kv.set('set/safe','1')});
await p.setViewport({width:800,height:480,deviceScaleFactor:1});await p.goto(p.url().split('?')[0]+'?car');const ev=(f,...a)=>p.evaluate(f,...a),until=async(f,t=12000,...a)=>{const e=Date.now()+t;while(Date.now()<e){if(await ev(f,...a))return true;await zz(100)}return false},gps=(q,h=80,v=12)=>ev((x,y,h,v)=>nat.loc(x,y,300,v,h,5,Date.now(),false),q[0],q[1],h,v);
let id=0;const ask=async(w,a='')=>{const i=++id;await ev((i,w,a)=>{dash.ask(i,w,a)},i,w,a);await until(i=>!!T.ans[i],60000,i);return ev(i=>T.ans[i],i)};const start=R.hw[8];
ok('the page starts',await until(()=>window.dash&&dash.on&&dash.web.on,25000),await ev(()=>T.errs));await gps(start);
await ev(()=>map.jumpTo({zoom:10}));ok('trails are drawn without a download',await until(()=>map.querySourceFeatures('trails').length>0),await ev(()=>[...cells.have].length));
const near=await ask('near');ok('and listed',near.rows&&near.rows.some(r=>/Ridge Road|Rock Ledge/.test(r.t)),near);
const f=await ask('to',R.hw[40].join()+',Camp');ok('a way there is worked out',!f.why&&f.len,f);await ev(()=>dash.go());await gps(start);ok('and followed',await ev(()=>nav.on));await ev(()=>dash.stop());
ok('the trail server was not needed',!asked.length,asked);await until(()=>!dash.web.keeping&&dash.web.was,9000);ok('the squares around are kept for a stretch without signal',R.ctl.farLog.filter(Boolean).length>=3,R.ctl.farLog);
/* weak signal */
R.ctl.farDown=1;await ev(()=>{cells.mem.clear();dash.web.pre.clear();route.g=null;cells.gen++});const w=await ask('to',R.hw[40].join()+',Camp');ok('weak signal is told apart from no road',/signal is weak/.test(w.why||''),w);const wn=await ask('near');ok('in the list too',/signal is weak/.test(wn.why||''),wn);R.ctl.farDown=0;await ev(()=>{me.follow('');map.jumpTo({zoom:10})});ok('and the map fills in by itself later',await until(()=>map.querySourceFeatures('trails').length>0,25000));
/* where no region reaches */
const away=[12.1,47.1];await ev(()=>{dash.web.GAP=3000});await gps(away);ok('elsewhere the trail server is asked',await until(()=>cells.have.has('48_188'),15000),await ev(()=>({n:dash.web.n,on:dash.web.on,bad:dash.web.bad,next:dash.web.next-Date.now(),p:me.p,old:me.old,get:dash.web.getting,cov:cells.covers('48_188'),web:S.web})));await ev(()=>dash.look());
ok('for this square only',asked.length===1,asked.length);ok('and nothing is saved as the person\'s own area',await ev(()=>!keys('area/').length&&!keys('sys/live').length));
await gps([12.3,47.1]);await until(()=>cells.have.has('49_188'),15000);ok('and the next one on getting there',asked.length===2&&await ev(()=>cells.have.has('49_188')),asked.length);
const t=await ask('to','12.6,47.1,Hut');ok('roads on the way are fetched for a route',!t.why&&t.len,t);ok('one square at a time',asked.length===3,asked.length);
down=1;const n0=asked.length;await ev(()=>{const s=window.sleep;dash.web.next=0});await gps([13.1,47.1]);await zz(9000);ok('a refusal is not hammered',asked.length-n0<=3,asked.length-n0);
/* no connection */
R.ctl.farOff=1;await ev(()=>{T.sig=false});await until(()=>dash.web.on===false&&!dash.web.busy,9000);await gps(start);await ev(()=>{for(const k of keys('cell/'))N.del(k);return cells.sync()});const off=await ask('near');ok('without a connection the way to get them is told',/No signal/.test(off.why||'')&&/Offline/.test(off.why),off);
R.ctl.farOff=0;await ev(()=>{T.sig=true});ok('and back with the connection',await until(()=>cells.have.size>0&&dash.web.on,12000));
ok('no errors',!(await ev(()=>T.errs)).length,await ev(()=>T.errs));
}catch(e){console.log('FAIL dashnet.js stopped:',e.stack)}finally{await b.close();srv.close()}})();
