/* The moon, worked out on the phone with no signal: its phase, how much of it is lit, when it rises and sets, and the next full and new moon. No DOM until the last part, so it runs under node for tests.
   The positions follow the main terms of Meeus, Astronomical Algorithms, chapters 25 and 47. test/moon.test.js compares them with the US Naval Observatory. */
'use strict';
const Moon=(()=>{
const R=Math.PI/180,DAY=864e5,sin=d=>Math.sin(d*R),cos=d=>Math.cos(d*R),turn=d=>((d%360)+360)%360;
/* Days since noon on 1 January 2000, with the minute or so that the earth's rotation lags behind. */
const days=t=>t/DAY-10957.5,late=70/86400;
const sunLong=t=>{const d=days(t)+late,g=357.529+.98560028*d;return turn(280.459+.98564736*d+1.915*sin(g)+.02*sin(2*g))};
/* Ecliptic longitude and latitude in degrees, distance in km. */
const place=t=>{const T=(days(t)+late)/36525,L=218.3164477+481267.88123421*T,D=297.8501921+445267.1114034*T,M=357.5291092+35999.0502909*T,m=134.9633964+477198.8675055*T,F=93.272095+483202.0175233*T;
  return{l:turn(L+6.288774*sin(m)+1.274027*sin(2*D-m)+.658314*sin(2*D)+.213618*sin(2*m)-.185116*sin(M)-.114332*sin(2*F)+.058793*sin(2*D-2*m)+.057066*sin(2*D-M-m)+.053322*sin(2*D+m)+.045758*sin(2*D-M)-.040923*sin(M-m)-.03472*sin(D)-.030383*sin(M+m)+.015327*sin(2*D-2*F)-.012528*sin(m+2*F)+.01098*sin(m-2*F)+.010675*sin(4*D-m)+.010034*sin(3*m)),
    b:5.128122*sin(F)+.280602*sin(m+F)+.277693*sin(m-F)+.173237*sin(2*D-F)+.055413*sin(2*D-m+F)+.046271*sin(2*D-m-F)+.032573*sin(2*D+F)+.017198*sin(2*m+F),
    r:385000.56-20905.355*cos(m)-3699.111*cos(2*D-m)-2955.968*cos(2*D)-569.925*cos(2*m)+48.888*cos(M)+246.158*cos(2*D-2*m)-152.138*cos(2*D-M-m)-170.733*cos(2*D+m)-204.586*cos(2*D-M)}};
/* How far the moon is ahead of the sun: 0 new, 90 first quarter, 180 full, 270 last quarter. */
const ahead=t=>turn(place(t).l-sunLong(t)),lit=t=>{const p=place(t);return(1-cos(p.b)*cos(p.l-sunLong(t)))/2};
/* The next time it is at `a` degrees. It gains about 12.2 degrees a day, never the same, so the guess is mended a few times. */
const next=(t,a)=>{let x=t+turn(a-ahead(t))/12.19075*DAY;for(let i=0;i<6;i++)x+=(turn(a-ahead(x)+180)-180)/12.19075*DAY;return x<t?next(t+2*DAY,a):x};
const NAME=['New moon','Waxing crescent','First quarter','Waxing gibbous','Full moon','Waning gibbous','Last quarter','Waning crescent'];
/* A day is called after a phase if the phase falls on it. from and to are its two midnights. */
const phase=(from,to)=>{for(const k of[0,2,4,6])if(next(from,k*45)<to)return k;return 2*Math.floor(ahead((from+to)/2)/90)+1};
/* Height in degrees above the line where rising and setting count: the top edge, bent by the air, seen from the surface. */
const up=(t,[lon,lat])=>{const p=place(t),d=days(t),e=23.439-4e-7*d,sb=sin(p.b)*cos(e)+cos(p.b)*sin(e)*sin(p.l),dec=Math.asin(sb)/R,ra=Math.atan2(sin(p.l)*cos(e)-Math.tan(p.b*R)*sin(e),cos(p.l))/R,h=280.46061837+360.98564736629*d+lon-ra;
  return Math.asin(sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(h))/R-(.7275*Math.asin(6378.14/p.r)/R-.5667)};
/* When it rises and sets between two times. Either can be missing: about once a month the moon skips one. */
const times=(from,to,p)=>{const o={rise:null,set:null},S=6e5;let a=up(from,p);o.up=a>0;for(let t=from;t<to;t+=S){const e=Math.min(t+S,to),b=up(e,p);if(a<=0!==b<=0){let x=t,y=e;while(y-x>2e4){const m=(x+y)/2;up(m,p)<=0===a<=0?x=m:y=m}const k=b>0?'rise':'set';if(o[k]==null)o[k]=(x+y)/2}a=b}return o};
/* Midnight at the start of a calendar day (y-m-d) in a time zone, which may have changed its clocks since. */
const midnight=(day,tz)=>{const u=Date.parse(day+'T00:00Z'),off=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(t).map(x=>[x.type,+x.value]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-t};return u-off(u-off(u))};
/* The lit part as a picture. South of the equator it is seen the other way up, so the other side is lit. */
const icon=(a,south,z=22)=>{const k=cos(a),w=turn(a)<180!==!!south,r=10;return`<svg class="moon" width="${z}" height="${z}" viewBox="-12 -12 24 24" aria-hidden="true"><circle r="10.500" fill="#3b4250" stroke="#8a8f99"/><path d="M0 ${-r}A${r} ${r} 0 0 ${w?1:0} 0 ${r}A${Math.abs(k*r).toFixed(2)} ${r} 0 0 ${k>0===w?0:1} 0 ${-r}Z" fill="#f4efdc"/></svg>`};
return{ahead,lit,next,phase,times,midnight,icon,NAME,up}})();

/* ---- on the Weather screen ---- */
const moon={zone:Intl.DateTimeFormat().resolvedOptions().timeZone,
  /* The place's own time zone comes with its forecast. Without one, the phone's has to do, and the screen says so. */
  tz(j){try{if(j&&j.timezone){new Intl.DateTimeFormat('en-US',{timeZone:j.timezone});return j.timezone}}catch(e){}return moon.zone},
  day:(t,tz)=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(t).map(x=>[x.type,x.value]));return`${p.year}-${p.month}-${p.day}`},
  after:d=>new Date(Date.parse(d+'T12:00Z')+864e5).toISOString().slice(0,10),
  /* One day of the forecast table. */
  cell(d,p,tz){const a=Moon.midnight(d,tz),b=Moon.midnight(moon.after(d),tz),m=(a+b)/2,n=Moon.NAME[Moon.phase(a,b)];return`<span class="mo dim" title="${n}">${Moon.icon(Moon.ahead(m),p[1]<0,18)}<span class="sr">${n}, </span>${Math.round(Moon.lit(m)*100)}%</span>`},
  html(p,j){const tz=moon.tz(j),now=Date.now(),d=moon.day(now,tz),a=Moon.midnight(d,tz),b=Moon.midnight(moon.after(d),tz),t=Moon.times(a,b,p),clock=x=>new Date(x).toLocaleTimeString(undefined,{timeZone:tz,hour:'numeric',minute:'2-digit'}),on=x=>new Date(x).toLocaleDateString(undefined,{timeZone:tz,weekday:'short',month:'short',day:'numeric'}),
      E2=[['full moon',Moon.next(now,180)],['new moon',Moon.next(now,0)]].sort((x,y)=>x[1]-y[1]);
    const say=t.rise==null&&t.set==null?`It stays ${t.up?'up':'down'} all day.`:[['rise','Rises'],['set','Sets']].filter(([k])=>t[k]!=null).sort((x,y)=>t[x[0]]-t[y[0]]).map(([k,n],i)=>(i?n.toLowerCase():n)+' at '+clock(t[k])).join(', ')+(t.rise==null?'. It doesn\'t rise today.':t.set==null?'. It doesn\'t set today.':'.');
    return`<h3>Moon</h3><div class="mn">${Moon.icon(Moon.ahead(now),p[1]<0,54)}<div><b>${Moon.NAME[Moon.phase(a,b)]}, ${Math.round(Moon.lit(now)*100)}% lit</b><br>${say}<br>Next ${E2.map(([n,x])=>`${n} ${on(x)}`).join(', ')}.</div></div><p class="dim">Worked out on this ${window.SITE?'device':'phone'} for flat ground, so hills delay the rise.${j&&j.timezone?'':' Times are in your own time zone.'}</p>`}};
if(typeof module!=='undefined')module.exports=Moon;
