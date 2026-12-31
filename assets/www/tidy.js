/* Makes satellite and aerial photos look like one picture: edges fade into what lies below, colours lean towards the satellite image, stretched photos are smoothed, and light sharpening can be switched off (S.crisp).
   The pixel work runs in background workers, so the map stays quick to move. Which photos exist, and where, is in Core.PHOTOS. Shares S, C, N, map, tile() and gone with app.js. */
(G=>{'use strict';
/* ---- pixels ---- */
/* Everything in here is also sent to the workers as text, so it may use nothing from outside. */
const make=()=>{
  /* The satellite image is much darker than aerial photos. Lifting its dark parts brings the two together. */
  const TONE=new Uint8ClampedArray(256).map((_,i)=>Math.round(255*(i/255)**.8)),PUNCH=new Uint8ClampedArray(256).map((_,i)=>{const t=i/255;return Math.round(255*(t+.14*(t*t*(3-2*t)-t)))}),SAME=PUNCH.map((_,i)=>i);
  /* Blocks of one flat colour, 8 by 8, are filler: white, and with black set also black. Real photos have some grain. They are made see-through, and with them up to 12 pixels of nearly white beside them: the thin rest of a block, and the noise that JPEG leaves around it. */
  const key=(px,n,black)=>{const d=new Uint32Array(px.buffer,px.byteOffset,n*n);let hit=0;for(let y=0;y<n;y+=8)next:for(let x=0;x<n;x+=8){const v=d[y*n+x],white=(v&0xfdfdfd)===0xfdfdfd;if(!white&&!(black&&(v&0xfcfcfc)===0&&v>>>24))continue;for(let j=y;j<y+8;j++)for(let q=j*n+x,e=q+8;q<e;q++)if(d[q]!==v)continue next;hit++;for(let j=y;j<y+8;j++)d.fill(0,j*n+x,j*n+x+8)}
    if(hit){const pale=v=>v>>>24&&(v&255)>235&&(v>>8&255)>235&&(v>>16&255)>235;let q=[];for(let i=0;i<d.length;i++)if(!d[i]&&((i%n&&pale(d[i-1]))||(i%n<n-1&&pale(d[i+1]))||(i>=n&&pale(d[i-n]))||(i<n*n-n&&pale(d[i+n]))))q.push(i);
      for(let s=0;s<12&&q.length;s++){const r=[];for(const i of q)for(const[o,k]of[[i-1,i%n>0],[i+1,i%n<n-1],[i-n,i>=n],[i+n,i<n*n-n]])if(k&&pale(d[o])){d[o]=0;r.push(o)}q=r}}
    return hit};
  /* What a photo tile covers (256 by 256, null when it is full) and, in 4 by 4 squares, how much there is and the sums of its colours and of the satellite's. */
  const look=(px,sat)=>{const mask=new Uint8Array(65536),sums=new Float32Array(16*7);let full=true;for(let i=0;i<65536;i++){if(px[i*4+3]<128){full=false;continue}mask[i]=1;if(!sat||(i&3)||(i>>8&3))continue;const c=((i>>14)*4+(i>>6&3))*7;sums[c]++;for(let k=0;k<3;k++){sums[c+1+k]+=px[i*4+k];sums[c+4+k]+=TONE[sat[i*4+k]]}}return{mask:full?null:mask,sums:sat?sums:null}};
  /* How strongly each colour is changed, at 9 by 9 points of a tile. `near` holds the sums of the 3 by 3 tiles around, and (at, size) is where the tile lies in the middle one, from 0 to 1. The same spot gets the same answer from every tile, so no new seams appear. */
  const gains=(near,ax,ay,size)=>{const w=new Float32Array(144),v=new Float32Array(864);let any=false;near.forEach((s,t)=>{if(!s)return;for(let c=0;c<16;c++){const o=((t/3|0)*4+(c>>2))*12+t%3*4+(c&3);w[o]=s[c*7];if(w[o])any=true;for(let k=0;k<6;k++)v[o*6+k]=s[c*7+1+k]}});if(!any)return null;
    const g=new Float32Array(432).fill(1);for(let y=2;y<10;y++)for(let x=2;x<10;x++){let n=0;const a=[0,0,0,0,0,0];for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const o=(y+j)*12+x+i,f=(2-Math.abs(i))*(2-Math.abs(j));n+=f*w[o];for(let k=0;k<6;k++)a[k]+=f*v[o*6+k]}if(n>0){/* The satellite images are greener than the ground really is, so photos follow their brightness more than their tint. */const q=k=>a[k]*.3+a[k+1]*.59+a[k+2]*.11,l=(q(3)/n+8)/(q(0)/n+8),L=Math.min(1.7,Math.max(.6,l))**.6;for(let k=0;k<3;k++)g[(y*12+x)*3+k]=L*Math.min(1.4,Math.max(.7,(a[k+3]/n+8)/(a[k]/n+8)/l))**.3}}
    const o=new Float32Array(243);for(let j=0;j<9;j++)for(let i=0;i<9;i++){const X=3.5+(ax+size*i/8)*4,Y=3.5+(ay+size*j/8)*4,x=Math.floor(X),y=Math.floor(Y),fx=X-x,fy=Y-y;for(let k=0;k<3;k++){const q=(a,b)=>g[(b*12+a)*3+k];o[(j*9+i)*3+k]=(q(x,y)*(1-fx)+q(x+1,y)*fx)*(1-fy)+(q(x,y+1)*(1-fx)+q(x+1,y+1)*fx)*fy}}return o};
  /* A 48 by 48 map of what is there (a tile and a quarter of a tile around it, in 32nds) becomes how solid the picture is, from 0 at the edge to 1 a quarter tile in. */
  const fade=m=>{let a=m;for(const r of[4,3]){const b=new Float32Array(2304),c=new Float32Array(2304);for(let y=0;y<48;y++)for(let x=0;x<48;x++){let s=0;for(let i=-r;i<=r;i++)s+=a[y*48+Math.min(47,Math.max(0,x+i))];b[y*48+x]=s/(2*r+1)}for(let y=0;y<48;y++)for(let x=0;x<48;x++){let s=0;for(let i=-r;i<=r;i++)s+=b[Math.min(47,Math.max(0,y+i))*48+x];c[y*48+x]=s/(2*r+1)}a=c}return a};
  const ramp=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  /* A piece of a photo made f times bigger along soft curves instead of squares. src is m wide with a margin of 2. */
  const grow=(src,m,n,f)=>{const T=[];for(let i=0;i<n;i++){const p=(i+.5)/f-.5+2,b=Math.floor(p),o=[];for(let k=-1;k<3;k++){const t=Math.abs(p-b-k);o.push(b+k,t<1?(7*t*t*t-12*t*t+16/3)/6:t<2?(-7/3*t*t*t+12*t*t-20*t+32/3)/6:0)}T.push(o)}
    const h=new Float32Array(n*m*4),out=new Uint8ClampedArray(n*n*4);for(let y=0;y<m;y++)for(let x=0;x<n;x++){const t=T[x],o=(y*n+x)*4;for(let k=0;k<8;k+=2){const q=(y*m+t[k])*4,w=t[k+1];h[o]+=src[q]*w;h[o+1]+=src[q+1]*w;h[o+2]+=src[q+2]*w;h[o+3]+=src[q+3]*w}}
    for(let y=0;y<n;y++){const t=T[y];for(let x=0;x<n*4;x++)out[y*n*4+x]=h[t[0]*n*4+x]*t[1]+h[t[2]*n*4+x]*t[3]+h[t[4]*n*4+x]*t[5]+h[t[6]*n*4+x]*t[7]}return out};
  /* Colours, sharpening and fading, all in one go over a tile n wide. */
  const finish=(px,n,{tone,gain,crisp,solid})=>{const L=new Float32Array(n*n),T=tone?TONE:SAME,step=n/8;
    for(let y=0,p=0;y<n;y++){const fy=(y+.5)/step,j=Math.min(7,fy|0),v=fy-j;for(let x=0;x<n;x++,p+=4){let r=T[px[p]],g=T[px[p+1]],b=T[px[p+2]];if(gain){const fx=(x+.5)/step,i=Math.min(7,fx|0),u=fx-i,o=(j*9+i)*3,q=k=>(gain[o+k]*(1-u)+gain[o+3+k]*u)*(1-v)+(gain[o+27+k]*(1-u)+gain[o+30+k]*u)*v;/* White stays white, so roofs and snow don't glare or turn grey. */const f=(c,w)=>c*w/(1+(w-1)*c/255);r=f(r,q(0));g=f(g,q(1));b=f(b,q(2))}px[p]=r;px[p+1]=g;px[p+2]=b;L[p>>2]=.3*r+.59*g+.11*b}}
    if(crisp)for(let y=0,i=0;y<n;y++){const up=y?-n:0,dn=y<n-1?n:0;for(let x=0;x<n;x++,i++){const l=x?-1:0,r=x<n-1?1:0,e=(L[i]*4-L[i+up]-L[i+dn]-L[i+l]-L[i+r])*.13,d=e>22?22:e<-22?-22:e,p=i*4;px[p]=PUNCH[Math.max(0,Math.min(255,px[p]+d+.5|0))];px[p+1]=PUNCH[Math.max(0,Math.min(255,px[p+1]+d+.5|0))];px[p+2]=PUNCH[Math.max(0,Math.min(255,px[p+2]+d+.5|0))]}}
    if(solid){const s=n/32;for(let y=0,p=3;y<n;y++){const Y=(y+.5)/s+7.5,j=Y|0,v=Y-j;for(let x=0;x<n;x++,p+=4){if(!px[p])continue;const X=(x+.5)/s+7.5,i=X|0,u=X-i,o=j*48+i;px[p]*=(solid[o]*(1-u)+solid[o+1]*u)*(1-v)+(solid[o+48]*(1-u)+solid[o+49]*u)*v}}}return px};
  /* ---- the two jobs ---- */
  const open=async b=>createImageBitmap(new Blob([b])),canvas=n=>new OffscreenCanvas(n,n).getContext('2d',{willReadFrequently:true}),read=(i,n,c)=>{const g=canvas(n);c?g.drawImage(i,c[1]*i.width/c[0],c[2]*i.height/c[0],i.width/c[0],i.height/c[0],0,0,n,n):g.drawImage(i,0,0,n,n);i.close();return g.getImageData(0,0,n,n)};
  const jobs={
    /* crop: [how many times coarser the satellite tile is, then which part of it lies here]. */
    async look({bytes,sat,crop,filler,black}){const i=await open(bytes),n=i.width,o=read(i,n);let d=o.data;if(filler)key(d,n,black);if(n!==256){const a=canvas(n);a.putImageData(o,0,0);const g=canvas(256);g.drawImage(a.canvas,0,0,256,256);d=g.getImageData(0,0,256,256).data}return look(d,sat&&read(await open(sat),256,crop).data)},
    /* near: [dx, dy, bytes] of the photos beside this one, for a piece made bigger. outline: the source's border in 256ths of the tile. */
    async paint({bytes,near,by,at,filler,black,here,outline,inner,tone,gain,crisp}){const i=await open(bytes),n=i.width;let o=read(i,n);if(filler)key(o.data,n,black);
      if(by){const s=n>>by,m=s+4,g=canvas(m),a=canvas(n);a.putImageData(o,0,0);const x=2-at[0]*s,y=2-at[1]*s;for(const r of[2,1])for(const dx of[-r,0,r])for(const dy of[-r,0,r])if(dx||dy)g.drawImage(a.canvas,x+dx,y+dy);
        for(const[dx,dy,b]of near){const c=canvas(n);c.putImageData(read(await open(b),n),0,0);g.clearRect(x+dx*n,y+dy*n,n,n);g.drawImage(c.canvas,x+dx*n,y+dy*n)}g.clearRect(x,y,n,n);g.drawImage(a.canvas,x,y);o=new ImageData(grow(g.getImageData(0,0,m,m).data,m,n,1<<by),n,n)}
      let solid=here&&fade(here).map(v=>ramp(2*v-1));
      if(outline){const g=canvas(48);g.setTransform(1/8,0,0,1/8,8,8);g.beginPath();for(const r of outline){r.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.closePath()}g.fill('evenodd');const d=g.getImageData(0,0,48,48).data,m=new Float32Array(2304);let all=true;for(let i=0;i<2304;i++){m[i]=d[i*4+3]/255;if(m[i]<1)all=false}if(!all){const f=fade(m);solid=solid||new Float32Array(2304).fill(1);for(let i=0;i<2304;i++)solid[i]*=ramp(inner?2*f[i]-1:2*f[i])}}
      finish(o.data,n,{tone,gain,crisp,solid});return createImageBitmap(o)}};
  return{key,look,gains,fade,ramp,grow,finish,jobs,TONE}};
const P=make();if(typeof module!=='undefined'){module.exports=P;return}

/* ---- workers ---- */
const crew=[];let jid=0;const inline=(job,a)=>P.jobs[job](a);
const hire=()=>{try{const u=URL.createObjectURL(new Blob([`const P=(${make})();onmessage=async e=>{const{id,job,a}=e.data;try{const r=await P.jobs[job](a);postMessage({id,r},r instanceof ImageBitmap?[r]:[])}catch(x){postMessage({id,x:String(x)})}}`],{type:'text/javascript'}));
  for(let i=0;i<Math.max(1,Math.min(3,(navigator.hardwareConcurrency||2)-1));i++){const w=new Worker(u),q=new Map;w.onmessage=e=>{const{id,r,x}=e.data,j=q.get(id);q.delete(id);if(j)x?j.no(Error(x)):j.ok(r)};
    /* A browser that won't run them gets the work done on the page itself. */w.onerror=()=>{crew.splice(crew.indexOf(c),1);for(const j of q.values())inline(j.job,j.a).then(j.ok,j.no);q.clear()};const c={w,q};crew.push(c)}}catch(e){}};
const run=(job,a)=>{if(!run.on){run.on=true;hire()}const c=crew.reduce((m,c)=>!m||c.q.size<m.q.size?c:m,null);if(!c)return inline(job,a);return new Promise((ok,no)=>{const id=++jid;c.q.set(id,{ok,no,job,a});c.w.postMessage({id,job,a})})};

/* ---- pictures as they came, kept for a while because neighbours need them too ---- */
const raws=new Map,trim=(m,n)=>{while(m.size>n)m.delete(m.keys().next().value)};
const raw=(k,signal)=>{let e=raws.get(k);if(e){raws.delete(k);raws.set(k,e)}else{const ac=new AbortController;e={ac,n:0,p:tile({url:'bl://'+k},ac).then(r=>{e.done=true;return r.data})};raws.set(k,e);e.p.catch(()=>{if(raws.get(k)===e)raws.delete(k)});trim(raws,120)}
  e.n++;if(!signal||e.done)return e.p;return new Promise((ok,no)=>{const off=()=>{no(new DOMException('Not needed','AbortError'));if(!--e.n&&!e.done){raws.delete(k);e.ac.abort()}};if(signal.aborted)return off();signal.addEventListener('abort',off,{once:true});e.p.then(ok,no).finally(()=>signal.removeEventListener('abort',off))})};
/* What is known about a tile: {gone} when there is none, {mask, sums}, or null when it can't be told. A failure is remembered for a minute. */
const looks=new Map;
const look=(s,z,x,y)=>{const k=`${s}/${z}/${x}/${y}`;let e=looks.get(k);if(e&&(!e.end||e.end>Date.now()))return e.p;e={t:Date.now()};looks.set(k,e);trim(looks,240);const p=C.PHOTOS[s],u=Math.max(0,z-SAT);
  e.p=(async()=>{if(!inBox(p.b,z,x,y))return{gone:true};const o=p.cut&&C.cutTile(p.cut,z,x,y);if(o&&!o.by)return null;try{const[bytes,sat]=await Promise.all([raw(k),z===p.z0?raw(`sat/${z-u}/${x>>u}/${y>>u}`).catch(()=>null):null]);if(!sat&&z===p.z0)e.end=Date.now()+6e4;return await run('look',{bytes,sat,crop:u?[2**u,x%2**u,y%2**u]:null,filler:p.key===1||p.key&&(!o||o.near),black:p.black})}catch(x){e.end=Date.now()+6e4;return gone.has(k)||!N.online()?{gone:true}:null}})();e.p.then(()=>e.t=0);return e.p};
/* How long the slowest of these has kept us waiting, so that a whole screen of photos waits for its surroundings only once. */
const waited=()=>{let t=0;const n=Date.now();for(const e of looks.values())if(e.t)t=Math.max(t,n-e.t);return t};
const inBox=(b,z,x,y)=>{const n=2**z,lat=v=>Math.atan(Math.sinh(Math.PI*(1-2*v/n)))*180/Math.PI;return(x+1)/n*360-180>b[0]&&x/n*360-180<b[2]&&lat(y)>b[1]&&lat(y+1)<b[3]};

/* ---- one tile ---- */
const SAT=14,MORE=2,WAIT=1200,owed=new Map;let owedT=0;
/* A tile drawn before its surroundings were known is drawn again once they are. MapLibre skips the ones it isn't showing, so those wait for the map to move. */
const redo=()=>{clearTimeout(owedT);owedT=setTimeout(()=>{owedT=0;const by={};let more=false;for(const[k,e]of owed){const[s,z,x,y]=k.split('/');if(e.n++<4)more=true;(by[s]=by[s]||[]).push({z:+z,x:+x,y:+y})}for(const s in by)try{if(map.getSource(s))map.refreshTiles(s,by[s])}catch(x){}if(more)redo()},700)};
const owe=k=>{owed.set(k,{n:0});trim(owed,400);redo()};
/* What is there in and around a tile, or null when all of it is. Read from a photo up to three zooms coarser, so one picture answers for 64. */
const around=(s,z,x,y)=>{const p=C.PHOTOS[s],m=Math.max(p.z0,Math.min(p.z1,z-3)),k=z-m,f=2**k,c=8/f,ox=x%f*256/f-8*c,oy=y%f*256/f-8*c,X=x>>k,Y=y>>k,span=48*c,at=[];
  for(let j=Math.floor(oy/256);j<=Math.floor((oy+span-1)/256);j++)for(let i=Math.floor(ox/256);i<=Math.floor((ox+span-1)/256);i++)at.push([i,j,look(s,m,X+i,Y+j)]);
  return{all:at.map(a=>a[2]),get:l=>{const here=new Float32Array(2304).fill(1);let full=true;at.forEach(([i,j],q)=>{const v=l[q];if(!v||!v.gone&&!v.mask||v.gone&&!i&&!j)return;for(let b=0;b<48;b++)for(let a=0;a<48;a++){const x0=ox+a*c-i*256,y0=oy+b*c-j*256;if(x0<0||y0<0||x0>=256||y0>=256)continue;let n=0;if(!v.gone)for(let yy=0;yy<c;yy++)for(let xx=0;xx<c;xx++)n+=v.mask[(y0+yy)*256+x0+xx];if(n<c*c){here[b*48+a]=n/(c*c);full=false}}});return full?null:here}}};
const photo=async(p,ac)=>{const[s,...t]=p.url.split('://')[1].split('/'),[z,x,y]=t.map(Number),sat=s==='sat',q=sat?{z0:0,z1:SAT}:C.PHOTOS[s],o=q.cut&&C.cutTile(q.cut,z,x,y);if(o&&!o.by)return{data:await blank()};
  const by=Math.max(0,z-q.z1),nz=z-by,nx=x>>by,ny=y>>by,f=2**by,own=raw(`${s}/${nz}/${nx}/${ny}`,ac.signal),near=[];
  if(by){const X=x%f,Y=y%f,n=2**nz;for(const i of[X?0:-1,X===f-1?1:0])for(const j of[Y?0:-1,Y===f-1?1:0])if((i||j)&&ny+j>=0&&ny+j<n&&!near.some(e=>e[0]===i&&e[1]===j)&&(sat||inBox(q.b,nz,nx+i,ny+j)))near.push([i,j,raw(`${s}/${nz}/${(nx+i+n)%n}/${ny+j}`).catch(()=>null)])}
  const k=z-q.z0,e=sat?null:around(s,z,x,y),cols=[];if(!sat)for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)cols.push(look(s,q.z0,(x>>k)+i,(y>>k)+j));
  const bytes=await own,wait=[near.map(e=>e[2]),e?e.all:[],cols].map(l=>Promise.all(l)),all=Promise.all(wait);
  let r=await(G.tidy.patient?all:Promise.race([all,new Promise(ok=>setTimeout(ok,Math.max(0,WAIT-waited())))]));const part=!r;if(part)r=[near.map(()=>null),e?e.all.map(()=>null):[],[]]
  if(ac.signal.aborted)throw new DOMException('Not needed','AbortError');
  try{const data=await run('paint',{bytes,by,at:[x%f,y%f],near:near.map((e,i)=>[e[0],e[1],r[0][i]]).filter(e=>e[2]),filler:q.key===1||!!q.key&&(!o||o.near),black:q.black,here:e&&e.get(r[1]),outline:o&&o.edge?o.p:null,inner:q.inner,tone:sat,gain:r[2].length?P.gains(r[2].map(v=>v&&v.sums),x%2**k/2**k,y%2**k/2**k,1/2**k):null,crisp:!!S.crisp});return part?{data,all}:{data}}
  catch(x){if(by)throw Object.assign(Error('Not drawn'),{status:404});return{data:bytes}}};

/* ---- how much detail to ask for ---- */
/* Screens with more dots get finer photos: 128 is a tile drawn at half its size. Mobile data, a weak signal and the data saver stay at the usual 256. */
const thrifty=()=>{if(typeof saver!=='undefined')return saver.on()||saver.metered();if(N.metered&&N.metered())return true;const c=navigator.connection;return!!c&&(c.saveData||c.type==='cellular'||/2g|3g/.test(c.effectiveType||''))};
const size=()=>thrifty()?256:Math.round(256/Math.min(2,Math.max(1,map?map.getPixelRatio():devicePixelRatio||1)));
let last=0;const recheck=()=>{const n=size();if(last&&n!==last&&S.theme==='sat'&&N.online())restyle()};
/* Only a photo whose latest try was drawn may be drawn again: MapLibre takes a refreshed one for a picture it has, and fails when there is none. */
const tries=new Map,shown=async(p,ac)=>{const k=p.url.split('://')[1],me={};owed.delete(k);tries.delete(k);tries.set(k,me);trim(tries,600);
  try{const{data,all}=await photo(p,ac);if(all)all.then(()=>{if(tries.get(k)===me)owe(k)},()=>{});return{data}}catch(e){if(tries.get(k)===me)tries.delete(k);throw e}};
/* patient: set while a map is drawn for paper, where nothing can be corrected later. */
G.tidy={patient:false,photo:shown,redo:()=>owed.size&&redo(),waiting:()=>owed.size,raw,look,size:()=>last=size(),recheck,MORE,SAT,crew,pixels:P};
if(navigator.connection)navigator.connection.addEventListener('change',()=>{clearTimeout(recheck.t);recheck.t=setTimeout(recheck,5e3)});
})(typeof window!=='undefined'?window:globalThis);
