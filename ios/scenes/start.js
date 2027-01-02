/* Goes before every scene. */
const R=[],zz=t=>new Promise(r=>setTimeout(r,t)),ok=(n,v,x='')=>{R.push([n,!!v,v?'':String(typeof x==='object'?JSON.stringify(x):x).slice(0,600)])},until=async(f,t=15000)=>{const e=Date.now()+t;while(Date.now()<e){try{if(await f())return true}catch(e){}await zz(100)}return false};
const ask=async n=>{N.test('ask',n);await until(()=>N.test('has',n),20000)},shot=async n=>{await zz(700);await ask(n)},tap=s=>document.querySelector(s).click(),txt=(s='#sb')=>document.querySelector(s).innerText,errs=[];
/* A browser says "ResizeObserver loop" when it puts a size change off to the next frame. Nothing is lost by that. */
addEventListener('error',e=>/^ResizeObserver loop/.test(e.message)||errs.push(e.message+' '+(e.filename||'').split('/').pop()+':'+e.lineno));addEventListener('unhandledrejection',e=>errs.push('promise: '+(e.reason&&e.reason.message||e.reason)));
ok('the page is ready',await until(()=>typeof cells!=='undefined'&&!!map&&!!map.getSource&&!document.querySelector('#splash:not([hidden])')||document.querySelector('#tabs'),20000));await zz(1500);
