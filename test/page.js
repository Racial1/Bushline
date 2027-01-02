// The browser tests get the page's files from rig.js, not from the Android code. This asks the Android code for every one of them, folders included.
const fs=require('fs'),path=require('path'),{execFileSync:x,spawnSync}=require('child_process'),ok=(n,c,d='')=>console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+d));
if(spawnSync('javac',['-version']).error){console.log('SKIP page files in Java, needs javac');process.exit()}
const d=path.join(__dirname,'tmp/page'),S=path.join(__dirname,'../src/app/bushline/'),W=path.join(__dirname,'../assets/www');fs.mkdirSync(d,{recursive:true});x('javac',['-d',d,S+'Page.java',path.join(__dirname,'PageCheck.java')],{stdio:'pipe'});
const files=fs.readdirSync(W,{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>path.relative(W,path.join(f.parentPath||f.path,f.name)).split(path.sep).join('/')),ask=l=>x('java',['-cp',d,'app.bushline.PageCheck'],{input:l.map(f=>f.replace(/\//g,'\t')).join('\n')+'\n'}).toString().trim().split('\n');
const got=ask(files).map(l=>l.split(' ')),T={js:'application/javascript',css:'text/css',txt:'text/plain',json:'application/json',jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',bin:'application/octet-stream',html:'text/html'};
let bad=files.filter((f,i)=>got[i][0]!==f);ok('the app finds every file of the page',!bad.length&&files.some(f=>f.startsWith('looks/'))&&files.some(f=>f.startsWith('bounds/')),bad.slice(0,5).join());
bad=files.filter((f,i)=>got[i][1]!==T[f.split('.').pop()]);ok('and knows its type',!bad.length,bad.slice(0,5).join());
const o=ask(['','../x','looks/../../x']);ok('no address is the first page, and none leads out of the folder',o[0]==='index.html text/html'&&o[1].startsWith('null')&&o[2].startsWith('null'),o.join());
ok('the app uses it',/Page\.file\(p\)/.test(fs.readFileSync(S+'MainActivity.java','utf8')));
