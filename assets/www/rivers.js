/* Lines to write river and creek names along. The base map's own are broken up at every culvert and follow each small bend, so letters along them pile up or the name is left out. This joins the pieces of each named river in a map tile, evens out the bends and adds the result to the tile as a layer of its own, "river_name". The rivers themselves are drawn from the untouched lines. */
(function(G){'use strict';
const FINE=4,WIDE=3;/* Points are taken four times as close as needed, so that no bend is missed. Each one kept is the average over 3 steps on either side. */
/* Just enough of the protobuf format for a vector tile: numbers, and fields with their bytes. */
const num=(b,o)=>{let r=0,m=1,c;do{c=b[o.i++];r+=(c&127)*m;m*=128}while(c>127);return r};
const each=(b,f)=>{const o={i:0};while(o.i<b.length){const k=num(b,o),t=k&7;if(t===2){const n=num(b,o);if(o.i+n>b.length)throw Error('cut short');f(k>>3,b.subarray(o.i,o.i+=n))}else if(t===0)f(k>>3,num(b,o));else if(t===1)o.i+=8;else if(t===5)o.i+=4;else throw Error('not a tile')}};
const nums=b=>{const o={i:0},r=[];while(o.i<b.length)r.push(num(b,o));return r};
const put=(o,v)=>{while(v>127){o.push(v%128+128);v=Math.floor(v/128)}o.push(v)},field=(o,k,b)=>{put(o,k*8+2);put(o,b.length);for(const x of b)o.push(x)};
const text=b=>new TextDecoder().decode(b),zig=v=>v<0?-v*2-1:v*2;
const lines=g=>{const r=[];let x=0,y=0,l;for(let i=0;i<g.length;){const c=g[i]&7;let n=g[i++]>>3;if(c===7)continue;for(;n--;i+=2){x+=g[i]%2?-(g[i]+1)/2:g[i]/2;y+=g[i+1]%2?-(g[i+1]+1)/2:g[i+1]/2;if(c===1)r.push(l=[[x,y]]);else l.push([x,y])}}return r.filter(l=>l.length>1)};
/* Pieces run downstream, so one goes on where another ends. */
const join=ls=>{const at=p=>p.join(),next=new Map(ls.map(l=>[at(l[0]),l])),ends=new Set(ls.map(l=>at(l[l.length-1]))),used=new Set,out=[];
  for(const l of[...ls.filter(l=>!ends.has(at(l[0]))),...ls]){if(used.has(l))continue;const r=[];for(let p=l;p&&!used.has(p);p=next.get(at(p[p.length-1]))){used.add(p);r.push(...r.length?p.slice(1):p)}out.push(r)}return out};
const smooth=(l,d)=>{const at=[0];for(let i=1;i<l.length;i++)at.push(at[i-1]+Math.hypot(l[i][0]-l[i-1][0],l[i][1]-l[i-1][1]));const len=at[at.length-1],m=Math.max(1,Math.round(len/d)),n=m*FINE,p=[];
  for(let i=0,j=1;i<=n;i++){const s=len*i/n;while(j<l.length-1&&at[j]<s)j++;const f=(s-at[j-1])/(at[j]-at[j-1]||1);p.push([0,1].map(k=>l[j-1][k]+(l[j][k]-l[j-1][k])*f))}
  return Array.from({length:m+1},(_,j)=>{const i=j*FINE,w=Math.min(WIDE*FINE,i,n-i);let x=0,y=0;for(let k=-w;k<=w;k++){x+=p[i+k][0];y+=p[i+k][1]}return[Math.round(x/(2*w+1)),Math.round(y/(2*w+1))]})};
const draw=ls=>{const g=[];let x=0,y=0;const to=p=>{put(g,zig(p[0]-x));put(g,zig(p[1]-y));[x,y]=p};for(const l of ls){put(g,9);to(l[0]);put(g,(l.length-1)*8+2);l.slice(1).forEach(to)}return g};
/* Zoom 14 is the last one with tiles of its own. Closer in, those are enlarged, so they stay nearer to the river. */
const layer=(b,z)=>{const fs=[],keys=[],head=[];let size=4096,name=-1;
  each(b,(k,v)=>{if(k===2)fs.push(v);else if(k===3){if(text(v)==='name')name=keys.length;keys.push(v)}else if(k===4)head.push(v);else if(k===5)size=v});if(name<0)return null;
  const by=new Map;for(const f of fs){let tags,geo,type;each(f,(k,v)=>{if(k===2)tags=v;else if(k===3)type=v;else if(k===4)geo=v});if(type!==2||!tags||!geo)continue;const t=nums(tags);for(let i=0;i<t.length;i+=2)if(t[i]===name){const e=by.get(t[i+1])||{tags,ls:[]};by.set(t[i+1],e);e.ls.push(...lines(nums(geo)));break}}
  if(!by.size)return null;const o=[120,2];field(o,1,new TextEncoder().encode('river_name'));
  for(const{tags,ls}of by.values()){const f=[];field(f,2,tags);f.push(24,2);field(f,4,draw(join(ls).map(l=>smooth(l,size/(z<14?64:96)))));field(o,2,f)}
  for(const k of keys)field(o,3,k);for(const v of head)field(o,4,v);put(o,40);put(o,size);return o};
/* Takes and gives back the bytes of a tile. One that can't be read goes on as it is. */
const add=(buf,z)=>{try{const b=new Uint8Array(buf);let w=null;each(b,(k,v)=>{if(k===3&&!w)each(v,(j,n)=>{if(j===1&&text(n)==='waterway')w=v})});const l=w&&layer(w,z);if(!l)return buf;const t=[];field(t,3,l);const r=new Uint8Array(b.length+t.length);r.set(b);r.set(t,b.length);return r.buffer}catch(e){return buf}};
G.rivers={add,join,smooth};if(typeof module!=='undefined')module.exports=G.rivers;
})(typeof window!=='undefined'?window:globalThis);
