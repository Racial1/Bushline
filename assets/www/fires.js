/* Wildfires, satellite heat and smoke: reads what the agencies publish into one shape, and works out what a route passes. No DOM and no Android, so it runs under node for tests.
   A fire is {i, n name, x, y, ha size or null, st out|held|ctrl|unk, pc percent contained or null, up when its agency last changed it, from when it started, who, url, g outline or null, b box of the outline}. */
(function(G){'use strict';const C=G.Core||require('./core.js'),rad=Math.PI/180,DAY=864e5,AC=.40468564;
const num=v=>v==null||v===''||!Number.isFinite(+v)||+v<0?null:+v,when=v=>typeof v==='number'?v:v&&Date.parse(String(v).replace(/\//g,'-').replace(' ','T'))||null;
const title=s=>{s=String(s||'').trim();return s&&s===s.toUpperCase()&&/[A-Z]{4}/.test(s)&&!/\d/.test(s)?s.toLowerCase().replace(/(^|[\s'-])[a-z]/g,c=>c.toUpperCase()):s};
const polys=g=>!g?[]:g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
const box=ps=>{const b=[180,90,-180,-90];for(const p of ps)for(const q of p[0]){if(q[0]<b[0])b[0]=q[0];if(q[1]<b[1])b[1]=q[1];if(q[0]>b[2])b[2]=q[0];if(q[1]>b[3])b[3]=q[1]}return b};
/* The agencies' own words for how a fire stands. */
const stage=s=>/^(oc|out of control|fire of note|new|active)$/i.test(s)?'out':/^(bh|being held)$/i.test(s)?'held':/^(uc|under control)$/i.test(s)?'ctrl':'unk';
/* Each source: which fires it lists, and how its fields read. key joins an outline to its fire. */
const WF='https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/',BC='https://services6.arcgis.com/ubm4tcTYICKBpist/arcgis/rest/services/',AB='https://geospatial.alberta.ca/mimas/rest/services/wildfire/alberta_fire_status/MapServer/',ON='https://ws.lioservices.lrc.gov.on.ca/';
const AGENCY={
  us:{who:'US National Interagency Fire Center',at:{u:WF+'WFIGS_Incident_Locations_Current/FeatureServer/0',w:"IncidentTypeCategory IN ('WF','CX') AND FireOutDateTime IS NULL",f:'IrwinID,IncidentName,IncidentSize,PercentContained,FireDiscoveryDateTime,ModifiedOnDateTime_dt'},
    ln:{u:WF+'WFIGS_Interagency_Perimeters_Current/FeatureServer/0',w:"attr_IncidentTypeCategory IN ('WF','CX') AND attr_FireOutDateTime IS NULL",f:'attr_IrwinID,poly_IncidentName,attr_IncidentName,attr_IncidentSize,poly_GISAcres,attr_PercentContained,attr_FireDiscoveryDateTime,attr_ModifiedOnDateTime_dt'},
    fire:p=>({k:p.IrwinID,n:title(p.IncidentName),ha:num(p.IncidentSize)==null?null:p.IncidentSize*AC,pc:num(p.PercentContained),st:p.PercentContained>=100?'ctrl':'unk',from:when(p.FireDiscoveryDateTime),up:when(p.ModifiedOnDateTime_dt),url:'https://inciweb.wildfire.gov'}),key:p=>p.attr_IrwinID,
    /* A few outlines have no point of their own. */
    own:p=>{const a=num(p.attr_IncidentSize)??num(p.poly_GISAcres);return{k:p.attr_IrwinID,n:title(p.attr_IncidentName||p.poly_IncidentName),ha:a==null?null:a*AC,pc:num(p.attr_PercentContained),st:p.attr_PercentContained>=100?'ctrl':'unk',from:when(p.attr_FireDiscoveryDateTime),up:when(p.attr_ModifiedOnDateTime_dt),url:'https://inciweb.wildfire.gov'}}},
  bc:{who:'BC Wildfire Service',at:{u:BC+'BCWS_ActiveFires_PublicView/FeatureServer/0',w:"FIRE_STATUS<>'Out'",f:'FIRE_NUMBER,INCIDENT_NAME,CURRENT_SIZE,FIRE_STATUS,IGNITION_DATE,FIRE_URL'},ln:{u:BC+'BCWS_FirePerimeters_PublicView/FeatureServer/0',w:"FIRE_STATUS<>'Out'",f:'FIRE_NUMBER'},
    fire:p=>({k:p.FIRE_NUMBER,n:title(p.INCIDENT_NAME||p.FIRE_NUMBER),ha:num(p.CURRENT_SIZE),pc:null,st:stage(p.FIRE_STATUS),from:when(p.IGNITION_DATE),up:null,url:/^https:\/\/wildfiresituation\.nrs\.gov\.bc\.ca\//.test(p.FIRE_URL)?p.FIRE_URL:'https://wildfiresituation.nrs.gov.bc.ca'}),key:p=>p.FIRE_NUMBER},
  ab:{who:'Alberta Wildfire',at:{u:AB+'0',w:"FIRE_STATUS NOT IN ('Extinguished','Assistance Ended')",f:'LABEL,FIRE_STATUS,AREA_ESTIMATE,ASSESSMENT_ASSISTANCE_DATE,FIRE_STATUS_DATE'},ln:{u:AB+'1',w:"FIRE_STATUS NOT IN ('Extinguished','Assistance Ended')",f:'FireNumber'},
    /* A fire handed to a town or landowner stays on Alberta's list all year, so it only counts for its first two weeks. */
    fire:(p,now)=>/turned over/i.test(p.FIRE_STATUS)&&now-when(p.FIRE_STATUS_DATE)>14*DAY?null:{k:p.LABEL,n:p.LABEL,ha:num(p.AREA_ESTIMATE),pc:null,st:stage(p.FIRE_STATUS),from:when(p.ASSESSMENT_ASSISTANCE_DATE),up:when(p.FIRE_STATUS_DATE),url:'https://www.alberta.ca/wildfire-status'},key:p=>p.FireNumber},
  on:{who:'Ontario Ministry of Natural Resources',at:{u:ON+'arcgis1/rest/services/MNRF/Ontario_Fires_Map/MapServer/0',w:"FIELD_STAGE_OF_CONTROL_STATUS<>'EX'",f:'FIELD_AGENCY_FIRE_ID,FIELD_FIRE_SIZE,FIELD_STAGE_OF_CONTROL_STATUS,FIELD_SITUATION_REPORT_DATE,FIELD_STATUS_DATE'},ln:{u:ON+'arcgis2/rest/services/LIO_OPEN_DATA/LIO_Open09/MapServer/51',w:k=>k.length>120?'1=1':`FIRENUMB IN (${k.map(v=>`'${v.replace(/[^\w-]/g,'')}'`).join()})`,f:'FIRENUMB'},
    fire:p=>{const k=String(p.FIELD_AGENCY_FIRE_ID||'').replace(/_?FIRE_?/i,'').replace(/_/g,'');return{k,n:k,ha:num(p.FIELD_FIRE_SIZE),pc:null,st:stage(String(p.FIELD_STAGE_OF_CONTROL_STATUS||'').trim()),from:when(p.FIELD_SITUATION_REPORT_DATE),up:when(p.FIELD_STATUS_DATE),url:'https://www.ontario.ca/page/forest-fires'}},key:p=>p.FIRENUMB}};
/* Outlines are simplified to about 100 m, which is finer than they are drawn in the field. */
const ask=(q,from=0,keys=[])=>`${q.u}/query?where=${encodeURIComponent(typeof q.w==='function'?q.w(keys):q.w)}&outFields=${encodeURIComponent(q.f)}&outSR=4326&geometryPrecision=4&maxAllowableOffset=0.001&resultOffset=${from}&f=geojson`;
/* The numbers of the listed fires. Ontario keeps every outline of the year in one list, so only these are asked for. */
const keysOf=(id,pts,now)=>pts.map(f=>AGENCY[id].fire(f.properties,now)).filter(r=>r&&r.k).map(r=>r.k);
/* Points and outlines from one agency, joined. Specks under an acre, or with no size, are dropped after a week: agencies seldom close those off. */
function read(id,pts,lns,now){const A=AGENCY[id],by=new Map,out=[];
  for(const f of lns){const k=A.key(f.properties),p=polys(f.geometry);if(k&&p.length){const o=by.get(k)||{p:[],f};o.p.push(...p);by.set(k,o)}}
  const add=(r,x,y,o,lone)=>{if(!r)return;if(!o&&(r.ha==null||r.ha<AC)&&r.from&&!(now-r.from<7*DAY))return;const{k,...v}=r;const f={i:id+k,...v,n:v.n||'Unnamed fire',who:A.who,x,y,g:o?o.p:null,b:o?box(o.p):null};if(o&&lone)f.lone=1;out.push(small(f))};
  for(const f of pts){const r=A.fire(f.properties,now),g=f.geometry;if(!r||!g||!g.coordinates)continue;const o=by.get(r.k);by.delete(r.k);add(r,g.coordinates[0],g.coordinates[1],o)}
  if(A.own)for(const o of by.values()){const b=box(o.p);add(A.own(o.f.properties),(b[0]+b[2])/2,(b[1]+b[3])/2,o,1)}
  return out}
/* An early outline can be far smaller than the reported size. Then c is set and the size, as a circle, counts too. */
const small=f=>{delete f.c;if(!f.g||!f.ha)return f;let a=0;for(const g of f.g)g.forEach((r,n)=>{let s=0;for(let i=1;i<r.length;i++)s+=(r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1]);a+=(n?-1:1)*Math.abs(s)/2*111.195**2*Math.cos(r[0][1]*rad)*100});if(f.ha>2*a)f.c=1;return f};
/* When only the outline server failed: the new list with the outlines from the last copy. */
const keep=(L,old)=>{const m=new Map((old||[]).map(f=>[f.i,f])),n=new Set(L.map(f=>f.i));return L.map(f=>{const o=m.get(f.i);return!f.g&&o&&o.g?small({...f,g:o.g,b:o.b}):f}).concat((old||[]).filter(f=>f.lone&&!n.has(f.i)))};

/* ---- satellite heat ---- */
const HEAT=(sat,r)=>`https://firms.modaps.eosdis.nasa.gov/data/active_fire/${sat==='J2'?'noaa-21':'noaa-20'}-viirs-c2/csv/${sat}_VIIRS_C2_${r}_24h.csv`,AREAS=['Canada','USA_contiguous_and_Hawaii','Alaska'];
/* Each pixel is about 375 m wide. Weak readings are left out, and one is kept for every 0.005 degrees, about 500 m. Returns [lon, lat, time] lists. */
function heat(csv){const L=csv.trim().split(/\r?\n/),h=L[0].split(','),I=n=>h.indexOf(n),x=I('longitude'),y=I('latitude'),d=I('acq_date'),t=I('acq_time'),c=I('confidence'),m=new Map;if(x<0||y<0||d<0||t<0)throw Error('Not a heat list');
  for(const l of L.slice(1)){const v=l.split(',');if(/^l/i.test(v[c]))continue;const q=String(v[t]).padStart(4,'0'),at=Date.parse(`${v[d]}T${q.slice(0,2)}:${q.slice(2)}:00Z`),X=+v[x],Y=+v[y];if(!at||!v[x]||!Number.isFinite(X+Y))continue;const k=Math.round(X*200)+'_'+Math.round(Y*200),o=m.get(k);if(!o||o[2]<at)m.set(k,[+X.toFixed(4),+Y.toFixed(4),at])}
  return[...m.values()]}

/* ---- smoke ---- */
const SMOKE=t=>{const d=new Date(t).toISOString();return`https://satepsanone.nesdis.noaa.gov/pub/FIRE/web/HMS/Smoke_Polygons/KML/${d.slice(0,4)}/${d.slice(5,7)}/hms_smoke${d.slice(0,10).replace(/-/g,'')}.kml`};
/* NOAA's analysts draw the outlines by hand from satellite pictures. Read as text, because the file is plain and always laid out the same way. d is 1 light, 2 medium, 3 heavy; t is when that picture was taken. */
function smoke(kml){if(!/<kml/i.test(kml))throw Error('Not a smoke map');const o=[];for(const m of kml.split('<Placemark').slice(1)){const d={light:1,medium:2,heavy:3}[(/Density:\s*(\w+)/i.exec(m)||[])[1]?.toLowerCase()],e=/End Time:\s*(\d{4})(\d{3})\s+(\d{2})(\d{2})/i.exec(m);if(!d||!e)continue;
    const t=Date.UTC(+e[1],0,+e[2],+e[3],+e[4]),r=[...m.matchAll(/<coordinates>([\s\S]*?)<\/coordinates>/g)].map(c=>{const l=c[1].trim().split(/\s+/).map(s=>s.split(',').slice(0,2).map(v=>+(+v).toFixed(3))).filter(q=>q.every(Number.isFinite));return C.thin(l,1500).map(q=>q.map(v=>+v.toFixed(3)))}).filter(l=>l.length>3);if(r.length)o.push({d,t,p:r,b:box([r])})}
  return o}
/* What was seen in the day up to the newest picture. Older outlines have drifted. */
const lately=l=>{const n=Math.max(0,...l.map(s=>s.t));return l.filter(s=>n-s.t<DAY).sort((a,b)=>a.d-b.d)};
const inRing=(r,x,y)=>{let k=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[c,d]=r[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)k=!k}return k};
/* Inside the outer ring and in none of its holes. */
const inPoly=(p,x,y)=>inRing(p[0],x,y)&&!p.slice(1).some(r=>inRing(r,x,y));
const inBox=(b,x,y,px=0,py=0)=>x>=b[0]-px&&x<=b[2]+px&&y>=b[1]-py&&y<=b[3]+py;
/* The thickest smoke over a place, the newest picture of it if there are several. */
const smokeOf=(l,[x,y])=>l.reduce((a,s)=>(!a||s.d>a.d||s.d===a.d&&s.t>a.t)&&inBox(s.b,x,y)&&inPoly(s.p,x,y)?s:a,null),smokeAt=(l,p)=>(smokeOf(l,p)||{d:0}).d;

/* ---- near a place or a route ---- */
/* Metres from a place to a fire: 0 inside its outline. With no outline, its reported size is taken as a circle. */
const circle=(f,p)=>Math.max(0,C.hav(p,[f.x,f.y])-Math.sqrt((f.ha||0)*1e4/Math.PI));
function dist(f,p){if(!f.g)return circle(f,p);const kx=Math.cos(p[1]*rad);let m=1/0;for(const g of f.g){if(inPoly(g,p[0],p[1]))return 0;for(const r of g)for(let i=1;i<r.length;i++){const ax=(r[i-1][0]-p[0])*kx,ay=r[i-1][1]-p[1],dx=(r[i][0]-r[i-1][0])*kx,dy=r[i][1]-r[i-1][1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0,d=(ax+t*dx)**2+(ay+t*dy)**2;if(d<m)m=d}}m=Math.sqrt(m)*111195;return f.c?Math.min(m,circle(f,p)):m}
/* How close is close enough to mention: 20 km for a big fire that isn't held, 2 km for a small one or one under control, else 10 km. */
const WIDE=2e4,HOT=5e3,reach=f=>f.st==='ctrl'||f.pc>=100||f.ha!=null&&f.ha<1?2e3:f.ha>=1000&&f.st!=='held'?WIDE:1e4;
/* Places along a line at an even step, however far apart its own points are. Each is [lon, lat, metres from the start]. */
function walk(c,step){const o=[[...c[0].slice(0,2),0]];let at=0,next=step;for(let i=1;i<c.length;i++){const a=c[i-1],b=c[i],d=C.hav(a,b);while(d&&next<at+d){const f=(next-at)/d;o.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,next]);next+=step}at+=d}o.push([...c[c.length-1].slice(0,2),at]);return o}
/* What a route passes. fires: each with its shortest distance d, where that is (near), and the stretches [from, to] within reach (on) and inside it (in). at is where the first begins.
   heat: how many spots, the closest d, the first at, the newest t, every one as [metres along, distance] (L), and the listed fire the closest one lies beside, if any (by). Heat inside a mentioned fire that is still active is left out, because it says nothing new.
   hit on a fire: the route enters its real outline, not only the circle of its reported size.
   smoke: the thickest, and st when that was seen. */
function along(c,fires,hot=[],smk=[]){const out={fires:[],heat:null,smoke:0,st:0};if(!c||!c.length)return out;const L=C.length(c),step=Math.max(200,L/3000),P=walk(c,step),B=box([[P]]),py=WIDE/111195,px=y=>py/Math.max(.1,Math.cos(Math.min(85,Math.abs(y)+.3)*rad)),bx=px(Math.max(Math.abs(B[1]),Math.abs(B[3]))),near=[];
  for(const f of fires){const rr=f.g&&!f.c?0:Math.sqrt((f.ha||0)*1e4/Math.PI)/111195,b=f.b?[Math.min(f.b[0],f.x),Math.min(f.b[1],f.y),Math.max(f.b[2],f.x),Math.max(f.b[3],f.y)]:[f.x,f.y,f.x,f.y];if(b[0]-rr*3>B[2]+bx||b[2]+rr*3<B[0]-bx||b[1]-rr>B[3]+py||b[3]+rr<B[1]-py)continue;
    const lim=reach(f),on=[],inn=[];let d=1/0,where=0,v0=null,w0=0,any=false,hit=false;
    const add=(l,w)=>{const e=l[l.length-1];if(e&&w-e[1]<=Math.max(500,step*1.5))e[1]=w;else l.push([w,w])},see=(v,w,q)=>{if(v<d){d=v;where=w}if(v<=lim)add(on,w);if(v===0){add(inn,w);hit=hit||!!f.g&&(!f.c||f.g.some(g=>inPoly(g,q[0],q[1])))}};
    for(let i=0;i<P.length;i++){const p=P[i];if(!inBox(b,p[0],p[1],px(p[1])+rr*3,py+rr)){v0=null;continue}any=true;/* Too far off since the last look to have come within reach yet. */if(v0!=null&&v0-(p[2]-w0)*1.02>lim)continue;const v=dist(f,p);
      /* The edge is close: look every 25 m, so that a small fire between two steps is not missed. */
      const q=P[i-1];if(q&&!(v===0&&v0===0)&&Math.min(v,v0==null?1/0:v0)<=step*1.02){const n=Math.ceil((p[2]-q[2])/25);for(let k=1;k<n;k++){const w=k/n;const z=[q[0]+(p[0]-q[0])*w,q[1]+(p[1]-q[1])*w];see(dist(f,z),q[2]+(p[2]-q[2])*w,z)}}
      see(v,p[2],p);v0=v;w0=p[2]}
    if(any)near.push(f);if(on.length)out.fires.push({f,d,at:on[0][0],near:where,on,in:inn,hit})}
  out.fires.sort((a,b)=>a.d-b.d||(b.f.ha||0)-(a.f.ha||0));
  /* Heat: route points are sorted into squares a little wider than HOT, so each spot only meets those around it. */
  const R=HOT*1.05/111195+step/111195,row=y=>Math.floor(y/R),col=(x,j)=>Math.floor(x*Math.cos((j+.5)*R*rad)/R),G=new Map;P.forEach((p,i)=>{const j=row(p[1]),k=j+'_'+col(p[0],j),l=G.get(k);l?l.push(i):G.set(k,[i])});
  const H=[];for(const h of hot){const j=row(h[1]),kx=Math.cos(h[1]*rad);if(h[0]<B[0]-.3||h[0]>B[2]+.3||h[1]<B[1]-.1||h[1]>B[3]+.1)continue;let m=1/0,w=0;for(let a=j-1;a<=j+1;a++)for(let e=col(h[0],a)-1,z=e+2;e<=z;e++)for(const i of G.get(a+'_'+e)||[])for(const k of[i,i+1]){const p=P[Math.max(0,k-1)],q=P[Math.min(k,P.length-1)],ax=(p[0]-h[0])*kx,ay=p[1]-h[1],dx=(q[0]-p[0])*kx,dy=q[1]-p[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0,v=(ax+t*dx)**2+(ay+t*dy)**2;if(v<m){m=v;w=p[2]+t*(q[2]-p[2])}}
    m=Math.sqrt(m)*111195;if(m>HOT)continue;const inside=f=>{if(f.st==='ctrl'||f.pc>=100)return false;const b=f.b||[f.x,f.y,f.x,f.y],s=.03+(f.g&&!f.c?0:Math.sqrt((f.ha||0)*1e4/Math.PI)/111195);return inBox(b,h[0],h[1],s/kx,s)&&dist(f,h)===0};if(out.fires.some(x=>inside(x.f)))continue;H.push([w,m,h[2],h])}
  if(H.length){const b=H.reduce((a,x)=>x[1]<a[1]?x:a);H.sort((a,b)=>a[0]-b[0]);const by=near.filter(f=>dist(f,b[3])<3e3)[0];out.heat={n:H.length,d:b[1],at:H[0][0],t:H.reduce((a,x)=>Math.max(a,x[2]),0),L:H.map(x=>[x[0],x[1]]),by:by||null,byIn:!!by&&dist(by,b[3])===0}}
  const k=Math.max(1,Math.floor(P.length/100));for(let i=0;i<P.length;i+=k){const s=smokeOf(smk,P[i]);if(s&&(s.d>out.smoke||s.d===out.smoke&&s.t>out.st)){out.smoke=s.d;out.st=s.t}}return out}

/* ---- which list covers a place ---- */
/* Rough borders, good to some 10 km. */
const edge=(E,x)=>{for(let i=1;i<E.length;i++)if(x<=E[i][0]){const[a,b]=[E[i-1],E[i]];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]||1)}return null};
const NORTH=[[-125,49],[-95.16,49],[-95.15,49.38],[-94.6,48.72],[-93,48.6],[-92,48.3],[-90.8,48.2],[-89.6,48],[-88.4,48.3],[-84.9,46.9],[-84.6,46.45],[-83.95,46.05],[-83.5,45.8],[-82.5,45.3],[-82.42,43],[-82.41,41.68],[-78.9,42.85],[-79.05+.16,43.27],[-76.8,43.63],[-76.3,44.2],[-75,44.95],[-74.7,45],[-71.5,45],[-71.1,45.3],[-70.4,45.8],[-70.3,46.2],[-70,46.7],[-69.23,47.46],[-68.33,47.36],[-67.8,47.07],[-67.78,45.6],[-67.45,45.55],[-67.42,45.25],[-67.28,45.187],[-66.97,44.9],[-66.9,44.8]],
SOUTH=[[-125,32.53],[-117.12,32.53],[-114.72,32.72],[-114.7,32.45],[-111.07,31.3],[-108.21,31.33],[-108.2,31.78],[-106.5,31.78],[-105,30.65],[-104.5,29.6],[-103.2,28.98],[-102.4,29.77],[-101.4,29.77],[-100.3,28.3],[-99.5,27.5],[-99.1,26.4],[-97.5,25.86],[-97.14,25.93],[-97.1,24],[-66.9,24]],
COAST=[[54.7,-130.6],[55.3,-130],[56.1,-130.1],[57,-132],[58.4,-133.4],[59.2,-134.9],[59.7,-135.5],[60,-139.1],[60.3,-141]],DIVIDE=[[48.2,-114.07],[49,-114.07],[50,-114.7],[51,-115.9],[51.7,-116.8],[52.9,-118.4],[53.8,-120],[60,-120]];
let qc;const inQc=(x,y)=>{if(!qc){const c=C.PHOTOS.qc.cut;qc=[];for(let i=0;i<c.length;i+=2)qc.push([c[i],c[i+1]]);qc.push(qc[0])}return inRing(qc,x,y)};
/* us, bc, ab, on, or null where no open list exists. */
function place([x,y]){if(y<24)return x<-150&&y>18?'us':null;if(x<=-141)return y>51?'us':null;if(y>=54.7&&y<=60.3&&x<edge(COAST,y))return'us';
  if(x<-123.2&&y>48.4&&y<60)return'bc';if(x>-83.15&&x<-82.3&&y>41.6&&y<42.25+(x+83.1)*.6)return'on';
  if(x>=-125&&x<=-66.9&&y<edge(NORTH,x))return y>edge(SOUTH,x)?'us':null;if(y>60||y<41.6)return null;if(x<-110)return x<edge(DIVIDE,y)?'bc':'ab';
  if(x<-95.15||x>-74.3||y>52.84+(x+95.15)*.651||x>-79.52&&y>50.4||inQc(x,y))return null;return'on'}
/* The lists that matter along a line, 20 km to each side, and how many metres of it no list covers. */
function cover(c){const ids=new Set,st=Math.max(2e3,C.length(c)/1500),P=walk(c,st);let none=0;P.forEach((p,i)=>{const[x,y]=p;for(const[a,b]of[[0,0],[.25,0],[-.25,0],[0,.18],[0,-.18]]){const q=place([x+a,y+b]);if(q)ids.add(q)}if(i&&!place(p))none+=p[2]-P[i-1][2]});return{ids:[...ids],none}}

/* ---- air quality ---- */
/* The US index and its official colours. */
const AQI=[[50,'Good','#00e400','Fine for being outside.'],[100,'Moderate','#ffff00','Fine for most people.'],[150,'Unhealthy for sensitive groups','#ff7e00','Children, older people and anyone with heart or lung trouble should take it easy.'],[200,'Unhealthy','#ff0000','Cut back on hard effort outside.'],[300,'Very unhealthy','#8f3f97','Avoid effort outside.'],[1/0,'Hazardous','#7e0023','Stay out of it if you can.']],aqi=v=>{const a=AQI.find(a=>Math.round(v)<=a[0]);return{n:a[1],c:a[2],say:a[3]}};
/* The hour that fits a time, from a saved forecast, or null once it has run out. */
const airAt=(h,t)=>{let b=null;h.time.forEach((s,i)=>{const d=Math.abs(s*1e3-t);if(h.us_aqi[i]!=null&&d<=54e5&&(!b||d<b.d))b={d,v:h.us_aqi[i]}});return b?b.v:null};
/* The US, Canada and a little around them, which is all these sources cover. */
const here=p=>!!p&&p[0]>-170&&p[0]<-50&&p[1]>24&&p[1]<84||!!p&&p[0]>-161&&p[0]<-154&&p[1]>18&&p[1]<=24;
/* Whether enough of a line is off every list to say so: 2 km, or half of a short one. */
const bare=(c,none)=>none>Math.min(2e3,C.length(c)*.5);
G.Fires={bare,AGENCY,HEAT,AREAS,SMOKE,ask,keysOf,read,keep,heat,smoke,lately,smokeAt,place,cover,dist,reach,along,walk,aqi,airAt,here,polys,stage,inPoly,WIDE,HOT,AC};
if(typeof module!=='undefined')module.exports=G.Fires})(typeof window!=='undefined'?window:globalThis);
