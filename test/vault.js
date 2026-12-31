/* The backup file's lock is Java only, so it is compiled and run on this computer. */
const{execFileSync:x,spawnSync}=require('child_process'),fs=require('fs'),path=require('path');
if(spawnSync('javac',['-version']).error){console.log('SKIP backup file, needs javac');process.exit()}
const d=path.join(__dirname,'tmp/vault');fs.mkdirSync(d,{recursive:true});x('javac',['-encoding','UTF-8','-d',d,path.join(__dirname,'../src/app/bushline/Vault.java'),path.join(__dirname,'VaultCheck.java')],{stdio:'pipe'});
process.stdout.write(x('java',['-cp',d,'app.bushline.VaultCheck'],{stdio:['ignore','pipe','ignore']}));
