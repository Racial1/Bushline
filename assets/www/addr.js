/* Street addresses and businesses, looked up online when someone pauses in typing or presses Search.
   Photon (OpenStreetMap data, run by komoot) knows businesses and many addresses in every country. Its house numbers have gaps in Canada and the US, so a street
   address there is also asked of that country's own government service. Nominatim (nomi in app.js) is the reserve when Photon can't be reached, and only after Search is pressed: its rules forbid asking while someone types.
   None of them needs an account or a key, and none is told more than the words typed and, for Photon, the middle of the map to about 10 km.
   The top half only works on text and is tested in Node. Loaded before app.js. */
'use strict';
const Addr=(()=>{
const CA='on qc bc ab sk mb ns nb nl pe yt nt nu'.split(' '),US='al ak az ar ca co ct de dc fl ga hi id il in ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa pr ri sc sd tn tx ut vt vi va wa wv wi wy'.split(' ');
const SHORT={st:'street',str:'street',ave:'avenue',av:'avenue',rd:'road',dr:'drive',hwy:'highway',blvd:'boulevard',boul:'boulevard',ln:'lane',crt:'court',ct:'court',cres:'crescent',cr:'crescent',pl:'place',pkwy:'parkway',ter:'terrace',terr:'terrace',trl:'trail',sq:'square',cir:'circle',n:'north',s:'south',e:'east',w:'west'};
const TYPE=new Set([...Object.values(SHORT),...Object.keys(SHORT).filter(k=>k.length>1),'way','rue','chemin','route','concession','sideroad','close','loop','calle','avenida','line']);
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),words=s=>plain(s).replace(/['’.]/g,'').split(/[^\p{L}\p{Nd}]+/u).filter(Boolean),full=w=>SHORT[w]||w;
const post=s=>/\b[abceghj-nprstvxy]\d[abceghj-nprstv-z]\s?\d[abceghj-nprstv-z]\d\b/i.exec(s),num=w=>/^\d+[a-z]?$/.test(w||'');
/* What was typed, read as an address: its house number, and whether it says it is one. "100 Mile House" starts with a number too, so a street word, a comma or a postal code makes it sure. */
const read=v=>{const w=words(v).filter((x,i)=>!(i===0&&/^(unit|apt|suite)$/.test(x))),pc=post(v),zip=/\b\d{5}(-\d{4})?\s*$/.exec(v),n=num(w[0])&&w.length>1&&/\p{L}/u.test(v)?w[0]:'';
  return{n,code:!!pc&&w.length<3||/^\s*\d{5}(-\d{4})?\s*$/.test(v),sure:!!n&&(w.slice(1).some(x=>TYPE.has(x))||v.includes(',')||!!pc||!!zip&&w.length>3)}};
/* The country named at the end of what was typed. States and provinces count there only, because "12 Ontario St, Moab" is not in Ontario. names: [name, 'ca' or 'us'] */
const land=(v,names=[])=>{if(post(v))return'ca';let t=words(v.replace(/\b\d{5}(-\d{4})?\s*$/,''));const z=t[t.length-1];if(z==='canada')return'ca';if(/^(usa|us)$/.test(z)||t.slice(-2).join(' ')==='united states')return'us';
  if(/^(mexico|australia)$/.test(z)&&t[t.length-2]!=='new'||t.slice(-2).join(' ')==='new zealand')return'xx';
  const s=' '+t.join(' ');let b='';for(const[n,c]of names)if(s.endsWith(' '+n)&&n.length>b.length)b=n+'\t'+c;if(b)return b.split('\t')[1];
  if(t.length>2){if(CA.includes(z))return'ca';if(US.includes(z))return'us'}return/\d{5}\s*$/.test(v)&&t.length>2?'us':''};
/* How many typed words a result lacks. Codes, countries and provinces are left out: services write those their own way. */
const lack=(v,t)=>{const h=new Set(words(t).map(full)),skip=/^(canada|usa|us|unit|apt|suite)$/;const code=post(v);return words(code?v.replace(code[0],' '):v).filter(w=>!skip.test(w)&&!/^\d{5}$/.test(w)&&!CA.includes(w)&&!(US.includes(w)&&!SHORT[w])&&!h.has(full(w))).length};
const num2=v=>Number.isFinite(+v)&&v!==null&&v!=='',at=(x,y)=>num2(x)&&num2(y)&&Math.abs(y)<=90&&Math.abs(x)<=180?[+x,+y]:null,str=v=>typeof v==='string'||typeof v==='number'?String(v).slice(0,200):'';
const KIND={doityourself:'hardware store',it:'IT company',retail:'shop',commercial:'business',car:'car dealer',car_repair:'car repair',houseware:'housewares shop',fuel:'gas station',track:'track'};
const FIRST=/^(US|CA|AU|NZ|GB|IE|FR|PR|VI)$/;
/* Photon answers with map features. A house without a name is called by its address. */
const photon=j=>(j&&Array.isArray(j.features)?j.features:[]).map(f=>{const q=f.properties||{},p=f.geometry&&f.geometry.coordinates?at(...f.geometry.coordinates):null;if(!p)return null;
  const s=str(q.street),h=str(q.housenumber),road=q.osm_key==='highway'&&!s?str(q.name):s,a=h&&s?(FIRST.test(q.countrycode)?h+' '+s:s+' '+h):s,n=str(q.name)||a;if(!n)return null;const house=!str(q.name)&&!!h;
  const spot=!!(h||/^(shop|amenity|office|craft|healthcare)$/.test(q.osm_key)),city=str(q.city)||str(q.town)||str(q.village)||(q.type==='city'?'':str(q.district)),rest=[a!==n&&a,city!==n&&city,str(q.county)&&!city&&str(q.county),[str(q.state)!==n&&str(q.state),spot&&str(q.postcode)].filter(Boolean).join(' '),str(q.country)!==n&&str(q.country)].filter(Boolean).join(', ');
  const v=str(q.osm_value),ty=house?'address':q.osm_key==='highway'&&s===''?'road':KIND[v]||(v==='yes'||!v?str(q.osm_key):v).replace(/_/g,' '),park=q.osm_key==='boundary'&&/national_park|protected_area/.test(v)||q.osm_key==='leisure'&&/nature_reserve/.test(v);
  const e=Array.isArray(q.extent)&&q.extent.length===4&&q.extent.every(num2)?[+q.extent[0],+q.extent[3],+q.extent[2],+q.extent[1]]:null;
  return{n,rest,full:[n,rest].filter(Boolean).join(', '),ty,p,num:plain(h),road,b:park||spot?null:e,k:park?'park':undefined,house,spot,src:'© OpenStreetMap contributors'}}).filter(Boolean);
/* Canada: only its street addresses are used. Lakes and towns come from elsewhere, and its own copy of Nominatim isn't asked. */
const canada=j=>(Array.isArray(j)?j:[]).map(x=>{const p=x&&at(x.lng,x.lat),t=str(x&&x.name),m=/^(\d+\w?) ([^,]+), (.+)$/.exec(t);if(!p||x.key!=='locate'||x.category!=='Street'||!m)return null;const n=m[1]+' '+m[2],rest=m[3].replace(/^(City|Town|Village|Township|Municipality|District Municipality|Regional Municipality) Of /i,'');
  return{n,rest,full:n+', '+rest+', Canada',ty:'address',p,num:plain(m[1]),house:true,spot:true,about:true,src:'Natural Resources Canada, Open Government Licence – Canada'}}).filter(Boolean);
const caps=s=>s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu,(_,a,b)=>a+b.toUpperCase());
/* The US Census Bureau writes in capitals: "59 S MAIN ST, MOAB, UT, 84532". */
const census=j=>{const l=j&&j.result&&j.result.addressMatches;return(Array.isArray(l)?l:[]).map(x=>{const p=x&&x.coordinates&&at(x.coordinates.x,x.coordinates.y),m=/^(\S+) (.+?), (.+), ([A-Z]{2})(?:, (\d{5}))?$/.exec(str(x&&x.matchedAddress));if(!p||!m)return null;const n=m[1]+' '+caps(m[2]),rest=`${caps(m[3])}, ${m[4]}${m[5]?' '+m[5]:''}`;
  return{n,rest,full:n+', '+rest+', United States',ty:'address',p,num:plain(m[1]),house:true,spot:true,about:true,src:'US Census Bureau'}}).filter(Boolean)};
/* One list: houses with the number that was typed first, then the closest wording, then the nearest. A government position is worked out along the street, so a mapped house wins over it. Businesses at that address come after it. */
const once=(l,near)=>l.filter((x,i)=>!l.slice(0,i).some(y=>y.full===x.full&&near(x.p,y.p)<300));
const merge=(v,osm,gov,far)=>{const r=read(v),near=(a,b)=>Math.hypot((a[0]-b[0])*Math.cos(a[1]*Math.PI/180),a[1]-b[1])*111200;
  if(!r.n)return once(osm,near);const g=gov.map(x=>({...x,l:lack(v,x.full)})).filter(x=>x.num===r.n&&x.l<3).sort((a,b)=>a.l-b.l||far(a.p)-far(b.p)),min=g.length?g[0].l:0,hit=osm.filter(x=>x.num===r.n).map(x=>({...x,l:lack(v,x.full)}));
  const keep=g.filter(x=>x.l<=min&&!hit.some(y=>y.house&&near(x.p,y.p)<250)).slice(0,12),l=hit.concat(keep).sort((a,b)=>a.l-b.l||!a.house-!b.house||far(a.p)-far(b.p));return once(l.concat(osm.filter(x=>x.num!==r.n)),near)};

/* ---- asking, in the app ---- */
const HOST={photon:'https://photon.komoot.io/api/?',ca:'https://geolocator.api.geo.ca/?',us:'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?'};
/* After a refusal or no answer, a service is left alone for a while, longer each time, up to a day. docs/search.json can switch one off in every installed app: {"on": true, "off": ["photon"]} */
const call=async(id,q)=>{const key='sys/addr-'+id,o=await kv(key)||{};if(o.til>Date.now()&&o.til-Date.now()<864e5+1e3)throw Error('busy');const w=await kv('sys/osm')||{};if((w.off||[]).includes(id))throw Error('off');
  try{const j=await get(HOST[id]+Object.entries(q).map(([k,x])=>k+'='+encodeURIComponent(x)).join('&'));if(o.til)put(key,{});return j}catch(e){if(e.code!==400){const no=e.code?Math.min(1440,(o.no||2)*2):1;put(key,{no,til:Date.now()+no*6e4})}throw e}};
/* Which country's service to ask: what was typed says it, or else the nearest town to the middle of the map. */
const where=(v,c)=>{const ca=id=>/^(alberta|british-columbia|manitoba|new-brunswick|newfoundland-and-labrador|nova-scotia|northwest-territories|nunavut|ontario|prince-edward-island|quebec|saskatchewan|yukon)$/.test(id),of=id=>ca(id)?'ca':/^(mexico|australia|new-zealand)$/.test(id)?'xx':'us';
  let b=null;const T=search.T;if(T)for(let i=0;i<T.s.length;i++){const y=T.y[i]-c[1];if(y>1||y<-1)continue;const d=y*y+((T.x[i]-c[0])*Math.cos(c[1]*Math.PI/180))**2;if(d<1&&(!b||d<b.d))b={d,i}}
  const t=b&&{n:T.n[b.i],s:T.A[T.a[b.i]].n,c:of(T.A[T.a[b.i]].id)},l=land(v,search.states.map(([n,id])=>[n,of(id)]));return{c:l||(t?t.c:''),town:t&&(!l||l===t.c)?t:null}};
/* Government addresses. When the words alone fit nothing, the town in the middle of the map is added: "12 Main St" usually means here. Not for "near me": that town would come from the person's own position, and the privacy note says it never does. */
const gov=async(v,c,me,typing)=>{const r=read(v),w=where(v,c);if(!r.n||typing&&!enough(v)||w.c!=='ca'&&w.c!=='us')return[];const one=t=>w.c==='ca'?call('ca',{q:t,lang:/^fr/i.test(navigator.language)?'fr':'en',keys:'locate'}).then(canada):call('us',{address:t.slice(0,100),benchmark:'Public_AR_Current',format:'json'}).then(census);
  const good=l=>l.filter(x=>x.num===r.n&&lack(v,x.full)<2);let l=await one(v);if(!good(l).length&&!me&&w.town&&!words(v).includes(words(w.town.n)[0]))l=l.concat(await one(`${v}, ${w.town.n}, ${w.town.s}`));return l};
/* While someone types, the government is only asked once there is a number, a street and something more, such as "12 hastings st" or "1002 mountcastle pickering". */
const enough=v=>{const w=words(v);return read(v).n&&w.length>2&&w.slice(1).some(x=>x.length>2&&!TYPE.has(x))};
const setup=(v,c)=>{const me2=here.at(),mid=/\s+near\s+me\s*$/i.test(v)&&me2?me2:c,q=v.replace(/\s+near\s+me\s*$/i,'').replace(/\s+(near|close to|around)\s+/i,' ').trim(),key=words(q).join(' ')+'|'+mid.map(x=>Math.round(x*4)).join();return{mid,q,key}};
/* An answer that was kept, or null. old: with no connection, however old it is and wherever the map was. */
const kept=async(v,c,old)=>{const{key}=setup(v,c),m=await kv('sys/addrq')||{},e=m[key]||old&&m[Object.keys(m).find(k=>k.split('|')[0]===key.split('|')[0])];return e&&(old||Date.now()-e.t<2592e6)?e.r:null};
/* Everything online for one pause in typing, or one press of Search. Answers are kept for a month, so asking again sends nothing. */
const ask=async(v,c,typing)=>{const far=p=>C.hav(c,p),{mid,q,key}=setup(v,c),had=await kept(v,c);if(had)return had;
  if(!await nomi.allowed())throw Error('off');let down=null;
  const[osm,g]=await Promise.all([call('photon',{q,limit:20,lat:mid[1].toFixed(1),lon:mid[0].toFixed(1),zoom:9}).then(photon).catch(e=>{down=e;return[]}),gov(q,mid,mid!==c,typing).catch(()=>[])]);let l=merge(q,osm,g,far);
  if(!l.length&&typing){if(down)throw down;return[]}
  if(!l.length){try{return await nomi.ask(q,c)}catch(e){if(down)throw e;return[]}}
  if(!down&&!(typing&&read(q).n&&!enough(q))){const m=await kv('sys/addrq')||{};m[key]={t:Date.now(),r:l};const k=Object.keys(m).sort((a,b)=>m[b].t-m[a].t);for(const x of k.slice(40))delete m[x];put('sys/addrq',m)}return l};
return{read,land,lack,photon,canada,census,merge,enough,kept,ask}})();
if(typeof module!=='undefined')module.exports=Addr;
