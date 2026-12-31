/* Wildfires, smoke and air quality, with made-up fires around the test trails. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x),{ox,oy}=R;
const DAY=864e5,sq=(x,y,r)=>[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r],[x-r,y-r]],FC=f=>JSON.stringify({type:'FeatureCollection',features:f}),pt=(p,x,y)=>({type:'Feature',properties:p,geometry:{type:'Point',coordinates:[x,y]}});
const utc=t=>{const d=new Date(t);return`${d.getUTCFullYear()}${String(Math.floor((t-Date.UTC(d.getUTCFullYear(),0,1))/DAY)+1).padStart(3,'0')} ${d.toISOString().slice(11,16).replace(':','')}`};
const[fx,fy]=R.hw[54];/* on the highway, east of the trails */
let down='',aqi=160,fires=true;R.ctl.web=u=>{if(down&&RegExp(down).test(u))return[503,'busy'];
  if(/Ontario_Fires_Map/.test(u))return[200,FC(fires?[pt({FIELD_AGENCY_FIRE_ID:'PEM_FIRE_007',FIELD_FIRE_SIZE:1200,FIELD_STAGE_OF_CONTROL_STATUS:'OC',FIELD_STATUS_DATE:Date.now()-DAY},fx,fy)]:[])];
  if(/Open09\/MapServer\/51/.test(u))return[200,FC([{type:'Feature',properties:{FIRENUMB:'PEM007'},geometry:{type:'Polygon',coordinates:[sq(fx,fy,.02)]}}])];
  if(/WFIGS_Incident/.test(u))return[200,/resultOffset=0/.test(u)?JSON.stringify({type:'FeatureCollection',exceededTransferLimit:true,features:[pt({IrwinID:'{1}',IncidentName:'<b>BAD</b>',IncidentSize:900,PercentContained:100},-79,44)]}):FC([pt({IrwinID:'{2}',IncidentName:'PAGE TWO',IncidentSize:90},-105,40)])];
  if(/WFIGS|BCWS|alberta_fire/.test(u))return[200,FC([])];
  if(/firms/.test(u)){const d=new Date(Date.now()-36e5).toISOString(),h='latitude,longitude,acq_date,acq_time,confidence\n';return[200,/J2.*Canada/.test(u)?h+`${oy+.03},${ox-.1},${d.slice(0,10)},${d.slice(11,16).replace(':','')},nominal\n`:/J2/.test(u)?h+`40,-100,${d.slice(0,10)},0100,nominal\n`:h]}
  if(/hms_smoke/.test(u))return[200,`<kml><Placemark><description>Density: Heavy End Time: ${utc(Date.now()-72e5)} UTC</description><coordinates>${sq(ox,oy,1).map(q=>q.join()+',0').join(' ')}</coordinates></Placemark></kml>`];
  if(/air-quality/.test(u)){const t=Math.floor(Date.now()/36e5)*3600;return[200,JSON.stringify({hourly:{time:[...Array(72)].map((_,i)=>t+i*3600),us_aqi:Array(72).fill(aqi)}})]}};
(async()=>{R.ctl.inst=['testland'];const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),shot=n=>p.screenshot({path:`${__dirname}/tmp/h_${n}.png`}),until=async(f,...a)=>{for(let i=0;i<60;i++){if(await ev(f,...a))return true;await zz(250)}return false},txt=s=>ev(s=>{const x=document.querySelector(s);return x?x.innerText:''},s);try{
await zz(2500);ok('nothing is asked for in the first seconds',!R.ctl.log.some(u=>/firms|WFIGS/.test(u)));
await ev((x,y)=>{close();map.jumpTo({center:[x,y],zoom:9.3});safe.hidden=true},(fx+ox-.1)/2,fy);ok('loads by itself',await until(()=>haz.ID.every(haz.t)&&!haz.busy));
ok('second page of a long list is read',await ev(()=>haz.fires().some(f=>f.n==='Page Two')));ok('one request at a time, nothing about the place in them',!R.ctl.log.some(u=>/firms|hms|WFIGS|BCWS|alberta|Ontario_Fires/.test(u)&&/77\.|45\.0/.test(u)));
await zz(1500);ok('fire is drawn',await ev(()=>map.queryRenderedFeatures({layers:['firep']}).length>0&&map.queryRenderedFeatures({layers:['firef']}).length>0&&map.queryRenderedFeatures({layers:['heat']}).length>0));ok('age is in the credit line',/Fires under 2 minutes old/.test(await txt('#attr')),await txt('#attr'));await shot('map');
const at=await ev((x,y)=>{const q=map.project([x,y]);return[q.x,q.y]},fx,fy);await p.mouse.click(...at);await zz(700);let t=await txt('#sheet');ok('tapping it says what is known',/PEM007 fire/.test(t)&&/1,200 hectares, out of control/.test(t)&&/Ontario Ministry/.test(t),t);await shot('card');
await ev(()=>{S.units='imp';haz.card(haz.fires().find(f=>/PEM/.test(f.n)))});ok('acres when units are imperial',/2,965 acres/.test(await txt('#sheet')));await ev(()=>{S.units='met'});
await ev(()=>haz.card(haz.fires().find(f=>/BAD/.test(f.n))));ok('names are shown as plain text',await ev(()=>/<b>BAD<\/b>/.test(sh.textContent+sheet.textContent)&&!document.querySelector('#sheet b b')));
await ev((x,y)=>detail([x,y],[]),fx,fy);await zz(600);ok('a place inside a fire says so',/Inside the mapped area of the PEM007 fire/.test(await txt('#sheet')),await txt('#sheet'));
/* layers */
await ev(()=>{close();layers()});await zz(500);t=await txt('#hzk');ok('each source has its age',/Ontario fires: just now/.test(t)&&/Satellite heat: just now/.test(t),t);await ev(()=>document.querySelector('[data-k=smoke]').click());await zz(2000);
ok('smoke can be shown',await ev(()=>!!map.getLayer('smoke')&&map.isSourceLoaded('smoke')));ok('and is painted',await ev(async(x,y)=>{const n=256,X=Math.floor((x+180)/360*n),Y=Math.floor((1-Math.asinh(Math.tan(y*Math.PI/180))/Math.PI)/2*n),i=await createImageBitmap(new Blob([await haz.tile(8,X,Y)])),c=new OffscreenCanvas(256,256).getContext('2d');c.drawImage(i,0,0);return c.getImageData(128,128,1,1).data[3]===255},ox,oy));
await ev(()=>document.querySelector('[data-k=fire]').scrollIntoView());await shot('layers');await ev(()=>close());await zz(700);await shot('smoke');
/* route */
const hw=R.hw;await ev(c=>showRoute({id:'r',name:'East',c,d:C.length(c),tn:[]}),hw);ok('route: enters the fire',await until(()=>/the route enters its mapped area/.test(hz.innerText)));t=await txt('#hz');ok('route: heat, smoke and age',/satellite saw heat/.test(t)&&/Heavy smoke/.test(t)&&/Fire data checked just now/.test(t),t);
ok('route: air quality',await until(()=>/Unhealthy, 160/.test(hz.innerText)));await zz(300);await shot('route');await ev(()=>document.querySelector('#hz .hzl button').click());await zz(300);ok('route: details open',/PEM007 fire/.test(await txt('#sheet')));
await ev(c=>showRoute({id:'r',name:'Far',c,d:C.length(c),tn:[]}),[[-84,46.5],[-84.2,46.7]]);await until(()=>/checked/.test(hz.innerText));t=await txt('#hz');ok('a clear route never says there are no fires',/No listed wildfire or satellite heat near/.test(t)&&/can take hours/.test(t),t);
await ev(c=>showRoute({id:'r',name:'Far',c,d:C.length(c),tn:[]}),[[-104,52],[-104.2,52.1]]);await until(()=>/checked/.test(hz.innerText));ok('Saskatchewan: says only heat was checked',/No open fire list covers/.test(await txt('#hz')));
/* guidance */
await ev(c=>{T.said=[];S.voice=true;nav.start(c,[],'East',{mode:'truck'})},hw);await until(()=>nav.haz);ok('spoken at the start',await ev(()=>T.said.filter(s=>/mapped area of a wildfire/.test(s)).length===1),JSON.stringify(await ev(()=>T.said)));
ok('in the guidance bar',await ev(()=>/Route enters a mapped wildfire/.test(haz.line(0))));ok('said again as it gets close, once',await ev(()=>{const a=nav.haz.fires[0].at;haz.line(a-2000);haz.line(a-1900);return T.said.filter(s=>/on the route ahead/.test(s)).length===1}));ok('gone once passed',await ev(()=>!/PEM007/.test(haz.line(nav.haz.fires[0].near+5000))));
await ev(()=>haz.check());await zz(300);ok('a new check does not repeat it',await ev(()=>T.said.filter(s=>/mapped area of a wildfire/.test(s)).length===1));await ev(()=>nav.stop());
/* weather */
await ev((x,y)=>weather([x,y]),ox,oy);ok('air quality in Weather',await until(()=>/Now: Unhealthy, 160/.test((document.querySelector('#aq')||{}).innerText)));await ev(()=>document.querySelector('#aq').scrollIntoView());await shot('air');
/* offline and failures */
await ev(()=>{for(const id of haz.ID)haz.d[id].t-=2*864e5,put('sys/hz_'+id,haz.d[id])});down='Ontario_Fires';fires=false;await ev(()=>haz.refresh(0,true));ok('a server that is down keeps its last copy and age',await ev(()=>haz.fires().some(f=>f.i==='onPEM007')&&Date.now()-haz.t('on')>1.9*864e5&&Date.now()-haz.t('bc')<6e4));
await ev(c=>showRoute({id:'r',name:'East',c,d:C.length(c),tn:[]}),hw);await until(()=>hz.innerText);ok('old data is flagged on a route',/Fire data is 2 days old|Fire data is 48 hours old/.test(await txt('#hz')),await txt('#hz'));
down='firms.*J2';await ev(()=>haz.refresh(0,true));ok('no heat from either satellite is a failure, not a clear map',await ev(()=>!!haz.no.heat&&haz.hot().length===3),await ev(()=>JSON.stringify([haz.no,haz.hot()])));
await ev(()=>{const k=JSON.parse(sessionStorage.kv);sessionStorage.kv=JSON.stringify(k)});R.ctl.online=false;down='.';await p.reload();await zz(3500);await ev(()=>{T.online=false});ok('still there after a restart with no signal',await ev(()=>haz.fires().some(f=>f.n==='Page Two')&&haz.hot().length===3));
await ev((x,y)=>weather([x+.1,y]),ox,oy);ok('saved air quality is used nearby',await until(()=>/Unhealthy, 160/.test((document.querySelector('#aq')||{}).innerText)));
await ev(()=>{for(const id of haz.ID)haz.d[id]=null});await ev(c=>showRoute({id:'r',name:'East',c,d:C.length(c),tn:[]}),hw);await until(()=>hz.innerText);ok('nothing saved: says it was not checked',/Not checked for wildfires/.test(await txt('#hz')));
R.ctl.online=true;await ev(()=>{T.online=true;S.haz=false;close()});R.ctl.log.length=0;await ev(()=>haz.auto(0));await zz(500);ok('turned off in Settings: nothing is loaded by itself',!R.ctl.log.some(u=>/firms|WFIGS/.test(u)));
await ev(()=>{S.haz=true;map.jumpTo({center:[10,50]});me.p=null});await ev(()=>haz.auto(0));await zz(300);ok('not loaded in Europe',!R.ctl.log.some(u=>/firms|WFIGS/.test(u)));
await ev(()=>about());ok('credits',/National Interagency Fire Center/.test(await txt('#sheet'))&&/FIRMS/.test(await txt('#sheet'))&&/Hazard Mapping/.test(await txt('#sheet')));
const e=await ev(()=>T.errs);ok('no errors',!e.length,e.join())}catch(e){console.log('ERR',e.stack);await shot('err')}await b.close();srv.close()})();
