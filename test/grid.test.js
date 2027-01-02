/* UTM and MGRS against PROJ and GEOTRANS, whose answers are in grid.json (see mkgrid.py): places beside every zone and band edge, in Norway and Svalbard, and all over. */
const G=require('../assets/www/grid.js'),C=require('../assets/www/core.js'),A=require('assert'),L=require(process.argv[2]?require('path').resolve(process.argv[2]):'./grid.json');let n=0,far=0,off=0;const t=(s,f)=>{try{f()}catch(e){console.log('in:',s);throw e}n++},m=(a,b)=>C.hav(a,b);
t('places',()=>{for(const[x,y,z,b,e,v,g]of L){const p=[x,y],u=G.utm(p),s=JSON.stringify(p)+' '+g;A.equal(u.z+u.b,z+b,s);far=Math.max(far,Math.abs(u.e-e),Math.abs(u.n-v));
  /* GEOTRANS counts a place up to half a millimetre short of the next square metre as in it. */
  const edge=[e,v].some(q=>Math.abs(q-Math.round(q))<6e-4);if(!edge)A.equal(G.sayMGRS(p),g,s);
  const r=C.parseCoord(G.sayMGRS(p)),q=C.parseCoord(G.sayUTM(p)),j=C.parseCoord(g.replace(/ /g,''));A(r&&m(r,p)<.75,s+' MGRS comes back '+r);A(q&&m(q,p)<.75,s+' UTM comes back '+q);A(j&&m(j,p)<.75,s+' without spaces '+j);off=Math.max(off,m(r,p),m(q,p));
  /* Rounding to a metre can cross a zone edge. Otherwise it is written the same again. */
  if(G.utm(q).z===z)A.equal(G.sayUTM(q),G.sayUTM(p),s)}});
A(far<1e-3,'metres from PROJ: '+far);
/* Ways of writing them. The Statue of Liberty and the Sydney Opera House. */
const near=(s,x,y,d)=>t(s,()=>{const r=C.parseCoord(s);A(r,'not read');A(m(r,[x,y])<=d,m(r,[x,y])+' m off')}),no=s=>t(s,()=>A.equal(C.parseCoord(s),null));
const lib=[-74.0445,40.6892],L1=G.sayMGRS(lib),[z,sq,e,v]=L1.split(' ');
for(const s of[L1,L1.toLowerCase(),L1.replace(/ /g,''),z+sq+' '+e+v,'MGRS: '+L1,'USNG '+L1,z.replace('T',' T ')+sq+' '+e+' '+v])near(s,...lib,1);
near(`${z} ${sq} ${e.slice(0,4)} ${v.slice(0,4)}`,...lib,7.2);near(`${z} ${sq} ${e.slice(0,3)} ${v.slice(0,3)}`,...lib,71);near(`${z}${sq}${e.slice(0,2)}${v.slice(0,2)}`,...lib,710);
A.equal(G.read(`${z} ${sq} ${e.slice(0,3)} ${v.slice(0,3)}`).m,100);A.equal(G.read(L1).m,1);
const u=G.utm(lib),E=Math.round(u.e),V=Math.round(u.n);for(const s of[`18T ${E} ${V}`,`18 T ${E} ${V}`,`18T ${E}mE ${V}mN`,`18T ${E} m E, ${V} m N`,`UTM zone 18T ${E}E ${V}N`,`18 T 0${E} ${V}`,`18N ${E} ${V}`,`18t ${u.e.toFixed(2)} ${u.n.toFixed(2)}`])near(s,...lib,1);
const syd=[151.2153,-33.8568],w=G.utm(syd);near(`56H ${Math.round(w.e)} ${Math.round(w.n)}`,...syd,1);near(`56S ${Math.round(w.e)} ${Math.round(w.n)}`,...syd,1);
/* S is also the band from 32° to 40° north, and there it is that. */
const moab=[-111.5,38.5],q=G.utm(moab);A.equal(q.b,'S');near(G.sayUTM(moab),...moab,1);
for(const s of['18T WL 8073 045','18T WL 807 04','18T WL 80730 0450','18TWL12345','61T WL 80 04','18I WL 80 04','18T IO 80 04','18T AL 80 04','18T WW 80 04','32X NG 80 04',`18H ${E} ${V}`,`18T ${E}`,`18T ${E} 48`,'18T 99999 4504000','K1A 0B1','12 Main St 4567','10 The 1234','2 National Park Rd','17T','']) no(s);
/* Beyond the grid there is none. */
for(const p of[[10,84.01],[10,-80.01],[0,90]])t('pole '+p,()=>{A.equal(G.sayMGRS(p),null);A.equal(G.sayUTM(p),null)});
/* A map panned past the date line. */
t('wrapped',()=>{A.equal(G.sayMGRS([lib[0]-360,lib[1]]),L1);A.equal(G.sayMGRS([-180,10]),G.sayMGRS([180,10]))});
/* Lines on a printed map: on round metres, inside the map's zones, and next to the map when it lies past the date line. */
t('lines',()=>{const b=[-78.05,45,-77.95,45.06],l=G.lines(b,1000);A(l.some(x=>x.z===17)&&l.some(x=>x.z===18)&&l.some(x=>!x.east));
  for(const x of l)for(const p of x.c){A.equal(G.zone(...p),x.z);A(Math.abs(G.utm(p)[x.east?'e':'n']-x.v)<.01);A.equal(x.v%1000,0)}
  const d=G.lines([179.95,-17,180.05,-16.9],1000);A(d.some(x=>x.z===60)&&d.some(x=>x.z===1)&&d.every(x=>x.c.every(p=>p[0]>179&&p[0]<181)));
  A.equal(G.lines([-10,83.9,10,84.2],1e4).length,0)});
console.log('PASS grid,',n,'checks,',L.length,'places, at most',far.toExponential(1),'m from PROJ,',off.toFixed(2),'m off after reading back');
