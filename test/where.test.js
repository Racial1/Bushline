/* The name of the spot in the middle of the map, from the real outlines. */
const fs=require('fs'),path=require('path'),B=path.join(__dirname,'../assets/www/');let bad=0;
const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'PASS':'FAIL',n,v?'':x)},read=f=>JSON.parse(fs.readFileSync(B+f+'.json','utf8'));
const where=require('../assets/www/where.js'),j=read('bounds/index'),land=read('areas').countries.map(c=>c[0]);
where.w={land,areas:j.areas.map(([f,n,c,...r])=>where.shape(n,r,{f,c})),world:j.world.map(([n,...r])=>where.shape(n,r))};
const got={};where.file=f=>got[f]=got[f]||(d=>({t:d.t.map(([n,...r])=>where.shape(n,r)),d:d.d.map(([n,...r])=>where.shape(n,r)),p:d.p}))(read('bounds/'+f));where.drawn=()=>['Chamonix',6869,45924,4];
const say=(x,y,z=12)=>where.name([x,y],z).join(', '),is=(x,y,want,z)=>{const g=say(x,y,z);ok(want||'nothing at sea',g===want,g)};
is(-79.02,43.85,'Ajax, Ontario, Canada');is(-79.09,43.84,'Pickering, Ontario, Canada');is(-78.94,43.88,'Whitby, Ontario, Canada');is(-79.38,43.66,'Toronto, Ontario, Canada');is(-79.79,43.33,'Burlington, Ontario, Canada');
/* both sides of a border */
is(-75.697,45.421,'Ottawa, Ontario, Canada');is(-75.72,45.435,'Gatineau, Quebec, Canada');is(-83.03,42.30,'Windsor, Ontario, Canada');is(-83.05,42.335,'Detroit, Michigan, United States');is(-79.09,43.09,'Niagara Falls, Ontario, Canada');is(-79.04,43.095,'Niagara Falls, New York, United States');
is(-117.12,32.53,'Tijuana, Baja California, Mexico');is(-117.03,32.56,'San Diego, California, United States');is(-110.02,53.28,'Lloydminster, Alberta, Canada');
is(-71.21,46.81,'Quebec City, Quebec, Canada');is(-109.55,38.573,'Moab, Utah, United States');is(-109.9,38.9,'Grand County, Utah, United States');is(-72.69,44.47,'Stowe, Vermont, United States');is(-157.85,21.3,'Honolulu, Hawaii, United States');is(-74,40.73,'New York, New York, United States');is(-86.78,36.16,'Nashville, Tennessee, United States');
is(-123.1,49.28,'Vancouver, British Columbia, Canada');is(-122.95,50.12,'Whistler, British Columbia, Canada');is(-135.05,60.72,'Whitehorse, Yukon, Canada');
is(144.89,-37.8,'Footscray, Victoria, Australia');is(144.963,-37.814,'Melbourne, Victoria, Australia');is(133.88,-23.7,'Alice Springs, Northern Territory, Australia');is(168.66,-45.03,'Queenstown, Otago, New Zealand');
is(6.87,45.92,'Chamonix, Haute-Savoie, France');is(6.5,45.5,'Savoie, France');
/* further out, and where there is nothing to name */
is(-79.02,43.85,'Ontario, Canada',7);is(-79.02,43.85,'Canada',4);is(-40,40,'');is(13.4,52.52,'Germany');is(-122.3,-10,'');
/* every file the index names is there and reads back */
const fl=j.areas.filter(a=>a[0]);ok('every province and state of the five countries has its file',fl.length===123&&fl.every(a=>{const f=where.file(a[0]);return f.d.length+f.t.length>0&&[...f.t,...f.d].every(s=>s.n&&s.b.every(isFinite)&&!/\(Part\)|undefined/.test(s.n))}),fl.length);
ok('only files the index names',fs.readdirSync(B+'bounds').length===fl.length+1);
const t0=process.hrtime.bigint();for(let i=0;i<500;i++)where.name([-79.4+i/1000,43.7+i/3000],12);const ms=Number(process.hrtime.bigint()-t0)/5e8;ok('quick enough to follow a moving map',ms<8,ms);console.log('     '+ms.toFixed(2)+' ms a look');
process.exitCode=bad?1:0;
