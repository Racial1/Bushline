/* UTM and MGRS, the two metre grids, on WGS 84. Pure logic, so it runs under node for tests. People read these to rescuers: test/grid.test.js compares them with answers from PROJ and GEOTRANS.
   Places are [lon,lat]. North of 84° and south of 80° there is no such grid, and the answer is null. */
(function(G){'use strict';const rad=Math.PI/180,A=6378137,F=1/298.257223563,K0=.9996,e2=F*(2-F),e=Math.sqrt(e2),n=F/(2-F),
  /* The transverse Mercator series of Krüger, to the sixth power of n (Karney, 2011). Good to far less than a millimetre anywhere in a zone. */
  R=A/(1+n)*(1+n**2/4+n**4/64+n**6/256),
  AL=[0,n/2-2*n**2/3+5*n**3/16+41*n**4/180-127*n**5/288+7891*n**6/37800,13*n**2/48-3*n**3/5+557*n**4/1440+281*n**5/630-1983433*n**6/1935360,61*n**3/240-103*n**4/140+15061*n**5/26880+167603*n**6/181440,49561*n**4/161280-179*n**5/168+6601661*n**6/7257600,34729*n**5/80640-3418889*n**6/1995840,212378941*n**6/319334400],
  BE=[0,n/2-2*n**2/3+37*n**3/96-n**4/360-81*n**5/512+96199*n**6/604800,n**2/48+n**3/15-437*n**4/1440+46*n**5/105-1118711*n**6/3870720,17*n**3/480-37*n**4/840-209*n**5/4480+5569*n**6/90720,4397*n**4/161280-11*n**5/504-830251*n**6/7257600,4583*n**5/161280-108847*n**6/3991680,20648693*n**6/638668800],
  BANDS='CDEFGHJKLMNPQRSTUVWX',ROWS='ABCDEFGHJKLMNPQRSTUV',COLS=['STUVWXYZ','ABCDEFGH','JKLMNPQR'],
  turn=x=>((x+180)%360+360)%360-180,mid=z=>z*6-183,conf=t=>{const s=Math.sinh(e*Math.atanh(e*t/Math.hypot(1,t)));return t*Math.hypot(1,s)-s*Math.hypot(1,t)};
function there(z,x,y){const l=turn(x-mid(z))*rad,t=conf(Math.tan(y*rad)),xi=Math.atan2(t,Math.cos(l)),et=Math.asinh(Math.sin(l)/Math.hypot(t,Math.cos(l)));let a=xi,b=et;
  for(let j=1;j<7;j++){a+=AL[j]*Math.sin(2*j*xi)*Math.cosh(2*j*et);b+=AL[j]*Math.cos(2*j*xi)*Math.sinh(2*j*et)}return[5e5+K0*R*b,K0*R*a]}
/* north: metres from the equator, below zero south of it. */
function back(z,east,north){const xi=north/K0/R,et=(east-5e5)/K0/R;let a=xi,b=et;for(let j=1;j<7;j++){a-=BE[j]*Math.sin(2*j*xi)*Math.cosh(2*j*et);b-=BE[j]*Math.cos(2*j*xi)*Math.sinh(2*j*et)}
  const s=Math.sinh(b),c=Math.cos(a),to=Math.sin(a)/Math.hypot(s,c);let t=to;for(let i=0;i<6;i++){const g=conf(t),d=(to-g)/Math.hypot(1,g)*(1+(1-e2)*t*t)/((1-e2)*Math.hypot(1,t));t+=d;if(Math.abs(d)<1e-15*Math.max(1,Math.abs(t)))break}
  return[turn(mid(z)+Math.atan2(s,c)/rad),Math.atan(t)/rad]}
/* Zones are 6° wide, but for the south-west of Norway and Svalbard. */
function zone(x,y){x=turn(x);if(y>=56&&y<64&&x>=3&&x<12)return 32;if(y>=72&&x>=0&&x<42)return x<9?31:x<21?33:x<33?35:37;return Math.floor((x+180)/6)+1}
const band=y=>BANDS[Math.min(19,Math.floor((y+80)/8))],has=y=>y>=-80&&y<=84;
/* All of it for one place: zone z, band b, easting e, northing n as it is written, so with 10 000 km added south of the equator. */
function utm([x,y]){if(!has(y))return null;const z=zone(x,y),[a,b]=there(z,x,y);return{z,b:band(y),e:a,n:y<0?b+1e7:b}}
/* UTM is rounded to the metre. MGRS names the square metre a place is in, so its digits are cut off, never rounded. */
const sayUTM=p=>{const u=utm(p);return u&&`${u.z}${u.b} ${Math.round(u.e)}E ${Math.round(u.n)}N`},cut=v=>Math.floor(v+1e-6),
  square=u=>COLS[u.z%3][Math.floor(cut(u.e)/1e5)-1]+ROWS[(Math.floor(cut(u.n)/1e5)+(u.z%2?0:5))%20],
  sayMGRS=p=>{const u=utm(p);return u&&`${u.z}${u.b} ${square(u)} ${[u.e,u.n].map(v=>String(cut(v)%1e5).padStart(5,'0')).join(' ')}`};
/* Whether any part of a square with its south-west corner here and sides of m metres lies in the band, give or take 50 m. */
function inBand(z,b,east,north,m){const i=BANDS.indexOf(b),lo=i*8-80,hi=b==='X'?84:lo+8,l=[[0,0],[m,0],[0,m],[m,m]].map(([x,y])=>back(z,east+x,north+y)[1]);return Math.max(...l)>lo-5e-4&&Math.min(...l)<hi+5e-4}
const real=(z,b)=>z>0&&z<61&&!(b==='X'&&(z===32||z===34||z===36));
/* Reads both, with or without spaces, and returns {p, m}: the place, and for MGRS the size of the square in metres, of which p is the middle. */
function read(s){s=String(s).toUpperCase().replace(/[,;:()]/g,' ').replace(/\b(MGRS|USNG|UTM|WGS ?84|ZONE)\b/g,' ').trim().replace(/\s+/g,' ');
  let m=/^(\d{1,2}) ?([C-HJ-NP-X]) ?([A-HJ-NP-Z])([A-HJ-NP-V]) ?(\d{2,5}) (\d{2,5})$/.exec(s)||/^(\d{1,2}) ?([C-HJ-NP-X]) ?([A-HJ-NP-Z])([A-HJ-NP-V]) ?(\d{4,10})$/.exec(s);
  if(m){const z=+m[1],b=m[2];if(!real(z,b))return null;const d=m[6]===undefined?[m[5].slice(0,m[5].length/2),m[5].slice(m[5].length/2)]:[m[5],m[6]];if(d[0].length!==d[1].length)return null;
    const col=COLS[z%3].indexOf(m[3]),size=10**(5-d[0].length);if(col<0)return null;const east=(col+1)*1e5+d[0]*size,row=(ROWS.indexOf(m[4])-(z%2?0:5)+20)%20*1e5+d[1]*size;
    /* The row letters start again every 2 000 km. Only one of those repeats falls in the band. */
    for(let k=-5;k<5;k++){const north=row+k*2e6;if(inBand(z,b,east,north,size))return{p:back(z,east+size/2,north+size/2),m:size}}return null}
  m=/^(\d{1,2}) ?([C-HJ-NP-X]) ?0?(\d{6}(?:\.\d+)?) ?(?:M ?)?E? (\d{1,8}(?:\.\d+)?) ?(?:M ?)?N?$/.exec(s);if(!m)return null;
  const z=+m[1],b=m[2],east=+m[3],n0=+m[4];if(!real(z,b)||east<1e5||east>=9e5||n0>1e7)return null;const south=b<'N';
  if(inBand(z,b,east,south?n0-1e7:n0,0))return{p:back(z,east,south?n0-1e7:n0)};
  /* Some write N or S for the half of the earth instead of the band. That is only believed where the band of that letter can't be meant. */
  if(b==='N'&&n0<9.4e6||b==='S'&&n0>1.1e6){const p=back(z,east,b==='S'?n0-1e7:n0);if(has(p[1]))return{p}}return null}
/* Lines of the grid for a printed map: box [w,s,e,n], a line every `step` metres. Each has its zone z, its value v, whether it is an easting, and the points c along it inside that zone. */
function lines(b,step){const o=[],N=24,lats=[b[1],(b[1]+b[3])/2,b[3]];if(!has(b[1])||!has(b[3]))return o;
  const zs=new Set;for(let i=0;i<=60;i++)for(const y of lats)zs.add(zone(b[0]+(b[2]-b[0])*i/60,y));
  for(const z of zs){let w=Infinity,s=Infinity,e=-Infinity,n=-Infinity;for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){const x=b[0]+(b[2]-b[0])*i/N,y=b[1]+(b[3]-b[1])*j/N;if(Math.abs(turn(x-mid(z)))>12)continue;const q=there(z,x,y);w=Math.min(w,q[0]);e=Math.max(e,q[0]);s=Math.min(s,q[1]);n=Math.max(n,q[1])}
    const line=(v,east)=>{let c=[];const end=()=>{if(c.length>1)o.push({z,east,v:east||v>=0?v:v+1e7,c});c=[]},M=96;
      for(let i=0;i<=M;i++){const q=east?back(z,v,s+(n-s)*i/M):back(z,w+(e-w)*i/M,v);if(has(q[1])&&zone(...q)===z){while(q[0]<b[0]-180)q[0]+=360;while(q[0]>b[2]+180)q[0]-=360;c.push(q)}else end()}end()};
    for(let v=Math.ceil(w/step)*step;v<=e;v+=step)line(v,true);for(let v=Math.ceil(s/step)*step;v<=n;v+=step)line(v,false)}
  return o}
G.Grid={utm,sayUTM,sayMGRS,read,lines,zone,square};if(typeof module!=='undefined')module.exports=G.Grid})(typeof window!=='undefined'?window:globalThis);
