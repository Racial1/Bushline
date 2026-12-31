'use strict';
/* Steepness and slope direction, worked out on the phone. Close in it uses sharp heights where there are any: "hca", Canada's lidar, and "hus", the US 3DEP service (both made by Dem.java).
   Everywhere else, and until those arrive, it uses the same terrain tiles as the hills. Steep is plain maths, so it runs under node for tests. `steep` is the map layer. */
const Steep=(()=>{
  const BANDS=[[12,'#f5d63c','12° yellow'],[20,'#f08214','20° orange'],[30,'#d62828','30° red'],[40,'#7a28a0','40° purple']];
  /* The way a slope faces, which is the way water would run off it. */
  const FACE=[['north','#3b6fd4'],['northeast','#2fb4d8'],['east','#2fae6b'],['southeast','#a3c738'],['south','#f4c62e'],['southwest','#f0872b'],['west','#d8403f'],['northwest','#9a4fc0']];
  const FLAT=5; // gentler than this, the direction is mostly noise
  const pixel=(z,y)=>156543.034*Math.cos(Math.atan(Math.sinh(Math.PI*(1-2*(y+.5)/2**z))))/2**z; // metres
  /* How fast the ground rises to the east (p) and to the south (q), for 256 by 256 pixels. `n` is the side of the height picture and `g` how many extra pixels it has on each edge. A height next to an unknown one is unknown. */
  const grad=(d,n,g,m,zero)=>{const p=new Float32Array(65536),q=new Float32Array(65536),h=(i,j)=>{const k=(j*n+i)*4;return zero&&!d[k]&&!d[k+1]&&!d[k+2]?NaN:d[k]*256+d[k+1]+d[k+2]/256},last=n-1;let any=0;
    for(let j=0;j<256;j++)for(let i=0;i<256;i++){const x=i+g,y=j+g,a=Math.max(0,x-1),b=Math.min(last,x+1),e=Math.max(0,y-1),f=Math.min(last,y+1),k=j*256+i;p[k]=(h(b,y)-h(a,y))/((b-a)*m);q[k]=(h(x,f)-h(x,e))/((f-e)*m);if(p[k]===p[k]&&q[k]===q[k])any=1;else p[k]=q[k]=NaN}
    return any?{p,q}:null};
  /* The part of a coarser tile, `k` zooms up, that one tile covers. Blended between its pixels, so a hillside doesn't turn into squares. */
  const zoomed=(s,k,x,y)=>{if(!k)return s;const n=2**k,ox=(x%n)*256/n-.5,oy=(y%n)*256/n-.5,o={p:new Float32Array(65536),q:new Float32Array(65536)},c=v=>v<0?0:v>255?255:v;
    for(let j=0;j<256;j++){const v=oy+(j+.5)/n,J=Math.floor(v),fy=v-J,a=c(J)*256,b=c(J+1)*256;for(let i=0;i<256;i++){const u=ox+(i+.5)/n,I=Math.floor(u),fx=u-I,l=c(I),r=c(I+1);for(const w of['p','q']){const t=s[w];o[w][j*256+i]=(t[a+l]*(1-fx)+t[a+r]*fx)*(1-fy)+(t[b+l]*(1-fx)+t[b+r]*fx)*fy}}}
    return o};
  const deg=(p,q)=>Math.atan(Math.hypot(p,q))*180/Math.PI;
  /* 0 north, 1 northeast ... 7 northwest, or -1 where it is too flat to say. */
  const face=(p,q)=>!(deg(p,q)>=FLAT)?-1:Math.round(((Math.atan2(-p,q)*180/Math.PI+360)%360)/45)%8;
  const rgb=c=>[1,3,5].map(i=>parseInt(c.substr(i,2),16)),B=BANDS.map(b=>[b[0],...rgb(b[1])]).reverse(),W=FACE.map(f=>rgb(f[1]));
  const paint=(s,by,o)=>{for(let k=0;k<65536;k++){const p=s.p[k],q=s.q[k];let c;if(by==='dir'){const f=face(p,q);if(f<0)continue;c=W[f];o[k*4]=c[0];o[k*4+1]=c[1];o[k*4+2]=c[2]}else{const d=deg(p,q);c=B.find(b=>d>=b[0]);if(!c)continue;o[k*4]=c[1];o[k*4+1]=c[2];o[k*4+2]=c[3]}o[k*4+3]=255}};
  /* Where each sharp source is worth asking. Rough on purpose: the source itself says when it has nothing. */
  const AREA={hca:[[-141.1,41.6,-52,84]],hus:[[-125,24,-66.8,49.5],[-180,51,-129.9,71.6],[-161,18.5,-154,22.6],[-67.5,17.6,-64.5,18.6]]};
  const covers=(s,b)=>AREA[s].some(a=>b[2]>a[0]&&b[0]<a[2]&&b[3]>a[1]&&b[1]<a[3]);
  return{BANDS,FACE,FLAT,pixel,grad,zoomed,deg,face,paint,covers}})();
if(typeof module!=='undefined')module.exports=Steep;

const steep={LO:9,HI:15,SHARP:13,WAIT:2500,got:new Map,bad:new Map,mem:new Map,q:[],busy:0,us:0,
  box:(z,x,y)=>{const n=2**z,la=v=>Math.atan(Math.sinh(Math.PI*(1-2*v/n)))*180/Math.PI;return[x/n*360-180,la(y+1),(x+1)/n*360-180,la(y)]},
  /* Is this tile still on the screen? The US service can be slow, so tiles that have been scrolled past are not asked for. */
  seen(z,x,y){const b=map.getBounds(),t=steep.box(z,x,y);return z-steep.z()<2&&steep.z()-z<3&&t[2]>b.getWest()&&t[0]<b.getEast()&&t[3]>b.getSouth()&&t[1]<b.getNorth()},
  z:()=>Math.max(steep.LO,Math.min(steep.HI,Math.round(map.getZoom()+1))),
  /* Sharp slopes of one tile from one source, or null. At most four at a time, newest first, and one of the four is kept free for Canada's files, because the US service can hang. "Nothing here" is remembered, and a failure for a minute, so that a service in trouble isn't asked over and over. */
  sharp(s,z,x,y){const k=[s,z,x,y].join('/');let r=steep.got.get(k);if(r)return r;if(Date.now()-steep.bad.get(k)<6e4)return Promise.resolve(null);r=new Promise(ok=>steep.q.push({k,s,z,x,y,ok}));steep.got.set(k,r);
    r.then(v=>{r.done=1;if(!v&&steep.got.get(k)===r&&steep.bad.get(k)!==Infinity)steep.got.delete(k);for(const[i,o]of steep.got){if(steep.got.size<=48)break;if(o.done)steep.got.delete(i)}});steep.next();return r},
  next(){while(steep.busy<4&&steep.q.length){const i=steep.us<3?steep.q.length-1:steep.q.map(t=>t.s).lastIndexOf('hca');if(i<0)return;const t=steep.q.splice(i,1)[0],us=t.s==='hus';if(!steep.seen(t.z,t.x,t.y)){steep.missed=1;t.ok(null);continue}steep.busy++;steep.us+=us;const on=N.online();steep.read(t).catch(()=>null).then(v=>{if(steep.bad.size>3000)steep.bad.clear();if(!v&&on)steep.bad.set(t.k,v===0?Infinity:Date.now());steep.busy--;steep.us-=us;t.ok(v||null);steep.next()})}},
  /* A saved area may hold only the coarser sharp tiles. With no signal those are better than the old hills. */
  async near(s,z,x,y){for(let u=z;u>=steep.SHARP;u--){const k=z-u,v=await steep.sharp(s,u,x>>k,y>>k);if(v)return Steep.zoomed(v,k,x,y);if(N.online())break}return null},
  async read({k,z,y}){const r=await fetch('/tile/'+k);if(!r.ok)return r.status===404?0:null;const i=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),n=i.width,g=new OffscreenCanvas(n,n).getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);i.close();return Steep.grad(g.getImageData(0,0,n,n).data,n,(n-256)/2,Steep.pixel(z,y),true)},
  /* From the hills. One zoom coarser at most: further up, a 50 degree face reads as 30. */
  async rough(z,x,y,lo=Math.min(z,12)-1){for(let u=Math.min(z,12);u>=lo;u--){const k=z-u,X=x>>k,Y=y>>k,d=await elev.tile(u,X,Y);if(d)return Object.assign({...Steep.zoomed(Steep.grad(d,256,0,Steep.pixel(u,Y)),k,x,y)},{low:u<Math.min(z,12)})}return null},
  /* Slopes of one tile: {p,q}, in `sharp` how much of it came from sharp heights, and `low` if the hills behind it were coarser than they should be. The US is only asked for what Canada left open. When sharp heights are slow, the tile is shown with what is there and drawn again once more has come. */
  async tile(z,x,y){const key=z+'/'+x+'/'+y,old=steep.mem.get(key);if(old)return old;const L=z<steep.SHARP||window.SITE?[]:['hca','hus'].filter(s=>Steep.covers(s,steep.box(z,x,y))),got=[],low=steep.rough(z,x,y);let used=0,end=0,miss=0;
    const all=(async()=>{for(const s of L){const v=await steep.near(s,z,x,y);if(v){got.push(v);if(v.p.every((a,i)=>a===a||got[0].p[i]===got[0].p[i]))break}else miss|=steep.bad.get([s,z,x,y].join('/'))!==Infinity}end=1})();
    if(L.length)await Promise.race([all,sleep(steep.WAIT)]);const r=await low,best=got.slice();used=best.length;if(!end)all.then(()=>{if(got.length>used)steep.redo()});
    if(!used&&!r)return null;const o={p:new Float32Array(65536),q:new Float32Array(65536),sharp:0,low:!!(r&&r.low)};
    for(let i=0;i<65536;i++){const s=best.find(b=>b.p[i]===b.p[i]);if(s)o.sharp++;const t=s||r;o.p[i]=t?t.p[i]:NaN;o.q[i]=t?t.q[i]:NaN}
    if(end&&!miss&&r&&!r.low){steep.mem.set(key,o);while(steep.mem.size>16)steep.mem.delete(steep.mem.keys().next().value)}return o},
  /* Tiles that were scrolled past before their turn get another go when the map comes to rest on them. */
  moved(){if(S.slope&&steep.missed){steep.missed=0;steep.redo()}},
  redo(){clearTimeout(steep.rt);steep.rt=setTimeout(()=>{const s=S.slope&&map.getSource('slope');if(s)s.setTiles(s.tiles);steep.here()},900)},
  /* Slope at a place, always from hills at their finest or better, or null. It uses the tile on the screen when the layer is on. */
  async at(p){const z=S.slope?Math.max(12,steep.z()):12,n=2**z,X=(p[0]+180)/360*n,Y=(1-Math.asinh(Math.tan(p[1]*Math.PI/180))/Math.PI)/2*n,x=Math.floor(X),y=Math.floor(Y),t=S.slope?await steep.tile(z,x,y):await steep.rough(z,x,y,12);if(!t||t.low&&!t.sharp)return null;const k=Math.floor(Y%1*256)*256+Math.floor(X%1*256),d=Steep.deg(t.p[k],t.q[k]);return isNaN(d)?null:{deg:Math.round(d),face:Steep.face(t.p[k],t.q[k])}},
  say:s=>s.face<0?(s.deg<3?'about flat':`about ${s.deg}°`):`about ${s.deg}°, facing ${Steep.FACE[s.face][0]}`,
  async here(){const e=$('#slh');if(!e||!S.slope)return;const s=await steep.at(map.getCenter().toArray());if(e.isConnected)e.textContent='Middle of the map: '+(s?steep.say(s):'no hills loaded')},
  key:()=>S.slopeBy==='dir'?Steep.FACE.map(([n,c])=>`<span><i style="background:${c}"></i>${n[0].toUpperCase()+n.slice(1)}</span>`).join(''):Steep.BANDS.map(([d,c])=>`<span><i style="background:${c}"></i>${d}° and up</span>`).join(''),
  /* The rows under the switch in Map layers. */
  html:()=>`<div id="slk" ${S.slope?'':'hidden'}>${seg('slopeBy',[['deg','How steep'],['dir','Which way it faces']],S.slopeBy)}<div class="key" style="padding:10px 0"><span id="sll" style="display:contents">${steep.key()}</span><b id="slh" style="width:100%"></b></div></div>`,
  /* The website has only the hills: the sharp heights are unpacked by the Android side. */
  note:()=>window.SITE?'Worked out from heights about '+(imp()?'200 ft':'60 m')+' apart, so short steep bits are missed. Zoomed out, slopes read gentler than they are. Not an avalanche forecast.':'Worked out from heights, so short ledges are missed. Close in, it uses lidar where Canada has it, for slopes about '+(imp()?'30 ft':'10 m')+' long, and USGS heights in the US, '+(imp()?'30 to 100 ft':'10 to 30 m')+'. Elsewhere about '+(imp()?'200 ft':'60 m')+'. Zoomed out, slopes read gentler than they are. Not an avalanche forecast.',
  sync(){const k=$('#slk');if(!k)return;k.hidden=!S.slope;$('#sll').innerHTML=steep.key();steep.here()}};
