'use strict';
/* Measuring on the map: distance or area, and for a line the climb and its steepest part, from hills saved on the phone.
   Geo is plain maths, so it runs under node for tests. `measure` is the screen. */
const Geo=(C=>{const R=6371008.8,rad=Math.PI/180,LEN=1e5,STEP=30; // the climb is worked out for lines up to LEN metres, one height every STEP metres
  /* Square metres inside the outline, on a round earth. */
  const area=c=>{let s=0;for(let i=0;i<c.length;i++){const a=c[i],b=c[(i+1)%c.length];s+=(b[0]-a[0])*rad*(2+Math.sin(a[1]*rad)+Math.sin(b[1]*rad))}return Math.abs(s*R*R/2)};
  /* An outline that crosses itself has no single area: its two halves would cancel out. */
  const crosses=c=>{const n=c.length,t=(a,b,p)=>Math.sign((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]));
    for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(!i&&j===n-1)continue;const a=c[i],b=c[i+1],p=c[j],q=c[(j+1)%n];if(t(a,b,p)*t(a,b,q)<0&&t(p,q,a)*t(p,q,b)<0)return true}return false};
  /* Evenly spaced points along a line. */
  const spread=(c,step=STEP)=>{const cum=C.cumul(c),L=cum[cum.length-1],n=Math.max(1,Math.ceil(L/step)),o=[];let i=1;for(let k=0;k<=n;k++){const d=L*k/n;while(i<c.length-1&&cum[i]<d)i++;const l=cum[i]-cum[i-1],f=l?(d-cum[i-1])/l:0;o.push([c[i-1][0]+f*(c[i][0]-c[i-1][0]),c[i-1][1]+f*(c[i][1]-c[i-1][1])])}return{p:o,step:L/n}};
  /* Where a place falls on the terrain grid of one zoom, in pixels from the world's top left corner. */
  const px=(p,z)=>{const n=2**z*256;return[(p[0]+180)/360*n-.5,(1-Math.asinh(Math.tan(p[1]*rad))/Math.PI)/2*n-.5]};
  const tileOf=(x,y,z)=>{const n=2**z;return z+'/'+((Math.floor(x/256)%n+n)%n)+'/'+Math.floor(y/256)};
  const tiles=(ps,z)=>[...new Set(ps.map(p=>{const[x,y]=px(p,z);return tileOf(Math.round(x),Math.round(y),z)}))];
  /* Height between the four nearest pixels. Taking just the nearest one would turn a smooth hill into steps, and steps look steep. */
  const height=(p,z,T)=>{const[x,y]=px(p,z),X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,nx=Math.round(x),ny=Math.round(y);
    const v=(i,j)=>{const d=T.get(tileOf(i,j,z));if(!d)return null;const k=((j%256+256)%256*256+(i%256+256)%256)*4;return d[k]*256+d[k+1]+d[k+2]/256-32768},near=v(nx,ny);if(near==null)return null;
    const q=(i,j)=>{const h=v(i,j);return h==null?near:h};return(q(X,Y)*(1-fx)+q(X+1,Y)*fx)*(1-fy)+(q(X,Y+1)*(1-fx)+q(X+1,Y+1)*fx)*fy};
  /* The terrain tiles include the sea floor. Below zero counts as the water's surface, except on the dry land that really lies that low: Salton Sea, Death Valley and Lake Eyre. */
  const LOW=[[-116.5,32,-115,34],[-117.5,35.5,-116,37.5],[136,-30,139.5,-27]],sea=(p,h)=>h<0&&!LOW.some(b=>p[0]>b[0]&&p[0]<b[2]&&p[1]>b[1]&&p[1]<b[3])?0:h;
  const pixel=(lat,z)=>156543.034/2**z*Math.cos(lat*rad); // metres
  /* Steepest stretch at least `win` metres long. Shorter ones would measure noise in the heights. */
  const steep=(e,step,win)=>{const k=Math.max(1,Math.ceil(win/step-1e-6));if(e.length<=k)return null;let b=0,at=0;for(let i=k;i<e.length;i++){const d=e[i]-e[i-k];if(Math.abs(d)>Math.abs(b)){b=d;at=i-k}}const g=b/(k*step);return{g,deg:Math.atan(Math.abs(g))*180/Math.PI,at,k,win:k*step}};
  /* Climb and descent, counting only swings of 5 m or more, each from its lowest to its highest point. Core.climb drops up to 5 m at every top and bottom when heights are this close together. */
  const climb=e=>{let up=0,dn=0,lo=e[0],hi=e[0],dir=0;for(const v of e){if(dir>=0&&v>hi)hi=v;if(dir<=0&&v<lo)lo=v;if(dir>=0&&hi-v>=5){if(dir)up+=hi-lo;dir=-1;lo=v}else if(dir<=0&&v-lo>=5){if(dir)dn+=hi-lo;dir=1;hi=v}}
    if(dir>0)up+=hi-lo;if(dir<0)dn+=hi-lo;return{up,dn}};
  return{LEN,climb,area,crosses,spread,tiles,height,sea,pixel,steep}})(typeof module!=='undefined'?require('./core.js'):Core);
if(typeof module!=='undefined')module.exports=Geo;

const measure={mode:'line',pts:[],m:[],turn:0,seg:null,
  /* Units. `imp` and `hgt` are the shared helpers of the units setting. Until they exist everything is metric. */
  imp:()=>typeof imp==='function'&&imp(),
  hgt:m=>typeof hgt==='function'?hgt(m):Math.round(m)+' m',
  num:(v,d)=>v.toLocaleString(undefined,{minimumFractionDigits:d,maximumFractionDigits:d}),
  /* Finer than km(), which rounds to 10 m. */
  dist(m){const i=measure.imp(),u=i?1609.344:1000,v=m/u,s=i?m/.3048:m;return s<1000?Math.round(s)+(i?' ft':' m'):measure.num(v,v<10?2:v<100?1:0)+(i?' mi':' km')},
  size(a){const i=measure.imp(),n=(v,u)=>measure.num(v,v<10?2:v<100?1:0)+' '+u,s=i?a/.09290304:a,h=i?a/4046.8564:a/1e4;return h<(i?.5:1)?measure.num(s,0)+(i?' sq ft':' m²'):h<(i?640:100)?n(h,i?'acres':'ha'):n(i?h/640:a/1e6,i?'sq mi':'km²')},

  /* Points stay until Clear, so coming back to the screen brings them back. */
  from(p){measure.pts=[p];measure.mode='line';measure.seg=null;measure.show()},
  add(p){const l=measure.pts[measure.pts.length-1];if(l&&Core.hav(l,p)<.5)return toast('Move the map to the next spot first');measure.pts.push(p);measure.show()},
  hide(){measure.turn++;measure.m.forEach(m=>m.remove());measure.m=[];if(map&&map.getSource('measure'))src('measure',[])},
  /* The layers are added when first needed, and again after a change of map look. */
  draw(){if(sheet.id!=='measure')return;const c=measure.pts,A=measure.mode==='area';
    if(!map.getSource('measure')){try{map.addSource('measure',{type:'geojson',data:FCol([])})}catch(e){return} // look still loading: ready() draws again
      const lj={'line-cap':'round','line-join':'round'},is=k=>['==',['get','k'],k],L=(id,f,w,col)=>map.addLayer({id,type:'line',source:'measure',filter:f,layout:lj,paint:{'line-color':col,'line-width':w}},'box');
      map.addLayer({id:'ms_a',type:'fill',source:'measure',filter:is('a'),paint:{'fill-color':'#16231c','fill-opacity':.18}},'box');L('ms_0',is('l'),7,'#fff');L('ms_l',is('l'),3.6,'#16231c');L('ms_s',is('s'),6,'#e23d3d')}
    const f=[],put=(k,type,coordinates)=>f.push({type:'Feature',properties:{k},geometry:{type,coordinates}});
    if(A&&c.length>2){put('a','Polygon',[[...c,c[0]]]);put('l','LineString',[...c,c[0]])}else if(c.length>1)put('l','LineString',c);
    if(!A&&measure.seg)put('s','LineString',measure.seg);src('measure',f)},
  dots(){measure.m.forEach(m=>m.remove());measure.m=measure.pts.map((p,i)=>{const e=el('<div class="mdot"><i></i></div>');e.onclick=x=>x.stopPropagation();const m=new maplibregl.Marker({element:e,draggable:true}).setLngLat(p).addTo(map);
      m.on('drag',()=>{const q=m.getLngLat();measure.pts[i]=[q.lng,q.lat];measure.seg=null;measure.draw()});m.on('dragend',()=>measure.show());return m})},

  show(){const c=measure.pts,A=measure.mode==='area',n=c.length,big=(...a)=>`<div class="big">${a.map(([v,l,id])=>`<div><b${id?` id="${id}"`:''}>${v}</b><span>${l}</span></div>`).join('')}</div>`;let h;measure.turn++;measure.seg=null;
    if(A)h=n<3?`<p class="dim">${n?`${3-n} more point${n===2?'':'s'} to make a shape.`:'Tap around the edge of the place, or move the map under the cross and tap Add point.'}</p>`:big([Geo.crosses(c)?'–':measure.size(Geo.area(c)),'area'],[measure.dist(Core.length([...c,c[0]])),'around the edge'])+(Geo.crosses(c)?'<div class="warn">The outline crosses itself, so it has no single area. Drag a point to untangle it.</div>':'<p class="dim">Measured flat, as on a map.</p>');
    else h=n<2?`<p class="dim">${n?'Now add the next point.':'Tap the map, or move the map under the cross and tap Add point.'}</p>`:big([measure.dist(Core.length(c)),'distance'],['…','climb','mu'],['…','steepest part','mg']);
    const b=open('measure','Measure',seg('mode',[['line','Distance'],['area','Area']],measure.mode)+h+`<div class="row"><button class="btn a" id="ma">Add point</button><button class="btn" id="mz" ${n?'':'disabled'}>Undo</button><button class="btn r" id="mc" ${n?'':'disabled'}>Clear</button></div><div id="mh"></div><p class="dim">${n?'Drag a point to move it. ':''}${A?'':'Lines are straight. To measure along trails, use the Route tab.'}</p>`);
    $('#cross').hidden=false;segs(b,(k,v)=>{measure.mode=v;measure.show()});$('#ma').onclick=()=>measure.add(aim());$('#mz').onclick=()=>{measure.pts.pop();measure.show()};$('#mc').onclick=()=>{measure.pts=[];measure.show()};
    measure.dots();measure.draw();if(!A&&n>1)measure.hills(c.slice())},

  /* Heights along the line, all from one level of detail: mixing two would leave a false step where they meet. Finest first.
     Says why when there is nothing to show: 'none' or 'part' of the line saved, 'coarse' for hills too rough to measure. */
  async heights(c){const{p,step}=Geo.spread(c),lat=c[0][1],load=async z=>{const T=new Map;await Promise.all(Geo.tiles(p,z).map(async k=>{const d=await elev.tile(...k.split('/').map(Number));if(d)T.set(k,d)}));return T};let any=0;
    for(const z of[12,11,10]){const T=await load(z);if(T.size)any=1;const e=T.size?p.map(q=>Geo.height(q,z,T)):[null];if(!e.includes(null))return{e:e.map((h,i)=>Geo.sea(p[i],h)),p,step,z,px:Geo.pixel(lat,z)}}
    if(any)return{why:'part'};for(const z of[9,8])if((await load(z)).size)return{why:'coarse'};return{why:'none'}},
  async hills(c){const turn=measure.turn,L=Core.length(c),r=L>Geo.LEN?{why:'long'}:await measure.heights(c),x=$('#mh');if(turn!==measure.turn||!x)return;
    if(r.why){$('#mu').textContent=$('#mg').textContent='–';const get=' Save Hills and contours for this area in the Offline tab while you have signal.';
      x.innerHTML='<div class="warn">'+{none:'No hills are saved for this spot, so the climb and steepest part can\'t be shown.'+get,part:'Hills are saved for only part of this line, so the climb and steepest part can\'t be shown.'+get,coarse:'The hills saved here are too coarse to measure a climb. Save a smaller area in the Offline tab to get finer ones.',long:`The climb and steepest part are only worked out for lines up to ${measure.dist(Geo.LEN)}.`}[r.why]+'</div>';return}
    const k=Geo.climb(r.e),s=Geo.steep(r.e,r.step,Math.max(100,3.5*r.px)),deg=s&&Math.round(s.deg);
    $('#mu').textContent=measure.hgt(k.up);$('#mg').textContent=s?deg+'°':'–';if(s&&deg)measure.seg=r.p.slice(s.at,s.at+s.k+1);
    x.innerHTML=`<p>Descent ${measure.hgt(k.dn)}. ${!s?'This line is too short to work out a steepest part.':deg?`The steepest part goes ${s.g>0?'up':'down'} at ${deg}° (${Math.round(Math.abs(s.g)*100)}%), shown in red.`:'Flat all the way.'}</p><canvas class="prof"></canvas><p class="dim">${r.z<12?'The hills saved here are less detailed, so the real climb is likely higher. ':''}${s?`Steepness is averaged over about ${measure.imp()?Math.round(s.win/.3048/50)*50+' ft':Math.round(s.win/10)*10+' m'}, so short ledges and drops don't show.`:''}</p>`;
    const cv=x.querySelector('canvas');const red=!!measure.seg;elev.draw(cv,r.e,g=>{if(!red)return;const w=cv.width/(r.e.length-1);if(look.now.solid)g.globalCompositeOperation='source-atop';g.fillStyle=look.now.solid?'#e23d3d':'#e23d3d66';g.fillRect(s.at*w,0,Math.max(3,s.k*w),cv.height)});measure.draw()}};
