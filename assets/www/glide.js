/* Moves the vehicle and the map evenly between GPS positions, which come about once a second. In between it carries on at the last speed, along the route while it is on it.
   Only what is drawn: guidance, recording, sharing and SOS keep to the real positions in me.p. The top half only works on data and is tested in Node. Loaded after drive.js, before app.js. */
'use strict';
const Glide=(()=>{
const C=typeof module!=='undefined'?require('./core.js'):Core,rad=Math.PI/180;
/* ms. EASE: how fast a wrong guess is made up for. HOLD: how long it carries on with no new position, as in a tunnel. */
const EASE=900,HOLD=1500,/* m. Overshooting by less than BACK while braking waits instead of rolling backwards. Further than FAR isn't driving but a new place, so it goes there at once. */BACK=8,FAR=300;
const spot=(c,u,at)=>{let a=1,b=u.length-1;while(a<b){const m=(a+b)>>1;if(u[m]<at)a=m+1;else b=m}const f=Math.max(0,Math.min(1,(at-u[a-1])/((u[a]-u[a-1])||1))),p=c[a-1],q=c[a];return{p:[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f],h:C.bearing(p,q)}};
/* f: {t ms, p, v m/s, h degrees or null} and, on a route, {c, u its running lengths, at m along it}. was: what this gave before. */
const where=(s,now)=>{const t=Math.min(Math.max(0,now-s.t),HOLD)/1e3,k=Math.exp(-Math.max(0,now-s.t0)/EASE);let p,h=null,at=null;
  if(s.c){at=Math.max(0,Math.min(s.u[s.u.length-1],Math.max(s.least,s.at+s.v*t+s.e*k)));({p,h}=spot(s.c,s.u,at))}
  else{const d=s.h==null?0:s.v*t/111195;p=[s.p[0]+d*Math.sin(s.h*rad)/Math.cos(s.p[1]*rad),s.p[1]+d*Math.cos(s.h*rad)]}
  return{p:[p[0]+s.x*k,p[1]+s.y*k],h,at,/* m still to make up */off:(Math.hypot(s.x,s.y)*111195+Math.abs(s.e))*k}};
const next=(was,f,now)=>{const s={...f,t0:now,e:0,x:0,y:0,least:-1};if(!was)return s;const old=where(was,now);
  if(f.c&&f.c===was.c){const e=old.at-where(s,now).at;if(Math.abs(e)<60+2*f.v){s.e=e;if(e>0&&e<BACK)s.least=old.at}}
  const q=where(s,now).p;if(C.hav(q,old.p)<FAR){s.x=old.p[0]-q[0];s.y=old.p[1]-q[1]}return s};
/* Part of the way from a to b, the same at any frame rate. tau: ms to get about two thirds there. */
const near=(a,b,dt,tau)=>a+(b-a)*(1-Math.exp(-dt/tau)),round=(a,b,dt,tau)=>{const d=((b-a+540)%360+360)%360-180;return a+d*(1-Math.exp(-dt/tau))};
const G={where,next,near,round,spot,HOLD};if(typeof module!=='undefined')module.exports=G;return G})();

if(typeof module==='undefined')window.flow=(()=>{const{near,round}=Glide,gap=(a,b)=>Math.abs(((b-a+540)%360+360)%360-180);
const g={s:null,key:[],p:null,t:0,at:null,h:null,last:0,raf:0,on:false,held:0,looked:0,owed:false,ofs:0,mode:'',
  /* Called with every position, and when the compass or the route changes. */
  to(){const d=nav.on&&nav.o.drive&&drive.snap,key=[me.p,d&&nav.c,d&&d.at,me.old],now=performance.now(),fresh=!g.s||g.mode!==me.mode||key.some((k,i)=>k!==g.key[i]);g.mode=me.mode;if(me.p!==g.p){g.p=me.p;g.t=now}
    if(fresh){g.key=key;const go=!me.old&&me.spd>1.5&&me.brg!=null;g.s=Glide.next(calm?null:g.s,{t:g.t,p:me.p,v:go?me.spd:0,h:go?me.brg:null,...(d?{c:nav.c,u:nav.cum,at:d.at}:{})},now)}
    /* Someone who turned animations off on their phone gets one step per position. */if(calm){if(fresh)g.step();return}g.on=true;if(!g.raf){g.last=now;g.raf=requestAnimationFrame(g.step)}},
  /* One picture. It stops by itself once nothing moves any more, and the next position starts it again. */
  step(){g.raf=0;if(!me.m||!g.s)return;const now=performance.now();const dt=calm?1e6:Math.min(100,now-g.last),was=g.at,w=Glide.where(g.s,now),moving=me.spd>1.5&&me.brg!=null,h=moving?w.h??me.brg:me.head;g.last=now;g.at=w.p;
    me.m.setLngLat(w.p);me.e.firstChild.hidden=h==null;if(h==null)g.h=null;else me.m.setRotation(g.h=g.h==null?h:round(g.h,h,dt,200));
    const turning=h!=null&&gap(g.h,h)>.2,busy=me.mode?g.cam(was||w.p,w,h,dt):false,still=(!g.s.v||now-g.s.t>Glide.HOLD)&&w.off<.05;
    if(calm)return;if(busy||turning||!still)g.raf=requestAnimationFrame(g.step);else{g.on=false;if(g.owed){g.owed=false;map.fire('moveend',{auto:1})}}},
  /* The map goes with the vehicle. Where the two were apart, after the map was moved or at the start, that distance shrinks to nothing. Leaves the map alone while a finger or another move has it. */
  cam(was,w,h,dt){const now=Date.now();if(g.held>now||now<(me.l||0)||map.isMoving())return true;
    const v=nav.on&&nav.o.drive?drive.view(h,w.h):{padding:{top:me.mode==='head'?200:0,bottom:sheet.id?tall():0},...(me.mode==='head'&&h!=null?{bearing:h}:{})},o={},side=haz.WEB&&wide()&&!(nav.on&&!sheet.id&&v.padding.top)?sheet.id?238:42:0;
    let c=map.getCenter();if(g.ofs)c=map.unproject(map.project(c).add(new maplibregl.Point(g.ofs,0)));
    const z=map.getZoom(),z1=v.zoom==null?z:near(z,v.zoom,dt,700),k=Math.exp(-dt/250)*Math.min(1,2**(z-z1)),x=(c.lng-was[0])*k,y=(c.lat-was[1])*k;let busy=Math.hypot(x,y)*2**z>.1;
    o.center=[w.p[0]+x,w.p[1]+y];if(v.zoom!=null){o.zoom=z1;busy=busy||Math.abs(z1-v.zoom)>.003}
    if(v.pitch!=null){o.pitch=near(map.getPitch(),v.pitch,dt,350);busy=busy||Math.abs(o.pitch-v.pitch)>.05}
    if(v.bearing!=null){o.bearing=round(map.getBearing(),v.bearing,dt,400);busy=busy||gap(o.bearing,v.bearing)>.1}
    /* On a wide screen the panel is beside the map, so the vehicle sits next to it. While driving with no panel open it looks ahead as on a phone. */
    g.ofs=near(g.ofs,side,dt,250);if(Math.abs(g.ofs-side)<.5)g.ofs=side;else busy=true;
    /* In a car, Android's own card and buttons lie over the edges of the map. */const p=map.getPadding(),pad={left:0,right:0},box=window.dash&&dash.pad;for(const e of box?['top','bottom','left','right']:['top','bottom']){const q=p[e]||0,to=(side?0:v.padding[e]||0)+(box?box[e]:0);pad[e]=near(q,to,dt,250);if(Math.abs(pad[e]-to)<.5)pad[e]=to;else busy=true}
    /* Every picture is a whole move to MapLibre, but what follows a move (loading trails, the notes on the map) is only needed once a second. */
    const t=performance.now(),look=calm||t-g.looked>1000;if(look)g.looked=t;g.owed=!look;const e={auto:1,glide:!look};
    if(g.ofs){map.jumpTo({padding:pad},{auto:1,glide:true});map.easeTo({...o,offset:[g.ofs,0],duration:0},e)}else map.jumpTo({...o,padding:pad},e);return busy},
  /* A finger on the map must find it still, or dragging and pinching never get going. A little longer after it, for a double tap. */
  hold(){const m=map.getCanvasContainer(),on=()=>{g.held=1/0},off=()=>{if(g.held===1/0)g.held=Date.now()+350};m.addEventListener('pointerdown',on);for(const n of['pointerup','pointercancel'])addEventListener(n,off,true);m.addEventListener('wheel',()=>{if(g.held!==1/0)g.held=Date.now()+350},{passive:true})}};
return g})();
