/* Being out on the trail with the website: where you are, spoken directions, keeping the screen on, recording a track and the Emergency buttons.
   These are the browser's answers to what the app asks of a phone (MainActivity.java and RecService.java). Loaded after native.js and before the app.
   A browser stops listening to GPS when its page is out of sight or the screen is off, and no web page can change that. So the screen stays on,
   a dark screen saves the battery, and time that was missed is a gap in the track and not a straight line. */
(()=>{'use strict';
const act={},touch=matchMedia('(pointer:coarse)').matches,say=t=>window.toast&&toast(t),seen=()=>document.visibilityState!=='hidden',num=v=>Number.isFinite(v)?v:null;

/* ---- where you are ---- */
let loc='denied',watch=0,asked=[],heard=0,base=null;
/* Some browsers give no speed. Then it is worked out from how far the position moved, leaving out what may be GPS wander. */
const pace=(p,acc,t)=>{if(!base||t-base.t>15e3||t<base.t||acc>35){base=acc>35?null:{p,t,v:0};return 0}const d=Core.hav(base.p,p),s=(t-base.t)/1e3;if(d>Math.max(8,acc)&&s>=1)base={p,t,v:d/s};else if(s>6)base={p,t,v:0};return base.v};
const fix=g=>{const c=g.coords,p=[c.longitude,c.latitude],t=g.timestamp,v=num(c.speed),spd=v==null?pace(p,c.accuracy,t):v;loc='ok';heard=Date.now();track.fix(p,num(c.altitude),spd,c.accuracy,t);
  nat.loc(...p,num(c.altitude),spd,num(c.heading),c.accuracy,t,false);for(const f of asked.splice(0))f()};
const miss=e=>{if(e.code===1){loc='denied';if(watch)navigator.geolocation.clearWatch(watch);watch=0;track.refused()}const w=asked.length;if(e.code===1)asked=[];if(nav.on)nav.at();if(!w)return;
  /* The Emergency screen and the driving view say it themselves. A typed place is no use to either. */
  const own=nav.on||sheet.id==='sos'||sheet.id==='rec';if(e.code===1&&!own&&!here.v&&(!sheet.id||sheet.id==='find'))here.show();
  if(e.code!==1)say('Your browser couldn\'t work out where you are.');else if(!nav.on)say('Your browser isn\'t sharing your location with this page.'+(own?'':' You can type it here instead.'))};
const listen=()=>{if(watch)navigator.geolocation.clearWatch(watch);watch=navigator.geolocation.watchPosition(fix,miss,{enableHighAccuracy:true,maximumAge:5e3,timeout:3e4})};
const follow=ok=>{if(!navigator.geolocation)return;if(watch){if(ok)loc==='ok'?ok():asked.push(ok);return}if(ok)asked.push(ok);listen()};
if(navigator.permissions)navigator.permissions.query({name:'geolocation'}).then(p=>{if(p.state==='granted'){loc='ok';addEventListener('load',()=>follow())}}).catch(()=>{});
act.gps=()=>navigator.geolocation?loc:'off';
act.askLoc=()=>follow(()=>{if(sheet.id!=='sos')me.follow('on')});

/* ---- the country, for the emergency number while there is no position yet. It comes from the clock's time zone, so nobody is asked. ---- */
const ZONE={us:/^(America\/(New_York|Detroit|Chicago|Menominee|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Indiana|Indianapolis|Louisville|Kentucky|North_Dakota)|Pacific\/Honolulu|US\/)/,
  ca:/^(America\/(Toronto|Montreal|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Whitehorse|Yellowknife|Iqaluit|Glace_Bay|Goose_Bay|Swift_Current|Dawson|Fort_Nelson|Creston|Inuvik|Rankin_Inlet|Resolute|Thunder_Bay|Nipigon|Rainy_River|Pangnirtung|Cambridge_Bay|Atikokan|Coral_Harbour|Blanc-Sablon)|Canada\/)/,
  mx:/^America\/(Mexico_City|Tijuana|Monterrey|Cancun|Hermosillo|Chihuahua|Mazatlan|Merida|Matamoros|Ciudad_Juarez|Ojinaga|Bahia_Banderas)/,au:/^(Australia\/|Antarctica\/Macquarie)/,nz:/^Pacific\/(Auckland|Chatham)/};
act.country=()=>{let z='';try{z=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}for(const c in ZONE)if(ZONE[c].test(z))return'sim:'+c;return''};

/* ---- calling and texting ---- */
const link=u=>{const a=document.createElement('a');a.href=u;document.body.append(a);a.click();a.remove()};
act.dial=n=>{link('tel:'+n);if(!touch)say('If nothing opens, call '+n+' from a phone.')};
act.sms=t=>touch?link('sms:?&body='+encodeURIComponent(t)):Native.share(t);

/* ---- voice ---- */
/* Only voices that are on the device. The others send each sentence to a company's server, and a direction says where someone is. */
let words=[],mute=false,woke=false,ctx=null;const S7=window.speechSynthesis;
const voices=()=>new Promise(ok=>{const l=S7.getVoices();if(l.length)return ok(l);const t=setTimeout(()=>ok(S7.getVoices()),2500);S7.addEventListener('voiceschanged',()=>{clearTimeout(t);ok(S7.getVoices())},{once:true})});
const pick=l=>{const own=l.filter(v=>v.localService&&/^en/i.test(v.lang)),at=(navigator.language||'').toLowerCase().replace('_','-');return own.find(v=>v.lang.toLowerCase().replace('_','-')===at)||own.find(v=>v.default)||own[0]};
act.say=async t=>{const v=S7&&pick(await voices());if(!v){if(!mute){mute=true;say('This browser has no voice of its own, so directions are shown but not spoken.')}return}
  const u=new SpeechSynthesisUtterance(t);u.voice=v;u.lang=v.lang;words.push(u);u.onend=u.onerror=()=>{words=words.filter(x=>x!==u)};S7.speak(u)}; // kept in a list, because Chrome drops a sentence that nothing holds on to
/* Phones let a page make sound only after a tap, so the tap on Start is used for it. */
const wake=()=>{if(woke)return;woke=true;if(S7){const u=new SpeechSynthesisUtterance(' ');u.volume=0;S7.speak(u)}const A=window.AudioContext||window.webkitAudioContext;if(A&&!(touch&&navigator.vibrate))try{ctx=new A;ctx.resume()}catch(e){}};
/* iPhones and computers can't vibrate for a page. They beep, unless the voice is off. */
act.buzz=()=>{if(touch&&navigator.vibrate)return navigator.vibrate(400);if(!ctx||!S.voice)return;const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.frequency.value=880;g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.4);o.connect(g).connect(ctx.destination);o.start();o.stop(t+.4)};

/* ---- keeping the screen on ---- */
let on=false,held=null,busy=false,warned=false;
const needed=()=>nav.on||track.live();
const light=async()=>{const want=on||track.live()||!dark.box.hidden;if(!want){if(held){const h=held;held=null;h.release().catch(()=>{})}return}if(held||busy||!seen())return;busy=true;
  try{const h=await navigator.wakeLock.request('screen');held=h;h.addEventListener('release',()=>{if(held===h)held=null})}catch(e){if(touch&&seen()&&needed()&&!warned){warned=true;say('This browser can\'t keep the screen on. Set your phone to leave it on, because Bushline stops when it goes off.')}}
  busy=false;if(held&&!(on||track.live()||!dark.box.hidden))light()};
act.keepOn=v=>{on=v;light()};

/* ---- recording ---- */
/* Each point goes into a database of its own right away, so a crash or a flat battery loses nothing. Which recording is on is kept in localStorage, because the app asks without waiting. */
const KEY='bushline-rec',ask=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),span=id=>IDBKeyRange.bound([id,0],[id,1/0]);
let db=null,open;const ready=()=>open=open||(async()=>{try{const r=indexedDB.open(KEY,1);r.onupgradeneeded=()=>r.result.createObjectStore('pts');db=await ask(r);db.onversionchange=()=>db.close()}catch(e){db=null}})();
const note=v=>{try{v?localStorage.setItem(KEY,JSON.stringify(v)):localStorage.removeItem(KEY)}catch(e){}},noted=()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch(e){return null}};
const track={id:0,paused:false,rows:[],at:null,/* when the page went out of sight, or 0 */away:0,free:null,told:false,
  live:()=>!!track.id&&!track.paused,
  lost(){if(track.told)return;track.told=true;say('This browser isn\'t storing the recording. Keep this page open until you save it.')},
  row(t,p,ele,spd,acc){const r=[track.rows.length+1,Math.round(t),p[0],p[1],ele||0,spd||0,acc];track.rows.push(r);if(!db)return track.lost();try{const x=db.transaction('pts','readwrite');x.objectStore('pts').put(r,[track.id,r[0]]);x.onabort=track.lost}catch(e){track.lost()}},
  fix(p,ele,spd,acc,t){if(!track.live()||!(acc<=35)||t<track.id-5e3)return;const l=track.at;if(l&&t<=l.t)return;
    if(track.away){const a=Math.max(track.away,l?l.t:track.id);track.away=0;if(l&&t-a>1e4&&Core.hav(l.p,p)>50){track.row(a,[0,0],0,0,-1);track.row(t,[0,0],0,0,-2);const m=Math.round((t-a)/6e4);say(`Nothing was recorded ${m?`for ${m} min `:''}while Bushline was out of sight. The track has a gap there.`)}}
    else if(l&&Core.hav(l.p,p)<4&&t-l.t<6e4)return; // once a minute while standing still, so that the log tells a stop from lost GPS
    track.row(t,p,ele,spd,acc);track.at={p,t}},
  /* One tab records at a time. The lock goes by itself when its tab closes or crashes. */
  hold:wait=>new Promise(ok=>{if(!navigator.locks)return ok(true);navigator.locks.request(KEY,wait?{}:{ifAvailable:true},l=>l?new Promise(done=>{track.free=done;ok(true)}):ok(false)).catch(()=>ok(true))}),
  drop(){if(track.free){track.free();track.free=null}},
  /* A recording that was on when the page closed. After a long time away it waits, paused, for Resume or Stop and save. */
  async take(){const n=noted();if(!n)return false;await ready();let rows=[];try{rows=await ask(db.transaction('pts').objectStore('pts').getAll(span(n.id)))}catch(e){}
    Object.assign(track,{id:n.id,paused:!!n.paused,rows,at:null,away:0});for(const r of rows)if(r[6]>=0)track.at={p:[r[2],r[3]],t:r[1]};const last=rows.length?rows[rows.length-1][1]:n.id;
    if(!track.paused){if(Date.now()-last>6e5){track.row(last+1,[0,0],0,0,-1);track.paused=true;note({id:track.id,paused:1});say('Your recording was paused while Bushline was closed. Open Recording to go on or save it.')}else track.away=last}
    follow();light();nat.recOn();return true},
  async boot(){if(!noted())return;await track.hold(true);if(track.id||!await track.take())track.id||track.drop()},
  refused(){if(track.live())say('Recording is waiting: your browser stopped sharing your location.')},
  begin(){if(track.id)return;const t=Date.now();Object.assign(track,{id:t,paused:false,rows:[],at:null,away:0,told:false});note({id:t});light();nat.recOn()}};
act.rec=()=>''+track.id;
let starting=false;
act.recStart=()=>{if(track.id)return;/* asked for first, while the tap still counts */follow(async()=>{if(starting||track.id)return;starting=true;try{await ready();if(!await track.hold())return say('Another Bushline tab is already recording.');if(!await track.take())track.begin()}finally{starting=false}})};
act.recStop=()=>{note(null);track.id=0;track.drop();light()};
act.recPause=v=>{if(!track.id||track.paused===v)return;track.row(Date.now(),[0,0],0,0,v?-1:-2);track.paused=v;track.away=0;note({id:track.id,...(v?{paused:1}:{})});light()};
act.recDrop=async id=>{await ready();try{db.transaction('pts','readwrite').objectStore('pts').delete(span(+id))}catch(e){}};
act.pts=(id,after)=>id===track.id?track.rows.slice(after):[];
/* Back in sight: the screen lock is gone, and some browsers forget to go on listening. */
document.addEventListener('visibilitychange',()=>{if(!seen()){if(track.live()&&!track.away)track.away=Date.now();return}light();const t=Date.now();if(watch)setTimeout(()=>{if(watch&&seen()&&heard<t)listen()},8e3)});
addEventListener('beforeunload',e=>{if(track.live())e.preventDefault()});

/* ---- the dark screen: on, so that the browser goes on recording, but black, which hardly uses a modern phone's battery ---- */
const dark={box:document.createElement('div'),tm:0,
  show(){const b=dark.box;b.hidden=false;dark.draw();clearInterval(dark.tm);dark.tm=setInterval(dark.draw,5e3);light();const r=document.documentElement;if(r.requestFullscreen)r.requestFullscreen({navigationUI:'hide'}).catch(()=>{});b.firstChild.focus()},
  hide(){dark.box.hidden=true;clearInterval(dark.tm);clearTimeout(dark.h);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});light()},
  /* It moves a little every minute, so that it can't burn into the screen. */
  draw(){const d=$('#drkt'),m=Math.floor(Date.now()/6e4);d.textContent=track.id?(track.paused?'Recording paused':rec.t.auto?'Paused while parked':'Recording')+', '+km(rec.q.d):nav.on?'Following '+nav.n:'';dark.box.firstChild.style.transform=`translate(${m%5*8-16}px,${m%7*10-30}px)`}};
dark.box.id='drk';dark.box.hidden=true;dark.box.innerHTML='<button type="button"><b id="drkt"></b><span>Hold for a second to light the screen</span></button>';
{const b=dark.box.firstChild,off=()=>{clearTimeout(dark.h);b.classList.remove('held')};b.addEventListener('pointerdown',()=>{off();b.classList.add('held');dark.h=setTimeout(()=>{off();dark.hide()},1e3)});for(const n of['pointerup','pointercancel','pointerleave'])b.addEventListener(n,off);
  b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '||e.key==='Escape'){e.preventDefault();e.stopPropagation();dark.hide()}});
  /* The tap that ends the hold must not reach the map. */for(const n of['click','contextmenu','touchstart','touchend','wheel'])dark.box.addEventListener(n,e=>{if(n!=='touchstart')e.stopPropagation();if(e.cancelable&&n!=='wheel')e.preventDefault()},{passive:false})}
act.dark=dark;

/* ---- on the app's screens, once they are there ---- */
addEventListener('DOMContentLoaded',()=>{document.body.append(dark.box);
  const start=nav.start;nav.start=(...a)=>{wake();follow();start(...a)};
  addEventListener('click',()=>{if(nav.on)wake()},true); // a route that was still on after a reload started without a tap
  /* Without GPS, a computer knows its place to a few hundred metres at best. That would only ever say "off the route". */
  const at=nav.at;nav.at=()=>{if(!nav.on)return;const top=(a,b)=>drive.put(drive.top('',a,b),'',nav.last||0);
    if(act.gps()!=='ok'&&!watch)return top('Your location is off',navigator.geolocation?'Allow Location for this page in your browser, then press Start again':'This browser has no location');
    if(me.p&&me.acc>200)return top('Waiting for a better position',`Now within ${km(me.acc)}. `+(touch?'It needs open sky, and precise location allowed.':'A computer without GPS can\'t guide you. Use a phone for this.'));at()};
  /* In an emergency the position is asked for right away. */
  $('#sos').addEventListener('click',()=>act.gps()==='denied'&&follow());$('#sos2').addEventListener('click',()=>act.gps()==='denied'&&follow());
  const draw=aid.draw;aid.draw=()=>{draw();const b=$('#s2');if(!b)return;if(!touch&&b.textContent!=='Copy my position')b.textContent='Copy my position';let r=$('#srh');if(!r){r=el('<div class="warn" id="srh" hidden></div>');$('#sw').after(r)}
    const t=me.p&&me.acc>500?`This is only a rough position, and you could be ${km(me.acc)} away from it. Describe where you are as well.`:'';if(r.textContent!==t)r.textContent=t;r.hidden=!t};
  const show=rec.show;rec.show=()=>{show();if(!track.id||!touch)return;const b=el('<button class="btn" id="dk1">Dark screen</button>');$('#re').before(b);b.onclick=dark.show};
  const go=()=>map&&map.style&&map.style._loaded?track.boot():setTimeout(go,200);go()}); // not window.map: that is the page's own element until the map is made
Object.assign(Native,act);
})();
