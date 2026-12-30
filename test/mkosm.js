// Test data only: writes the made-up test network as an .osm file.
const R=require('./rig'),fs=require('fs');let id=0;const N=new Map,o=[];const nd=p=>{const k=p.join();if(!N.has(k))N.set(k,[++id,p,{}]);return N.get(k)};const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;');
const W=R.ways.map(w=>[w[0],w[1],w[2].map(p=>nd(p)[0])]);for(const[p,t]of R.pois)Object.assign(nd(p)[2],t);
const T=t=>Object.entries(t).map(([k,v])=>`<tag k="${k}" v="${esc(v)}"/>`).join('');
const L=R.lake.map(p=>nd(p)[0]);L[L.length-1]=L[0];
fs.writeFileSync(process.argv[2],`<osm version="0.6">${[...N.values()].map(([i,p,t])=>`<node id="${i}" version="1" lon="${p[0]}" lat="${p[1]}">${T(t)}</node>`).join('')}${W.map(w=>`<way id="${w[0]}" version="1">${w[2].map(r=>`<nd ref="${r}"/>`).join('')}${T(w[1])}</way>`).join('')}<way id="500" version="1">${L.map(r=>`<nd ref="${r}"/>`).join('')}</way><way id="501" version="1"><nd ref="1"/><nd ref="2"/><tag k="building" v="yes"/></way><relation id="9" version="1"><member type="way" ref="500" role="outer"/><tag k="type" v="multipolygon"/><tag k="natural" v="water"/><tag k="name" v="Lac Éprouvé"/></relation></osm>`);
