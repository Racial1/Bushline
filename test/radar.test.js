/* The rain radar's data half: times, colours, which pictures are asked for. */
const R=require('../assets/www/radar.js'),ok=(n,v,x='')=>console.log(v?'PASS':'FAIL',n,v?'':x),no=f=>{try{f();return false}catch(e){return true}};
const xml=(d,r)=>`<Layer><Dimension name="time" units="ISO8601" default="${d}" nearestValue="0">${r}</Dimension></Layer>`,T=R.read(xml('2027-01-02T03:24:00Z','2027-01-02T00:24:00Z/2027-01-02T03:24:00Z/PT6M')),t=Date.UTC(2027,0,2,3,24);
ok('reads the newest time and the step',T.t===t&&T.step===36e4&&T.from===t-108e5,JSON.stringify(T));ok('refuses what it can\'t read',no(()=>R.read('<html>busy</html>'))&&no(()=>R.read(xml('soon','a/b/PT6M'))));
const L=R.loop(T);ok('the last hour in six pictures, newest last',L.length===6&&L[5]===t&&L[0]===t-36e5&&L[1]-L[0]===72e4);ok('never older than the service has',R.loop({t,from:t-15e5,step:36e4}).length===3);
const u=new URL(R.url(R.TYPE,t,6,17,23)).searchParams;ok('asks for one picture at one time',u.get('TIME')==='2027-01-02T03:24:00Z'&&u.get('LAYERS')===R.TYPE&&u.get('BBOX').split(',').length===4&&!/,/.test(u.get('LAYERS')),u.get('TIME'));
const at=(x,y,z=6)=>[z,Math.floor((x+180)/360*2**z),Math.floor((1-Math.asinh(Math.tan(y*Math.PI/180))/Math.PI)/2*2**z)];
ok('only where its radars are',[[-79,45],[-150,61],[-157,21],[-66,18],[-110,39],[-53,47]].every(p=>R.here(p)&&R.tile(...at(...p)))&&[[2,47],[150,-30],[-60,-20],[172,-41]].every(p=>!R.here(p)&&!R.tile(...at(...p))));
ok('a picture never covers less than 400 km at 45 north',40075*Math.cos(Math.PI/4)/2**R.Z>400);
ok('each of its colours has one of ours',R.KIND.every(([,c],i)=>R.kind(...c,255)===i)&&new Set(R.KIND.map(k=>k[2])).size===12);
/* As read off its legend on 2027-01-02. */
ok('the legend\'s colours are known',[[254,30,13],[254,203,200],[254,192,7],[0,128,0],[0,203,0],[154,253,154],[155,39,175],[195,109,210],[224,189,230],[0,0,224],[71,164,240],[127,223,235]].every(c=>R.kind(...c,255)>=0));
const px=(...l)=>Uint8ClampedArray.from(l.flat()),g=[181,181,181,128],o=R.paint(px([0,204,0,255],[0,0,0,0],[0,0,0,0],[127,224,236,255]),px([0,0,0,0],[0,0,0,0],g,g));
ok('rain in our blue, clear sky left clear, no radar in grey, and what falls shows over grey',[...o.slice(0,4)].join()==='21,101,224,255'&&o[7]===0&&[...o.slice(8,12)].join()===R.GREY.join()&&[...o.slice(12)].join()==='219,166,255,255',[...o].join());
ok('strange colours give no picture',no(()=>R.paint(px(...Array(60).fill([90,60,10,255])))));
