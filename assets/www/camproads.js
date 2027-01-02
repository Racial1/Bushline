/* Forest roads that an official US Forest Service map lets you drive off to camp beside. packer/camproads.py makes the list, camproads.json, and says how.
   The rule throughout: a mark needs an official source. A road without one is "not known", never allowed or banned.
   Loaded before near.js and app.js, whose names are only used once something is called. */
'use strict';
const roadcamp={D:null,p:null,memo:new WeakMap,NEAR:90,STEP:30,
  load(){return roadcamp.D||!roadcamp.p&&(roadcamp.p=fetch('/camproads.json').then(r=>r.ok?r.json():null).catch(()=>null).then(d=>{roadcamp.p=null;if(d)roadcamp.set(d);return roadcamp.D})),roadcamp.p||Promise.resolve(roadcamp.D)},
  set(d){for(const f of Object.values(d.f)){f.no=new Set(f.no);f.r=new Set(f.r)}roadcamp.D=d;roadcamp.memo=new WeakMap},
  FS:/^(USFS|FS)\b/i,fs:g=>/Forest Service/.test(g&&g.who||''),
  /* Region files and squares fetched straight from the server name these differently. Only roads count: the maps treat trails on their own terms. "Special Designation" is used for both, and only a region file says which it is. */
  id:g=>String((g.t||{})['Route number']||(g.t||{}).id||''),forest:g=>String((g.t||{}).Forest||(g.t||{}).forestname||''),
  road(g){const r=String((g.t||{}).Rule||(g.t||{}).mvum_symbol_name||'');return roadcamp.fs(g)&&!/^mvt/.test(g.i)&&(/^roads/i.test(r)||/^mvr/.test(g.i))},
  /* What the official map says for this line: null if it isn't a forest road, no f if that forest's maps aren't in the list, no parts if it isn't marked. parts are lines in the same form as g.g. */
  of(g){if(!roadcamp.D||!g)return null;let o=roadcamp.memo.get(g);if(o===undefined)roadcamp.memo.set(g,o=roadcamp.find(g));return o},
  find(g){if(!roadcamp.road(g))return null;const name=roadcamp.forest(g),f=roadcamp.D.f[name.replace(/ National Forests?$/,'')],id=roadcamp.id(g),o={name,f,parts:null,whole:true};if(!f||!id)return o;
    if(f.all?!f.no.has(id):f.r.has(id)){o.parts=[g.g];return o}const q=f.p&&f.p[id];if(!q)return o;
    const pts=[];for(let i=0,x=0,y=0;i<q.length;i+=2){x+=q[i];y+=q[i+1];pts.push([x/1e4,y/1e4])}const parts=roadcamp.cut(g.g,pts);if(parts.length){o.parts=parts;o.whole=false}return o},
  /* The stretches of a line that lie by one of these points, or where a function of the place says yes. */
  cut(g,pts){const k=111320,kx=Math.cos(g[1]/1e5*Math.PI/180),o=[];let on=null;const m=typeof pts==='function'?0:pts.map(([x,y])=>[x*kx*k,y*k]),hit=m?(x,y)=>{const a=x/1e5*kx*k,b=y/1e5*k;return m.some(q=>Math.hypot(q[0]-a,q[1]-b)<roadcamp.NEAR)}:(x,y)=>pts(x/1e5,y/1e5);
    for(let i=0;i+3<g.length;i+=2){const[x0,y0,x1,y1]=[g[i],g[i+1],g[i+2],g[i+3]],n=Math.max(1,Math.ceil(Math.hypot((x1-x0)*kx,y1-y0)/1e5*k/roadcamp.STEP));
      for(let j=0;j<n;j++){const a=[Math.round(x0+(x1-x0)*j/n),Math.round(y0+(y1-y0)*j/n)],b=[Math.round(x0+(x1-x0)*(j+1)/n),Math.round(y0+(y1-y0)*(j+1)/n)];
        if(hit((a[0]+b[0])/2,(a[1]+b[1])/2)){if(!on)o.push(on=[...a]);on.push(...b)}else on=null}}return o},
  /* The sheets of the map that show a place. Neighbouring sheets overlap. */
  sheets(f,p){const inn=r=>{let c=false;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2)if(r[i+1]>p[1]!==r[j+1]>p[1]&&p[0]<(r[j]-r[i])*(p[1]-r[i+1])/(r[j+1]-r[i+1])+r[i])c=!c;return c};return f.m.filter(m=>m[4].some(inn)).filter((m,i,l)=>l.findIndex(x=>x[2]===m[2])===i).slice(0,3)},
  when:s=>new Date(+s.slice(0,4),s.slice(5)-1,15).toLocaleDateString(undefined,{month:'long',year:'numeric'}),
  far:f=>f.ft+' ft'+(imp()?'':` (about ${Math.round(f.ft*.3048/5)*5} m)`),
  maps(f,p){const l=roadcamp.sheets(f,p);return l.length?`<p>Official map${l.length>1?'s':''}: ${l.map(m=>`<a href="${E(m[2])}">${E(m[0])}</a> (${roadcamp.when(m[1])}, PDF, ${m[3]} MB)`).join(', ')}</p>`:''},
  RULES:'Fire restrictions, closures and limits on how long you can stay still apply, and they aren\'t in this data.',
  /* For the card of a road. Marked roads say so in view, the rest under the details. */
  html(g,p,by=''){const o=roadcamp.of(g);if(!o)return'';const f=o.f,h='<h3>Camping beside this road</h3>';
    if(!o.parts)return h+`<p><b>Not known.</b> ${f?`Bushline found no camping mark for it on the ${E(o.name)}'s motor vehicle map.`:'Bushline has no official camping marks for this forest yet.'} That doesn't mean camping is allowed or banned here. Check the forest's motor vehicle map, or ask its ranger station.</p>${f?roadcamp.maps(f,p):''}`;
    return h+`<p><b>The official map allows it, up to ${roadcamp.far(f)} off the road${o.whole?'':', on parts of this road'}.</b> That is how far the ${E(o.name)} lets you drive off ${by?'it':'this road'} to camp, on national forest land only${f.x?' and '+f.x:''}.${o.whole?'':' Green dots on the map show which parts.'}${f.all?' Private land along the road doesn\'t count.':''}${f.some?' Some marks are for one side only, which the official map shows.':''}</p>${by?`<p class="dim">${by}</p>`:''}${roadcamp.maps(f,p)}<p class="dim">${roadcamp.RULES}</p>`},
  /* Trails from OpenStreetMap often run along a forest road. Only one that is marked and runs along most of it counts. */
  beside(w,gs,p){if(!roadcamp.D)return'';const L=C.length(C.lineCoords(w.g)),x=Rules.beside(w,gs.filter(g=>{const o=roadcamp.of(g);return o&&o.parts}),'truck',new Date(),reps.shut).find(x=>x.len>L/2);
    return x?roadcamp.html(x.g,p,`From the Forest Service road that runs along it${x.g.n?': '+E(x.g.n):''}.`):''},
  /* For the map: a line for each marked stretch. Roads drawn as closed get none. */
  /* A sentence for a whole forest takes no notice of private land that a road crosses, so where the land is known, only stretches on national forest land count. */
  draw(gs,seen,put,ls=[]){let on=null;const land=()=>{const A=camp.areas(ls),F=A.ok.filter(a=>roadcamp.FS.test(a.l.d)),N=A.no.concat(A.park);return(x,y)=>F.some(a=>camp.hit(a,x,y))&&!N.some(a=>camp.hit(a,x,y))};
    for(const g of gs){const o=roadcamp.of(g);if(!o||!o.parts||seen.has('rc'+g.i)||acc.mark(g))continue;seen.add('rc'+g.i);const ps=o.f.all&&ls.some(l=>l.s==='us')?o.parts.flatMap(q=>roadcamp.cut(q,on=on||land())):o.parts;for(const q of ps)put({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:C.lineCoords(q)}})}},
  /* For the free camping list: marked stretches as ways, so that camp.reach can find the closest one inside the forest. */
  ways:gs=>gs.flatMap(g=>{const o=roadcamp.of(g);return o&&o.parts?o.parts.map(q=>({g:q,n:g.n,rc:g})):[]})};
if(typeof module!=='undefined')module.exports=roadcamp;
