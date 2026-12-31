'use strict';
/* Printing: a sheet of paper with the map drawn afresh at paper sharpness, a scale bar, a coordinate grid and a key, then a page of directions and waypoints.
   Loaded after app.js and uses its names. */
/* A computer screen has room for a panel beside the map. */
const wide=()=>innerWidth>=900;
const print={o:{paper:'letter',turn:'land',scale:'fit',grid:true,key:true,list:true},seen:null,busy:false,title:'',
  /* Millimetres. The map is what is left after the margins, the title and the foot. */
  P:{letter:['Letter',215.9,279.4],a4:['A4',210,297],legal:['Legal',215.9,355.6],tabloid:['Tabloid',279.4,431.8],a3:['A3',297,420]},EDGE:10,TOP:11,FOOT:21,
  size(){const[,a,b]=print.P[print.o.paper],[w,h]=print.o.turn==='land'?[b,a]:[a,b];return{w,h,mw:w-2*print.EDGE,mh:h-2*print.EDGE-print.TOP-print.FOOT}},

  /* ---- what goes on the paper ---- */
  /* Places on the flat world the map is drawn on, 0 to 1 both ways. */
  xy:p=>[(p[0]+180)/360,(1-Math.asinh(Math.tan(p[1]*Math.PI/180))/Math.PI)/2],ll:q=>[q[0]*360-180,Math.atan(Math.sinh(Math.PI*(1-2*q[1])))*180/Math.PI],AROUND:40075016.686,
  /* The line that is on the map now: the one being built, or a saved route or track that was opened. */
  line(){const c=route.coords();return c.length>1?{n:'Route',c,tn:C.turns(route.legs.flat())}:print.seen},
  /* The part of the map that isn't under a panel. */
  view(){const r=map.getContainer().getBoundingClientRect(),s=$('#sheet').getBoundingClientRect(),L=wide()&&sheet.id?s.right+14:14,B=wide()||!sheet.id?r.height-14:s.top-14;return[[L,wide()?14:72],[wide()?r.width-74:r.width-14,Math.max(B,190)]].map(p=>map.unproject(p).toArray())},
  /* The ground the paper covers: its middle, its scale (1 to n), and its corners. */
  frame(){const{mw,mh}=print.size(),l=print.line(),s=print.o.scale;let a,b;if(s==='route'&&l){a=[1/0,1/0];b=[-1/0,-1/0];for(const p of l.c){const q=print.xy(p);a=[Math.min(a[0],q[0]),Math.min(a[1],q[1])];b=[Math.max(b[0],q[0]),Math.max(b[1],q[1])]}}else{const[p,q]=print.view();a=print.xy(p);b=print.xy(q)}
    const m=[(a[0]+b[0])/2,(a[1]+b[1])/2],mid=print.ll(m),ground=print.AROUND*Math.cos(mid[1]*Math.PI/180); // metres across the whole world at this latitude
    const x=Math.abs(b[0]-a[0])*ground/mw*1000,y=Math.abs(b[1]-a[1])*ground/mh*1000;let n=+s||(s==='route'?Math.max(x,y)*1.12:Math.min(x,y));n=Math.max(n,2000);const w=mw/1000*n/ground,h=mh/1000*n/ground,p=print.ll([m[0]-w/2,m[1]+h/2]),q=print.ll([m[0]+w/2,m[1]-h/2]);
    return{mid,n,w,b:[p[0],p[1],q[0],q[1]]}},
  /* The app draws trails for up to 30 squares at once, and so does the paper. */
  crowded:f=>C.cellsFor(f.b).filter(i=>cells.have.has(i)).length>30,
  box(){if(sheet.id!=='print'||print.busy)return;const f=print.f=print.frame(),b=f.b;src('box',[line([[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]],[b[0],b[1]]])]);const e=$('#pi');if(!e)return;
    const g=print.size(),W=g.mw/1000*f.n,H=g.mh/1000*f.n;e.innerHTML=`<b>1:${print.round(f.n).toLocaleString()}</b> · ${km(W)} × ${km(H)}`+(print.crowded(f)?'<div class="warn">This is too much ground to show trails. Zoom in, or pick a larger scale.</div>':'')},
  round:n=>{const k=10**(Math.floor(Math.log10(n))-1);return Math.round(n/k)*k},

  /* ---- the screen ---- */
  show(l,whole){if(l)print.seen=l;const o=print.o,has=print.line();if(whole&&has)o.scale='route';else if(o.scale==='route'&&!has)o.scale='fit';const sel=(k,n,L)=>`<label class="t"><span>${n}</span><select id="p_${k}">${L.map(([v,t])=>`<option value="${v}" ${v===o[k]?'selected':''}>${t}</option>`).join('')}</select></label>`;
    const b=open('print','Print a map',`<p class="dim">The orange box is what goes on the paper. Move the map to change it.</p><input class="f" id="pt_n" maxlength="80" placeholder="Title, for example Bancroft weekend" value="${E(print.title||(l&&l.n!=='Route'?l.n:''))}">`+sel('scale','Show',[['fit','What fits on screen'],...(has?[['route','The whole route or track']]:[]),...[1e4,24e3,5e4,1e5,25e4,5e5].map(n=>[''+n,'1:'+n.toLocaleString()])])+sel('paper','Paper',Object.entries(print.P).map(([k,v])=>[k,v[0]]))+sel('turn','Direction',[['land','Sideways'],['port','Upright']])+
      tog('grid','Coordinate grid',o.grid,'For finding a GPS position on paper')+tog('key','Key to the trails',o.key)+tog('list','Directions and waypoints page',o.list,'Turns, climb and your saved waypoints in the box')+'<p id="pi"></p><button class="btn a" id="pg">Print or save as PDF</button><p class="dim">The map looks the way it does on screen, so pick the style and what to show under Map layers first. In the print window, keep the scale at 100% or "Actual size", or the 1:n scale will be wrong. The scale bar stays right.</p>');
    b.onchange=e=>{const t=e.target;if(t.dataset.k)o[t.dataset.k]=t.checked;else if(t.id.startsWith('p_'))o[t.id.slice(2)]=t.value;else return;print.keep();if(t.id==='p_scale'&&t.value==='route')fit(print.line().c);print.box()};$('#pt_n').oninput=e=>print.title=e.target.value;$('#pg').onclick=print.go;
    if(!print.on){print.on=1;map.on('move',()=>{cancelAnimationFrame(print.af);print.af=requestAnimationFrame(print.box)})}if(whole&&has)fit(has.c);print.box()},
  keep(){const{scale,...o}=print.o;put('set/print',o)},

  /* ---- drawing ---- */
  async go(){if(print.busy)return;const f=print.f;print.busy=true;const g=$('#pg'),say=t=>{if(g&&g.isConnected)g.textContent=t};g.disabled=true;say('Drawing the map');
    try{const m=await print.draw(f);const page=await print.pages(f,m);$('#paper').replaceChildren(...page);await Promise.all([...$('#paper').querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));if(m.gaps)toast('Some map pieces didn\'t load, so there may be blank patches');print.sheet();window.print()}
    catch(e){toast('The map couldn\'t be drawn for printing: '+e.message)}finally{print.busy=false;if(g.isConnected){g.disabled=false;say('Print or save as PDF')}print.box()}},
  /* Paper size and margins for the print window. The pages carry their own margin. */
  sheet(){const{w,h}=print.size();let s=$('#pagesize');if(!s){s=document.createElement('style');s.id='pagesize';document.head.append(s)}s.textContent=`@page{size:${w}mm ${h}mm;margin:0}`},
  /* The look of the map with the trails of exactly this ground. cells.view() reads the map's own window, so for a moment it is shown the paper's. */
  async look(f){const b=new maplibregl.LngLatBounds(f.b.slice(0,2),f.b.slice(2)),z=map.getZoom;map.getBounds=()=>b;map.getZoom=()=>Math.max(z.call(map),8);try{cells.key='';await cells.view();return structuredClone(map.getStyle())}finally{delete map.getBounds;delete map.getZoom;cells.key='';cells.view()}},
  /* 120 map pixels to the inch keeps names at about 7.5 points, and each is drawn twice as sharp. */
  async draw(f){const{mw,mh}=print.size(),W=Math.round(mw/25.4*120),H=Math.round(mh/25.4*120),st=await print.look(f);delete st.terrain;st.sources.box.data=FCol([]);
    for(const k of['sat','us','on','qc'])if(st.sources[k])st.sources[k].tileSize=128; // photos twice as fine as on screen. The OpenStreetMap style stays as it is, to go easy on its servers.
    for(const l of st.layers){if(l.type==='raster')l.paint={...l.paint,'raster-fade-duration':0};if(l.type==='symbol'&&l.minzoom)l.minzoom-=.7} // paper has room for names a little sooner
    const e=el(`<div style="position:fixed;left:-99999px;top:0;width:${W}px;height:${H}px"></div>`);document.body.append(e);let m,gaps=0;
    try{m=new maplibregl.Map({container:e,style:st,center:f.mid,zoom:Math.log2(W/(512*f.w)),interactive:false,attributionControl:false,fadeDuration:0,pixelRatio:2,maxCanvasSize:[8192,8192],minZoom:0,maxZoom:22,canvasContextAttributes:{preserveDrawingBuffer:true}});m.on('error',x=>{if(x.sourceId)gaps++});
      const pics=Promise.all(ICONS.map(k=>new Promise(ok=>{const i=new Image(60,60);i.onload=()=>{m.hasImage(k)||m.addImage(k,i);ok()};i.onerror=ok;i.src=iconURL(k,1)})));await pics;
      /* A missing tile doesn't make the map draw again, so its own "finished" signal may never come. It is asked instead. */
      const end=Date.now()+45e3;let calm=0;while(calm<2&&Date.now()<end){await sleep(300);if(m.areTilesLoaded())m.triggerRepaint();await new Promise(ok=>requestAnimationFrame(ok));calm=m.loaded()&&m.areTilesLoaded()?calm+1:0}if(calm<2)gaps++;
      const blob=await new Promise(ok=>m.getCanvas().toBlob(ok,S.theme==='sat'?'image/jpeg':'image/png',.93));if(!blob)throw Error('the picture is too big for this browser');if(print.url)URL.revokeObjectURL(print.url);print.url=URL.createObjectURL(blob);
      return{url:print.url,W,H,gaps,at:p=>{const q=print.xy(p),o=print.xy(f.mid);return[(q[0]-o[0])/f.w*W+W/2,(q[1]-o[1])/f.w*W+H/2]}}}finally{if(m)m.remove();e.remove()}},

  /* A round length for the scale bar that takes up to a quarter of the map. */
  bar(f){const{mw}=print.size(),i=imp(),u=i?MI:1e3,max=mw/4e3*f.n/u,k=10**Math.floor(Math.log10(max)),v=[5,2,1].map(x=>x*k).find(x=>x<=max),mm=v*u/f.n*1000;return`<svg width="${mm+16}mm" height="7mm" viewBox="-1 0 ${mm+16} 7">${[0,1,2,3].map(j=>`<rect x="${mm*j/4}" y="1" width="${mm/4}" height="1.6" fill="${j%2?'#fff':'#111'}" stroke="#111" stroke-width=".2"/>`).join('')}<text x="0" y="6" text-anchor="start">0</text><text x="${mm}" y="6" text-anchor="middle">${+v.toPrecision(3)} ${i?'mi':'km'}</text></svg>`},
  /* Grid lines on round coordinates, in the format picked in Settings: about five across. */
  grid(f,m){const dec=S.coord==='dec',steps=dec?[.001,.002,.005,.01,.02,.05,.1,.2,.5,1,2,5,10]:[.05,.1,.2,.5,1,2,5,10,20,30,60,120,300].map(v=>v/60),st=steps.find(s=>(f.b[2]-f.b[0])/s<=6)||20,dp=Math.max(0,-Math.floor(Math.log10(st)+1e-9)),o=[];
    const name=(v,a,b)=>{const x=Math.abs(v);if(dec)return v.toFixed(dp);const t=Math.round(x*3600)/3600+1e-9,d=Math.floor(t),mi=(t-d)*60;return d+'° '+(S.coord==='dm'?mi.toFixed(st<1/60?2:0).padStart(st<1/60?5:2,'0')+"'":String(Math.floor(mi+1e-6)).padStart(2,'0')+"' "+String(Math.round((mi-Math.floor(mi+1e-6))*60)).padStart(2,'0')+'"')+' '+(v<0?b:a)};
    for(let v=Math.ceil(f.b[0]/st)*st;v<f.b[2];v+=st){const x=m.at([v,f.mid[1]])[0];o.push(`<path d="M${x} 0V${m.H}"/>`);if(x>70&&x<m.W-50)o.push(`<text x="${x+3}" y="13">${name(v,'E','W')}</text>`)}
    for(let v=Math.ceil(f.b[1]/st)*st;v<f.b[3];v+=st){const y=m.at([f.mid[0],v])[1];o.push(`<path d="M0 ${y}H${m.W}"/>`);if(y>28&&y<m.H-8)o.push(`<text x="3" y="${y-3}">${name(v,'N','S')}</text>`)}return`<g class="g">${o.join('')}</g>`},
  /* Climb along a route or track, as a small drawing. */
  hill(e,len){const lo=Math.min(...e),hi=Math.max(...e,lo+20),X=i=>(i/(e.length-1)*1000).toFixed(1),Y=v=>(170-(v-lo)/(hi-lo)*150).toFixed(1),l=e.map((v,i)=>X(i)+' '+Y(v)).join('L');return`<svg class="hill" viewBox="0 0 1000 200" preserveAspectRatio="none"><path d="M0 180L${l}L1000 180Z" fill="#ddd"/><path d="M${l}" fill="none" stroke="#333" stroke-width="2"/></svg><p>From ${hgt(lo)} to ${hgt(Math.max(...e))} over ${km(len)}</p>`},
  async pages(f,m){const o=print.o,l=print.line(),{w,h,mw,mh}=print.size(),inside=p=>p[0]>f.b[0]&&p[0]<f.b[2]&&p[1]>f.b[1]&&p[1]<f.b[3],W=(S.vis.pins?await wps.all():[]).filter(x=>inside([x.x,x.y])).sort((a,b)=>b.y-a.y),title=E(print.title||(l?l.n:'')||'Trail map'),day=date(Date.now());
    const pins=W.map((x,i)=>{const[a,b]=m.at([x.x,x.y]),k=ICONS.includes(x.type)?x.type:'star';return`<g transform="translate(${a} ${b})"><circle r="11" fill="#ff6a13" stroke="#fff" stroke-width="2"/><image x="-7" y="-7" width="14" height="14" href="${iconURL(k)}"/><text class="wp" x="14" y="4">${i+1}. ${E(x.name)}</text></g>`}).join('');
    const via=(l?(l===print.seen?[l.c[0],l.c[l.c.length-1]]:route.via):[]).map((p,i)=>{const[a,b]=m.at(p);return`<g transform="translate(${a} ${b})"><circle r="9" fill="#fff" stroke="#d6249f" stroke-width="3"/><text class="via" y="4">${l===print.seen?i?'B':'A':i+1}</text></g>`}).join('');
    const c=(t,col,x='')=>`<span><i style="background:${col}${x}"></i>${t}</span>`,trails=Object.values(S.show).some(Boolean)&&!print.crowded(f),key=!o.key?'':(trails?c('Easy','#3fae5a')+c('Moderate','#3b8fe0')+c('Hard','#f0a020')+c('Extreme','#e23d3d')+c('Not rated','#9a5b22')+(S.show.gov?c('Government-mapped','#c2255c'):'')+(S.show.snow?c('Snowmobile','#8b5fd6'):'')+c('Closed today or private','repeating-linear-gradient(90deg,#111 0 1mm,#fff 1mm 2mm)'):'')+(route.coords().length>1||l&&!l.trk?c('Route','#d6249f'):'')+(l&&l.trk?c('Track','#1f7bff'):'');
    const p1=el(`<section class="pg" style="width:${w}mm;height:${h}mm;padding:${print.EDGE}mm"><header><b>${title}</b><span>Printed ${day} from Bushline</span></header><div class="mp" style="width:${mw}mm;height:${mh}mm"><img alt="Map" src="${m.url}"><svg viewBox="0 0 ${m.W} ${m.H}">${o.grid?print.grid(f,m):''}${via}${pins}</svg></div>
      <footer><div class="l">${print.bar(f)}<b>1:${print.round(f.n).toLocaleString()}</b><span>North is up (true north)${o.grid?'. WGS 84':''}</span></div><div class="k">${key}</div><p>${E($('#attr').textContent)}${S.theme==='sat'?' · Aerial photos: Ontario Ministry of Natural Resources, © King\'s Printer for Ontario; USGS The National Map; © Gouvernement du Québec, CC BY 4.0':''} · Trails also from the governments of Ontario and British Columbia (open government licences), US Forest Service and Bureau of Land Management. ${SAFE}</p></footer></section>`);
    if(!o.list||!l&&!W.length)return[p1];let r='';if(l){const e=await elev.profile(l.c),k=e&&C.climb(e),L=C.length(l.c);r=`<p><b>${km(L)}</b>${k?`, climb ${hgt(k.up)}, descent ${hgt(k.dn)}`:''}. Start ${pos(l.c[0])}. End ${pos(l.c[l.c.length-1])}.</p>${e?print.hill(e,L):''}${l.tn&&l.tn.length?`<h2>Directions</h2><table><tr><th>At</th><th>Then</th></tr>${l.tn.map(t=>`<tr><td>${km(t.d)}</td><td>${E(t.say)}</td></tr>`).join('')}</table>`:''}`}
    return[p1,el(`<section class="pg more" style="width:${w}mm;padding:${print.EDGE}mm"><header><b>${title}</b><span>${day}</span></header>${r}${W.length?`<h2>Waypoints on the map</h2><table><tr><th></th><th>Name</th><th>Position</th><th>Notes</th></tr>${W.map((x,i)=>`<tr><td>${i+1}</td><td>${E(x.name)}</td><td>${pos([x.x,x.y])}</td><td>${E(x.note||'')}</td></tr>`).join('')}</table>`:''}</section>`)]}};
kv('set/print').then(o=>o&&Object.assign(print.o,o)).catch(()=>{});
