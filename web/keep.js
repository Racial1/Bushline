'use strict';
/* Backup on the website: the browser's answer to Backup.java, and its own Backup screen. The files are the phone's (vault.js), so they also carry everything between the app and the website.
   Chrome and Edge on a computer can write to a folder the person picks, and ask again for leave in later visits unless told to remember. Other browsers can't, so there the file goes to the downloads.
   Everything happens while this page is open: a website can't run on its own. The password is never kept, and the key made from it can't be read out of the browser. Loaded after the app and before site.js. */
const keeper=(()=>{
const DAY=864e5,KEEP=5,DIR=!!window.showDirectoryPicker,ALL=['wp/','ph/','rte/','trkd/','trk/','rep/'];
const o={on:false,every:1,ok:0,saved:0,size:0,err:'',files:[]};let busy=false,wait=null,file=null,found=null,db=null;
const ask=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),store=m=>db.transaction('k',m).objectStore('k');
const ready=(async()=>{try{const r=indexedDB.open('bushline-backup',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');db=await ask(r);Object.assign(o,await ask(store('readonly').get('bk')))}catch(e){db=null}})();
const save=async x=>{Object.assign(o,x);if(!db)throw Error('No storage');await ask(store('readwrite').put({...o},'bk'))};
/* Another open tab may have backed up or changed the settings meanwhile. */
const fresh=async()=>{await ready;if(db)Object.assign(o,await ask(store('readonly').get('bk')).catch(()=>({})))};
const tell=(e,x)=>nat.bk(e,x),mine=()=>ALL.flatMap(p=>JSON.parse(N.keys(p))).filter(Vault.ours),raw=async k=>{const r=await fetch('/kv?k='+encodeURIComponent(k));return r.ok?r.text():null};
const me=()=>{const u=navigator.userAgent,d=navigator.userAgentData,b=d&&d.brands.map(x=>x.brand).find(x=>/Edge|Opera|Brave|Google Chrome/.test(x));return(b?b.replace(/^(Google|Microsoft) /,''):/Edg/.test(u)?'Edge':/Firefox|FxiOS/.test(u)?'Firefox':/Chrome|CriOS/.test(u)?'Chrome':/Safari/.test(u)?'Safari':'Browser')+(/iPhone|iPad/.test(u)?' on iPhone':/Android/.test(u)?' on Android':/Windows/.test(u)?' on Windows':/Mac/.test(u)?' on Mac':/Linux|CrOS/.test(u)?' on Linux':'')};
const hex=b=>[...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,'0')).join(''),two=n=>String(n).padStart(2,'0');
/* What has to be in the file, and a fingerprint of it, so that nothing is written when nothing changed. */
const gather=async()=>{const l=[],te=new TextEncoder,h=[];for(const k of mine()){const t=await raw(k);if(t==null)continue;l.push([k,t]);h.push(k+' '+hex(await crypto.subtle.digest('SHA-256',te.encode(t))))}return{l,sum:hex(await crypto.subtle.digest('SHA-256',te.encode(h.join('\n'))))}};
const pack=async(l,key,salt,rounds)=>{const t=Date.now(),d=new Date(t),te=new TextEncoder,blob=await Vault.make((async function*(){yield['meta',te.encode(JSON.stringify({...Vault.count(l.map(e=>e[0])),t,phone:me()}))];for(const[k,v]of l)yield[k,await Vault.zip(v)]})(),key,salt,rounds);
  return{blob,t,name:`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())} ${two(d.getHours())}${two(d.getMinutes())} Bushline ${me()}.bushline`}};
const give=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
const leave=async()=>o.dir?o.dir.queryPermission({mode:'readwrite'}).catch(()=>'denied'):'granted';
const why=e=>e&&e.name==='NotFoundError'?'The backup folder is gone. Choose another one.':e&&e.name==='QuotaExceededError'?'Not enough free space for the backup':e&&(e.name==='NotAllowedError'||e.name==='SecurityError')?'Your browser didn\'t let Bushline write to the backup folder. Press Back up now and allow it.':e instanceof Vault.Wrong?'The backup could not be read back from the folder. Choose another one.':'Bushline couldn\'t save the backup. Press Back up now to try again.';

/* Into the folder. A file only counts once it has been read back and opens. Only files made by this browser are ever deleted. */
const toFolder=async(p,key,n)=>{const h=await o.dir.getFileHandle(p.name,{create:true});try{const w=await h.createWritable();try{await w.write(p.blob);await w.close()}catch(e){await w.abort().catch(()=>{});throw e}let c=0;for await(const e of Vault.read(await h.getFile(),key))if(e)c++;if(c!==n+1)throw new Vault.Wrong('Incomplete')}catch(e){await o.dir.removeEntry(p.name).catch(()=>{});throw e}
  const files=[...o.files.filter(f=>f!==p.name),p.name];while(files.length>KEEP)await o.dir.removeEntry(files.shift()).catch(()=>{});return files};
const there=async()=>{if(!o.files.length)return false;if(!o.dir)return true;try{await o.dir.getFileHandle(o.files[o.files.length-1]);return true}catch(e){if(e.name==='NotFoundError'){for await(const x of o.dir.keys())break;return false}throw e}};
/* by: the person pressed something, so the browser may ask them. Otherwise whatever needs a click waits for the next one. */
const run=by=>{if(busy)return busy;wait=null;const job=async()=>{await fresh();if(!o.on)return;
    try{if(o.dir&&await leave()!=='granted'){if(!by)return later();if(await o.dir.requestPermission({mode:'readwrite'})!=='granted')throw Object.assign(Error(),{name:'NotAllowedError'})}
      const{l,sum}=await gather();if(!l.length||sum===o.sum&&await there()&&!(by&&!o.dir))return await save({ok:Date.now(),err:''});
      const p=await pack(l,o.key,o.salt,o.rounds),done=x=>save({ok:Date.now(),err:'',sum,saved:p.t,size:p.blob.size,...x});
      if(o.dir)return await done({files:await toFolder(p,o.key,l.length)});
      if(!by)return wait={go:async()=>{give(p.blob,p.name);await done({files:[p.name]}).catch(()=>{});toast('Backup saved to your downloads')}};
      give(p.blob,p.name);await done({files:[p.name]})}catch(e){await save({err:why(e)}).catch(()=>{o.err=why(e)})}};
  /* One tab at a time. */
  busy=(navigator.locks?navigator.locks.request('bushline-backup',by?{}:{ifAvailable:true},g=>g&&job()):job()).catch(()=>{}).finally(()=>{busy=false;tell('state')});return busy};
/* Leave for the folder is asked at the next click, because browsers only allow it then. */
const later=()=>{wait={go:()=>run(true)};toast(`Backup is due. At your next click, your browser asks about the folder ${o.dir.name}.`)};
addEventListener('click',()=>{const w=wait;wait=null;if(w&&o.on)w.go()},true);
const due=()=>{const n=Date.now()-o.ok;return o.on&&!busy&&!wait&&(n<0||n>o.every*DAY)};
/* After a failure it tries once more in each visit, and doesn't keep asking. */
let tried=false;const look=async()=>{await fresh();if(!o.on||document.visibilityState!=='visible'||o.err&&tried)return;if(due()||o.err&&!busy&&!wait){tried=true;run()}};ready.then(()=>{setTimeout(look,12e3);setInterval(look,18e5)});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(look,3e3)});

Object.assign(N,{
  bkState:()=>JSON.stringify({on:o.on,folder:o.dir?o.dir.name:o.on||!DIR?'Downloads':'',dir:!!o.dir,every:o.every,ok:o.ok,saved:o.saved,size:o.size,err:o.err,busy:!!busy,copy:o.on}),
  async bkFolder(){let d;try{d=await showDirectoryPicker({id:'bushline',mode:'readwrite',startIn:'documents'})}catch(e){if(e.name!=='AbortError')toast('That folder can\'t be used. Choose another one.');return}await fresh();await save({dir:d,files:[],sum:'',saved:0,size:0,err:''}).catch(()=>{o.dir=d});tell('folder');if(o.on)run(true)},
  async bkOn(pass,every){await fresh();const salt=Vault.salt();try{await save({on:true,every,key:await Vault.key(pass,salt),salt,rounds:Vault.ROUNDS,sum:'',err:''})}catch(e){o.on=false;o.key=null;toast('This browser isn\'t keeping settings, so automatic backup can\'t be turned on. You can still make a file.');return tell('state')}
    /* Asks the browser not to clear this site's data when space runs short. */
    if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});await run(true)},
  async bkOff(){await fresh();wait=null;await save({on:false,key:null,salt:null,sum:'',err:''}).catch(()=>{});tell('state')},
  async bkEvery(every){await fresh();save({every}).catch(()=>{})},
  bkNow:()=>run(true),bkTake:()=>'',
  bkOpen(){const i=document.createElement('input');i.type='file';i.onchange=()=>i.files[0]&&keeper.open(i.files[0]);i.click()},
  async bkRead(pass){const f=file;try{if(!f)throw new Vault.Wrong('Choose the file again');const h=await Vault.front(f),key=await Vault.key(pass,h.salt,h.rounds),m=new Map;let meta={};
      for await(const[k,v]of Vault.read(f,key)){if(k==='meta'){try{meta=JSON.parse(new TextDecoder().decode(v))}catch(e){}continue}if(!Vault.ours(k))continue;let t;try{t=await Vault.unzip(v)}catch(e){continue}if(Vault.sound(k,t))m.set(k,t)}
      if(f!==file)return;found=m;tell('read',{...Vault.count([...m.keys()]),t:+meta.t||0,phone:typeof meta.phone==='string'?meta.phone.slice(0,60):''})}catch(e){tell('err',e instanceof Vault.Wrong?e.message:'That file couldn\'t be read')}},
  /* Adds what this browser doesn't have. Anything already here stays as it is. A place that is here and never had a photo doesn't get one. */
  async bkLoad(){if(!found)return tell('err','Choose the file again');const had=new Set(mine()),add=[];for(const[k,t]of found){if(had.has(k))continue;if(k.startsWith('ph/')&&had.has('wp/'+k.slice(3))){let w=null;try{w=JSON.parse(await raw('wp/'+k.slice(3)))}catch(e){}if(!w||!w.ph)continue}add.push([k,t])}
    for(const[k,t]of add)N.put(k,t);found=file=null;tell('done',Vault.count(add.map(e=>e[0])))}});

return{DIR,
  /* A file from the picker, or dropped on the page. */
  async open(f){try{await Vault.front(f)}catch(e){return toast(e instanceof Vault.Wrong?e.message:'That file couldn\'t be read')}file=f;found=null;backup.file=f.name;backup.ask()},
  /* One file, now, without turning anything on. pass: '' uses the automatic backup's password. */
  async once(pass){await fresh();const{l}=await gather();if(!l.length)return toast('You have nothing saved yet');const s=pass?Vault.salt():o.salt,p=await pack(l,pass?await Vault.key(pass,s):o.key,s,pass?Vault.ROUNDS:o.rounds),f=new File([p.blob],p.name,{type:'application/octet-stream'});
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[f]}))try{return await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')return}give(p.blob,p.name);toast('The file is in your downloads')}}})();

/* ---- the screen ---- */
backup.row=()=>{const s=backup.st();return'Backup and phone<small>'+(s.err?'<b style="color:#ff8d80">Last backup failed.</b> Click to fix it.':(s.on?'Automatic, '+(s.every===7?'every week':'every day')+'. '+E(backup.line(s)):'Save copies by itself, or move everything to or from the app'))+'</small>'};
backup.line=s=>s.busy||backup.wait==='save'?'Backing up. You can keep using the map.':s.err?'':!s.ok?'No backup yet.':!s.saved?'Nothing to back up yet. The first file is made once you save something.':`Last file: ${backup.when(s.saved)}, ${backup.size(s.size)}.${s.ok-s.saved>6e4?` Nothing new since, checked ${backup.when(s.ok)}.`:''}`;
backup.show=()=>{const s=backup.st(),D=keeper.DIR,every=seg('every',[['1','Every day'],['7','Every week']],''+s.every),
  fold=D?`<button class="li" id="bf" type="button"><div>Folder<small id="bd">${s.dir?E(s.folder)+(s.on?'. Keeps the last 5 files.':''):'None yet. A new one inside Documents works well.'}</small></div>${s.dir?'Change':'Choose'}</button>`:'',
  move=`<h3>To a phone</h3><p>Make one file with everything you saved and send it to the phone. In the Bushline app, open Settings, Backup, then Choose a backup file.</p>${s.on?'<p class="dim">It opens with the password of your automatic backup.</p>':''}<button class="btn" id="bc" type="button">Make one file now</button><h3>From a phone or another browser</h3><p>In the app, open Settings, Backup, then Send a copy. Open that file here, or drop it on the map.</p><button class="btn" id="bl" type="button">Choose a backup file</button><p class="dim">It adds what is missing and leaves what you have as it is.</p>`;
  const b=open('backup','Backup and phone',s.on?(s.err?`<div class="warn" role="alert"><b>The last backup failed.</b> ${E(s.err)}</div>`:'')+`<p id="bs">${E(backup.line(s))}</p>${s.err&&s.saved?`<p class="dim">Last good file: ${E(backup.when(s.saved))}.</p>`:''}<button class="btn a" id="bn" type="button">Back up now</button>${fold}${every}<p class="dim">${s.dir?'Backups are made while Bushline is open. Your browser may ask about the folder again. Choose to allow it on every visit and it won\'t.':'Backups are made while Bushline is open, and go to your browser\'s downloads at your next click. Old files there are yours to delete.'}</p><button class="btn r" id="bo" type="button">Turn off</button>`+move
    :`<p>Bushline can save your places, routes, tracks and trail reports ${D?'to a folder on this computer':'to your browser\'s downloads'} by itself, whenever something changed. The files are locked with your password and also open in the phone app.</p>${fold}${every}`+backup.secret('b1','Password, at least 8 characters')+backup.secret('b2','Password again')+`<button class="btn" id="bv" type="button">Show password</button><div class="warn">Write the password down. Without it nobody can open the file, including us.</div><button class="btn a" id="bt" type="button">Turn on automatic backup</button>`+move);
  if(s.busy)backup.watch();let days=s.every;segs(b,(k,v)=>{days=+v;if(s.on)N.bkEvery(days)});if($('#bf'))$('#bf').onclick=()=>N.bkFolder();$('#bl').onclick=()=>N.bkOpen();
  const pass=()=>{const p=$('#b1').value;if(p.length<8){$('#b1').focus();toast('Type a password of at least 8 characters for the file');return''}if(p!==$('#b2').value){$('#b2').focus();toast('The two passwords are different');return''}return p};
  $('#bc').onclick=async()=>{const p=s.on?'':pass(),x=$('#bc');if(!s.on&&!p)return;x.disabled=true;x.textContent='Making the file';try{await keeper.once(p)}catch(e){toast('The file couldn\'t be made')}x.disabled=false;x.textContent='Make one file now'};
  if(s.on){$('#bn').disabled=s.busy||backup.wait==='save';$('#bn').onclick=()=>{backup.wait='save';N.bkNow();backup.show()};
    $('#bo').onclick=e=>{const x=e.target;if(!x.dataset.s){x.dataset.s=1;x.textContent='Click again to turn off. Your files stay.';return}N.bkOff()};return}
  $('#bv').onclick=()=>{const t=$('#b1').type==='password'?'text':'password';$('#b1').type=$('#b2').type=t;$('#bv').textContent=t==='text'?'Hide password':'Show password'};
  $('#bt').onclick=()=>{if(D&&!s.dir&&!backup.st().dir)return toast('Choose a folder first');const p=pass();if(!p)return;backup.wait='save';$('#bt').disabled=true;$('#bt').textContent='Turning on';N.bkOn(p,days);$('#b1').value=$('#b2').value=''}};
