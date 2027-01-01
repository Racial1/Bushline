/* The recording notification works out its distance in Java, the Record screen in JavaScript. Both must say the same, on made-up drives with stops, crawls, jumps and pauses. */
const C=require('../assets/www/core.js'),{execFileSync:x,spawnSync}=require('child_process'),fs=require('fs'),path=require('path');
if(spawnSync('javac',['-version']).error){console.log('SKIP same distance in Java, needs javac');process.exit()}
const d=path.join(__dirname,'tmp/trip');fs.mkdirSync(d,{recursive:true});x('javac',['-d',d,path.join(__dirname,'../src/app/bushline/Trip.java'),path.join(__dirname,'TripCheck.java')],{stdio:'pipe'});
let seed=7;const R=()=>(seed=seed*16807%2147483647)/2147483647;
const drive=()=>{const o=[];let t=1.8e12,a=-77.9,b=45.05,v=0,h=0,left=0,off=false;for(let i=0;i<4000;i++){if(left--<=0){v=[0,0,.2,.7,3,14,30][Math.floor(R()*7)];left=R()*400;h=R()*6.28}t+=1000*(R()<.02?Math.round(R()*400):1+Math.floor(R()*3));
  if(R()<.004){off=!off;o.push([t,0,0,0,off?-1:-2]);continue}const s=v*2;h+=(R()-.5)*.3;a+=Math.sin(h)*s/78800;b+=Math.cos(h)*s/111200;const n=()=>(R()-.5)*(v?4:12),jump=R()<.003?.05:0;o.push([R()<.005?t-5000:t,a+n()/78800+jump,b+n()/111200,Math.max(0,v+(R()-.5)*.4),4+R()*30])}return o};
const km=(m,i)=>i?(m<304.8?Math.round(m/.3048/10)*10+' ft':(m/1609.344).toFixed(m<16093.44?1:0)+' mi'):m<1000?Math.round(m/10)*10+' m':(m/1000).toFixed(m<1e4?1:0)+' km';
const D=[...Array(12)].map(drive),J=x('java',['-cp',d,'app.bushline.TripCheck'],{input:D.map(l=>l.map(r=>r.join(' ')).join('\n')).join('\n-\n')+'\n',maxBuffer:1e9}).toString().trim().split('\n');
let i=0,bad=[],far=0;for(const l of D){const t=C.trip();l.forEach((r,n)=>{t.add([n,r[0],r[1],r[2],0,r[3],r[4]]);const[m,o,p,...w]=J[i++].split(' ');if(n%7&&n<l.length-1)return;const d=C.sum(t.pts).d;far=Math.max(far,d);if(Math.abs(d-m)>.01||+o!==t.off||+p!==t.paused||w.join(' ')!==km(d)+'|'+km(d,1))bad.push([n,d,m,w.join(' '),t.off,o].join())})}
console.log(bad.length||far<5e3?'FAIL':'PASS','same distance in Java and JavaScript,',i,'rows, longest',Math.round(far/1e3),'km',bad.slice(0,4).join(' | '));
