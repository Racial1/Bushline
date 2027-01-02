/* Names of countries, provinces, states, counties and districts, on the map and in search. */
const R=require('./rig'),zz=ms=>new Promise(r=>setTimeout(r,ms)),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x);
const d=require('../assets/www/areas.json'),of=n=>d.areas.find(a=>a[0]===n),land=n=>d.areas.filter(a=>d.countries[a[1]][0]===n).length;
ok('every province, state and territory is in the list',land('Canada')===13&&land('United States')===53&&land('Mexico')===32&&land('Australia')===8&&land('New Zealand')===17,['Canada','United States','Mexico','Australia','New Zealand'].map(land).join());
ok('and those of the countries with photos',['France','Spain','Netherlands','Austria','Switzerland','Czechia','Portugal','Estonia'].every(n=>land(n)>8));
ok('every label lies in its own box',d.areas.every(a=>a.length===14&&a[5]>=a[7]&&a[5]<=a[9]&&(a[4]>=a[6]&&a[4]<=a[8]||a[4]+36000<=a[8])),d.areas.filter(a=>!(a[5]>=a[7]&&a[5]<=a[9]&&(a[4]>=a[6]&&a[4]<=a[8]||a[4]+36000<=a[8]))).map(a=>a[0]).join());
ok('no broken lists',d.areas.every(a=>a[12].length%3===0&&a[13].length%2===0&&a[12].every((v,i)=>typeof v===(i%3?'number':'string'))));
ok('counties are under their province',of('Ontario')[12].includes('Muskoka')&&of('Utah')[12].includes('Grand County')&&of('British Columbia')[12].some(n=>/Cowichan Valley/.test(n)));
const G=JSON.parse(JSON.stringify(R.L.place)),add=(x,y,p)=>G.features.push(R.F('Point',[x,y],p));add(R.ox+.03,R.oy+.06,{class:'suburb',name:'Testside',rank:11});add(R.ox+.12,R.oy+.06,{class:'neighbourhood',name:'Test Corner',rank:12});add(-79,47,{class:'state',name:'Ontario',rank:2});add(-70,41,{class:'state',name:'Elsewhere',rank:2});add(5.4,50.97,{class:'province',name:'Limburg',rank:6});add(-75,40,{class:'country',name:'Testland',rank:1});
const WET=R.FC([R.F('LineString',Array.from({length:200},(_,i)=>[R.ox-.1+i*.001,R.oy-.06+(i%2)*.0009]),{class:'river',name:'Zigzag River'}),R.F('LineString',[[R.ox-.1,R.oy-.1],[R.ox+.1,R.oy-.1]],{class:'stream'})]),SEA=R.FC([R.F('LineString',[[R.ox-.09,R.oy+.02],[R.ox-.01,R.oy+.02]],{class:'lake',name:'Long Lake'}),R.F('Point',[R.ox+.005,R.oy-.04],{class:'lake',name:'Round Lake'}),R.F('Point',[R.ox+.03,R.oy-.02],{class:'strait',name:'Tiny Narrows'})]);
const ix=R.gv(G,{maxZoom:14,indexMaxZoom:6});
(async()=>{R.ctl.inst=['testland'];R.ix.place=ix;R.ix.waterway=R.gv(WET,{maxZoom:14,indexMaxZoom:6});R.ix.water_name=R.gv(SEA,{maxZoom:14,indexMaxZoom:6});const{b,p,srv}=await R.start(),ev=(f,...a)=>p.evaluate(f,...a),txt=s=>p.$eval(s,e=>e.innerText),clk=s=>p.$eval(s,e=>e.click());
const until=async(f,...a)=>{for(let i=0;i<50;i++){if(await ev(f,...a))return true;await zz(200)}return false},shown=l=>ev(l=>map.getLayer(l)?[...new Set(map.queryRenderedFeatures({layers:[l]}).map(f=>f.properties.n||f.properties.name))]:null,l);
const go=async(x,y,z)=>{await ev((x,y,z)=>{map.jumpTo({center:[x,y],zoom:z})},x,y,z);await zz(300);await until(()=>map.loaded());await zz(700)},look=async t=>{await ev(t=>{S.theme=t;restyle()},t);await zz(500);await until(()=>map.loaded()&&(!map.getLayer('state0')||JSON.stringify(map.getFilter('state0')).length>99));await zz(700)};
const still=async()=>{await zz(700);await until(()=>!map.isMoving());await zz(200)},find=async(v,w=1000)=>{await ev(v=>{if(sheet.id!=='search')q.click();sq.value=v;sq.dispatchEvent(new Event('input'))},v);await zz(w);return(await txt('#sr')).split('\n').filter(l=>l&&l!=='›')};
try{await zz(3000);await until(()=>window.map&&map.loaded());await ev(()=>{T.begin()});
for(const t of['night','sat']){await look(t);await go(-85,48,4);const s=await shown('state'),c=await shown('country');ok(t+': provinces and states',s.includes('Ontario')&&s.includes('Michigan'),s.join());ok(t+': countries',c.includes('Testland'),c.join());
  const o=await shown('state0');ok(t+': the base map adds only places that are not in the list',!o.includes('Ontario'),o.join());
  await go(-79.4,45.2,8.5);const n=await shown('county');ok(t+': counties and districts',n.includes('Muskoka'),n.join());
  await go(R.ox+.08,R.oy+.05,11.5);ok(t+': suburbs, neighbourhoods later',(await shown('hood')).join()==='Testside',(await shown('hood')).join());await go(R.ox+.12,R.oy+.06,14);ok(t+': neighbourhoods',(await shown('hood')).includes('Test Corner'),(await shown('hood')).join())}
await look('topo');await go(-70,41,5);ok('a state that is not in the list comes from the base map',(await shown('state0')).includes('Elsewhere'),(await shown('state0')).join());
await go(-79.5,45.6,7);ok('a big province is named again up close',(await shown('state')).includes('Ontario'),(await shown('state')).join());
await go(5.4,50.97,8);ok('nor is a Belgian province with a Dutch name left out',(await shown('state0')).includes('Limburg'),(await shown('state0')).join());
await ev(()=>{vis.set?0:0;S.vis.place=false;vis.apply()});await zz(600);await go(-85,48,4);ok('the switch for place names hides the smaller ones, the basic map keeps the rest',await ev(()=>['hood','county'].every(i=>map.getLayoutProperty(i,'visibility')==='none'))&&(await Promise.all(['state','country'].map(shown))).some(l=>l.length));
await ev(()=>{S.theme='sat';restyle()});await zz(2500);ok('over photos it hides them all',await ev(()=>['place','place2','hood','county','state0','state','country'].every(i=>map.getLayoutProperty(i,'visibility')==='none')));await ev(()=>{S.theme='topo';S.vis.place=true;restyle()});await zz(2500);
for(const t of['topo','night','sat']){await look(t);await go(R.ox,R.oy-.02,12);const r=await shown('river'),l=await shown('wline'),w=await shown('wname');ok(t+': a winding river has its name along it',r.join()==='Zigzag River',r.join());ok(t+': lakes too',l.includes('Long Lake')&&w.includes('Round Lake'),l+'|'+w)}
await look('topo');await go(R.ox,R.oy-.02,10);ok('narrows wait until you are closer',!(await shown('wname')).includes('Tiny Narrows'));
await ev(()=>{S.vis.wname=0;vis.apply()});await go(R.ox,R.oy-.02,12);ok('one switch hides all water names',(await Promise.all(['river','wline','wname'].map(shown))).every(l=>!l.length));await ev(()=>{S.vis.wname=1;vis.apply()});
await ev(()=>{S.text=1.3});await look('topo');await go(-85,48,4);ok('larger text works with sizes that follow the zoom',(await shown('state')).includes('Ontario'));await ev(()=>{S.text=1});
await look('osm');ok('the OpenStreetMap picture has its own names',await ev(()=>!map.getLayer('state')&&!map.getSource('names')));await look('topo');
await go(R.ox,R.oy,10);
let l=await find('Ontario');ok('a province comes before a town of that name',l[0]==='Ontario'&&/^Province · Canada/.test(l[1])&&l.filter(x=>x==='Ontario').length>1,l.slice(0,6).join('|'));
l=await find('Utah');ok('a state',l[0]==='Utah'&&/^State · United States/.test(l[1])&&/Utah isn't downloaded/.test(l[2]),l.slice(0,4).join('|'));
l=await find('Québec');ok('found with its accent, once',/^Quebec$/.test(l[0])&&l.filter(x=>/^Province/.test(x)).length===1,l.slice(0,6).join('|'));
l=await find('Muskoka');ok('a district',l.some((x,i)=>x==='Muskoka'&&/^District · Ontario/.test(l[i+1]||'')),l.slice(0,6).join('|'));
l=await find('Bretagne');ok('a region abroad by its own name',l[0]==='Brittany'&&/^Region · France/.test(l[1]),l.slice(0,4).join('|'));
l=await find('Grand County utah');ok('a county and its state',l[0]==='Grand County'&&/^County · Utah/.test(l[1]),l.slice(0,4).join('|'));
l=await find('Moab');ok('a town still comes first for its own name',l[0]==='Moab'&&/^Town/.test(l[1]),l.slice(0,3).join('|'));
for(const[v,n,k]of[['Lake County','Lake County',/^County/],['Washington State','Washington',/^State/],['Barcelona Spain','Barcelona',/^Province · Spain/],['province of ontario','Ontario',/^Province/]]){l=await find(v);ok('found: '+v,l[0]===n&&k.test(l[1]),l.slice(0,4).join('|'))}
await ev(()=>{close();map.jumpTo({center:[-123.36,48.43],zoom:10})});l=await find('Victoria');ok('the town you are looking at comes before a state far away',/British Columbia/.test(l[1])&&l.some(x=>/^State · Australia/.test(x)),l.slice(0,4).join('|'));await ev((x,y)=>{close();map.jumpTo({center:[x,y],zoom:10})},R.ox,R.oy);
l=await find('national parks in ontario');ok('questions about a province still work',/^National parks in Ontario/.test(l[0]),l[0]);
await find('Utah');await clk('#sr .li');await still();const v=await ev(()=>{const a=map.getBounds();return[a.getWest(),a.getSouth(),a.getEast(),a.getNorth()]});ok('picking a state shows all of it',v[0]<-114&&v[1]<37&&v[2]>-109.1&&v[3]>42,v.join());ok('and offers its region',/State · United States/.test(await txt('#sb'))&&/Get the Utah region/.test(await txt('#sb')),await txt('#sb'));
await clk('#ag1');await zz(500);ok('which opens the region list',await ev(()=>sheet.id==='regions'||/Utah/.test(sb.innerText)));
await find('Alaska');await clk('#sr .li');await still();const k=await ev(()=>[map.getCenter().lng,map.getZoom()]);ok('Alaska, which crosses the date line, is not the whole world',k[0]<-140&&k[0]>-175||k[0]>185&&k[0]<220,k.join());
await find('Canada');await clk('#sr .li');await still();ok('a country has no region to offer',!/Get the/.test(await txt('#sb')));
await ev(()=>{q.click()});await zz(300);
ok('not offered as "my location"',await ev(async()=>{here.show?here.show():search.show(()=>{});await sleep(600);sq.value='Utah';sq.dispatchEvent(new Event('input'));await sleep(1200);return!/State · United States/.test(sr.innerText)}));
ok('no errors',await ev(()=>T.errs.length)===0,await ev(()=>T.errs.join()))}catch(e){console.log('ERR',e.stack)}await b.close();srv.close()})();
