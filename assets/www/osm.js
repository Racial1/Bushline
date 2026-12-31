'use strict';
/* Corrections to OpenStreetMap. The first part only works with data, so test/osm.test.js can run it in Node. */
const Osm={
  /* Only what a visitor can judge on the spot. Access rules, shapes and new trails need more care, so those go in a note. */
  FIELDS:[['name','Name on the sign',null,'Leave it empty if there is no sign.'],
    ['surface','Surface',[['asphalt','Asphalt'],['compacted','Packed gravel, smooth'],['gravel','Loose gravel or crushed rock'],['dirt','Dirt'],['ground','Natural ground, mixed'],['grass','Grass'],['sand','Sand'],['mud','Mud, most of the year'],['rock','Bare rock']]],
    ['smoothness','What can get through',[['excellent','Anything, even roller skates'],['good','Road bikes'],['intermediate','City bikes and sports cars'],['bad','Normal cars, slowly'],['very_bad','High-clearance vehicles only'],['horrible','Off-road 4x4s only'],['very_horrible','ATVs, dirt bikes and tractors only'],['impassable','Nothing on wheels']]],
    ['tracktype','How firm it is',[['grade1','Paved or packed hard'],['grade2','Mostly firm, gravel'],['grade3','Half firm, half soft'],['grade4','Mostly soft'],['grade5','Soft all the way']]],
    ['4wd_only','4x4 required',[['yes','Yes'],['no','No']]]],
  fields:t=>Osm.FIELDS.filter(([k])=>t[k]||(k==='tracktype'?t.highway==='track':k==='4wd_only'?!/^(path|footway|cycleway|bridleway|steps)$/.test(t.highway):true)),
  label:(k,v)=>{const f=Osm.FIELDS.find(f=>f[0]===k),o=f&&f[2]&&f[2].find(o=>o[0]===v);return o?o[1]:v},
  /* The server takes at most 255 characters for a tag, and no line breaks or control characters. */
  clean:(s,n=255)=>[...String(s).replace(/[\u0000-\u001f\u007f\s]+/g,' ').trim()].slice(0,n).join(''),
  esc:s=>String(s).replace(/[&<>"\t\n\r]/g,c=>'&#'+c.charCodeAt(0)+';'),
  tag:o=>Object.entries(o).map(([k,v])=>`<tag k="${Osm.esc(k)}" v="${Osm.esc(v)}"/>`).join(''),
  changeset:(comment,by)=>`<osm><changeset>${Osm.tag({created_by:by,comment:Osm.clean(comment),source:'survey'})}</changeset></osm>`,
  /* An update replaces the whole way, so every point and every other tag goes back exactly as it came. */
  way:(w,set,cs)=>`<osm><way id="${w.id}" version="${w.version}" changeset="${cs}">${w.nodes.map(n=>`<nd ref="${n}"/>`).join('')}${Osm.tag({...w.tags,...set})}</way></osm>`,
  /* What would change on the live map. "moved" means someone changed it there since the copy on this phone. */
  diff:(live,d)=>Object.entries(d.set).filter(([k,v])=>(live[k]||'')!==v).map(([k,v])=>({k,now:live[k]||'',to:v,moved:(live[k]||'')!==(d.was[k]||'')})),
  comment:(ch,n)=>`Corrected ${ch.map(c=>({name:'the name',surface:'the surface',smoothness:'the smoothness',tracktype:'the track type','4wd_only':'whether a 4x4 is needed'})[c.k]).join(', ').replace(/, ([^,]*)$/,' and $1')} of ${n||'an unnamed trail'} from a visit`,
  noteText:(d,by)=>`${d.text}${d.url?`\n\nAbout: ${d.n?d.n+', ':''}${d.url}`:''}\n\nSent with ${by}`,
  notesAround:([x,y])=>`notes.json?bbox=${[x-.003,y-.002,x+.003,y+.002].map(v=>v.toFixed(5)).join(',')}&closed=0&limit=20`,
  why:(c,x)=>{const m=Osm.clean(String(x||'').replace(/<[^>]*>/g,' '),200);return c===0?'The connection dropped.':c===401?'OpenStreetMap signed you out. Sign in again.':c===403?'OpenStreetMap refused this'+(m?': '+m:'. Open openstreetmap.org to see if your account has a message.'):c===404||c===410?'This is no longer on OpenStreetMap.':c===429?'OpenStreetMap asks you to slow down. Try again later.':c>=500?'OpenStreetMap is having trouble. Try again later.':'OpenStreetMap said no'+(m?': '+m:' ('+c+')')}};
if(typeof module!=='undefined')module.exports=Osm;

/* The screens. Everything is written on the phone first, with or without signal. Nothing is sent until its own review screen is confirmed. */
const fixer={
  st(){try{return JSON.parse(N.osm())}catch(e){return{}}},by:()=>'Bushline '+N.version(),
  call:(m,path,body='')=>new Promise(ok=>{const id=jid++;wait[id]=async c=>{let x='';try{x=await(await fetch('/result/'+id)).text()}catch(e){}ok({c,x,get j(){try{return JSON.parse(x)}catch(e){return null}}})};N.osmCall(id,m,path,body)}),
  save:d=>put('fix/'+d.id,d),async all(){return(await Promise.all(keys('fix/').map(kv))).filter(Boolean).sort((a,b)=>b.t-a.t)},
  waiting:l=>l.filter(d=>d.state!=='sent').length,
  title:d=>d.kind==='tags'?(d.n||'Unnamed trail'):d.n||'Note on the map',
  sub:d=>(d.kind==='tags'?'Details':'Note')+' · '+(d.state==='sent'?'sent '+date(d.at):d.state==='maybe'?'check if it was sent':'not sent yet'),
  test:s=>s.dev?'<div class="warn">Test server. Nothing sent from here reaches the real map.</div>':'',

  /* Account and everything written so far. */
  async show(){const s=fixer.st(),l=await fixer.all(),b=open('osm','OpenStreetMap',fixer.test(s)+
      (s.in?`<p>Signed in as <b>${E(s.name||'your account')}</b>.</p>`:'<p>OpenStreetMap is the public map most of these trails come from. Sign in with your own free account to send corrections from Bushline.</p><p class="dim">You sign in on openstreetmap.org, so Bushline never sees your password. Everything else in Bushline works without this.</p>')+
      (l.length?'<h3>Your corrections</h3>'+l.map((d,i)=>`<button class="li" data-i="${i}"><div>${E(fixer.title(d))}<small>${E(fixer.sub(d))}</small></div>›</button>`).join(''):'<p class="dim">To correct something, tap a trail or place on the map, then Something wrong here? For something missing, press and hold that spot.</p>')+
      (s.in?'<button class="btn r" data-d="out">Sign out</button>':'<button class="btn a" data-d="in">Sign in on openstreetmap.org</button>'));
    b.onclick=e=>{const i=e.target.closest('[data-i]'),d=e.target.dataset.d;if(i)fixer.review(l[+i.dataset.i]);if(d==='in')fixer.signIn();if(d==='out'){N.osmOut();toast('Signed out');fixer.show()}}},
  signIn(back){if(!N.online())return toast('Connect to the internet to sign in');fixer.back=back||fixer.show;N.osmIn()},
  ev(s,x){if(s==='ok'){toast('Signed in to OpenStreetMap');const f=fixer.back||fixer.show;fixer.back=null;f()}else toast(x||'Sign-in did not work')},

  /* Details of a trail. Starts from the copy on this phone, so it works with no signal. */
  tags(o,p,n,back){const t=o.t,f=Osm.fields(t),b=open('osmt','Correct the details',`<p>${E(n||'Unnamed trail')}</p><p class="dim">Change only what you saw there yourself. For anything else, leave a note.</p>`+
      f.map(([k,l,opt,hint])=>{const v=t[k]||'';return`<h3>${l}</h3>`+(opt?`<select class="f" data-k="${k}" aria-label="${l}">${v?'':'<option value="">Not on the map yet</option>'}${v&&!opt.some(x=>x[0]===v)?`<option value="${E(v)}" selected>${E(v)}</option>`:''}${opt.map(x=>`<option value="${x[0]}" ${x[0]===v?'selected':''}>${x[1]}</option>`).join('')}</select>`:`<input class="f" data-k="${k}" aria-label="${l}" maxlength="255" value="${E(v)}">${v?'':`<p class="dim">${hint}</p>`}`)}).join('')+
      '<button class="btn a" data-d="go">Review</button><button class="btn" data-d="back">Back</button>');
    b.onclick=e=>{const c=e.target.dataset.d;if(c==='back')back();if(c==='go'){const set={},was={};b.querySelectorAll('[data-k]').forEach(i=>{const k=i.dataset.k,v=Osm.clean(i.value);if(v&&v!==(t[k]||'')){set[k]=v;was[k]=t[k]||''}});
      if(!Object.keys(set).length)return toast('Nothing changed yet');const d={id:uid(),t:Date.now(),kind:'tags',p,n,way:+o.i,url:origin(o).osm,set,was,state:'draft'};fixer.save(d);fixer.review(d)}}},

  /* A note that mappers in the area can read and act on. Also the way to report a trail that is missing. */
  note(o,p,n,back){const b=open('osmn',o?'Leave a note':'Something missing here?',`<p>${o?'Say what is wrong and what you saw there.':'Say what is here, such as a trail, gate or campsite, and where it goes.'} OpenStreetMap volunteers read these and fix the map.</p><textarea class="f" id="ot" rows="4" maxlength="1500" aria-label="Your note" placeholder="${o?'The bridge is gone, so trucks can\'t cross':'A 4x4 track starts here and goes north to the lake'}"></textarea><p class="dim">The note is public and shows this position. Leave out names, phone numbers and private places.</p><button class="btn a" data-d="go">Review</button><button class="btn" data-d="back">Back</button>`);
    b.onclick=e=>{const c=e.target.dataset.d;if(c==='back')back();if(c==='go'){const text=$('#ot').value.trim();if(text.length<10)return toast('Write a bit more, so a stranger can understand it');
      const d={id:uid(),t:Date.now(),kind:'note',p:[+p[0].toFixed(6),+p[1].toFixed(6)],n:o?n:'',url:o?origin(o).osm:'',text,state:'draft'};fixer.save(d);fixer.review(d)}}},

  /* The one place anything can be sent from. It compares with the live map first, one correction at a time. */
  async review(d,msg){const s=fixer.st(),on=N.online(),tags=d.kind==='tags',sent=d.state==='sent';let live=null,ch=[],near=[],bad='',done=false;const tick=fixer.tick=(fixer.tick||0)+1,here=()=>sheet.id==='osmr'&&fixer.tick===tick;
    const del='<button class="btn r" data-d="x">Delete</button>',wire=(b,more={})=>{b.onclick=e=>{const c=e.target.dataset.d;if(c==='x'){if(!e.target.dataset.s){e.target.dataset.s=1;e.target.textContent=sent?'Tap again to remove it from this list':'Tap again to delete';return}N.del('fix/'+d.id);fixer.show()}if(c==='in')fixer.signIn(()=>fixer.review(d));if(c==='list')fixer.show();if(c==='re')fixer.review(d);if(more[c])more[c]()}};
    const mine=tags?`<table>${Object.entries(d.set).map(([k,v])=>`<tr><td>${Osm.FIELDS.find(f=>f[0]===k)[1]}</td><td>${E(Osm.label(k,v))}</td></tr>`).join('')}</table>`:`<p style="white-space:pre-wrap">${E(d.text)}</p>`,head=fixer.test(s)+(msg?`<div class="warn" role="alert">${E(msg)}</div>`:'');
    if(sent)return wire(open('osmr',fixer.title(d),`${mine}<p>Sent to OpenStreetMap ${date(d.at)}. It reaches Bushline after your region is next rebuilt and you tap Update.</p>${d.link?`<a class="btn" href="${E(d.link)}">See it on OpenStreetMap</a>`:''}<button class="btn" data-d="list">All corrections</button>${del}`));
    if(!on||!s.in)return wire(open('osmr','Saved on this phone',head+mine+(on?'<p>Sign in to check it against the live map and send it.</p><button class="btn a" data-d="in">Sign in on openstreetmap.org</button>':'<p>No signal, so nothing was sent. Later, open Saved, then Map corrections, to review and send it.</p>')+`<button class="btn" data-d="list">All corrections</button>${del}`));
    open('osmr','Review',head+'<p>Checking the live map</p>');
    if(tags){const r=await fixer.call('GET',`way/${d.way}/full.json`),e=r.c===200&&r.j&&r.j.elements||[];live=e.find(x=>x.type==='way'&&x.id===d.way);if(!live||!live.tags||!live.tags.highway)bad=r.c===200?'This is no longer mapped as a trail or road. Delete this and leave a note instead.':Osm.why(r.c,r.x);else{const at=new Map(e.filter(x=>x.type==='node').map(x=>[x.id,[x.lon,x.lat]]));live.len=C.length(live.nodes.map(i=>at.get(i)).filter(Boolean));ch=Osm.diff(live.tags,d);done=!ch.length}}
    else{const r=await fixer.call('GET',Osm.notesAround(d.p));if(r.c!==200||!r.j)bad=Osm.why(r.c,r.x);else{near=(r.j.features||[]).map(f=>f.properties).filter(n=>n.comments&&n.comments[0]);const m=d.state==='maybe'&&near.find(n=>(n.comments[0].text||'').trim()===Osm.noteText(d,d.by||fixer.by()).trim());if(m)return here()&&fixer.sent(d,s.web+'/note/'+m.id)}}
    if(!here())return;
    if(bad)return wire(open('osmr','Review',fixer.test(s)+`<div class="warn" role="alert">${E(bad)}</div>${mine}${fixer.st().in?'<button class="btn" data-d="re">Try again</button>':'<button class="btn a" data-d="in">Sign in on openstreetmap.org</button>'}<button class="btn" data-d="list">All corrections</button>${del}`));
    if(done){if(d.state==='maybe')return fixer.sent(d,d.cs?s.web+'/changeset/'+d.cs:d.url);return wire(open('osmr','Already correct',fixer.test(s)+`${mine}<p>The live map already says this, so there is nothing to send. Your copy catches up after your region is next rebuilt and you tap Update.</p><button class="btn" data-d="list">All corrections</button>${del}`))}
    const b=open('osmr','Review',head+(tags?`<p>${E(live.tags.name||'Unnamed trail')}, ${km(live.len)} long. This changes the whole piece, not only where you tapped. If only part of it is different, leave a note instead.</p><table>${ch.map(c=>`<tr><td>${Osm.FIELDS.find(f=>f[0]===c.k)[1]}</td><td>${c.now?`<s>${E(Osm.label(c.k,c.now))}</s><br>`:''}<b>${E(Osm.label(c.k,c.to))}</b></td></tr>`).join('')}</table>${ch.some(c=>c.moved)?'<div class="warn">Someone changed this on OpenStreetMap after your copy was made. Check that yours is still right.</div>':''}<h3>What to tell other mappers</h3><textarea class="f" id="oc" rows="2" maxlength="255" aria-label="What to tell other mappers">${E(Osm.comment(ch,live.tags.name))}</textarea>`:
      `<p style="white-space:pre-wrap">${E(Osm.noteText(d,fixer.by()))}</p><p class="dim">At ${pos(d.p)}</p>${near.length?`<div class="warn"><b>Open notes close by. Don't send the same thing twice.</b>${near.slice(0,3).map(n=>'<br>'+E(Osm.clean(n.comments[0].text,140))).join('')}</div>`:''}`)+
      `<label class="t"><span>I saw this there myself<small>Not from another map, app or guidebook, or the government trails in Bushline</small></span><input type="checkbox" id="ok"></label><p class="dim">This goes on the public map${s.name?' as '+E(s.name):''}, for everyone. Bushline can't take it back.</p><button class="btn a" data-d="go" id="og" disabled>Send to OpenStreetMap</button><button class="btn" data-d="list">Not now</button>${del}`);
    $('#ok').onchange=e=>{e.stopPropagation();$('#og').disabled=!e.target.checked};
    wire(b,{go:async()=>{if($('#og').disabled)return;const note=tags?Osm.clean($('#oc').value):'';if(tags&&note.length<5)return toast('Say in a few words what you changed');b.querySelectorAll('button,input,textarea').forEach(x=>x.disabled=true);$('#og').textContent='Sending';
      tags?await fixer.sendTags(d,live,Object.fromEntries(ch.map(c=>[c.k,c.to])),note):await fixer.sendNote(d)}})},
  sent(d,link){d.state='sent';d.at=Date.now();d.link=link;fixer.save(d);toast('Sent. Thank you.');if(sheet.id==='osmr')fixer.review(d)},
  fail(d,m){fixer.save(d);sheet.id==='osmr'?fixer.review(d,m):toast(m)},
  /* "maybe" is stored before sending. If the answer never arrives, the next review looks on the live map before anything can go out twice. */
  async sendNote(d){d.state='maybe';d.by=fixer.by();fixer.save(d);const r=await fixer.call('POST','notes.json',JSON.stringify({lat:d.p[1],lon:d.p[0],text:Osm.noteText(d,d.by)}));
    if(r.c===200)return fixer.sent(d,fixer.st().web+'/note/'+(r.j&&r.j.properties?r.j.properties.id:''));if(r.c&&r.c<500)d.state='draft';fixer.fail(d,Osm.why(r.c,r.x))},
  async sendTags(d,live,set,comment){const c=await fixer.call('PUT','changeset/create',Osm.changeset(comment,fixer.by())),cs=c.x.trim();if(c.c!==200||!/^\d+$/.test(cs))return fixer.fail(d,Osm.why(c.c,c.x));
    d.state='maybe';d.cs=cs;fixer.save(d);const r=await fixer.call('PUT','way/'+live.id,Osm.way(live,set,cs));await fixer.call('PUT','changeset/'+cs+'/close');
    if(r.c===200)return fixer.sent(d,fixer.st().web+'/changeset/'+cs);if(r.c&&r.c<500)d.state='draft';fixer.fail(d,r.c===409?'Someone else just changed this trail. Nothing was sent. Check it again.':Osm.why(r.c,r.x))}};
if(typeof window!=='undefined'&&window.nat)nat.osm=fixer.ev;
