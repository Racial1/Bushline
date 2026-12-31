/* The phone searches region files in Java and sorts the results in JavaScript. Both must score a name the same way. node match.js [names.tsv] */
const C=require('../assets/www/core.js'),{execFileSync:x,spawnSync}=require('child_process'),fs=require('fs'),path=require('path');
const Q=['torrence barans','algonquin national park','algonqin','long lake','lac epr','st marys','qeutico','trout','park','mud lake road','csr 2','killarny provincal park','ridge raod','x','bon ecko','hawaii volcanoes'].map(q=>C.words(q).join(' '));
let N=['torrance barrens conservation reserve','algonquin provincial park','algonquin','long lake road','lac eprouve',"st. mary's river",'st marys','quetico provincial park','trout lake','csr 2 torrance','killarney provincial park','ridge road','bon echo provincial park','batchawana lake & observation tower','xavier','12 mile lake','l’anse','hawaiʻi volcanoes national park','ｆｕｌｌ ½'];
if(process.argv[2])N=fs.readFileSync(process.argv[2],'utf8').split('\n').filter((l,i)=>l&&(i%7===0||/^(torrance|algonq|long l|killar)/.test(l))).map(l=>l.split('\t')[0]);
if(spawnSync('javac',['-version']).error){console.log('SKIP same matching in Java, needs javac');process.exit()}
const d=path.join(__dirname,'tmp/match');fs.mkdirSync(d,{recursive:true});x('javac',['-d',d,path.join(__dirname,'../src/app/bushline/Match.java'),path.join(__dirname,'MatchCheck.java')],{stdio:'pipe'});
const P=Q.flatMap(q=>N.map(n=>[q,n])),J=x('java',['-cp',d,'app.bushline.MatchCheck'],{input:P.map(p=>p.join('\t')).join('\n'),maxBuffer:1e9,stdio:['pipe','pipe','ignore']}).toString().trim().split('\n').map(Number);
const bad=P.map((p,i)=>{const m=C.match(p[0].split(' '),p[1]);return[...p,m?m.cost:-1,J[i]]}).filter(r=>r[2]!==r[3]);
console.log(bad.length||J.length!==P.length?'FAIL':'PASS','same matching in Java and JavaScript,',P.length,'pairs',bad.slice(0,5).join(' | '));
