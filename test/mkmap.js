/* Stands in for Planetiler: writes a small PMTiles file and the outline of a made-up region that is cut off at an angle. */
const R=require('./rig'),fs=require('fs'),z=require('zlib'),C=require('../assets/www/core.js'),D=__dirname+'/tmp/';
const o=[[-.5,-.35],[.35,-.35],[.5,-.1],[.5,.35],[-.5,.35]].map(p=>[p[0]+R.ox,p[1]+R.oy]);fs.writeFileSync(D+'testland.poly','testland\n1\n'+[...o,o[0]].map(p=>`   ${p[0].toExponential(6)}   ${p[1].toExponential(6)}\n`).join('')+'END\nEND\n');
/* Without the big test park, which would leave no empty ground to check. */
const ix={};for(const k in R.L)if(k!=='park')ix[k]=R.gv(k==='place'?R.FC([...R.L.place.features,R.F('Point',[R.ox+.1,R.oy+.02],{name:'Fileville',class:'town'})]):R.L[k],{maxZoom:14,indexMaxZoom:6});
const b=[R.ox-.5,R.oy-.35,R.ox+.5,R.oy+.35],T=C.tilesFor(b,0,14).map(t=>t.split('/').map(Number)).map(t=>({t,id:R.tid(...t),b:R.base(...t,ix)})).filter(t=>t.b.length).sort((a,b)=>a.id-b.id);
fs.writeFileSync(D+'tiles.txt',T.map(t=>t.t.join(' ')+' '+require('crypto').createHash('sha256').update(t.b).digest('hex')).join('\n')+'\n');
const E=[],data=[];let at=0,same=0;for(const t of T){const l=E[E.length-1],s=t.b.toString('latin1');if(l&&l.s===s&&l.t+l.r===t.id){l.r++;same++;continue}const g=z.gzipSync(t.b);E.push({t:t.id,r:1,l:g.length,o:at,s});data.push(g);at+=g.length}
const vi=n=>{const a=[];while(n>127){a.push(n%128+128);n=Math.floor(n/128)}a.push(n);return a},dir=e=>z.gzipSync(Buffer.from([...vi(e.length),...e.flatMap((q,i)=>vi(q.t-(i?e[i-1].t:0))),...e.flatMap(q=>vi(q.r)),...e.flatMap(q=>vi(q.l)),...e.flatMap((q,i)=>vi(i&&q.o===e[i-1].o+e[i-1].l?0:q.o+1))]));
const leaves=[],root=[];let lo=0;for(let i=0;i<E.length;i+=300){const g=dir(E.slice(i,i+300));root.push({t:E[i].t,r:0,l:g.length,o:lo});leaves.push(g);lo+=g.length}
const r=dir(root),m=z.gzipSync(JSON.stringify({vector_layers:Object.keys(R.L).map(id=>({id,fields:{}}))})),h=Buffer.alloc(127);h.write('PMTiles');h[7]=3;[127,r.length,127+r.length,m.length,127+r.length+m.length,lo,127+r.length+m.length+lo,at,T.length,E.length,E.length].forEach((v,i)=>h.writeBigUInt64LE(BigInt(v),8+i*8));h[96]=1;h[97]=2;h[98]=2;h[99]=1;h[100]=0;h[101]=14;
fs.writeFileSync(D+'testland.raw.pmtiles',Buffer.concat([h,r,m,...leaves,...data]));console.log(`${T.length} tiles, ${same} repeats, ${leaves.length} leaves`);
