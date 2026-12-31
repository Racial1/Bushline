/* Which satellite or aerial photo is in the middle of the map: who took it, when, how fine it is, and whether zooming in further would show more.
   A source's entry in C.PHOTOS has n (name), when (photo dates, in the provider's own terms) and res (its finest detail in metres). Providers that can tell the date at one spot are asked for it in ASK.
   Shares S, C, N, map and the small helpers with app.js. */
const pinfo={cur:null,run:0,seen:new Map,told:new Map,MIN:10,
  SAT:{n:'Satellite',c:'EOxCloudless 2025, EOX IT Services GmbH',when:'2025',res:10,z0:0,z1:14},
  of:s=>s==='sat'?pinfo.SAT:C.PHOTOS[s],
  /* The government's own list of what is where. Each gives {when, res in metres, name}, or null. */
  ASK:{
    naip:async p=>{const y=(await pinfo.query('https://imagery.geoplatform.gov/iipp/rest/services/NAIP/NAIP_plus/ImageServer',p,'year')).map(f=>f.year);return pinfo.span(y)},
    yka:async p=>pinfo.span((await pinfo.query('https://mapservices.gov.yk.ca/imagery/rest/services/Aerial/Aerial_Imagery/ImageServer',p,'AcquisitionYear,LowPS')).filter(f=>f.LowPS<=1).map(f=>f.AcquisitionYear)),
    sk:async p=>pinfo.span((await pinfo.query('https://gis.saskatchewan.ca/imagery/rest/services/SGIC_Public_Orthophotos/ImageServer',p,'Year_of_Data')).map(f=>f.Year_of_Data)),
    /* This service draws its layers by zorder, lowest on top. */
    qld:async p=>{const f=(await pinfo.query('https://spatial-img.information.qld.gov.au/arcgis/rest/services/Basemaps/LatestStateProgram_AllUsers/ImageServer',p,'year,res_value,zorder')).sort((a,b)=>a.zorder-b.zorder)[0];return f?{when:''+f.year,res:f.res_value/100}:null},
    on:async([x,y])=>{const j=await get(`https://ws.lioservices.lrc.gov.on.ca/arcgis2/rest/services/LIO_Imagery/Ontario_Imagery_Web_Map_Service_Source/MapServer/identify?geometry=${x},${y}&geometryType=esriGeometryPoint&sr=4326&layers=all&tolerance=0&mapExtent=${x-.01},${y-.01},${x+.01},${y+.01}&imageDisplay=400,400,96&returnGeometry=false&f=json`),r=j.results&&j.results[0];if(!r)return null;
      /* 16 to 20 cm for the orthophotography projects (Ontario Imagery User Guide). The forest inventory and northern satellite sets don't say. */
      const n=r.attributes.DataSetName||r.layerName||'',sat=/sentinel|satellite/i.test(n+r.layerName);return{when:r.attributes.DataSetYear,name:n.replace(/_/g,' '),res:/sentinel/i.test(n)?10:/or?thophoto/i.test(n)?.2:null,sat}},
    nb:async([x,y])=>{const j=await get(`https://geonb.snb.ca/arcgis/rest/services/GeoNB_Basemap_Imagery/MapServer/0/query?geometry=${x},${y}&geometryType=esriGeometryPoint&inSR=4326&outFields=Year&returnGeometry=false&f=json`),l=(j.features||[]).map(f=>f.attributes.Year).filter(Boolean);return l.length?{when:''+Math.max(...l)}:null},
    nsw:async([x,y])=>{const j=await get(`https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Imagery_Dates/MapServer/0/query?geometry=${x},${y}&geometryType=esriGeometryPoint&inSR=4326&outFields=BlockStartDate,Resolution_cm&returnGeometry=false&f=json`),l=(j.features||[]).map(f=>f.attributes).sort((a,b)=>a.Resolution_cm-b.Resolution_cm||b.BlockStartDate-a.BlockStartDate)[0];return l?{when:pinfo.month(new Date(l.BlockStartDate).toISOString()),res:l.Resolution_cm/100}:null},
    fr:async([x,y])=>{const j=await get(`https://data.geopf.fr/wfs?SERVICE=WFS&REQUEST=GetFeature&VERSION=2.0.0&TYPENAMES=ORTHOIMAGERY.ORTHOPHOTOS.GRAPHE-MOSAIQUAGE:graphe_bdortho&OUTPUTFORMAT=application/json&COUNT=1&PROPERTYNAME=date_vol,res&CQL_FILTER=INTERSECTS(geom,SRID=4326;POINT(${x}%20${y}))`),f=j.features&&j.features[0];return f&&f.properties.date_vol?{when:pinfo.month(f.properties.date_vol),res:f.properties.res/100}:null},
    es:async([x,y])=>{const t=await text(`https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=OI.MosaicElement&QUERY_LAYERS=OI.MosaicElement&STYLES=&CRS=EPSG:4326&BBOX=${y-.005},${x-.005},${y+.005},${x+.005}&WIDTH=101&HEIGHT=101&I=50&J=50&INFO_FORMAT=text/html&FORMAT=image/png`),d=/<td[^>]*>\s*(\d{4}-\d\d)\s*<\/td>/.exec(t),r=/metros\)<\/td>\s*<td[^>]*>\s*([\d.]+)/.exec(t);return d?{when:pinfo.month(d[1]),res:r&&+r[1]}:null},
    ch:async([x,y])=>{const j=await get(`https://api3.geo.admin.ch/rest/services/ech/MapServer/identify?geometry=${x},${y}&geometryType=esriGeometryPoint&layers=all:ch.swisstopo.images-swissimage-dop10.metadata&tolerance=0&sr=4326&returnGeometry=false&imageDisplay=100,100,96&mapExtent=${x-.01},${y-.01},${x+.01},${y+.01}`),a=j.results&&j.results[0]&&j.results[0].attributes;return a?{when:''+a.datenstand,res:parseFloat(a.resolution)/100}:null}},
  /* The photos an ArcGIS image service has at one spot, without its reduced copies. */
  async query(u,[x,y],f){const j=await get(`${u}/query?geometry=${encodeURIComponent(JSON.stringify({x,y,spatialReference:{wkid:4326}}))}&where=${encodeURIComponent('category=1')}&geometryType=esriGeometryPoint&spatialRel=esriSpatialRelIntersects&outFields=${f}&returnGeometry=false&f=json`);if(j.error)throw Error(j.error.message);return(j.features||[]).map(e=>e.attributes)},
  /* Where several years overlap and the service doesn't say which one it draws, all of them are given. */
  span(l){l=l.filter(Boolean);const a=Math.min(...l),b=Math.max(...l);return l.length?{when:a===b?''+a:a+' to '+b}:null},
  /* "Jul 2023" from 2023-07 or a full date, without shifting it to the phone's time zone. */
  month(v){const[y,m]=v.split('-').map(Number);return new Date(y,m-1,1).toLocaleDateString(undefined,{month:'short',year:'numeric'})},
  size:m=>imp('H')?m<.6?Math.max(1,Math.round(m/.0254))+' in':Math.round(m/FT)+' ft':m<.95?Math.round(m*20)*5+' cm':Math.round(m)+' m',
  /* Metres on the ground in one pixel of a tile. */
  px:(z,lat,n=256)=>40075016.686*Math.cos(lat*Math.PI/180)/2**z/n,
  spot(z,[lon,lat]){const n=2**z,X=(lon+180)/360*n,Y=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n;return{k:`${z}/${Math.floor(X)}/${Math.floor(Y)}`,u:X%1,v:Y%1}},
  /* Whether a source has a picture there: 1, 0, or null when the server didn't say. The map has just shown it, so it normally comes from the phone or the browser. key: flat white means no photo, and with black set, black too. */
  async has(s,z,p){const t=pinfo.spot(z,p),k=s+'/'+t.k,on=N.online(),id=(on?'':'-')+k+(pinfo.of(s).key||/^(us|naip)$/.test(s)?'@'+Math.floor(t.u*32)+','+Math.floor(t.v*32):'');if(pinfo.seen.has(id))return pinfo.seen.get(id);let v=null;
    try{const r=await fetch('/tile/'+k),b=r.ok&&await r.arrayBuffer(),n=b?b.byteLength:0;if(r.ok&&n>1){v=1;if(id.includes('@')){const i=await createImageBitmap(new Blob([b])),c=new OffscreenCanvas(8,8).getContext('2d'),q=i.width/32;c.drawImage(i,Math.floor(t.u*32)*q,Math.floor(t.v*32)*q,q,q,0,0,8,8);i.close();const d=c.getImageData(0,0,8,8).data;if(d.every(x=>x>252)||pinfo.of(s).black&&d.every((x,i)=>i%4===3||x<4))v=0}}else if(r.status===404||r.ok&&!n)v=0}catch(e){}
    if(v!=null){pinfo.seen.set(id,v);if(pinfo.seen.size>400)pinfo.seen.delete(pinfo.seen.keys().next().value)}return v},
  /* The topmost photo with something at p. want: the zoom the map would like for this screen. end: nothing finer exists, as far as every server answered. */
  async top(p,zoom,ids){const b=[...p,...p];let sure=true;for(const s of[...ids].reverse()){const o=pinfo.of(s);if(s!=='sat'&&!C.photoHere(s,b))continue;const want=Math.round(zoom+Math.log2(512/((o.px||256)*photoSize()/256)));if(want<o.z0)continue;
      let z=Math.min(o.z1,want),miss=false;for(;z>=o.z0;z--){const h=await pinfo.has(s,z,p);if(h)return{s,z,want,end:sure&&(z===o.z1||miss)};if(h==null)sure=false;miss=true}}return null},
  /* The spot is rounded to about 100 m, because nobody needs to know it better for a date. */
  async ask(s,p){if(!pinfo.ASK[s]||!N.online())return null;const k=s+'/'+pinfo.spot(15,p).k;if(!pinfo.told.has(k)){const v=pinfo.ASK[s](p.map(v=>+v.toFixed(3))).catch(()=>{pinfo.told.delete(k);return null});pinfo.told.set(k,v);if(pinfo.told.size>200)pinfo.told.delete(pinfo.told.keys().next().value)}return pinfo.told.get(k)},
  /* Areas saved before 3.18 keep the satellite photos of that time. */
  async old(t,p){if(t.s!=='sat'||!saver.can())return null;for(const k of keys('area/')){const a=await kv(k);if(a&&a.b&&a.opt&&a.opt.sat&&a.t<Date.UTC(2026,11,31,21,30)&&t.z<=(a.z&&a.z.sat||14)&&p[0]>=a.b[0]&&p[0]<=a.b[2]&&p[1]>=a.b[1]&&p[1]<=a.b[3])return{when:'2016 and 2017',c:'EOxCloudless 2016, EOX IT Services GmbH'}}return null},
  /* Everything known about the photo in the middle of the map. */
  sum(t,p,a){const o=pinfo.of(t.s),fine=pinfo.px(o.z1,p[1],o.px),res=a&&'res'in a?a.res:o.res,known=res>0,d=Math.max(res||0,t.end?pinfo.px(t.z,p[1],o.px):fine);
    /* Past the photo's own detail, finer pieces are only the same picture enlarged. */
    const end=t.end&&t.want>t.z||known&&res>=2*pinfo.px(t.z,p[1],o.px);
    return{...t,n:o.n,c:(a&&a.c||o.c).replace('{day}','of '+date(Date.now())),when:a&&a.when||o.when||'',name:a&&a.name||'',exact:!!(a&&a.when),sat:t.s==='sat'||!!(a&&a.sat),d,known,end}},
  on:()=>S.theme==='sat'&&S.pinfo&&!(S.recent&&nasa.ok(S.nasa))&&!stand.on&&map.getZoom()>=pinfo.MIN,
  soon(ms=450){clearTimeout(pinfo.t);if(!pinfo.on())return pinfo.hide();pinfo.t=setTimeout(pinfo.look,ms)},
  hide(){pinfo.run++;pinfo.cur=null;$('#ph').hidden=true},
  async look(){if(!pinfo.on())return pinfo.hide();const run=++pinfo.run,c=map.getCenter().wrap(),p=[c.lng,c.lat],ids=map.getLayersOrder().filter(k=>k==='sat'||C.PHOTOS[k]&&k!=='ustopo'),t=await pinfo.top(p,map.getZoom(),ids);if(run!==pinfo.run)return;if(!t)return pinfo.hide();
    /* The date can take a second or two, so the rest doesn't wait for it. */
    let wait=true;const ask=(t.s==='sat'?pinfo.old(t,p):pinfo.ask(t.s,p)).then(a=>{wait=false;return a});await Promise.race([ask,sleep(300)]);if(run!==pinfo.run)return;if(wait)pinfo.show(pinfo.sum(t,p,null));const a=await ask;if(run===pinfo.run)pinfo.show(pinfo.sum(t,p,a))},
  detail:i=>(i.known?'':'up to ')+pinfo.size(i.d),
  show(i){pinfo.cur=i;const e=$('#ph'),end=i.end?N.online()?'Sharpest available here':'Sharpest saved here':'',h=(end?`<b>${end}</b><br>`:'')+E([i.n+(i.sat&&i.s!=='sat'?' satellite':''),i.when,pinfo.detail(i)+' detail',saver.soft()?'data saver':''].filter(Boolean).join(' · '));if(e.innerHTML!==h)e.innerHTML=h;e.hidden=false;if(sheet.id==='photo')pinfo.fill()},
  fill(){const i=pinfo.cur,x=$('#pf');if(!x||!i)return;const row=(n,v)=>`<div class="o"><span>${n}<small>${v}</small></span></div>`;
    x.innerHTML=row('Source',E((i.name?i.name+'. ':'')+i.c))+row('Taken',E(i.when||'The provider doesn\'t publish the date')+(i.when&&!i.exact?'. The date for this exact spot isn\'t published or couldn\'t be loaded.':''))+
      row('Finest detail',(i.known?'About ':'Up to ')+pinfo.size(i.d)+(i.known?'':'. The provider doesn\'t publish the exact figure.'))+
      row('Zooming in',i.end?N.online()?'This is as sharp as it gets here. Zooming in further only enlarges it.':'This is the sharpest you have saved here. There may be more with a signal.':'Zooming in shows more detail')+(saver.soft()?row('Data saver','On, so photos are loading softer than they could. <a href="#" id="pv">Change</a>'):'');
    const v=$('#pv');if(v)v.onclick=e=>{e.preventDefault();settings()}},
  open(){open('photo','Photo in the middle of the map','<div id="pf"></div>'+tog('pinfo','Show this on the map',S.pinfo)).onchange=e=>{S.pinfo=e.target.checked;saveS();pinfo.soon()};pinfo.fill()}};
