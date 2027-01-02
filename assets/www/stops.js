/* Ethanol-free gas, and the Stops list in Near me. The stations come with the app (e0.json, made by packer/e0.py), not with the trail regions: their licence doesn't allow mixing the two.
   Loaded before near.js and app.js, whose names are only used once something is called. */
'use strict';
const stops={
  /* What the Stops list holds, in the order of its menu. Crossings and gates are on the map only: nobody stops there by choice. */
  LIST:['fuel','e0','trailer','rest','repair','air','propane','water','shower','wc','dump','info'],
  BAD:'The list of ethanol-free stations couldn\'t be opened. Try again in a moment.',
  /* Regions made before these kinds of places were added have none of them, so an empty list may only mean that. */
  OLD:/^(trailer|rest|repair|air|propane|shower)$/,old:X=>cells.regs.filter(r=>!r.stops&&r.bbox&&C.boxDist(X.c,r.bbox)<=Math.min(finder.lim(),finder.BASE)),
  WHO:'Pure-Gas.org',S:null,at:0,sq:new Map,busy:null,
  /* Six values for each station: name, address, phone, octane ratings, lon and lat. They are kept as they come and only made into places when shown. */
  load(){return stops.busy=stops.busy||fetch('/e0.json').then(r=>r.json()).then(j=>{for(let i=0;i<j.s.length;i+=6){const k=Math.floor(j.s[i+4]/Q*4)+'_'+Math.floor(j.s[i+5]/Q*4);let l=stops.sq.get(k);if(!l)stops.sq.set(k,l=[]);l.push(i)}stops.at=Date.parse(j.date+'T12:00');stops.S=j.s}).catch(()=>{stops.busy=null})},
  tel:n=>n?n.replace(/^(\d{3})(\d{3})(\d{4})$/,'$1-$2-$3'):'',
  item(i){const s=stops.S;return{i:'e0_'+i,k:'e0',x:s[i+4],y:s[i+5],at:stops.at,t:{name:s[i],source:stops.WHO,address:s[i+1],phone:stops.tel(s[i+2]),octane:s[i+3].replace(/\//g,', ')}}},
  /* Those in these squares, as [number, lon, lat, name]. Nothing until the list is read, and then the map is drawn again. */
  view(ids){if(!stops.S){stops.load().then(()=>{if(stops.S){cells.key='';cells.view()}});return[]}return ids.flatMap(c=>stops.sq.get(c)||[]).map(i=>[i,stops.S[i+4],stops.S[i+5],stops.S[i]])},
  /* All of them for a Near me list around c, kept for as long as that list is. */
  near(X){if(X.e0)return X.e0;const s=stops.S,o=[];if(!s)return o;for(let i=0;i<s.length;i+=6){const q=[s[i+4]/Q,s[i+5]/Q],d=C.hav(X.c,q);o.push({i,q,d,get p(){return stops.item(i)}})}return X.e0=o},
  /* Whether a place offers this, by what it is or by what it says it has: a fuel station with air, a campground with a dump station. */
  ALSO:{air:['compressed_air'],propane:['fuel:propane','fuel:lpg'],dump:['sanitary_dump_station'],shower:['shower'],wc:['toilets'],trailer:['trailer','capacity:trailer']},
  has:(p,k)=>p.k===k||(stops.ALSO[k]||[]).some(t=>/^(yes|designated|public|customers|hot|[1-9]\d*)$/.test(p.t[t]||'')),
  /* Everything the Stops list can show. Kinds are told apart without making a place of each of the 18,000 stations. */
  all:(X,pk,lim)=>(pk&&pk!=='e0'?[]:stops.near(X).filter(e=>e.d<=lim)).concat(pk==='e0'?[]:X.P.filter(e=>e.d<=lim&&(pk?stops.has(e.p,pk):stops.LIST.includes(e.p.k)))),
  /* The stations of a state, province or country, by the end of their address, or all of them. a comes from search.own. */
  within(a){const s=stops.S,o=[],ca=new Set(Object.values(caLand.CODE).concat('ON')),want=a&&!a.land?C.code(a.k):'';if(!s||a&&!a.land&&!want)return o;
    for(let i=0;i<s.length;i+=6){const c=s[i+1].slice(-2);if(a&&(a.land?a.k!==(ca.has(c)?'canada':'united states'):c!==want))continue;o.push({n:s[i],k:'e0',p:[s[i+4]/Q,s[i+5]/Q],s:'',sub:s[i+1],e0:i})}return o},
  /* What to know before counting on one. */
  note:k=>({e0:'<p class="dim">Reported by visitors of Pure-Gas.org, not checked by Bushline. Pumps change, so call before you rely on it.</p>',trailer:'<p class="dim">The map says trailers, motorhomes or trucks can park here, or the name suggests it. Check the signs for who may stop, how long you can stay, and whether you can turn around.</p>',propane:'<p class="dim">Some places only swap tanks and don\'t refill them. Call ahead.</p>',air:'<p class="dim">Not checked. Carry your own pump or compressor if you let air out for a trail.</p>',rest:'<p class="dim">Many rest areas limit how long you can stay. Check the signs.</p>'})[k]||''};
if(typeof module!=='undefined')module.exports={stops};
