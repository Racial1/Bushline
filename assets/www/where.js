/* The line by the search box that says what is in the middle of the map: "Ajax, Ontario, Canada". It follows the map as it moves.
   Everything is worked out on the phone or in the browser from the outlines in bounds/, which packer/bounds.py makes and describes. Nothing about where the map is gets sent anywhere.
   Shares map, aim and the small helpers with app.js. */
const where={w:null,files:new Map,
  /* From these zooms on, the province or state is named, and then the town. Further out the middle of the screen says little about either. */
  PROV:4.5,TOWN:8.5,
  /* How near an outline counts as on it, in degrees: outlines are simplified, and a shore or a border river belongs to a place too. */
  NEAR:.03,
  ABC:new Map([...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'].map((c,i)=>[c.charCodeAt(0),i])),
  ring(s){const o=[];let v=0,k=1,x=0,y=0,odd=false;for(let i=0;i<s.length;i++){const d=where.ABC.get(s.charCodeAt(i));v+=(d&31)*k;if(d>31){k*=32;continue}const n=v%2?-(v+1)/2:v/2;v=0;k=1;if(odd){y+=n;o.push(x/1000,y/1000)}else x+=n;odd=!odd}return o},
  /* A named outline with the box around it. */
  shape(n,l,x={}){const r=l.map(where.ring),b=[1/0,1/0,-1/0,-1/0];for(const a of r)for(let i=0;i<a.length;i+=2){b[0]=Math.min(b[0],a[i]);b[1]=Math.min(b[1],a[i+1]);b[2]=Math.max(b[2],a[i]);b[3]=Math.max(b[3],a[i+1])}return{n,r,b,...x}},
  inBox:(s,[x,y],m=0)=>x>=s.b[0]-m*2&&x<=s.b[2]+m*2&&y>=s.b[1]-m&&y<=s.b[3]+m,
  has(s,p){if(!where.inBox(s,p))return false;const[x,y]=p;let on=false;for(const a of s.r)for(let i=0,j=a.length-2;i<a.length;j=i,i+=2)if(a[i+1]>y!==a[j+1]>y&&x<(a[j]-a[i])*(y-a[i+1])/(a[j+1]-a[i+1])+a[i])on=!on;return on},
  /* Degrees of latitude from a point to the nearest part of the outline. */
  off(s,[x,y]){const c=Math.cos(y*Math.PI/180);let m=1/0;for(const a of s.r)for(let i=0,j=a.length-2;i<a.length;j=i,i+=2){const ax=(a[j]-x)*c,ay=a[j+1]-y,dx=(a[i]-x)*c-ax,dy=a[i+1]-y-ay,t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));m=Math.min(m,Math.hypot(ax+t*dx,ay+t*dy))}return m},
  /* The shapes at a spot: the one it is in, then those it is almost in, nearest first. */
  at:(l,p)=>l.filter(s=>where.inBox(s,p,where.NEAR)).map(s=>[s,where.has(s,p)?0:where.off(s,p)]).filter(e=>e[1]<where.NEAR).sort((a,b)=>a[1]-b[1]).map(e=>e[0]),
  json:f=>fetch('/bounds/'+f+'.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}),
  load(){if(where.w||where.busy)return;where.busy=true;Promise.all([where.json('index'),names.load()]).then(([j,a])=>{if(!a)throw Error('areas');
    where.w={land:a.countries.map(c=>c[0]),areas:j.areas.map(([f,n,c,...r])=>where.shape(n,r,{f,c})),world:j.world.map(([n,...r])=>where.shape(n,r))}}).catch(()=>{}).then(()=>{where.busy=false;if(where.w){where.look();ustopo.look()}else setTimeout(where.load,20000)})},
  /* The towns of one province or state, read when the map gets there. The last few are kept. undefined: not here yet. */
  file(f){const m=where.files,v=m.get(f);if(v){m.delete(f);m.set(f,v);return v.t&&v}if(v===undefined){m.set(f,null);if(m.size>6)m.delete(m.keys().next().value);
    where.json(f).then(j=>{m.set(f,{t:j.t.map(([n,...r])=>where.shape(n,r)),d:j.d.map(([n,...r])=>where.shape(n,r)),p:j.p});where.look()}).catch(()=>setTimeout(()=>{if(!m.get(f))m.delete(f)},15000))}},
  /* The settlement a spot belongs to where there are only points to go by. Bigger places reach further. l: name, longitude and latitude in degrees * 1000, size, and so on. */
  REACH:[2,2.5,3,4,6,8],
  near(l,[x,y]){const c=Math.cos(y*Math.PI/180)*111.2;let b=null,m=0;for(let i=0;i<l.length;i+=4){const dy=(l[i+2]/1000-y)*111.2;if(dy>10||dy<-10)continue;const s=where.REACH[l[i+3]]-Math.hypot((l[i+1]/1000-x)*c,dy);if(s>m){m=s;b=l[i]}}return b},
  /* Europe has no list of towns here, so the names already in the base map are used. */
  drawn(){if(!map.getSource('base'))return[];if(Date.now()-where.read<600)return where.names;const o=where.names=[];where.read=Date.now();for(const f of map.querySourceFeatures('base',{sourceLayer:'place'})){const q=f.properties,z={city:5,town:4,village:3}[q.class],n=q['name:en']||q['name:latin']||q.name;if(z&&n&&f.geometry.type==='Point')o.push(n,f.geometry.coordinates[0]*1000,f.geometry.coordinates[1]*1000,z)}return o},
  /* What to call a spot, as a list from small to big. Empty at sea. */
  name(p,z){const w=where.w,l=where.at(w.areas,p);
    if(!l.length){const c=where.at(w.world,p)[0];if(!c)return[];const t=z>=where.TOWN&&where.near(where.drawn(),p);return t&&t!==c.n?[t,c.n]:[c.n]}
    const say=(s,t)=>[t,z>=where.PROV&&s.n,w.land[s.c]].filter(Boolean);if(z<where.TOWN)return say(l[0]);
    const fs=l.map(s=>[s,s.f&&where.file(s.f)]).filter(e=>e[1]);
    /* The towns' outlines are finer than the province's, so close to a border they decide which side this is. */
    for(const[s,f]of fs){const t=f.t.find(t=>where.has(t,p));if(t)return say(s,t.n)}
    for(const[s,f]of fs){const d=f.d.find(d=>where.has(d,p));if(d){const t=where.near(f.p,p)||d.n;return say(s,t!==s.n&&t)}}
    const f=fs.find(e=>e[0]===l[0]),t=l[0].f?f&&where.near(f[1].p,p):where.near(where.drawn(),p);return say(l[0],t!==l[0].n&&t)},
  /* With a panel open, the middle is where the cross is. */
  look(){clearTimeout(where.t);where.t=0;where.last=Date.now();if(!where.w)return where.load();const e=$('#at'),[x,y]=$('#cross').offsetWidth?aim():look.mid(),l=where.name([((x+180)%360+360)%360-180,y],map.getZoom()),t=l.join(', ');if(e.textContent!==t){e.textContent=t;home.soon()}e.hidden=!t||simple.on()&&!look.wide()},
  /* While the map moves, a few times a second is enough. */
  soon(){if(!where.t)where.t=setTimeout(where.look,Math.max(0,120-(Date.now()-where.last||0)))},
  start(){/* A long name takes two lines, and what sits under it makes room. */for(const[q,v]of[['#at','--ah'],['#ph','--ph'],['#attr','--cred']])new ResizeObserver(()=>document.documentElement.style.setProperty(v,$(q).offsetHeight+'px')).observe($(q));map.on('move',where.soon);map.on('idle',where.soon);map.on('sourcedata',e=>{if(e.sourceId==='base'&&e.tile)where.soon()});where.look()}};
if(typeof module!=='undefined')module.exports=where;
