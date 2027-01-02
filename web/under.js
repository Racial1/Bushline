'use strict';
/* Photos whose server doesn't let a web page read them: the Northern Territory's. A page may still show such a picture, just not draw with it. So they lie as plain pictures under the map, and the map gets a see-through hole exactly where one has arrived. Trails, names and everything else are drawn over the hole as usual.
   Not in 3D, where the ground isn't flat, and not on printed maps. Shares S, C, map and the small helpers with app.js, and is loaded before site.js. */
const ntpics={shown:new Map,pane:null,box:null,key:'',
  P:window.UnderPhotos||{},deg(z,x,y){const n=2**z,lat=v=>Math.atan(Math.sinh(Math.PI*(1-2*v/n)))*180/Math.PI;return[x/n*360-180,lat(y+1),(x+1)/n*360-180,lat(y)].map(v=>v.toFixed(7)).join()},
  /* A tile counts when its middle is where the photos are sharp. */
  inn(p,x,y){let k=false;for(const c of p.cut)for(let i=0,j=c.length-2;i<c.length;j=i,i+=2)if(c[i+1]>y!==c[j+1]>y&&x<(c[j]-c[i])*(y-c[i+1])/(c[j+1]-c[i+1])+c[i])k=!k;return k},
  on:()=>S.theme==='sat'&&!S.d3&&!stand.on&&!(S.recent&&nasa.ok(S.nasa)),
  Y:lat=>(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2,lat:y=>Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI,
  /* ---- which pictures ---- */
  look(){for(const s in ntpics.P){const p=ntpics.P[s],c=map.getCenter().wrap(),z=Math.min(p.z1,Math.round(map.getZoom()+Math.log2(512/((p.px||256)*photoSize()/256)))),b=map.getBounds();
      const go=ntpics.on()&&z>=p.z0&&b.getEast()>p.b[0]&&b.getWest()<p.b[2]&&b.getNorth()>p.b[1]&&b.getSouth()<p.b[3];if(!go){if(ntpics.shown.size)ntpics.clear();continue}
      const n=2**z,X=l=>Math.floor((l+180)/360*n),Y=l=>Math.floor(ntpics.Y(l)*n),want=[];for(let y=Y(Math.min(85,b.getNorth()));y<=Y(Math.max(-85,b.getSouth()));y++)for(let x=X(b.getWest());x<=X(b.getEast());x++)if(ntpics.inn(p,(x+.5)/n*360-180,ntpics.lat((y+.5)/n)))want.push([x,y]);
      const cx=(c.lng+180)/360*n-.5,cy=ntpics.Y(c.lat)*n-.5;want.sort((a,b)=>Math.hypot(a[0]-cx,a[1]-cy)-Math.hypot(b[0]-cx,b[1]-cy));const keep=new Set;
      /* Tilted far, the view reaches to the horizon. The nearest pieces are enough. */
      for(const[x,y]of want.slice(0,48)){const k=`${s}/${z}/${x}/${y}`;keep.add(k);if(!ntpics.shown.has(k))ntpics.add(k,s,z,x,y)}
      /* Coarser pieces stay under finer ones until those are there. The rest goes. */
      for(const[k,t]of ntpics.shown)if(!keep.has(k)&&(t.z>=z||!t.ok||[...keep].every(q=>ntpics.shown.get(q).ok)))ntpics.drop(k);ntpics.place()}},
  add(k,s,z,x,y){const i=new Image,t={i,z,x,y,ok:false};i.alt='';i.referrerPolicy='no-referrer';i.decoding='async';i.onload=()=>{if(ntpics.shown.get(k)!==t)return;t.ok=true;i.style.visibility='';ntpics.ring();pinfo.soon()};i.onerror=()=>{/* Asked again at a later move. */if(ntpics.shown.get(k)===t)setTimeout(()=>ntpics.shown.get(k)===t&&ntpics.drop(k),15e3)};
    i.style.visibility='hidden';i.style.zIndex=z;i.src=SITE.under[s]+ntpics.deg(z,x,y);ntpics.shown.set(k,t);ntpics.box.append(i);t.far=1},
  drop(k){const t=ntpics.shown.get(k);if(!t)return;ntpics.shown.delete(k);t.i.onload=t.i.onerror=null;if(!t.ok)t.i.src='data:,';t.i.remove();if(t.ok)ntpics.ring()},clear(){for(const k of[...ntpics.shown.keys()])ntpics.drop(k)},
  ring(){if(map)map.triggerRepaint()},
  /* ---- where: the pictures lie in one flat sheet, which is bent the way the map is. Four spots on the screen and their places on the sheet settle how. ---- */
  place(){const a=[...ntpics.shown.values()][0];if(!a)return;const z=Math.max(...[...ntpics.shown.values()].map(t=>t.z)),c=map.getCenter(),n=2**z,o=ntpics.o;if(!o||o.z!==z||Math.hypot((c.lng+180)/360*n-o.x,ntpics.Y(c.lat)*n-o.y)>30){ntpics.o={z,x:Math.floor((c.lng+180)/360*n),y:Math.floor(ntpics.Y(c.lat)*n)};for(const t of ntpics.shown.values())t.far=1}
    for(const t of ntpics.shown.values())if(t.far){const f=2**(z-t.z)*256,w=ntpics.o;Object.assign(t.i.style,{left:t.x*f-w.x*256+'px',top:t.y*f-w.y*256+'px',width:f+'px',height:f+'px'});t.far=0}ntpics.bend()},
  bend(){const o=ntpics.o;if(!o||!ntpics.shown.size)return;const e=map.getContainer(),w=e.clientWidth,h=e.clientHeight,n=2**o.z,to=[[0,h],[w,h],[w,h/2],[0,h/2]],from=to.map(q=>{const l=map.unproject(q);return[((l.lng+180)/360*n-o.x)*256,(ntpics.Y(l.lat)*n-o.y)*256]}),A=[],B=[];
    from.forEach(([x,y],i)=>{const[u,v]=to[i];A.push([x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]);B.push(u,v)});const m=ntpics.solve(A,B);if(m)ntpics.box.style.transform=`matrix3d(${[m[0],m[3],0,m[6],m[1],m[4],0,m[7],0,0,1,0,m[2],m[5],0,1].join()})`},
  solve(A,B){const n=B.length;for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;if(!(Math.abs(A[p][i])>1e-12))return null;[A[i],A[p]]=[A[p],A[i]];[B[i],B[p]]=[B[p],B[i]];for(let r=0;r<n;r++)if(r!==i){const f=A[r][i]/A[i][i];if(f)for(let c=i;c<n;c++)A[r][c]-=f*A[i][c];B[r]-=f*B[i]}}return B.map((b,i)=>b/A[i][i])},
  /* ---- the hole: a layer right over the satellite photos that wipes what is drawn so far ---- */
  layer:()=>({id:'under',type:'custom',renderingMode:'2d',onAdd(m,g){const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);return o},p=this.p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,'attribute vec2 a;uniform mat4 m;uniform vec4 t;void main(){gl_Position=m*vec4(t.xy+a*t.zw,0.,1.);}'));g.attachShader(p,sh(g.FRAGMENT_SHADER,'void main(){gl_FragColor=vec4(0.);}'));g.linkProgram(p);this.a=g.getAttribLocation(p,'a');this.m=g.getUniformLocation(p,'m');this.t=g.getUniformLocation(p,'t');this.b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,this.b);g.bufferData(g.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),g.STATIC_DRAW)},
    onRemove(m,g){g.deleteProgram(this.p);g.deleteBuffer(this.b)},
    render(g,x){const l=ntpics.on()?[...ntpics.shown.values()].filter(t=>t.ok):[];if(!l.length)return;ntpics.bend();const o=ntpics.o,n=2**o.z,M=x.defaultProjectionData?x.defaultProjectionData.mainMatrix:x.modelViewProjectionMatrix||x;/* Places are counted from the sheet's corner, because a small number keeps its decimals on a graphics card. */const X=o.x/n,Y=o.y/n,m=Array.from(M);for(let i=0;i<4;i++)m[12+i]=M[i]*X+M[4+i]*Y+M[12+i];
      g.useProgram(this.p);g.bindBuffer(g.ARRAY_BUFFER,this.b);g.enableVertexAttribArray(this.a);g.vertexAttribPointer(this.a,2,g.FLOAT,false,0,0);g.disable(g.DEPTH_TEST);g.disable(g.STENCIL_TEST);g.disable(g.CULL_FACE);g.enable(g.BLEND);g.blendFunc(g.ZERO,g.ZERO);g.uniformMatrix4fv(this.m,false,new Float32Array(m));
      for(const t of l){const k=2**t.z;g.uniform4f(this.t,t.x/k-X,t.y/k-Y,1/k,1/k);g.drawArrays(g.TRIANGLE_STRIP,0,4)}}}),
  dress(){if(!map||S.theme!=='sat'||map.getLayer('under'))return ntpics.look();const L=map.getLayersOrder(),up=L[Math.max(...Object.keys(C.PHOTOS).concat('sat','nasa').map(k=>L.indexOf(k)))+1];try{map.addLayer(ntpics.layer(),up)}catch(e){return}ntpics.look()},
  start(){if(typeof map==='undefined'||!map||!map.getCanvasContainer)return setTimeout(ntpics.start,100);ntpics.pane=el('<div id="under"><div></div></div>');ntpics.box=ntpics.pane.firstChild;map.getContainer().prepend(ntpics.pane);map.on('style.load',()=>setTimeout(ntpics.dress));map.on('moveend',()=>ntpics.dress());map.on('terrain',()=>ntpics.look());ntpics.dress();if(map.style&&map.style._loaded)ntpics.dress()},
  /* The photo in the middle, for the note about it. */
  at([x,y]){let b=null;if(ntpics.on())for(const[k,t]of ntpics.shown){const n=2**t.z;if(t.ok&&Math.floor((x+180)/360*n)===t.x&&Math.floor(ntpics.Y(y)*n)===t.y&&(!b||t.z>b.z))b={s:k.split('/')[0],z:t.z}}return b}};
if(window.SITE&&SITE.under){ntpics.start();
  {const f=pinfo.of,g=pinfo.top;pinfo.of=s=>ntpics.P[s]||f(s);pinfo.top=async(p,zoom,ids)=>{const u=ntpics.at(p);if(!u)return g(p,zoom,ids);const o=ntpics.P[u.s],want=Math.round(zoom+Math.log2(512/((o.px||256)*photoSize()/256)));return{...u,want,end:u.z===o.z1}}}}
