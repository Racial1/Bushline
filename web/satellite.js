/* Satellite heat and smoke on the website. The files the app reads (NASA FIRMS and NOAA) don't answer web pages, but both agencies also publish the same data in a way that does:
   NASA as map tiles of its GIBS service, NOAA as a map layer under CC0. Everything after the reading is the app's own (fires.js, hazard.js). Loaded after the app. */
(function(G){'use strict';
/* ---- a vector tile, read just far enough to get what is written on each point ---- */
const td=new TextDecoder;
function*parts(b){const v=new DataView(b.buffer,b.byteOffset,b.byteLength);let i=0;const int=()=>{let r=0,m=1,c;do{if(i>=b.length)throw Error('Damaged tile');c=b[i++];r+=(c&127)*m;m*=128}while(c>127);return r};
  while(i<b.length){const k=int(),w=k&7,f=Math.floor(k/8);if(w===0)yield[f,int()];else if(w===2){const n=int();if(i+n>b.length)throw Error('Damaged tile');yield[f,b.subarray(i,i+=n)]}else if(w===5){yield[f,v.getFloat32(i,true)];i+=4}else if(w===1){yield[f,v.getFloat64(i,true)];i+=8}else throw Error('Damaged tile')}}
const ints=b=>{const o=[];let r=0,m=1;for(const c of b){r+=(c&127)*m;m*=128;if(c<128){o.push(r);r=0;m=1}}return o};
function points(b){const out=[];for(const[f,l]of parts(b)){if(f!==3)continue;const keys=[],vals=[],tags=[];for(const[n,v]of parts(l)){if(n===3)keys.push(td.decode(v));if(n===4)for(const[t,x]of parts(v))vals.push(t===1?td.decode(x):x);if(n===2)for(const[t,x]of parts(v))if(t===2)tags.push(ints(x))}
    for(const t of tags){const o={};for(let i=0;i+1<t.length;i+=2)o[keys[t[i]]]=vals[t[i+1]];out.push(o)}}return out}

/* ---- heat ---- */
/* These eight squares hold all of the US and Canada. Each holds one UTC day, so two days are read and cut to the last 24 hours, as in the app's lists. */
const TILES=[0,1].flatMap(y=>[0,1,2,3].map(x=>`3/${y}/${x}`)),DAY=864e5;
const heatUrl=(sat,day,t)=>`https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_${sat}_Thermal_Anomalies_375m_All/default/${day}/500m/${t}.mvt`;
/* As the app's kind of list, so that the same rules pick from it. */
const list=(l,F,now)=>F.heat('latitude,longitude,acq_date,acq_time,confidence\n'+l.map(p=>[p.LATITUDE,p.LONGITUDE,p.ACQ_DATE,String(p.ACQ_TIME).replace(':',''),p.CONFIDENCE].join()).join('\n')).filter(h=>now-h[2]<DAY&&F.here([h[0],h[1]]));
async function heat(F,now,load){const day=t=>new Date(t).toISOString().slice(0,10),go=async sat=>{const o=[];/* Yesterday must arrive whole. Just after midnight UTC the new day has no tiles yet, and the server's "not found" can't be told from a lost connection here. So in the first hours all eight may be missing, but not some of them. */
    for(const d of[day(now-DAY),day(now)]){const r=await Promise.allSettled(TILES.map(t=>load(heatUrl(sat,d,t)))),bad=r.filter(x=>x.status==='rejected'||!x.value);if(bad.length===r.length&&d===day(now)&&now%DAY<6*36e5)continue;if(bad.length)throw bad[0].reason||Error('No heat tile');for(const x of r)o.push(...points(x.value))}
    const l=list(o,F,now);if(!l.length)throw Error('Nothing new');return l};
  return go('NOAA21').catch(e=>{if(e&&e.off)throw e;return go('NOAA20')})}

/* ---- smoke ---- */
const SMOKE={u:'https://services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/NOAA_Satellite_Smoke_Detection_(v1)/FeatureServer/0',w:'1=1',f:'Start,End_,Density'};
/* The app reads one file a day, for today and yesterday. This layer holds today only and is empty until the day's first drawing, so what was read before stays until it is a day old.
   k is the day a shape belongs to. A new copy of a day takes the place of the old one. */
function smoke(l,had,F,thin){const at=s=>{const m=/^(\d{4})(\d{3})\s+(\d{2})(\d{2})/.exec(s||'');return m?Date.UTC(+m[1],0,+m[2],+m[3],+m[4]):0},o=[];
  for(const f of l){const q=f.properties,d={light:1,medium:2,heavy:3}[String(q.Density).toLowerCase()],t=at(q.End_),k=String(q.Start||'').slice(0,7);if(!d||!t)continue;
    for(const g of F.polys(f.geometry)){const p=g.map(r=>thin(r.map(c=>c.slice(0,2)),1500).map(c=>c.map(v=>+v.toFixed(3)))).filter(r=>r.length>3);if(!p.length)continue;const b=[180,90,-180,-90];for(const[x,y]of p[0]){b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y)}o.push({d,t,p,b,k})}}
  const days=new Set(o.map(s=>s.k));return F.lately([...(had||[]).filter(s=>!days.has(s.k)),...o])}

G.Satellite={points,heat,heatUrl,smoke,SMOKE,TILES};if(typeof module!=='undefined')module.exports=G.Satellite;
if(typeof haz==='undefined')return;
const load=async u=>{let r;try{r=await fetch(u,{signal:AbortSignal.timeout(3e4)})}catch(e){throw Object.assign(Error('Offline'),{off:navigator.onLine===false})}if(r.status===404)return null;if(!r.ok)throw Error('HTTP '+r.status);return new Uint8Array(await r.arrayBuffer())};
const one=haz.one;haz.one=async id=>id==='heat'?heat(Fires,Date.now(),load):id==='smoke'?smoke(await haz.list(SMOKE),haz.d.smoke&&haz.d.smoke.L,Fires,C.thin):one(id);
})(typeof window!=='undefined'?window:globalThis);
