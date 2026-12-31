/* Sharing a place: people pick the map service, the pick is kept, and Google is never chosen for them. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
/* The decoder of omaps.app, from its published rules. */
const unshort=s=>{const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';let la=0,lo=0;[...s.slice(1)].forEach((c,i)=>{const a=A.indexOf(c),h=27-3*i;la|=((a>>5&1)<<2|(a>>3&1)<<1|a>>1&1)<<h;lo|=((a>>4&1)<<2|(a>>2&1)<<1|a&1)<<h});const m=1<<(3*(10-s.length+1)-1);return[(lo+m)/2**30*360-180,(la+m)/(2**30-1)*180-90,A.indexOf(s[0])/4+4]};
(async()=>{R.ctl.repo='Example-Org/Bushline';const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),clk=s=>p.$eval(s,e=>e.click()),txt=s=>p.$eval(s,e=>e.innerText),last=()=>ev(()=>T.shared[T.shared.length-1]);try{await zz(3000);await clk('#sk');
await ev(()=>{Native.share=t=>T.shared.push(t);nat.loc(-77.90001,45.12345,300,0,null,6,Date.now(),false);mark()});await zz(500);await ev(()=>{wn.value='Half written';wt.value='notes'});await clk('#sp');
ok('sharing asks which map, and sends nothing yet',await ev(()=>!share.box.hidden&&T.shared.length===0));
ok('nothing of Google\'s is picked for a new person',await ev(()=>document.querySelector('#shr .on').dataset.m)==='osm'&&!/google/i.test(await txt('#sht2')));
ok('the text is shown first',/^My position: 45\.12345, -77\.90001\nhttps:\/\/www\.openstreetmap\.org\/\?mlat=45\.12345&mlon=-77\.90001/.test(await txt('#sht2')),await txt('#sht2'));
await zz(500);await p.screenshot({path:__dirname+'/tmp/s_share.png'});
const want={osm:/openstreetmap\.org\/\?mlat=45\.12345&mlon=-77\.90001&zoom=16$/,google:/maps\.google\.com\/\?q=45\.12345,-77\.90001$/,apple:/maps\.apple\.com\/\?ll=45\.12345,-77\.90001&q=/,waze:/waze\.com\/ul\?ll=45\.12345,-77\.90001/,here:/share\.here\.com\/l\/45\.12345,-77\.90001\?/,bing:/bing\.com\/maps\?cp=45\.12345~-77\.90001&/,organic:/omaps\.app\/[\w-]{10}$/,bushline:/^https:\/\/example-org\.github\.io\/Bushline\/#at=45\.12345,-77\.90001$/m,none:/^My position: 45\.12345, -77\.90001$/};
ok('every service is offered',(await ev(()=>[...document.querySelectorAll('#shr [data-m]')].map(x=>x.dataset.m).sort().join()))===Object.keys(want).sort().join());
for(const k in want){await clk(`#shr [data-m=${k}]`);const t=await txt('#sht2');ok(k+' has its link, and the coordinates',want[k].test(t)&&t.startsWith('My position: 45.12345, -77.90001'),t)}
const far=await ev(()=>[[-77.90001,45.12345],[151.21,-33.99],[-179.99,59.9],[179.99999,-0.00001]].map(q=>[q,share.short(q[1],q[0])]));ok('the short link leads to the same spot',far.every(([q,s])=>{const r=unshort(s);return Math.abs(r[0]-q[0])<2e-5&&Math.abs(r[1]-q[1])<2e-5&&r[2]===16}),JSON.stringify(far.map(([q,s])=>[q,unshort(s)])));
await clk('#shr [data-m=waze]');await clk('#shx');ok('cancel sends and remembers nothing',await ev(()=>share.box.hidden&&!T.shared.length&&S.link===''));ok('what was being written is still there',await ev(()=>sheet.id==='mark'&&wn.value==='Half written'&&wt.value==='notes'));
await clk('#sp');await ev(()=>nat.back());ok('the back button closes only this',await ev(()=>share.box.hidden&&sheet.id==='mark'));
await clk('#sp');await clk('#shr [data-m=waze]');await clk('#shg');ok('the picked link is shared',/waze\.com/.test(await last())&&await ev(()=>T.shared.length===1&&share.box.hidden),await last());
await ev(()=>detail([-77.9,45.1],[],{t:'Camp <b>x</b>',h:''}));await zz(400);await clk('#sb [data-d=share]');ok('the pick is kept, also from other screens',await ev(()=>document.querySelector('#shr .on').dataset.m)==='waze'&&/^Camp <b>x<\/b>: 45\.10000/.test(await txt('#sht2')),await txt('#sht2'));await ev(()=>share.hide());
await ev(()=>share.show([-257.9,45.1]));ok('past the date line the spot is still right',/^45\.10000, 102\.10000\n.*mlat=45\.10000&mlon=102\.10000/.test(await txt('#sht2')),await txt('#sht2'));await ev(()=>share.hide());
/* Emergency text: straight out, and always with a link that opens anywhere. */
const sos=async k=>{await ev(k=>{S.link=k;sos()},k);await zz(200);await clk('#s2');return ev(()=>T.sms)};
for(const[k,re]of[['',/openstreetmap/],['waze',/openstreetmap/],['none',/openstreetmap/],['apple',/maps\.apple/],['google',/maps\.google/]]){const t=await sos(k);ok('emergency text after picking '+(k||'nothing'),re.test(t)&&/45\.12345, -77\.90001/.test(t)&&t.length<=160&&await ev(()=>share.box.hidden),t)}
await ev(()=>{S.link='';share.show([-77.9,45.1],'x')});await clk('#shr [data-m=google]');await clk('#shg');await zz(1700);await p.reload();await zz(3000);ok('kept after a restart',await ev(()=>S.link)==='google');
await ev(()=>{S.link='gone'});ok('an unknown pick falls back to OpenStreetMap',await ev(()=>share.pick())==='osm');
ok('no errors',await ev(()=>!T.errs.length),await ev(()=>T.errs.join()))}catch(e){console.log('ERR',e.message)}finally{await b.close();srv.close()}})();
