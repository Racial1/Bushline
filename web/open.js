'use strict';
/* Map links, GPX files and backups from elsewhere, on the website: pasted, dropped on the page, or handed over by the browser. links.js and phone.js do the reading, as in the app. Loaded after the app and before site.js.
   What is handed over arrives behind the # of the address, which stays in the browser, so the web host never sees a position. */
const inbox=(()=>{
const go=f=>opened.ready(()=>{if(!share.box.hidden)share.hide();if(typeof steps!=='undefined')steps.fresh();f()});
/* A link or a text with a position in it. loud: the person asked for it, so finding nothing is said too. */
const text=(t,loud)=>{t=String(t||'').trim().slice(0,4000);if(!t||!loud&&!Links.read(t))return false;go(()=>opened.LINK(t));return true};
const files=async l=>{for(const f of l){const n=f.name.toLowerCase(),head=new TextDecoder().decode(await f.slice(0,4).arrayBuffer().catch(()=>new ArrayBuffer(0)));
    if(head==='BLBK'||n.endsWith('.bushline')){go(()=>keeper.open(f));return true}
    if(head==='BLP3'||head==='PMTi'||/\.(blp|pmtiles)$/.test(n)){N.packLoad([...l]);return true}
    if(f.size>6e7){opened.BAD('big');return true}const name=f.name.replace(/\.gpx$/i,'')||'GPX file',g=gpxIn.read(await f.text().catch(()=>''),name);if(g){go(()=>gpxIn.show(g,f.name));return true}}
  if(l.length)toast('Bushline opens GPX files, Bushline backups and trail regions');return false};

/* ---- paste ---- */
addEventListener('paste',e=>{const d=e.clipboardData,t=e.target;if(!d)return;const box=t&&t.closest&&t.closest('input,textarea,select,[contenteditable]'),s=d.getData('text');if(d.files.length&&!box){e.preventDefault();return files([...d.files])}
  /* In the search box only a link is taken over: words and coordinates are searched for as always. */
  if(box&&!(box.id==='sq'&&sheet.id==='search'&&/(geo:|https?:\/\/)\S/i.test(s)))return;if(text(s,/^\s*(geo:|https?:\/\/)\S/i.test(s)))e.preventDefault()});

/* ---- drop ---- */
{let inside=false;const veil=document.createElement('div');veil.id='drop';veil.hidden=true;veil.innerHTML='<p>Drop a GPX file, a Bushline backup or a map link</p>';document.body.append(veil);
  const takes=e=>!inside&&e.dataTransfer&&[...e.dataTransfer.types].some(t=>/^(Files|text\/uri-list|text\/plain)$/.test(t))&&!(e.target.closest&&e.target.closest('input,textarea'));
  addEventListener('dragstart',()=>inside=true);addEventListener('dragend',()=>inside=false);addEventListener('dragover',e=>{if(takes(e)){e.preventDefault();e.dataTransfer.dropEffect='copy';veil.hidden=false}});
  addEventListener('dragleave',e=>{if(!e.relatedTarget)veil.hidden=true});addEventListener('drop',e=>{veil.hidden=true;if(!takes(e))return;e.preventDefault();const d=e.dataTransfer,l=[...d.files];l.length?files(l):text(d.getData('text/uri-list').split(/\r?\n/).find(x=>x&&x[0]!=='#')||d.getData('text/plain'),true)})}

/* ---- from the browser: #open=… holds a link, such as a geo: link this site was made the map for ---- */
const hash=()=>{const m=/^#open=(.+)$/.exec(location.hash);if(!m)return;history.replaceState(history.state,'',location.pathname+location.search);let t=m[1];try{t=decodeURIComponent(t)}catch(e){}text(t,true)};
hash();addEventListener('hashchange',hash);

/* ---- its screen, under Settings ---- */
const can=!!navigator.registerProtocolHandler&&!matchMedia('(pointer:coarse)').matches;
opened.row=()=>'<button class="li" id="lk" type="button"><div>Map links and files<small>From Google Maps, Apple Maps, GPX files and others</small></div>›</button>';
N.linksSet=()=>{open('links','Map links and files',`<p>Open a place someone sent you, or a route from another app.</p><input class="f" id="lt" autocomplete="off" placeholder="Paste a map link or coordinates" aria-label="Paste a map link or coordinates"><button class="btn a" id="lo" type="button">Open link</button><p class="dim">Works with links from OpenStreetMap, Google Maps, Apple Maps, Waze, HERE WeGo, Bing Maps and Organic Maps. You can also paste one into Search.</p><h3>Files</h3><button class="btn" id="lf" type="button">Open a GPX file</button><p class="dim">You see what is in it before anything is saved. Dropping a file on the map does the same.</p>`+
    (can?'<h3>Links on other websites</h3><p>Some websites have map links that start with geo: and leave the choice of map to you. Your browser can open those in Bushline.</p><button class="btn" id="lg" type="button">Open geo: links in Bushline</button><p class="dim">Your browser asks you to confirm. You can undo it in your browser\'s settings.</p>':'')+'<div id="li"></div>');
  const f=()=>{const t=$('#lt').value.trim();t?text(t,true):$('#lt').focus()};$('#lo').onclick=f;$('#lt').onkeydown=e=>{if(e.key==='Enter')f()};
  $('#lf').onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='.gpx,.bushline,application/gpx+xml';i.onchange=()=>files([...i.files]);i.click()};
  if($('#lg'))$('#lg').onclick=()=>{try{navigator.registerProtocolHandler('geo',new URL('.',location.href).href+'#open=%s');toast('Your browser asks you now, near the address bar')}catch(e){toast('This browser can\'t do that')}}};
return{text,files}})();
