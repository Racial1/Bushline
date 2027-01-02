'use strict';
/* Going back one screen: the browser's Back and Forward buttons on the website, Android's Back button in the app. Each screen someone opens or closes is one step, and so is the plain map. Moving the map is not.
   It watches the app's own open() and close(), so new screens work by themselves. Loaded last, after site.js has wrapped those two.
   In the app the steps are kept here and not in the browser's history. Closing a panel forgets them, so that Back on the plain map leaves the app. */
/* One press or key is never more than one step: a search result closes the search and then opens a place, which counts once. */
const steps=(()=>{
const APP=!haz.WEB,sid=Math.random().toString(36).slice(2),all=[],old=history.state&&history.state.bl?history.state:null;
let i=old?old.i:0,cur=all[i]={id:null,raw:[],made:0},act=0,popAct=-1,jumpAct=-1,target=null,calm=true,mine=false,listing=false;

/* ---- which function opens a screen, so that it can be opened again with the same things ---- */
/* The name before a slash is the screen's id. LIVE ones are put together anew, because what they show can have changed or they draw on the map.
   All others, also ones not listed here, come back exactly as they were left, with what was typed. */
const BY={layers:[window,'layers'],key:[window,'legend'],settings:[window,'settings'],setup:[setup,'show'],'setup/region':[setup,'region'],'setup/last':[setup,'last'],about:[window,'about'],theme:[look,'show'],regions:[regions,'show'],region:[regions,'one'],source:[regions,'source'],detail:[window,'detail'],wp:[wps,'show'],mark:[window,'mark'],saved:[window,'saved'],route:[route,'show'],move:[places,'move'],folder:[places,'edit'],trk:[window,'showTrack'],snap:[snaps,'one'],rte:[window,'showRoute'],
  rep:[reps,'edit'],wx:[window,'weather'],named:[search,'about'],search:[search,'show'],here:[here,'show'],avy:[avy,'show'],facts:[facts,'show'],fire:[haz,'card'],'fire/heat':[haz,'heat'],fd:[finder,'one'],find:[finder,'show'],photo:[pinfo,'open'],measure:[measure,'show'],print:[print,'show'],offline:[offline,'show'],area:[offline,'area'],rec:[rec,'show'],backup:[backup,'show'],sos:[window,'sos'],gpx:[gpxIn,'show'],drive:[drive,'sheet'],smenu:[simple,'menu'],much:[simple,'ask'],scar:[simple,'car'],'drive/list':[drive,'list']};
const LIVE=new Set(['theme','layers','settings','setup','regions','region','detail','wp','move','saved','route','trk','snap','rte','wx','avy','facts','fire','fd','find','photo','measure','print','drive','offline','area','rec','backup','sos','gpx','smenu','scar']),last={};
for(const by in BY){const[o,n]=BY[by],f=o[n],id=by.split('/')[0];if(!f)continue;o[n]=function(...a){if(by!=='drive'||!listing)last[id]={by,raw:a};if(by!=='drive/list')return f.apply(this,a);listing=true;try{return f.apply(this,a)}finally{listing=false}}}
/* A screen drawn again for the same thing is not a step. Functions and clicks handed along don't say what it is about. */
const about=e=>{const a=e.id==='drive'?[e.dest]:e.id==='print'?[]:e.raw.map(x=>typeof x==='function'||x instanceof Event?undefined:x);while(a.length&&a[a.length-1]==null)a.pop();return a};
const same=(a,b)=>{if(a.id!==b.id||a.by!==b.by)return false;const x=about(a),y=about(b);return x.length===y.length&&x.every((v,k)=>v===y[k])};

/* ---- what a step looked like when it was left ---- */
const snap=()=>{const c=map.getCenter();return{cam:{center:[c.lng,c.lat],zoom:map.getZoom(),bearing:map.getBearing(),pitch:map.getPitch()},y:$('#sb').scrollTop,cross:$('#cross').hidden,area:{n:area.n,g:area.g,on:area.on},find:{o:{...finder.o},f:finder.f,n:finder.n},
  route:{via:route.via,legs:route.legs,day:route.day,ask:route.ask},drive:drive.dest&&{dest:drive.dest,x:drive.x,r:drive.r},seen:print.seen}};
const peek=()=>{if(calm&&window.map)cur.pre=snap()};
const hold=()=>{if(!cur.id||sheet.id!==cur.id)return;const b=$('#sb');cur.nodes=[...b.childNodes];cur.on=[b.onclick,b.onchange,b.oninput]};
/* Kept with the browser's own history too, so that steps from before a reload still work. Not everything can be kept there. */
const write=(how,e,n)=>{if(APP)return;const s={bl:1,s:sid,i:n,id:e.id,by:e.by},put=x=>history[how](x,'');try{put({...s,raw:e.raw.map(x=>typeof x==='function'||x instanceof Event?undefined:x),pre:e.pre})}catch(x){
  /* Trails picked on the map carry parts that can't be copied. What the page reads from them can. */
  try{put({...s,raw:JSON.parse(JSON.stringify(e.id==='detail'?[e.raw[0],(e.raw[1]||[]).map(f=>({layer:{id:f.layer.id},properties:f.properties,o:f.o})),e.raw[2]]:[])),pre:e.pre&&{cam:e.pre.cam,y:e.pre.y}})}catch(y){try{put({...s,id:null})}catch(z){}}}};

/* ---- going somewhere new ---- */
/* Buttons that finish a form or delete something. Going back to that screen would save it twice or show what is gone. */
const DONE='#ws,#mk,#gk,#ok,#rk,#rx,#tk,#td,#dr,#re,#d,#gg,#bk2,#pk,#fk,#fz,#snx,#sheet.wp [data-d=x]',BACK='#sb [data-d=back],#dk,#f3,#bk,#gb';
const step=e=>{if(same(cur,e)){cur.raw=e.raw;return}hold();const t=target&&target.closest?target:null,prev=all[i-1];e.made=act;e.jumped=jumpAct===act;
  /* A Back button in a screen does what the browser's does. */
  if(prev&&same(prev,e)&&(cur.made===act||t&&t.closest(DONE+','+BACK))){cur=prev;cur.raw=e.raw;i--;if(!APP)return history.back();all.length=i+1;return}
  if(cur.made===act||t&&t.closest(DONE)){e.jumped=e.jumped||cur.jumped;cur=all[i]=e;return write('replaceState',e,i)}
  write('replaceState',cur,i);all.length=++i;cur=all[i]=e;write('pushState',e,i);if(APP&&i>40){all.splice(1,1);i--}};
const open0=window.open,close0=window.close;
window.open=(id,t,h)=>{const o=last[id]||{by:id,raw:[]},e={id,by:o.by,raw:o.raw,t,dest:drive.dest};
  if(act===popAct||!same(cur,e))sheet.mark(false);
  if(act!==popAct)step(e);
  else if(cur.id===id)Object.assign(cur,{raw:e.raw,by:e.by,t,dest:e.dest});
  /* A page that was still loading when Back was pressed turns up late. The right one is put back. */
  else{const a=act;setTimeout(()=>{if(a===act&&sheet.id!==cur.id)show(cur,-1,false)})}
  return open0(id,t,h)};
window.close=()=>{if(!mine&&sheet.id&&act!==popAct)step({id:null,raw:[]});close0()};
/* Every press counts as something new. What the step looks like is noted before anything reacts to it. */
const press=e=>{if(APP&&!sheet.id){i=0;cur={id:null,raw:[],made:-1};all.splice(0,all.length,cur)}peek();act++;calm=true;target=e?e.target:null};
for(const n of['pointerdown','click','keydown'])addEventListener(n,press,true);

/* Moves made by the app, not by hand. Going back undoes those, but leaves the map alone when someone only moved it themselves.
   While a step is being shown again its own moves are ignored: the map goes to where it was left. */
for(const n of['jumpTo','easeTo','flyTo']){const f=maplibregl.Map.prototype[n];maplibregl.Map.prototype[n]=function(o,ev){if(this===window.map&&!mine&&!me.mode&&!(ev&&ev.originalEvent)&&o&&(o.center||o.zoom!=null)){if(act===popAct)return this;cur.jumped=true;jumpAct=act}return f.apply(this,arguments)}}
for(const[id,n]of[['zin','zoomIn'],['zout','zoomOut']])if($('#'+id))$('#'+id).onclick=e=>map[n]({},{originalEvent:e});

/* ---- back and forward ---- */
/* Returns a promise once the screen has all its parts, false when there is nothing to show any more. */
const again=e=>{const p=e.pre||{},[o,n]=BY[e.by]||[];if(e.id==='find'&&p.find){Object.assign(finder.o,p.find.o);finder.f=p.find.f;finder.n=p.find.n}
  if(e.id==='print'){if(p.seen)print.seen=p.seen;return print.show()}
  /* The route being built is only swapped when it is another one, so points added later are never lost. */
  if(e.id==='route'){const r=p.route;if(r&&r.via.length&&r.via!==route.via){route.via=r.via;route.legs=r.legs;route.day=r.day;route.ask=!!r.ask;route.draw()}return route.show()}
  if(e.id==='drive'){const d=p.drive;if(!d)return e.dest?drive.to(e.dest):false;if(!d.r&&e.by==='drive')return drive.to(d.dest,{n:d.x.n,street:d.x.street});route.clear();Object.assign(drive,d);drive.mark();return e.by==='drive'?drive.show():drive.list(e.raw[0],e.raw[1],e.raw[2]||(()=>drive.r?drive.show():close()),e.raw[3])}
  return o?o[n](...e.raw):false};
const KEPT={wp:'wp/',move:'wp/',rte:'rte/',trk:'trk/'};
const show=async(e,dir,moved)=>{const a=act,b=$('#sb'),p=e.pre;calm=false;const on=()=>a===act;
  const skip=()=>{if(APP&&i>0){e.jumped=e.jumped||moved;return back()}if(dir<0?i>0:all.length>i+1)return history.go(dir);e.id=null;return show(e,dir,moved)};
  if(e.id&&!e.nodes&&!BY[e.by])return skip();
  /* Saved things are read again: they can have been changed or deleted since. */
  if(KEPT[e.id]){const v=e.raw[0]&&await kv(KEPT[e.id]+e.raw[0].id).catch(()=>null);if(!on())return;if(!v)return skip();e.raw=[v,...e.raw.slice(1)]}
  if(e.id==='region'&&!cells.regs.some(r=>r.id===e.raw[0].id))return skip();
  const y=()=>{if(p&&on()&&sheet.id===e.id)b.scrollTop=p.y};let w;
  try{mine=true;try{if(p){/* In the app the map stays put behind the search and on the plain map, where someone may be looking around, and while it follows them. The next step back still goes to its own place. */
    if(moved){if(APP&&(me.mode||!e.id||e.id==='search'))e.jumped=true;else{me.follow('');map.jumpTo(p.cam)}}area.turn++;area.on=p.area?p.area.on:false;area.set(p.area?p.area.n:'',p.area?p.area.g:null)}if(!e.id){if(sheet.id)close()}}finally{mine=false}
    if(e.id){if(e.nodes&&!LIVE.has(e.id)){open0(e.id,e.t,'').replaceChildren(...e.nodes);[b.onclick,b.onchange,b.oninput]=e.on;if(p)$('#cross').hidden=p.cross}
      else w=again(e);if(w===false)return skip();y();await w;y()}}
  catch(x){console.error(x);if(on()&&sheet.id!==e.id){mine=true;close();mine=false}}
  if(on())calm=true};
/* The app's own step back. */
const back=()=>{if(!i)return window.close();peek();hold();act++;popAct=act;target=null;const moved=!!cur.jumped;cur=all[--i];all.length=i+1;show(cur,-1,moved);
  /* Pages that were still loading have turned up by now. What opens later without a press, such as the end of a download, is new. */
  const a=act;setTimeout(()=>{if(popAct===a)popAct=-1},3000)};
if(APP){$('#x').onclick=()=>window.close();document.addEventListener('visibilitychange',()=>{if(!document.hidden)press()})} // what another app opens here is something new
else addEventListener('popstate',ev=>{const s=ev.state;
  /* An address with #at= was typed or clicked: a new step, which site.js fills. */
  if(!s||!s.bl){press();all.length=i+1;cur=all[++i]={...cur,made:act};return write('replaceState',cur,i)}
  if(s.s===sid&&s.i===i)return;
  /* Sharing sits on top of a screen, so Back only puts it away. */
  if(!share.box.hidden){share.hide();return history.go(i-s.i)}
  peek();hold();const from=i,dir=s.i<i?-1:1;act++;popAct=act;target=null;i=s.i;
  cur=all[i]=s.s===sid&&all[i]||{id:s.id,by:s.by,raw:s.raw||[],pre:s.pre,dest:s.pre&&s.pre.drive&&s.pre.drive.dest,jumped:true};
  let moved=false;for(let k=Math.min(from,i)+1;k<=Math.max(from,i);k++)if(all[k]&&all[k].jumped)moved=true;
  show(cur,dir,moved||s.s!==sid)});
write('replaceState',cur,i);
return{back,/* Something from outside, such as a link or a shortcut, is new, even right after Back. */fresh:()=>press(),get at(){return i},get id(){return cur.id},all}})();
