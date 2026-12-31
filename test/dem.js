/* Dem.java's unpacking and map grid, checked against known answers. With NET=1 it also fetches real tiles and compares them with the hills the app already uses. */
const{execFileSync:x,spawnSync}=require('child_process'),fs=require('fs'),path=require('path'),ok=(n,v,i='')=>{console.log(v?'PASS':'FAIL',n,v?'':i);if(!v)process.exitCode=1};
if(spawnSync('javac',['-version']).error){console.log('SKIP sharp heights in Java, needs javac');process.exit()}
const d=path.join(__dirname,'tmp/dem');fs.mkdirSync(d,{recursive:true});x('javac',['-d',d,path.join(__dirname,'../src/app/bushline/Dem.java'),path.join(__dirname,'DemCheck.java')],{stdio:'pipe'});
const run=(...a)=>x('java',['-cp',d,'app.bushline.DemCheck',...a],{stdio:['ignore','pipe','ignore'],maxBuffer:1e8}).toString().trim().split('\n');
/* TIFF's own kind of LZW, long enough to use every code width and start a new table */
const lzw=b=>{const o=[];let buf=0n,n=0n,bits=9,t=new Map,next=258;const put=c=>{buf=buf<<BigInt(bits)|BigInt(c);n+=BigInt(bits);while(n>=8n){o.push(Number(buf>>(n-8n)&255n));n-=8n}buf&=(1n<<n)-1n};put(256);let w=-1;for(const c of b){if(w<0){w=c;continue}const k=w*256+c;if(t.has(k)){w=t.get(k);continue}put(w);t.set(k,next++);if(next===4094){put(256);t=new Map;next=258;bits=9}else if(next===1<<bits)bits++;w=c}put(w);put(257);if(n)o.push(Number(buf<<(8n-n)&255n));return Buffer.from(o)};
let s=7;const raw=Buffer.from(Array.from({length:30000},(_,i)=>i%5?(s=(s*1103515245+12345)&0x7fffffff)>>16&15:i>>8&255)),h=raw.reduce((a,c)=>(a*31+c)%1000000007,0),r=run('self',lzw(raw).toString('hex'),''+raw.length);
/* EPSG:3979 as PROJ works it out */
const[a,b]=r[0].split(' ').map(Number);ok('Canada grid matches PROJ',Math.abs(a-1277733.20)<.05&&Math.abs(b+443861.41)<.05,r[0]);ok('LZW unpacks',+r[1]===h,r[1]+' '+h);
if(process.env.NET){const f=path.join(d,'t.png'),o=run('tile','hca','15','9158','11959',f,'hus','14','3112','6166',f+'2');console.log(o.join('\n'));ok('real tiles arrive',fs.statSync(f).size>1e4&&fs.statSync(f+'2').size>1e4)}
