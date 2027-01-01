'use strict';
/* Helps people who use a screen reader, a keyboard or large text, and keeps SOS in reach. It watches the app's own screens, so new ones work by themselves.
   Loaded after app.js and before steps.js, which both share open() and close(). */
const reach=(()=>{
const s=$('#sheet'),h=$('#shh'),b=$('#sb'),s2=$('#sos2');let from=null;

/* ---- choices say whether they are on ---- */
/* A choice is marked with the class "on". Chips that open a list say that instead. */
const press=()=>{for(const x of b.querySelectorAll('.seg button,.types button,.chips button:not([aria-expanded])')){const v=''+x.classList.contains('on');if(x.getAttribute('aria-pressed')!==v)x.setAttribute('aria-pressed',v)}};
new MutationObserver(press).observe(b,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
const say=(x,k)=>{const f=()=>x.setAttribute(k,x.classList.contains('on'));f();new MutationObserver(f).observe(x,{attributes:true,attributeFilter:['class']})};
say($('#b3d'),'aria-pressed');for(const x of document.querySelectorAll('#tabs button'))say(x,'aria-expanded');

/* ---- where the keyboard and screen reader are ---- */
/* A new screen starts at its title. One that is drawn again keeps its place, and closing goes back to the button that opened it. */
const path=e=>{if(e.id)return'#'+CSS.escape(e.id);if(e.tagName==='SUMMARY'&&e.parentNode.dataset.g)return`[data-g="${e.parentNode.dataset.g}"]>summary`;const l=Object.entries(e.dataset).filter(([k])=>/^[a-z]+$/.test(k)).map(([k,v])=>`[data-${k}="${CSS.escape(v)}"]`).join(''),g=e.closest('.seg');return l&&(g&&g!==e?`[data-k="${g.dataset.k}"] `:'')+l};
const typed=e=>e.matches('input:not([type=checkbox]):not([type=range]),textarea,select'),seen=e=>e&&e.isConnected&&e.getClientRects().length>0;
const open0=window.open,close0=window.close;
window.open=(id,t,html)=>{const turn=sheet.id!==id,a=document.activeElement,mine=s.contains(a),back=!turn&&b.contains(a)&&!typed(a)?path(a):'';if(!sheet.id)from=a&&a!==document.body&&!mine?a:null;
  const r=open0(id,t,html),e=back&&r.querySelector(back);if(e)e.focus({preventScroll:true});else if(turn||mine&&!seen(a))h.focus({preventScroll:true});cover();return r};
window.close=()=>{const mine=s.contains(document.activeElement);close0();cover();if(mine&&seen(from))from.focus({preventScroll:true});else if(mine)document.activeElement.blur();from=null};

/* ---- SOS ---- */
/* A tall panel lies over the SOS button. While it does, its title row has one. */
const cover=()=>{const r=$('#sos').getBoundingClientRect();s2.hidden=!(sheet.id&&sheet.id!=='sos'&&!sheet.folded&&r.width&&sheet.top()<r.bottom)};
s2.onclick=()=>$('#sos').onclick();new ResizeObserver(cover).observe(s);addEventListener('resize',cover);
return{cover}})();
