/* The iPhone's side of window.Native. Loaded before everything else. The app's screens expect an answer at once, and the one thing in a page on iOS that waits for the app is prompt().
   No box ever shows: App.swift takes the question before it gets that far. A name not listed here doesn't exist on an iPhone, and the screens check for those. */
(()=>{'use strict';
const ask=(n,a)=>{const r=prompt(n,JSON.stringify(a));return r==null?undefined:JSON.parse(r)},N=window.Native={};
for(const n of'put del keys space held free net fetch seek dl cancel busy done packGet packDel packOpen mapGet mapDel version given keepOn gps askLoc rec recStart recStop recPause recDrop say buzz dial sms share save tint test bkState bkTake bkFolder bkOpen bkOn bkEvery bkNow bkOff bkShare bkRead bkLoad'.split(' '))N[n]=(...a)=>ask(n,a);
/* Asked for with each piece of the map, so one answer serves for half a second. */
for(const n of['online','metered']){let v,t=-1e4;N[n]=()=>{const now=performance.now();if(now-t>500){v=ask(n,[]);t=now}return v}}
/* iOS doesn't tell apps which country's network the phone is on. The app goes by the position instead. */
N.country=()=>'';N.exit=()=>{};
})();
