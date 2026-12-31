'use strict';
/* The Backup screen. The phone side (Backup.java) makes and reads the files; this only shows it. A file holds waypoints, photos, routes, tracks and trail reports,
   locked with a password that is never kept. Loading adds what is missing and changes nothing that is already on the phone. */
const backup={wait:'',file:'',
  /* Null on the website, which has no folder to save to. */
  st:()=>JSON.parse(N.bkState()||'null'),
  when:t=>{const d=new Date(t),h=d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});return(d.toDateString()===new Date().toDateString()?'today':date(t))+' at '+h},
  size:b=>b<1e6?Math.max(1,Math.round(b/1e3))+' KB':(b/1e6).toFixed(b<1e7?1:0)+' MB',
  /* "3 waypoints, 1 photo", leaving out what there is none of. */
  list:o=>[['wp','waypoint'],['ph','photo'],['rte','route'],['trk','track'],['rep','trail report']].filter(([k])=>o[k]).map(([k,n])=>`${o[k]} ${n}${o[k]>1?'s':''}`).join(', '),
  line(s){return s.busy||backup.wait==='save'?'Backing up. You can keep using the app.':s.err?'':!s.ok?'No backup yet.':!s.saved?'Nothing to back up yet. The first file is made once you save something.':`Last file: ${backup.when(s.saved)}, ${backup.size(s.size)}.${s.ok-s.saved>6e4?` Nothing new since, checked ${backup.when(s.ok)}.`:''}`},
  row(){const s=backup.st();if(!s)return'Back up and import<small>Waypoints, routes and tracks, under Saved</small>';return'Automatic backup<small>'+(!s.on?'Off. Save to a folder on this phone, or load a backup.':s.err?'<b style="color:#ff8d80">Last backup failed.</b> Tap to fix it.':'On, '+(s.every===7?'every week':'every day')+'. '+E(backup.line(s)))+'</small>'},
  secret:(id,n,x='')=>`<input class="f" id="${id}" type="password" maxlength="200" placeholder="${n}" aria-label="${n}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${x}>`,
  show(){const s=backup.st();if(!s)return $('#tabs [data-s=saved]').click();const every=seg('every',[['1','Every day'],['7','Every week']],''+s.every),load='<h3>Load a backup</h3><button class="btn" id="bl" type="button">Choose a backup file</button><p class="dim">Works on any phone with Bushline. It adds what is missing and leaves what you have as it is.</p><h3>For other apps</h3><button class="li" id="bg" type="button"><div>GPX files<small>Import and export under Saved. Without photos or a password.</small></div>›</button>';
    const b=open('backup','Backup',s.on?(s.err?`<div class="warn" role="alert"><b>The last backup failed.</b> ${E(s.err)}</div>`:'')+`<p id="bs">${E(backup.line(s))}</p>${s.err&&s.saved?`<p class="dim">Last good file: ${E(backup.when(s.saved))}.</p>`:''}<div class="row"><button class="btn a" id="bn" type="button">Back up now</button><button class="btn" id="bc" type="button" ${s.copy?'':'disabled'}>Send a copy</button></div>`+
      `<div class="warn">These files are on this phone. If it is lost or broken, so are they. Now and then, send a copy to your computer, email or cloud storage.</div><button class="li" id="bf" type="button"><div>Folder<small>${E(s.folder)}. Keeps the last 5 files.</small></div>Change</button>${every}<button class="btn r" id="bo" type="button">Turn off</button>`+load
     :`<p>Bushline can save your waypoints, photos, routes, tracks and trail reports to a folder on this phone by itself. Only files locked with your password are written. Saved maps are not included, since they can be downloaded again, and a track counts once you stop and save it.</p><button class="li" id="bf" type="button"><div>Folder<small id="bd">${E(s.folder)||'None yet. A new one inside Documents works well.'}</small></div>Choose</button>${every}`+
      backup.secret('b1','Password, at least 8 characters')+backup.secret('b2','Password again')+'<button class="btn" id="bv" type="button">Show password</button><div class="warn">Write the password down. Without it nobody can open the backup, including us.</div><button class="btn a" id="bt" type="button">Turn on</button>'+load);
    if(s.busy)backup.watch();let days=s.every;segs(b,(k,v)=>{days=+v;if(s.on)N.bkEvery(days)});
    $('#bf').onclick=()=>N.bkFolder();$('#bg').onclick=()=>$('#tabs [data-s=saved]').click();$('#bl').onclick=()=>N.bkOpen();
    if(s.on){$('#bn').disabled=s.busy||backup.wait==='save';$('#bn').onclick=()=>{backup.wait='save';N.bkNow();backup.show()};$('#bc').onclick=()=>N.bkShare();
      $('#bo').onclick=e=>{const x=e.target;if(!x.dataset.s){x.dataset.s=1;x.textContent='Tap again to turn off. Your files stay.';return}N.bkOff()};return}
    $('#bv').onclick=()=>{const t=$('#b1').type==='password'?'text':'password';$('#b1').type=$('#b2').type=t;$('#bv').textContent=t==='text'?'Hide password':'Show password'};
    $('#bt').onclick=()=>{const p=$('#b1').value;if(!backup.st().folder)return toast('Choose a folder first');if(p.length<8)return toast('Use at least 8 characters');if(p!==$('#b2').value)return toast('The two passwords are different');
      backup.wait='save';$('#bt').disabled=true;$('#bt').textContent='Turning on. This can take a while';N.bkOn(p,days)}},
  /* The daily backup can be running when this screen opens, and nothing else says when it is done. */
  watch(){clearTimeout(backup.tm);backup.tm=setTimeout(()=>{if(sheet.id!=='backup'||!backup.st().on)return;backup.st().busy?backup.watch():backup.show()},1500)},
  /* ---- loading ---- */
  ask(){open('bkfile','Load a backup',`<p>${E(backup.file)}</p>${backup.secret('bp','Password of this backup')}<p id="be" class="warn" role="alert" hidden></p><button class="btn a" id="bk1" type="button">Open</button>`);const go=()=>{const p=$('#bp').value;if(!p)return toast('Type the password');$('#be').hidden=true;$('#bk1').disabled=true;$('#bk1').textContent='Checking. This can take a while on older phones';backup.wait='read';N.bkRead(p)};$('#bk1').onclick=go;$('#bp').onkeydown=e=>{if(e.key==='Enter'&&!$('#bk1').disabled)go()};$('#bp').focus()},
  found(o){const l=backup.list(o);open('bkfile','Load a backup',`<p>${o.t?`Made ${E(backup.when(o.t))}${o.phone?' on '+E(o.phone):''}. `:''}${l?`Holds ${l}.`:'This backup is empty.'}</p><p class="dim">Only what is missing on this phone is added. Things you deleted since then come back.</p>${l?'<button class="btn a" id="bk2" type="button">Add to this phone</button>':''}`);if(l)$('#bk2').onclick=()=>{$('#bk2').disabled=true;$('#bk2').textContent='Adding';backup.wait='load';N.bkLoad()}},
  async got(e,x){const w=backup.wait;if(e!=='folder'&&e!=='open')backup.wait='';
    if(e==='state'){if(sheet.id==='backup')backup.show();const s=backup.st();if(w==='save')toast(s.err?'The backup failed':s.on?s.saved?'Backed up':'Automatic backup is on':'Automatic backup could not be turned on')}
    /* While setting up, only the folder's name changes, so a password already typed stays. */
    if(e==='folder'&&sheet.id==='backup'){if($('#bd'))$('#bd').textContent=backup.st().folder;else{backup.wait='save';backup.show()}}
    if(e==='open')toast('Opening the file');
    if(e==='file')backup.take();
    if(e==='read'&&sheet.id==='bkfile')backup.found(x);
    if(e==='err'){if(sheet.id==='bkfile'&&$('#be')){$('#be').textContent=x;$('#be').hidden=false;$('#bk1').disabled=false;$('#bk1').textContent='Open'}else{toast(x);if(sheet.id==='bkfile')backup.show()}}
    if(e==='done'){reps.m={};await reps.load();reps.redraw();S.vis.pins=1;saveS();vis.apply();wps.draw();const l=backup.list(x);toast(l?'Added '+l:'Everything in it was already on this phone');if(sheet.id==='bkfile')saved()}},
  take(){const f=N.bkTake();if(f){backup.file=f;backup.ask()}},
  /* A failed backup must not go unnoticed, also when notifications are off. Said at the start and when the app comes back, not more than every six hours. */
  told:0,start(){if(Date.now()-backup.told<216e5||!(backup.st()||{}).err)return;backup.told=Date.now();toast('The last automatic backup failed. See Settings, Backup.')}};
