'use strict';
/* Bringing saved places over from other map services, on the website: the steps for each of them, and the files they hand out (GPX, KML, KMZ, GeoJSON, Google's lists, and a ZIP with any of these in it).
   Everything is read in this browser and nothing is looked up, so no one learns what is in the file. What was found goes through the screen for GPX files (phone.js), which saves nothing until the person says so. Loaded before open.js. */
const bring=(()=>{
const MAX=6e7,ok=p=>p.every(v=>typeof v==='number'&&Number.isFinite(v))&&Math.abs(p[1])<=85&&Math.abs(p[0])<=180&&(p[0]!==0||p[1]!==0);
/* ---- where a Google link leads ---- */
/* The links in Google's lists have no position, only the number of the place. Its first half is a cell of Google's S2 grid near the place: a square of the world's cube, then a quarter of it, and so on, two bits each.
   Often that is within 200 m, but it has been seen 2.5 km off, so these places are always marked as rough. */
const cell=hex=>{const id=BigInt('0x'+hex);if(!id||id>>61n>5n)return null;const P=[[0,1,3,2],[0,2,3,1],[3,2,0,1],[3,1,0,2]],O=[1,0,0,3],face=Number(id>>61n);let low=0;while(!(id>>BigInt(low)&1n))low++;const n=30-(low>>1);if(low%2||n<8)return null;
  let o=face&1,i=0,j=0;for(let k=0;k<n;k++){const q=Number(id>>BigInt(59-2*k)&3n),c=P[o][q];o^=O[q];i=i*2+(c>>1);j=j*2+(c&1)}
  const at=v=>{const s=(v+.5)/2**n;return s>=.5?(4*s*s-1)/3:(1-4*(1-s)**2)/3},u=at(i),v=at(j),[x,y,z]=[[1,u,v],[-u,1,v],[-u,-v,1],[-1,-v,-u],[v,-1,-u],[v,u,-1]][face];
  return[+(Math.atan2(y,x)*180/Math.PI).toFixed(5),+(Math.atan2(z,Math.hypot(x,y))*180/Math.PI).toFixed(5)]};
const google=u=>{const r=Links.read(u);if(r&&r.p)return{p:r.p};const m=/0x([0-9a-f]{1,16})(?::|%3a)0x[0-9a-f]+/i.exec(u),p=m&&cell(m[1]);return p&&ok(p)?{p,rough:1}:null};
const ROUGH='Rough position, worked out from a Google link. It can be more than 2 km (1 mile) off.';

/* ---- what was found ---- */
/* g: as gpxIn.read gives it. lost: names without a position. */
const empty=()=>({g:{w:[],r:[],t:[]},lost:[],locked:0,online:0,known:0,twice:0,rough:0});
const str=(v,n)=>typeof v==='string'||typeof v==='number'?String(v).replace(/[ \t]+/g,' ').trim().slice(0,n):'',name=v=>str(v,120)||'Place',note=(...a)=>[...new Set(a.map(v=>str(v,2000)).filter(Boolean))].join('\n');
/* Descriptions are often written as a web page. Read as an inert document, so nothing in it loads or runs. */
const plain=s=>/<[a-z!/]/i.test(s)?new DOMParser().parseFromString(s.replace(/<(br|\/p|\/div|\/tr|\/li)\b[^>]*>/gi,'\n$&'),'text/html').body.textContent.replace(/\s*\n\s*/g,'\n').trim():s;
const inside=f=>(f=places.clean(f))?{f}:{};
const point=(o,n,p,t,f,x={})=>ok(p)?o.g.w.push({name:name(n),note:note(t),type:'star',x:p[0],y:p[1],...inside(f),...x}):o.lost.push(name(n));
const path=(o,n,c,f)=>{c=c.map(p=>p.slice(0,2)).filter(ok);c.length>1?o.g.r.push({name:name(n),c,tn:[],d:C.length(c),...inside(f)}):o.lost.push(name(n))};
/* An area becomes a measurement, which can't have more than 2000 points. */
const area=(o,n,c,t,f)=>{c=c.map(p=>p.slice(0,2)).filter(ok);const[a,z]=[c[0],c[c.length-1]];if(c.length>1&&a[0]===z[0]&&a[1]===z[1])c.pop();if(c.length>2000){const k=Math.ceil(c.length/2000);c=c.filter((_,i)=>i%k===0)}const ms=Geo.tidy({a:1,c});ms?point(o,n,ms.c[0],t,f,{ms}):o.lost.push(name(n))};

/* ---- GeoJSON, and Google's own flavour of it ---- */
const json=(d,o)=>{const shape=(g,n,t,f,u,x)=>{const c=g&&g.coordinates,k=g&&g.type;if(k==='GeometryCollection')return(Array.isArray(g.geometries)?g.geometries:[]).forEach(h=>shape(h,n,t,f,u,x));
    if(k==='Point'&&Array.isArray(c)&&ok(c.slice(0,2)))return point(o,n,c,t,f,x);
    /* Google writes 0, 0 when it has no position. The link beside it may still tell. */
    const r=u&&google(u);if(r)return point(o,n,r.p,r.rough?note(t,ROUGH,u):t,f,{...x,...(r.rough?{rough:1}:{})});
    const l=v=>Array.isArray(v)&&v.every(Array.isArray);if(k==='MultiPoint'&&l(c))return c.forEach(p=>point(o,n,p,t,f,x));if(k==='LineString'&&l(c))return path(o,n,c,f);if(k==='MultiLineString'&&l(c)&&c.every(l))return c.forEach(c=>path(o,n,c,f));
    if(k==='Polygon'&&l(c)&&l(c[0]))return area(o,n,c[0],t,f);if(k==='MultiPolygon'&&l(c)&&c.every(p=>l(p)&&l(p[0])))return c.forEach(p=>area(o,n,p[0],t,f));o.lost.push(name(n))};
  const l=Array.isArray(d)?d:d&&d.type==='FeatureCollection'&&Array.isArray(d.features)?d.features:[d];let hit=false;
  for(const e of l){if(!e||typeof e!=='object')continue;const g=e.type==='Feature'?e.geometry:e.coordinates?e:null;if(e.type!=='Feature'&&!g)continue;hit=true;const p=e.properties||{},a=p.location||p.Location||{};
    /* The archive has the person's reviews next to their saved places. */
    if('five_star_rating_published'in p||'review_text_published'in p)continue;
    const u=str(p.google_maps_url||p['Google Maps URL'],2000);shape(g,p.name||p.title||p.Title||a.name||a['Business Name']||a.address||a.Address,note(plain(str(p.description||p.desc||p.notes||p.note||p.Comment,9000)),a.address||a.Address),p.folder,u,{type:spots.from(str(p.icon||p['marker-symbol'],60)),no:number(u)})}
  return hit};

/* ---- KML ---- */
const kml=(d,o)=>{const kids=(n,t)=>[...n.children].filter(c=>c.localName===t),tx=(n,t)=>{const c=kids(n,t)[0];return c?c.textContent.trim():''},all=(n,t)=>[...n.getElementsByTagNameNS('*',t)];
  const list=s=>s.trim().split(/\s+/).map(t=>t.split(',').map(v=>v===''?NaN:+v)),co=n=>{const c=all(n,'coordinates')[0];return c?list(c.textContent):[]};
  o.online+=all(d,'NetworkLink').length;
  for(const m of all(d,'Placemark')){let f='';for(let p=m.parentElement;p&&!f;p=p.parentElement)if(/^(Folder|Document)$/.test(p.localName))f=tx(p,'name');const n=tx(m,'name')||tx(m,'address'),t=plain(tx(m,'description'));let any=false;
    const walk=g=>{for(const c of g.children){const k=c.localName;if(!/^(Point|LineString|LinearRing|Polygon|Track|MultiTrack|MultiGeometry)$/.test(k))continue;if(/^Multi/.test(k)){walk(c);continue}any=true;
      if(k==='Point')point(o,n,co(c)[0]||[],t,f);else if(k==='Polygon')area(o,n,co(all(c,'outerBoundaryIs')[0]||c),t,f);
      else if(k==='Track'){const w=all(c,'when').map(x=>Date.parse(x.textContent)||0),q=all(c,'coord').map((x,i)=>{const v=x.textContent.trim().split(/\s+/).map(Number);return[v[0],v[1],v[2]||0,w[i]||0]}).filter(p=>ok(p.slice(0,2)));if(q.length<2)o.lost.push(name(n));else{const s=C.sum(q);o.g.t.push({name:name(n),c:q,d:s.d,s:s.s,...inside(f)})}}
      else path(o,n,co(c),f)}};walk(m);if(!any)o.lost.push(name(n))}};

/* ---- lists ---- */
const rows=s=>{const o=[];let r=[],v='',q=false;const sep=(s.slice(0,2000).match(/;/g)||[]).length>(s.slice(0,2000).match(/,/g)||[]).length?';':',',end=()=>{r.push(v);v=''};
  for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c!=='"')v+=c;else if(s[i+1]==='"'){v+=c;i++}else q=false}else if(c==='"'&&!v)q=true;else if(c===sep)end();else if(c==='\n'){end();o.push(r);r=[]}else if(c!=='\r')v+=c}
  if(v||r.length){end();o.push(r)}return o.filter(r=>r.some(v=>v.trim()))};
const csv=(s,o,file)=>{const R=rows(s),find=(h,re)=>h.findIndex(v=>re.test(v.trim()));let hit=false;
  for(let k=0;k<Math.min(R.length,20);k++){const h=R[k],la=find(h,/^(lat|latitude)$/i),lo=find(h,/^(lon|lng|long|longitude)$/i);if(la<0||lo<0)continue;const n=find(h,/^(name|title|label)$/i),t=find(h,/^(notes?|description|desc|comments?)$/i);
    for(const r of R.slice(k+1))point(o,r[n],[r[lo],r[la]].map(v=>v&&v.trim()?+v:NaN),r[t]);return true}
  /* A list from Google: title, note, link, then tags and a comment. The headings are in the person's own language, so the column with the links tells where things are. Saved web pages and pictures look the same and are left out. */
  const f=file.replace(/\.csv$/i,'');for(const r of R){const i=r.findIndex(v=>/^https?:\/\//i.test(v.trim()));if(i<1)continue;const u=r[i].trim();if(!/^https?:\/\/(www\.)?(maps\.google\.[a-z.]+|google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps)([/?]|$)/i.test(u))continue;hit=true;
    const a=google(u),t=note(i>1?r[1]:'',r.length>i+2?r[r.length-1]:'');a?point(o,r[0],a.p,a.rough?note(t,ROUGH,u):t,f,a.rough?{rough:1}:{}):o.lost.push(name(r[0]))}
  return hit};

/* ---- ZIP, which a KMZ is too ---- */
/* Only the list at its end and the files that matter are read, so an archive full of photos opens as well. */
const unzip=async function*(b,o){const buf=async(a,n)=>new DataView(await b.slice(a,a+n).arrayBuffer()),n=Math.min(b.size,65557),e=await buf(b.size-n,n);let at=-1;for(let i=n-22;i>=0;i--)if(e.getUint32(i,true)===0x06054b50){at=i;break}if(at<0)throw Error('not whole');
  const size=e.getUint32(at+12,true),d=await buf(e.getUint32(at+16,true),size);let left=2*MAX;
  for(let i=0;i+46<=d.byteLength&&d.getUint32(i,true)===0x02014b50;){const fl=d.getUint16(i+8,true),how=d.getUint16(i+10,true),len=d.getUint32(i+20,true),nl=d.getUint16(i+28,true),from=d.getUint32(i+42,true),n=new TextDecoder().decode(new Uint8Array(d.buffer,d.byteOffset+i+46,nl));i+=46+nl+d.getUint16(i+30,true)+d.getUint16(i+32,true);
    if(!/\.(gpx|kml|kmz|json|geojson|csv)$/i.test(n)||/(^|\/)(__MACOSX\/|\.)/.test(n))continue;if(fl&1){o.locked++;continue}if(how!==0&&how!==8)continue;
    const h=await buf(from,30),a=from+30+h.getUint16(26,true)+h.getUint16(28,true);let s=b.slice(a,a+len).stream();if(how)s=s.pipeThrough(new DecompressionStream('deflate-raw'));
    /* A small file can unpack to a huge one, so it is counted on the way. */
    const r=s.getReader(),c=[];let got=0;for(let x;!(x=await r.read()).done;){got+=x.value.length;left-=x.value.length;if(got>MAX||left<0){r.cancel();throw Error('big')}c.push(x.value)}yield new File(c,n.split('/').pop())}};

/* Adds what is in a file to o. False when it is of no kind known here. */
const one=async(f,o,deep=0)=>{const head=new Uint8Array(await f.slice(0,4).arrayBuffer());
  if(head[0]===80&&head[1]===75){if(deep>1)return false;let hit=false;for await(const x of unzip(f,o))if(await one(x,o,deep+1).catch(e=>{if(e.message==='big')throw e;return false}))hit=true;return hit}
  if(f.size>MAX)throw Error('big');const s=(await f.text()).replace(/^\ufeff/,''),c=s.trimStart()[0];
  if(c==='<'){const g=gpxIn.read(s,f.name.replace(/\.gpx$/i,'')||'GPX file');if(g){for(const k in g)for(const x of g[k])o.g[k].push(x);return true}const d=new DOMParser().parseFromString(s,'text/xml');if(d.querySelector('parsererror')||!/^(kml|Document|Folder|Placemark)$/.test(d.documentElement.localName))return false;kml(d,o);return true}
  if(c==='{'||c==='['){let d;try{d=JSON.parse(s)}catch(e){return false}return json(d,o)}
  return/\.csv$/i.test(f.name)&&csv(s,o,f.name)};

/* Google's own number of a place, from either kind of link. */
const number=s=>{const m=/0x[0-9a-f]{1,16}(?::|%3a)0x([0-9a-f]{1,16})(?![0-9a-f])/i.exec(s||'');if(m)return''+BigInt('0x'+m[1]);const c=/[?&]cid=(\d{1,20})/.exec(s||'');return c?c[1]:''};
/* The same place can be in two files or lists, and a file can be opened twice. Names alone don't tell, because shops of one chain share theirs. */
const once=o=>{const no=w=>w.no||number(w.note),same=(a,b)=>{const x=no(a);return!b.tr&&!b.ms&&(x&&x===no(b)||a.name===b.name&&C.hav([a.x,a.y],[b.x,b.y])<5)},out=[],seen=[];
  for(const w of o.g.w.sort((a,b)=>(a.rough||0)-(b.rough||0))){if(w.tr||w.ms)out.push(w);else if(seen.some(b=>same(w,b)))o.twice++;else{seen.push(w);wps.L.some(b=>same(w,b))?o.known++:out.push(w)}}
  for(const w of out){if(w.rough)o.rough++;delete w.rough;delete w.no}o.g.w=out;return o};

const many=(n,s)=>n+' '+s+(n>1?'s':'');
/* What the person should know before saving. */
const say=o=>{const r=o.rough,l=o.lost;return(r?`<p class="warn">${many(r,'place')} only ${r>1?'have':'has'} a rough position, because Google's lists don't contain exact ones. It can be more than 2 km (1 mile) off. Each has a note that says so, with its Google link. Check it before you drive there.</p>`:'')+
  (o.known?`<p class="dim">${many(o.known,'place')} already in My Places ${o.known>1?'are':'is'} left out.</p>`:'')+
  (o.twice?`<p class="dim">${many(o.twice,'place')} ${o.twice>1?'were':'was'} in there more than once and will be saved once.</p>`:'')+
  (l.length?`<p class="dim">${many(l.length,'thing')} had no position to use: <output>${E(l.slice(0,10).join(', '))}</output>${l.length>10?` and ${l.length-10} more`:''}.</p>`:'')+(o.locked?'<p class="dim">Some files in this ZIP are locked with a password and were skipped.</p>':'')};
{const f=gpxIn.show;gpxIn.show=(g,file)=>{f(g,file);if(g.say&&sheet.id==='gpx')$('#gk').insertAdjacentHTML('beforebegin',g.say)}}

const take=async l=>{const o=empty();let hit=false,bad=null;if(l.some(f=>f.size>2e6))toast('Reading the file');
  for(const f of l)try{if(await one(f,o))hit=true}catch(e){bad=e.message}
  once(o);if(gpxIn.count(o.g)){const t=l.length>1?many(l.length,'file'):l[0].name.replace(/\.(kml|kmz|json|geojson|csv|zip)$/i,'');o.g.say=say(o);gpxIn.show(o.g,t);return true}
  toast(bad==='big'?'That file is too big to open':o.locked?'That ZIP is locked with a password. Unzip it first, then choose the files in it.':o.known?'Everything in there is already in My Places':o.online?'That file only links to a map online. Export it again without the network link.':o.lost.length?'Nothing in that file has a position':bad?'That file couldn\'t be read. It may not have downloaded completely.':hit?'Nothing to show in that file':'Bushline can\'t read that file. It opens GPX, KML, KMZ, GeoJSON, Google\'s lists and Bushline backups.');return false};

/* ---- the steps ---- */
const a=(u,t)=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
/* n: name. s: what it hands out. l: the steps. t: what to know. link: places come over one at a time, by link. */
const FROM=[
  {n:'Google Maps',s:'Saved lists and starred places',l:[`Open ${a('https://takeout.google.com/','Google Takeout')} and sign in.`,'Choose <b>Deselect all</b>, then tick <b>Saved</b> and <b>Maps (your places)</b>.','Choose <b>Next step</b>, then <b>Create export</b>. Google emails you when it is ready.','Download the ZIP file and choose it below. You don\'t need to unzip it.'],
    t:'Each list becomes a folder. Google\'s lists don\'t contain exact positions, so Bushline works out a rough one from each link, without contacting Google. Some are more than 2 km (1 mile) off. They are marked, so check them before you drive there.'},
  {n:'Google My Maps',s:'Maps you drew yourself',l:[`On a computer, open ${a('https://www.google.com/mymaps','My Maps')} and then your map.`,'Open the menu with three dots next to the map\'s name and choose <b>Export to KML/KMZ</b>.','Leave the network link option off, and download the file.','Choose the file below.'],t:'Positions are exact. Lines become routes and areas become measurements.'},
  {n:'Waze',s:'Saved places, one at a time',link:1,l:['In Waze, open the search bar, then <b>Saved</b>.','Choose the icon next to a place, then <b>Send location</b>, and copy the link or send it to yourself.','Paste the link below. When the place opens, choose <b>Save</b>.'],t:'Waze has no export button for saved places, so each one is moved by its link.'},
  {n:'Apple Maps',s:'Places, one at a time',link:1,l:['In Apple Maps, open a saved place.','Choose <b>Share</b> and copy the link, or send it to yourself.','Paste the link below. When the place opens, choose <b>Save</b>.'],t:'Apple Maps has no export for saved places or guides. If Bushline finds no place in a link, paste the place\'s coordinates instead.'},
  {n:'onX',s:'Waypoints, lines, areas and tracks',l:[`On a computer, open the onX web map from ${a('https://www.onxmaps.com/','onxmaps.com')} and sign in.`,'Open <b>My Content</b> and choose <b>Select</b>.','Tick what you want, or use <b>Select All</b>, then choose <b>Export</b>.','Pick <b>GPX</b> and choose <b>Save</b>. If you have areas, pick <b>KML</b> instead. Tracks then come over without their times.','Choose the file below.']},
  {n:'Gaia GPS',s:'Waypoints, routes, tracks and areas',l:['To move many things at once, put them in one folder in Gaia GPS first.',`Open ${a('https://www.gaiagps.com/map/','gaiagps.com/map')}, sign in and open the folder from your saved items.`,'Choose <b>Export</b>, then <b>GPX</b>, or <b>KML</b> if there are areas in it.','Choose the file below.']},
  {n:'AllTrails',s:'Your own routes and recordings',l:[`Open ${a('https://www.alltrails.com/','alltrails.com')} and sign in.`,'Open <b>Saved</b>, then <b>Custom routes &amp; maps</b>, and then a map.','Open its menu with three dots and choose <b>Export route file</b>.','Pick <b>GPX</b>, then choose the file below.'],t:'AllTrails may ask for a paid plan to export trails from its own guide.'},
  {n:'OsmAnd',s:'Favorites',l:['In OsmAnd, open <b>Menu</b>, <b>My Places</b>, then <b>Favorites</b>.','Open the menu with three dots, choose <b>Select</b>, then the <b>Select all</b> icon.','Choose <b>Share</b> and save the GPX file.','Choose the file below.']},
  {n:'Organic Maps',s:'Bookmarks and tracks',l:['In Organic Maps, open <b>Bookmarks and Tracks</b>.','Choose <b>Export all Bookmarks and Tracks</b> and save the KMZ file.','Choose the file below.'],t:'Each list becomes a folder.'},
  {n:'Garmin Explore',s:'Waypoints and routes',l:[`Open ${a('https://explore.garmin.com/','explore.garmin.com')}, sign in and open the map.`,'Choose the <b>Export</b> icon, then <b>GPX</b>.','Choose the file below.']},
  {n:'Another app',s:'Any GPX, KML, KMZ or GeoJSON file',l:['Look for <b>Export</b>, <b>Share</b> or <b>Backup</b> in the other app, often in its settings or its list of saved places.','Pick <b>GPX</b> if you can. KML, KMZ and GeoJSON work too, and so does a CSV file with latitude and longitude columns.','Choose the file below.']}];
const pick=()=>{const i=document.createElement('input');i.type='file';i.multiple=true;/* Phones grey out files whose ending they don't know. */if(!matchMedia('(pointer:coarse)').matches)i.accept='.gpx,.kml,.kmz,.json,.geojson,.csv,.zip,.bushline';i.onchange=()=>inbox.files([...i.files]);i.click()};
const show=()=>{const b=open('bring','Import places','<p>Where are your places now?</p>'+FROM.map((x,i)=>`<button class="li" data-i="${i}" type="button"><div>${x.n}<small>${x.s}</small></div>›</button>`).join('')+'<h3>Already have the file?</h3><button class="btn a" id="bf" type="button">Choose file</button><p class="dim">You see what is in it before anything is saved. Files are read in this browser and not sent anywhere.</p>');
  $('#bf').onclick=pick;b.onclick=e=>{const x=e.target.closest('[data-i]');if(x)steps(+x.dataset.i)}};
const steps=i=>{const x=FROM[i];open('bringone','From '+x.n,`<ol class="how">${x.l.map(s=>`<li>${s}</li>`).join('')}</ol>`+(x.link?'<input class="f" id="bt" autocomplete="off" placeholder="Paste a map link or coordinates" aria-label="Paste a map link or coordinates"><button class="btn a" id="bo" type="button">Open link</button>':'<button class="btn a" id="bf" type="button">Choose file</button>')+(x.t?`<p class="dim">${x.t}</p>`:'')+(x.link?'':'<p class="dim">If the file is on another device, open this website there, or send the file to this one.</p>'));
  if(x.link){const f=()=>{const t=$('#bt').value.trim();t?inbox.text(t,true):$('#bt').focus()};$('#bo').onclick=f;$('#bt').onkeydown=e=>{if(e.key==='Enter')f()}}else $('#bf').onclick=pick};
return{show,steps,take,cell,FROM}})();
