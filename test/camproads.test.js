/* Where a forest map allows camping beside a road. No browser needed. */
const K=require('../assets/www/camproads.js'),C=require('../assets/www/core.js'),A=require('assert');let n=0;const t=(name,f)=>{f();n++;console.log('PASS',name)};
const real=require('../assets/www/camproads.json'),copy=()=>JSON.parse(JSON.stringify(real));
const FS='US Forest Service motor vehicle map',w=(id,forest,x={},g=[-11580000,4400000,-11579000,4400000])=>({i:'mvr1_0',who:FS,n:'A',g,t:{Rule:'Roads open to all Vehicles, Yearlong','Route number':id,Forest:forest+' National Forest',...x}});
t('eight forests, each with a distance, a source and a date',()=>{const f=real.f;A.deepEqual(Object.keys(f).sort(),['Boise','Caribou-Targhee','Dixie','Fishlake','Manti-La Sal','Payette','Salmon-Challis','Uinta-Wasatch-Cache']);
  for(const[k,x]of Object.entries(f)){A([150,300].includes(x.ft),k);A(!!x.all!==!!x.some,k);A(x.m.length,k);for(const m of x.m){A(m[0]&&/^20(15|2\d)-(0\d|1[0-2])$/.test(m[1])&&/^https:\/\/usfs-public\.box\.com\/\S+\.pdf$/.test(m[2])&&m[3]>0&&m[4][0].length>=8,k+m[0])}}});
t('points lie in the forest they belong to',()=>{for(const f of Object.values(real.f))for(const q of Object.values(f.p||{})){let x=0,y=0;for(let i=0;i<q.length;i+=2){x+=q[i];y+=q[i+1];A(x>-1175000&&x<-1095000&&y>370000&&y<460000,x+' '+y)}}});
t('roads the maps take out are not marked',()=>{const f=real.f;A(f['Manti-La Sal'].no.includes('50089'));for(const i of['50073','50089'])A(!f.Payette.r.includes(i)&&!f.Payette.p[i])});
t('before the list is there, nothing is said',()=>A.equal(K.of(w('1','Dixie')),null));K.set(copy());
const id=real.f.Boise.r[0],of=(...a)=>K.of(w(...a));
t('a marked road, from a region and straight from the server',()=>{A(of(id,'Boise').parts&&of(id,'Boise').whole);A(K.of({i:FS+'9_0',who:FS,g:[0,0,1,1],t:{mvum_symbol_name:'Roads open to all Vehicles, Seasonal',id,forestname:'Boise National Forest'}}).parts)});
t('a road with no mark is not known, in a listed forest or not',()=>{for(const a of[['999999','Boise'],[id,'Payette x'],['1','Tahoe'],['','Dixie']]){const o=of(...a);A(o&&!o.parts,a.join())}A(!of('1','Tahoe').f);A(of('999999','Boise').f)});
t('a sentence for the whole forest covers all but the roads left out',()=>{A(of('12345','Dixie').parts);A(!of(real.f.Dixie.no[0],'Dixie').parts)});
t('trails and other sources never count',()=>{for(const g of[{...w('1','Dixie'),i:'mvt1_0'},{...w('1','Dixie',{Rule:'Trails open to all vehicles, Yearlong'}),i:FS+'1_0'},{...w('1','Dixie',{Rule:'Special Designation, Yearlong'}),i:FS+'1_0'},{...w('1','Dixie'),who:'Bureau of Land Management route'}])A.equal(K.of(g),null)});
t('a road marked in places is cut to those places',()=>{const d=copy();d.f.Boise={...d.f.Boise,r:[],p:{77:[-1158000,440000,10,0,10,0]}};K.set(d);const o=K.of(w('77','Boise',{},[-11581000,4400000,-11579000,4400000]));A(o.parts.length===1&&!o.whole);const g=o.parts[0],len=C.length(C.lineCoords(g));A(len>250&&len<400,len+'');A.equal(K.of(w('77','Boise',{},[-11580000,4410000,-11579000,4410000])).parts,null);K.set(copy())});
t('the official sheets that show a place',()=>{const s=K.sheets(real.f.Dixie,[-112.2,37.7]);A(s.length>=1&&s.some(m=>/Powell/.test(m[0])),JSON.stringify(s.map(m=>m[0])));A.equal(K.sheets(real.f.Dixie,[-100,40]).length,0)});
console.log(n,'road camping checks passed');
