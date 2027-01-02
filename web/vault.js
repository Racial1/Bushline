/* The backup file, for the browser. The same format as Vault.java, so a file made on a phone opens here and the other way round. See there for how it is built up.
   No DOM, so test/webvault.js can compare the two. */
(function(G){'use strict';
const PIECE=1<<18,HEAD=41,TAG=16,MOST=64<<20,ROUNDS=600000,te=new TextEncoder,td=new TextDecoder,sub=crypto.subtle;
class Wrong extends Error{}
const join=l=>{const o=new Uint8Array(l.reduce((n,b)=>n+b.length,0));let at=0;for(const b of l){o.set(b,at);at+=b.length}return o};
const num=(v,n)=>{const b=new Uint8Array(n);for(let i=n-1;i>=0;i--){b[i]=v&255;v=Math.floor(v/256)}return b};
const through=async(b,s)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
const zip=t=>through(te.encode(t),new CompressionStream('gzip'));
/* Stops as soon as it gets too big, so that a small file made to swell up can't fill the memory. */
const unzip=async b=>{const r=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),l=[];let n=0;for(;;){const{done,value}=await r.read();if(done)break;n+=value.length;if(n>MOST){r.cancel().catch(()=>{});throw new Wrong('Too big')}l.push(value)}return new TextDecoder('utf-8',{fatal:true}).decode(join(l))};
const salt=()=>crypto.getRandomValues(new Uint8Array(16));
/* Slow on purpose. What comes out can be kept by the browser, but not read out of it again. */
const key=async(pass,salt,rounds=ROUNDS)=>sub.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:rounds},await sub.importKey('raw',te.encode(pass.normalize('NFC')),'PBKDF2',false,['deriveKey']),{name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
const fileKey=async(key,own,use)=>sub.importKey('raw',await sub.sign('HMAC',key,join([te.encode('bushline backup 1'),own])),'AES-GCM',false,[use]);
const alg=(head,n,last)=>({name:'AES-GCM',iv:join([new Uint8Array(7),num(n,4),num(last?1:0,1)]),additionalData:head,tagLength:128});
/* entries: [name, bytes] pairs, also one at a time from an async generator. */
async function make(entries,key,salt,rounds=ROUNDS){const own=crypto.getRandomValues(new Uint8Array(16)),head=join([te.encode('BLBK'),num(1,1),num(rounds,4),salt,own]),k=await fileKey(key,own,'encrypt'),out=[head],buf=new Uint8Array(PIECE);let at=0,n=0;
  const seal=async last=>{out.push(new Uint8Array(await sub.encrypt(alg(head,n++,last),k,buf.slice(0,at))));at=0};
  const add=async b=>{for(let o=0;o<b.length;){if(at===PIECE)await seal(false);const l=Math.min(b.length-o,PIECE-at);buf.set(b.subarray(o,o+l),at);at+=l;o+=l}};
  for await(const[q,v]of entries){const b=te.encode(q);await add(num(b.length,2));await add(b);await add(num(v.length,4));await add(v)}
  await seal(true);return new Blob(out,{type:'application/octet-stream'})}
/* The front of a file: what is needed to work out its key. */
async function front(f){const b=new Uint8Array(await f.slice(0,HEAD).arrayBuffer());if(b.length<HEAD||td.decode(b.subarray(0,4))!=='BLBK')throw new Wrong('That isn\'t a Bushline backup');if(b[4]!==1)throw new Wrong('This backup was made by a newer Bushline. Reload this page and try again.');
  const rounds=new DataView(b.buffer).getInt32(5);if(rounds<1e5||rounds>5e6)throw new Wrong('This backup is damaged');return{head:b,rounds,salt:b.slice(9,25),own:b.slice(25,HEAD)}}
/* Gives [name, bytes] pairs. Only a file that was read to its end is complete, so nothing may be used before that. */
async function*read(f,key){const h=await front(f),k=await fileKey(key,h.own,'decrypt'),S=PIECE+TAG,N=Math.max(1,Math.ceil((f.size-HEAD)/S));let buf=new Uint8Array(0),at=0,n=0;
  const piece=async()=>{if(n>=N)throw new Wrong('This backup is damaged');const b=await f.slice(HEAD+n*S,HEAD+(n+1)*S).arrayBuffer();try{buf=new Uint8Array(await sub.decrypt(alg(h.head,n,n===N-1),k,b));at=0;n++}catch(e){throw new Wrong(n?'This backup is damaged or incomplete':'Wrong password, or the file is damaged')}};
  const bytes=async l=>{const o=new Uint8Array(l);for(let i=0;i<l;){if(at===buf.length){await piece();continue}const c=Math.min(l-i,buf.length-at);o.set(buf.subarray(at,at+c),i);at+=c;i+=c}return o},int=b=>b.reduce((a,v)=>a*256+v,0);
  await piece();for(;;){while(at===buf.length){if(n>=N)return;await piece()}const q=td.decode(await bytes(int(await bytes(2)))),l=int(await bytes(4));if(l>MOST||l>f.size)throw new Wrong('This backup is damaged');yield[q,await bytes(l)]}}

/* ---- what may be in it, by the rules of Backup.java ---- */
const ours=k=>/^(wp|rte|trk|trkd|ph|rep)\/[A-Za-z0-9_.-]{1,64}$/.test(k),place=p=>Array.isArray(p)&&typeof p[0]==='number'&&typeof p[1]==='number'&&Math.abs(p[1])<=90;
const sound=(k,t)=>{try{const i=k.indexOf('/'),s=k.slice(0,i),j=JSON.parse(t);if(s==='ph')return typeof j==='string'&&/^"data:image\/[^"]*"$/.test(t);if(s==='trkd')return Array.isArray(j)&&j.length>0&&j.every(place);
  if(!j||j.id!==k.slice(i+1)||typeof j.name!=='string'&&s!=='rep')return false;if(s==='wp'||s==='rep')return place([j.x,j.y]);return s==='trk'||Array.isArray(j.c)&&j.c.length>1&&j.c.every(place)}catch(e){return false}};
const count=l=>{const o={};for(const t of['wp','rte','trk','ph','rep'])o[t]=l.filter(k=>k.startsWith(t+'/')).length;return o};
G.Vault={Wrong,ROUNDS,zip,unzip,salt,key,make,front,read,ours,sound,count};if(typeof module!=='undefined')module.exports=G.Vault;
})(typeof window!=='undefined'?window:globalThis);
