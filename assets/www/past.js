/* What someone searched for before, listed under the empty search box. Kept on this phone only: nothing here is sent, and it is not part of a backup.
   A search counts once a result is opened or Search is pressed, so half-typed words never pile up. Loaded before app.js, whose names are only used once something is called. */
'use strict';
const past={L:[],MAX:30,FEW:3,all:false,
  key:v=>C.words(C.fold(v)).join(' ')||v.trim(),
  async load(){const l=await kv('set/past');past.L=(Array.isArray(l)?l:[]).filter(x=>typeof x==='string'&&x.trim()).slice(0,past.MAX)},
  save(){past.L.length?put('set/past',past.L):N.del('set/past')},
  /* x is the result that was opened. When only the start of its name was typed, the whole name is listed. A house gets its town too, because the same street is in many towns. */
  add(v,x){v=v.trim().slice(0,120);if(!v)return;const k=past.key(v),n=x&&x.k!=='Coordinates'&&x.n?x.house&&x.rest?x.n+', '+x.rest.split(', ')[0]:x.n:'',t=n&&past.key(n).startsWith(k)&&past.key(n)!==k?n:v,kt=past.key(t);
    past.L=[t,...past.L.filter(y=>past.key(y)!==k&&past.key(y)!==kt)].slice(0,past.MAX);past.save()},
  /* again(v) searches for those words. */
  async start(again){const b=$('#sp');past.all=false;
    /* The keyboard stays up, so the list doesn't jump away from under the finger. */
    b.onmousedown=e=>e.preventDefault();
    /* Rows carry their words, not their place in the list: on the website, Back can bring up a screen whose list has changed since. */
    b.onclick=e=>{const t=e.target.closest('button');if(!t)return;
      if(t.dataset.v)return again(t.dataset.v);
      if(t.dataset.x){const i=[...b.querySelectorAll('.px')].indexOf(t),had=t===document.activeElement;past.L=past.L.filter(y=>y!==t.dataset.x);past.save();past.draw();if(had){const l=b.querySelectorAll('.px');(l[i]||l[i-1]||$('#sq')).focus()}return}
      if('more'in t.dataset){past.all=true;return past.draw()}
      if(!t.dataset.s){t.dataset.s=1;t.textContent='Tap again to clear';return}past.L=[];past.save();past.draw()};
    await past.load();if($('#sp')===b)past.draw()},
  /* Only under an empty box: with words in it, the room is for results. Above the buttons and only a few at first, so that it shows over the keyboard. */
  draw(){const b=$('#sp'),q=$('#sq');if(!b||!q)return;b.hidden=!!q.value.trim()||!past.L.length;if(b.hidden)return void(b.innerHTML='');const l=past.all?past.L:past.L.slice(0,past.FEW),more=past.L.length-l.length;
    b.innerHTML=`<div class="ps"><h3>Recent searches</h3>${past.L.length>1?'<button data-c>Clear all</button>':''}</div>`+l.map(v=>`<div class="pr"><button class="li" data-v="${E(v)}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></svg><div>${E(v)}</div></button><button class="px" data-x="${E(v)}" aria-label="Remove ${E(v)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`).join('')+(more?`<button class="btn" data-more>Show ${more} more</button>`:'')}};
