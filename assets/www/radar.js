/* Rain radar: where it rains, snows or freezes now, and over the last hour. From Environment and Climate Change Canada, whose picture joins the Canadian and US radars.
   Its terms: no more than about one request a second from everyone together, and no fetching in bulk. So a picture is asked for only when it is on screen, covers at least 400 km or so (finer would show nothing more, and tells the server less about where someone looks) and is kept while it is current.
   The top half only works on data and is tested in Node. Loaded before app.js, whose names are only used once something is called. */
'use strict';
const Radar=(()=>{
const AT='https://geo.weather.gc.ca/geomet?SERVICE=WMS&VERSION=1.3.0',TYPE='Radar_1km_SfcPrecipType',COVER='Radar-Coverage_SfcPrecipType-Inverted';
/* The service's own colours, and ours: its greens can't be told from forest on the map. Rain is blue, snow purple, and what makes ice is red. */
const KIND=[['Light rain',[155,254,155],'#5fb4ff'],['Rain',[0,204,0],'#1565e0'],['Heavy rain',[0,128,0],'#0a2f8f'],['Light snow',[127,224,236],'#dba6ff'],['Snow',[72,165,241],'#a24be8'],['Heavy snow',[0,0,225],'#5d1399'],
  ['Light rain and snow',[225,190,231],'#8fb6c9'],['Rain and snow',[196,110,211],'#4f8ba6'],['Heavy rain and snow',[156,40,176],'#27586f'],['Hail',[255,193,8],'#ffc400'],['Light freezing rain',[255,204,201],'#ff8a80'],['Freezing rain',[255,31,14],'#e01e1e']];
const rgb=c=>[1,3,5].map(i=>parseInt(c.substr(i,2),16)),OURS=KIND.map(k=>rgb(k[2])),GREY=[90,90,90,92];
/* Which kind a colour of theirs is, or -1. A small difference is allowed, in case they round another way. */
const kind=(r,g,b,a)=>{if(a<128)return-1;let m=40,k=-1;KIND.forEach(([,c],i)=>{const d=Math.abs(c[0]-r)+Math.abs(c[1]-g)+Math.abs(c[2]-b);if(d<m){m=d;k=i}});return k};
/* Repaints a picture, and lays grey over what no radar sees. Colours that aren't in the list mean the service has changed: better no picture than a wrong one. */
const paint=(px,cover)=>{const memo=new Map;let odd=0,n=0;for(let i=0;i<px.length;i+=4){let k=-1;if(px[i+3]){const c=px[i]<<16|px[i+1]<<8|px[i+2];k=memo.get(c);if(k===undefined)memo.set(c,k=kind(px[i],px[i+1],px[i+2],px[i+3]));n++;if(k<0)odd++}
    if(k>=0){px[i]=OURS[k][0];px[i+1]=OURS[k][1];px[i+2]=OURS[k][2];px[i+3]=255}else if(cover&&cover[i+3]>60){px[i]=GREY[0];px[i+1]=GREY[1];px[i+2]=GREY[2];px[i+3]=GREY[3]}else px[i]=px[i+1]=px[i+2]=px[i+3]=0}
  if(odd>n*.05&&odd>20)throw Error('Unknown colours');return px};
/* The newest picture and how far back they go, out of the service's description of the layer. */
const read=xml=>{const m=/<Dimension name="time"[^>]*default="([^"]+)"[^>]*>\s*([^<\s/]+)\/([^<\s/]+)\/PT(\d+)M/.exec(xml);if(!m)throw Error('No times');const t=Date.parse(m[1]),from=Date.parse(m[2]),step=m[4]*6e4;if(!(t>0&&from<=t&&step>0))throw Error('No times');return{t,from,step}};
/* The pictures of the last hour, oldest first, about 12 minutes apart. */
const loop=({t,from,step})=>{const g=Math.max(1,Math.round(72e4/step))*step,o=[];for(let x=t;x>=t-36e5&&x>=from;x-=g)o.unshift(x);return o};
const box=(z,x,y)=>{const w=40075016.68557849/2**z,l=-20037508.342789244+x*w,t=20037508.342789244-y*w;return[l,t-w,l+w,t].map(v=>v.toFixed(3)).join()};
const url=(layer,t,z,x,y)=>`${AT}&REQUEST=GetMap&LAYERS=${layer}&STYLES=&CRS=EPSG:3857&FORMAT=image/png&TRANSPARENT=TRUE&WIDTH=512&HEIGHT=512&TIME=${new Date(t).toISOString().slice(0,19)}Z&BBOX=${box(z,x,y)}`;
/* Canada and the US with Alaska, Hawaii and Puerto Rico. Nothing outside is asked for. */
const IN=[-170.4,16.9,-50,74],lon=(x,z)=>x/2**z*360-180,lat=(y,z)=>Math.atan(Math.sinh(Math.PI*(1-2*y/2**z)))*180/Math.PI;
const tile=(z,x,y)=>lon(x+1,z)>IN[0]&&lon(x,z)<IN[2]&&lat(y,z)>IN[1]&&lat(y+1,z)<IN[3],here=([x,y])=>x>IN[0]&&x<IN[2]&&y>IN[1]&&y<IN[3];
return{KIND,GREY,kind,paint,read,loop,url,tile,here,TYPE,COVER,TIMES:`${AT}&REQUEST=GetCapabilities&LAYER=${TYPE}`,Z:6}})();

const radar={/* A picture comes every 6 minutes. Over two hours old it says nothing about the sky now. */GAP:36e4,OLD:72e5,now:null,asked:0,bad:0,/* Times with a part that failed. They stay out of the last hour. */lost:new Set,held:new Map,play:null,run:0,
  fresh:()=>radar.now&&Date.now()-radar.now.t<radar.OLD&&!haz.ahead(radar.now.t),
  url:t=>`radar://${t||0}/{z}/{x}/{y}`,
  /* For the map style. */
  style:()=>radar.drawn=S.radar?radar.url(radar.fresh()?radar.now.t:0):'',
  /* One picture as bytes. The website asks by itself, a phone through the app. */
  get:u=>N.web?N.web(u,{signal:AbortSignal.timeout(3e4)}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.arrayBuffer()}):new Promise((ok,no)=>{const id=jid++;wait[id]=async c=>{if(c!==200)return no(Error('HTTP '+c));try{ok(await(await fetch('/result/'+id)).arrayBuffer())}catch(e){no(e)}};N.fetch(id,u)}),
  /* The service can take seconds for each. Four at a time at most, which leaves the phone two for a search or a forecast. */
  q:[],n:0,async turn(f){if(radar.n>3)await new Promise(ok=>radar.q.push(ok));else radar.n++;try{return await f()}finally{const k=radar.q.shift();k?k():radar.n--}},
  /* The service reports its errors as text with status 200, which makes no picture and so counts as failed. */
  async px(u){const i=await createImageBitmap(new Blob([await radar.turn(()=>radar.get(u))],{type:'image/png'})),g=new OffscreenCanvas(512,512).getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);i.close();return g.getImageData(0,0,512,512)},
  keep(k,f){let p=radar.held.get(k);if(p)radar.held.delete(k);else{p=f();p.catch(()=>{if(radar.held.get(k)===p)radar.held.delete(k)})}radar.held.set(k,p);while(radar.held.size>90)radar.held.delete(radar.held.keys().next().value);return p},
  /* Where radars reach hardly changes within the hour and is made of wide circles, so one coarse answer does for all pictures in and around it. */
  async seen(z,x,y){const c=Math.min(z,4),k=2**(z-c),X=Math.floor(x/k),Y=Math.floor(y/k),d=await radar.keep(['c',Math.floor(radar.now.t/36e5),c,X,Y].join(),async()=>{const i=await radar.px(Radar.url(Radar.COVER,radar.now.t,c,X,Y)),o=new OffscreenCanvas(512,512);o.getContext('2d').putImageData(i,0,0);return o}),g=new OffscreenCanvas(512,512).getContext('2d'),w=512/k;g.drawImage(d,(x-X*k)*w,(y-Y*k)*w,w,w,0,0,512,512);return g.getImageData(0,0,512,512).data},
  data:(t,z,x,y)=>radar.keep([t,z,x,y].join(),async()=>{const[i,c]=await Promise.all([radar.px(Radar.url(Radar.TYPE,t,z,x,y)),radar.seen(z,x,y)]);Radar.paint(i.data,c);return i}),
  async tile(t,z,x,y){const c=new OffscreenCanvas(512,512),g=c.getContext('2d');if(!t)return(await c.convertToBlob()).arrayBuffer();
    if(Radar.tile(z,x,y))try{g.putImageData(await radar.data(t,z,x,y),0,0);if(radar.bad&&t===radar.now.t){radar.bad=0;cred.show()}}catch(e){if(t===radar.now.t)radar.bad=Date.now();radar.lost.add(t);cred.show();throw e}
    else{g.fillStyle=`rgba(${Radar.GREY.slice(0,3)},${Radar.GREY[3]/255})`;g.fillRect(0,0,512,512)}return(await c.convertToBlob()).arrayBuffer()},
  /* Looks for a newer picture. by: the person asked, or there is none yet. */
  async look(by){if(!S.radar||!map||document.hidden||radar.busy||!N.online())return radar.say();if(!by&&Date.now()-radar.asked<radar.GAP-5e3)return radar.say();radar.asked=Date.now();radar.busy=true;
    try{const n=Radar.read(await text(Radar.TIMES));radar.miss=0;if(!radar.now||n.t>radar.now.t){radar.now=n;radar.bad=0;if(!radar.play)radar.draw()}else if(radar.bad)radar.draw(true)}catch(e){radar.miss=1}finally{radar.busy=false}radar.say()},
  /* again: the same picture once more, because part of it didn't load. */
  draw(again){const s=map&&map.getSource('radar');if(!s)return;const was=radar.drawn,u=radar.style();if(again||was!==u)s.setTiles([u])},
  say(){if(!radar.play)radar.draw();cred.show();radar.key()},
  flip(){radar.stop();if(S.radar!==!!map.getSource('radar'))restyle();vis.note();radar.key();radar.look(!radar.now)},
  /* ---- the last hour ---- */
  start(){if(!radar.fresh()||!map.getSource('radar'))return;if(!N.online())return toast('No signal. Only the last radar picture is here.');radar.stop();const L=Radar.loop(radar.now),run=++radar.run;radar.lost.clear();const ids=L.map(t=>'radar'+t);
    /* Every picture is a layer of its own and only one is shown, so there is no flash between them. */
    L.forEach((t,i)=>{map.addSource(ids[i],{type:'raster',tiles:[radar.url(t)],tileSize:512,minzoom:2,maxzoom:Radar.Z});map.addLayer({id:ids[i],type:'raster',source:ids[i],paint:{'raster-opacity':0,'raster-fade-duration':0,'raster-opacity-transition':{duration:0}}},'radar')});
    const p=radar.play={ids,L,n:0,i:-1,t0:Date.now(),t:0};map.setPaintProperty('radar','raster-opacity',0);
    const step=()=>{if(run!==radar.run)return;if(document.hidden)return radar.stop();/* Starts once all are in. After 45 seconds it makes do with the whole ones, because a missing part would look like dry weather. */
      if(p.i<0){const ok=ids.map((id,i)=>map.isSourceLoaded(id)&&!radar.lost.has(L[i])),n=ok.filter(Boolean).length,all=ids.every(id=>map.isSourceLoaded(id));if(n!==p.n){p.n=n;cred.show()}if(!all&&Date.now()-p.t0<45e3){p.timer=setTimeout(step,250);return}
        if(n<2){radar.stop();return toast('The last hour of radar didn\'t load. Try again in a minute.')}p.ok=ok}
      if(p.i>=0)map.setPaintProperty(ids[p.i],'raster-opacity',0);do p.i=(p.i+1)%L.length;while(!p.ok[p.i]);map.setPaintProperty(ids[p.i],'raster-opacity',radar.SEE);p.t=L[p.i];cred.show();p.timer=setTimeout(step,p.i===L.length-1?1800:650)};cred.show();step()},
  stop(){const p=radar.play;if(!p)return;radar.run++;clearTimeout(p.timer);radar.play=null;for(const id of p.ids){if(map.getLayer(id))map.removeLayer(id);if(map.getSource(id))map.removeSource(id)}if(map.getLayer('radar'))map.setPaintProperty('radar','raster-opacity',radar.SEE);radar.draw();cred.show()},
  SEE:.68,
  /* ---- words ---- */
  clock:t=>new Date(t).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}),
  /* How old it is, always on the map with it. */
  note(){if(!S.radar||!map)return'';if(!Radar.here(map.getCenter().toArray()))return'Rain radar covers only Canada and the US';const p=radar.play;if(p)return p.t?`Radar at ${radar.clock(p.t)}${p.i===p.L.length-1?', newest':''}`:`Loading the last hour, ${p.n} of ${p.L.length}`;
    if(!radar.now)return radar.busy&&!radar.miss?'Loading rain radar':'Rain radar not loaded'+(N.online()?'':', no signal');if(!radar.fresh())return'Rain radar too old to show';return`Radar ${haz.old(radar.now.t)}${radar.bad?', part didn\'t load':map.getSource('radar')&&!map.isSourceLoaded('radar')?', still loading':''}`},
  html(){const t=radar.note();if(!t)return'';return radar.play||radar.fresh()&&Radar.here(map.getCenter().toArray())?`<button type="button" class="rd" data-rd aria-label="${radar.play?'Stop':'Play the last hour of radar'}. ${E(t)}"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="${radar.play?'M6 5h4v14H6zM14 5h4v14h-4z':'M7 4l13 8-13 8z'}"/></svg>${E(t)}</button>`:`<span class="rd">${E(t)}</span>`},
  /* Each theme puts SOS, search and the speed somewhere else, and some come and go. The note steps right of a narrow button and above anything wider, so it never covers one. Only moved with transform, which leaves the rest of the screen alone. */
  fit(){const e=$('#attr .rd');if(!e)return;const was=e.style.transform;e.style.transform='';const r=e.getBoundingClientRect(),w=r.width,h=r.height,W=innerWidth,B=[...document.querySelectorAll('#sos,#side button,header,#hud,#hint,#home,#dbar,#dre,#tabs,#keyB,#compass,#acts')].filter(b=>b.checkVisibility({visibilityProperty:true,opacityProperty:true})).map(b=>b.getBoundingClientRect()).filter(b=>b.width&&b.height);let x=r.left,y=r.top;
    for(let i=0;i<12;i++){const b=B.find(b=>x<b.right+3&&x+w>b.left-3&&y<b.bottom+3&&y+h>b.top-3);if(!b)break;if(b.width<=100&&b.left<W/3&&b.right+8+w<W-4)x=b.right+8;else{y=b.top-6-h;x=r.left}}
    const to=(x!==r.left||y!==r.top)&&y>0?`translate(${Math.round(x-r.left)}px,${Math.round(y-r.top)}px)`:'';e.style.transform=to;return was!==to},
  tap:()=>radar.play?radar.stop():radar.start(),
  /* What falls at a place, from the picture that is loaded. */
  async at([x,y]){if(!radar.fresh()||!Radar.here([x,y]))return null;const n=2**Radar.Z,X=(x+180)/360*n,Y=(1-Math.asinh(Math.tan(y*Math.PI/180))/Math.PI)/2*n,i=await radar.data(radar.now.t,Radar.Z,Math.floor(X),Math.floor(Y)),o=(Math.floor(Y%1*512)*512+Math.floor(X%1*512))*4,d=i.data;
    if(!d[o+3])return'nothing seen';if(d[o+3]<255)return'no radar reaches here';const c='#'+[0,1,2].map(j=>d[o+j].toString(16).padStart(2,'0')).join('');return Radar.KIND.find(k=>k[2]===c)[0].toLowerCase()},
  sw:()=>tog('radar','Rain and snow radar',S.radar,'Canada and the US, with a new picture every 6 minutes while you have signal. Grey is where no radar reaches. Mountains can hide rain and snow from it too.'),
  box:()=>'<div id="rdk"></div>',
  key(){const e=$('#rdk');if(!e)return;const K=Radar.KIND,bar=(n,...l)=>`<span>${l.map(i=>`<i class="sq" style="background:${K[i][2]}"></i>`).join('')}${n}</span>`;
    e.innerHTML=!S.radar?'':`<div class="key">${bar('Rain',0,1,2)+bar('Snow',3,4,5)+bar('Rain and snow',6,7,8)+bar('Hail',9)+bar('Freezing rain',10,11)}<span><i class="sq" style="background:#9a968e"></i>No radar</span></div><p class="dim">Light to heavy, from left to right. ${E(radar.note())}. <b id="rdh"></b></p><p class="dim">From Environment and Climate Change Canada. Not for judging flash floods: water can rise from rain that fell elsewhere.</p>`;
    if(S.radar&&radar.fresh()){const p=map.getCenter().toArray();radar.at(p).then(t=>{const h=$('#rdh');if(h&&t)h.textContent='Middle of the map: '+t+'.'}).catch(()=>{})}},
  /* From the Weather screen: the radar around that place. */
  go(p){S.radar=true;saveS();close();me.follow('');map.jumpTo({center:p,zoom:Math.min(7.5,map.getZoom())});radar.flip()},
  init(){$('#attr').addEventListener('click',e=>{if(e.target.closest('[data-rd]'))radar.tap()});setInterval(()=>radar.look(),6e4);setInterval(()=>{if(S.radar&&!document.hidden){cred.show();radar.fit()}},1e3);addEventListener('online',()=>radar.look(true));document.addEventListener('visibilitychange',()=>document.hidden||radar.look());radar.look(true)}};
if(typeof module!=='undefined')module.exports=Radar;
