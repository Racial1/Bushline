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

const steep={LO:9,HI:15,SHARP:13,WAIT:2500,got:new Map,mem:new Map,q:[],busy:0,
  box:(z,x,y)=>{const n=2**z,la=v=>Math.atan(Math.sinh(Math.PI*(1-2*v/n)))*180/Math.PI;return[x/n*360-180,la(y+1),(x+1)/n*360-180,la(y)]},
  /* Is this tile still on the screen? The US service can be slow, so tiles that have been scrolled past are not asked for. */
  seen(z,x,y){const b=map.getBounds(),t=steep.box(z,x,y);return Math.abs(steep.z()-z)<2&&t[2]>b.getWest()&&t[0]<b.getEast()&&t[3]>b.getSouth()&&t[1]<b.getNorth()},
  z:()=>Math.max(steep.LO,Math.min(steep.HI,Math.round(map.getZoom()+1))),
  /* Sharp slopes of one tile from one source, or null. At most four at a time, newest first. */
  sharp(s,z,x,y){const k=[s,z,x,y].join('/');let r=steep.got.get(k);if(r)return r;r=new Promise(ok=>steep.q.push({k,s,z,x,y,ok}));steep.got.set(k,r);while(steep.got.size>36)steep.got.delete(steep.got.keys().next().value);r.then(v=>{if(!v&&steep.got.get(k)===r)steep.got.delete(k)});steep.next();return r},
  next(){while(steep.busy<4&&steep.q.length){const t=steep.q.pop();if(!steep.seen(t.z,t.x,t.y)){t.ok(null);continue}steep.busy++;steep.read(t).catch(()=>null).then(v=>{steep.busy--;t.ok(v);steep.next()})}},
  async read({k,z,y}){const r=await fetch('/tile/'+k);if(!r.ok)return null;const i=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),n=i.width,g=new OffscreenCanvas(n,n).getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);i.close();return Steep.grad(g.getImageData(0,0,n,n).data,n,(n-256)/2,Steep.pixel(z,y),true)},
  async rough(z,x,y){for(let u=Math.min(z,12);u>=8;u--){const k=z-u,X=x>>k,Y=y>>k,d=await elev.tile(u,X,Y);if(d)return Steep.zoomed(Steep.grad(d,256,0,Steep.pixel(u,Y)),k,x,y)}return null},
  /* Slopes of one tile: {p,q} and in `sharp` how much of it came from sharp heights. When those are slow the rough ones are shown first, and the layer is drawn again once they are in. */
  async tile(z,x,y){const key=z+'/'+x+'/'+y,old=steep.mem.get(key);if(old)return old;const L=z<steep.SHARP?[]:['hca','hus'].filter(s=>Steep.covers(s,steep.box(z,x,y))),all=Promise.all(L.map(s=>steep.sharp(s,z,x,y))),low=steep.rough(z,x,y);
    const f=L.length?await Promise.race([all,sleep(steep.WAIT).then(()=>0)]):[];if(f===0)all.then(v=>{if(v.some(Boolean))steep.redo()});
    const best=(f||[]).filter(Boolean),r=await low;if(!best.length&&!r)return null;const o={p:new Float32Array(65536),q:new Float32Array(65536),sharp:0};
    for(let i=0;i<65536;i++){const s=best.find(b=>b.p[i]===b.p[i]);if(s)o.sharp++;const t=s||r;o.p[i]=t?t.p[i]:NaN;o.q[i]=t?t.q[i]:NaN}
    if(f!==0&&best.length===L.length){steep.mem.set(key,o);while(steep.mem.size>16)steep.mem.delete(steep.mem.keys().next().value)}return o},
  redo(){clearTimeout(steep.rt);steep.rt=setTimeout(()=>{const s=S.slope&&map.getSource('slope');if(s)s.setTiles(s.tiles);steep.here()},900)},
  /* Slope at a place, from the tile on the screen when the layer is on, otherwise from the hills on the phone. */
  async at(p){const z=S.slope?steep.z():12,n=2**z,X=(p[0]+180)/360*n,Y=(1-Math.asinh(Math.tan(p[1]*Math.PI/180))/Math.PI)/2*n,x=Math.floor(X),y=Math.floor(Y),t=S.slope?await steep.tile(z,x,y):await steep.rough(z,x,y);if(!t)return null;const k=Math.floor(Y%1*256)*256+Math.floor(X%1*256),d=Steep.deg(t.p[k],t.q[k]);return isNaN(d)?null:{deg:Math.round(d),face:Steep.face(t.p[k],t.q[k])}},
  say:s=>s.face<0?(s.deg<3?'about flat':`about ${s.deg}°`):`about ${s.deg}°, facing ${Steep.FACE[s.face][0]}`,
  async here(){const e=$('#slh');if(!e||!S.slope)return;const s=await steep.at(map.getCenter().toArray());if(e.isConnected)e.textContent='Middle of the map: '+(s?steep.say(s):'no hills loaded')},
  key:()=>S.slopeBy==='dir'?Steep.FACE.map(([n,c])=>`<span><i style="background:${c}"></i>${n[0].toUpperCase()+n.slice(1)}</span>`).join(''):Steep.BANDS.map(([d,c])=>`<span><i style="background:${c}"></i>${d}° and up</span>`).join(''),
  /* The rows under the switch in Map layers. */
  html:()=>`<div id="slk" ${S.slope?'':'hidden'}>${seg('slopeBy',[['deg','How steep'],['dir','Which way it faces']],S.slopeBy)}<div class="key" style="padding:10px 0"><span id="sll" style="display:contents">${steep.key()}</span><b id="slh" style="width:100%"></b></div></div>`,
  note:()=>'Worked out from heights, so short ledges are missed. Zoomed in, it uses lidar where Canada has it and USGS heights in the US, about '+(imp()?'15 to 50 ft':'5 to 15 m')+' detail. Elsewhere about '+(imp()?'200 ft':'60 m')+'. Not an avalanche forecast.',
  sync(){const k=$('#slk');if(!k)return;k.hidden=!S.slope;$('#sll').innerHTML=steep.key();steep.here()}};
