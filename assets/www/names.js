/* Names of countries, provinces, states, regions, counties and districts: drawn on the map and found in search. The list is areas.json, made by packer/areas.py, which describes its layout. It ships with the app, so it works offline. */
const names={p:null,
  load:()=>names.p=names.p||fetch('/areas.json').then(r=>r.json()).catch(()=>{names.p=null;return null}),
  /* l: 1 province, state or region, 2 what lies in a region of France or Spain, 3 county or district. z: the zoom it is drawn from. A big province has its name in more places from zoom 6, because its middle is off the screen by then. */
  shapes:d=>d.fs=d.fs||d.areas.flatMap(a=>{const two=d.areas.some(b=>b[1]===a[1]&&/^(Region|Autonomous)/.test(b[2]))&&/^(Department|Province)$/.test(a[2]),F=(n,x,y,l,z)=>({type:'Feature',properties:{n,l,z},geometry:{type:'Point',coordinates:[x/100,y/100]}}),o=[F(a[0],a[4],a[5],two?2:1,a[10])];for(let i=0,c=a[12];i<c.length;i+=3)o.push(F(c[i],c[i+1],c[i+2],3,0));for(let i=0,c=a[13];i<c.length;i+=2)o.push(F(a[0],c[i],c[i+1],1,6));return o}),
  async draw(){const d=await names.load();if(!map.getLayer('state0'))return;
    const is=['in',['get','class'],['literal',['state','province']]];if(!d||!map.getLayer('state'))return map.setFilter('state0',is);src('names',names.shapes(d));
    /* The base map's own copies of the same names are left out, but only where the list has them: Belgium has a Limburg too. */
    const own=[...new Set(d.areas.flatMap(a=>[a[0],...a[11]]))],boxes=d.areas.map(a=>{let[w,s,e,n]=a.slice(6,10).map(v=>v/100);if(e>180){w=-180;e-=360}return[[[w,s],[e,s],[e,n],[w,n],[w,s]]]});
    map.setFilter('state0',['all',is,['!',['all',['in',['coalesce',['get','name:en'],['get','name']],['literal',own]],['within',{type:'MultiPolygon',coordinates:boxes}]]]])},
  /* The same places for search, also under their other names, with what they are (Washington State) and with their country (Barcelona Spain). b is the box to show. in: the names of the country and province it can be asked for with. */
  async places(){const d=await names.load();if(!d)return[];if(d.ps)return d.ps;const o=[],fold=s=>C.words(C.fold(s)).join(' ');
    const add=(n,x,y,lv,sub,reg,b,at,alt=[])=>{for(const s of[n,...alt])o.push({n,s:C.fold(s),k:'area',lv,p:[x/100,y/100],sub,reg,in:at,b:b&&b.map(v=>v/100)})};
    for(const c of d.countries)add(c[0],c[1],c[2],0,'Country','',c.slice(3,7),[],c[7]);
    for(const a of d.areas){const land=d.countries[a[1]][0],f=fold(a[0]);add(a[0],a[4],a[5],1,a[2]+' · '+land,a[3],a.slice(6,10),[fold(land)],[...a[11],a[0]+' '+a[2],a[2]+' of '+a[0],a[0]+' '+land]);
      for(let i=0,c=a[12];i<c.length;i+=3){const k=names.kind(c[i],land);add(c[i],c[i+1],c[i+2],2,k+' · '+a[0],a[3],null,[f],k==='District'&&!/District/.test(c[i])?[c[i]+' District']:[])}}
    const m=o.m={a:new Int32Array(o.length),f:new Int32Array(o.length)};o.forEach((x,i)=>C.marks(x.s,m,i));return d.ps=o},
  /* The ones that may fit the words typed. Words such as "lake" say little, so they need company and have to fit: Lake County. */
  fit(q,l){const plain=q.every(C.plain);if(!l||!l.m||plain&&q.length<2)return[];const may=C.sift(q);return l.filter((x,i)=>{const m=may(l.m.a[i],l.m.f[i])&&C.match(q,x.s);return m&&(!plain||!m.miss&&m.cost<8)})},
  /* What a county is called where it is. */
  kind:(n,land)=>/ (Parish|Borough|Census Area|Regional District|District|Region)$/.test(n)?n.match(/(Parish|Borough|Census Area|Regional District|District|Region)$/)[0].replace(/ [A-Z]/,c=>c.toLowerCase()):/Count(y|ies)\b/.test(n)?'County':{Mexico:'Municipality',Australia:'Local area'}[land]||'District'};
