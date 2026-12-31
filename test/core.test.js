const C=require('../assets/www/core.js'),A=require('assert');let n=0;const t=(s,f)=>{f();n++};
const W=(i,tags,pts)=>({i,t:{highway:'track',...tags},g:pts.flat().map(v=>Math.round(v*1e5))});
// grid:  A(0,0)-B(.01,0)-C(.02,0) paved;  A-D(0,.01)-E(.02,.01)-C track; private shortcut
const o=[-79,45],p=(x,y)=>[o[0]+x,o[1]+y];
const net=[W(1,{highway:'secondary',name:'Highway 1'},[p(0,0),p(.01,0),p(.02,0)]),W(2,{name:'Bear Trail',tracktype:'grade4'},[p(0,0),p(0,.01),p(.01,.01),p(.02,.01),p(.02,0)]),
 W(3,{access:'private'},[p(.01,0),p(.01,.01)]),W(4,{highway:'path',foot:'yes'},[p(.02,.01),p(.02,.02)]),W(5,{highway:'path',atv:'yes'},[p(.01,.01),p(.01,.03)])];
t('access',()=>{A(C.can({highway:'track'},'truck'));A(!C.can({highway:'track',access:'private'},'truck'));A(C.can({highway:'track',access:'private',motorcar:'yes'},'truck'));
 A(!C.can({highway:'track',motor_vehicle:'no'},'atv'));A(C.can({highway:'track',motor_vehicle:'no',atv:'designated'},'atv'));A(!C.can({highway:'path'},'truck'));A(C.can({highway:'path'},'hike'));
 A(!C.can({highway:'track',maxwidth:'1.5'},'truck'));A(C.can({highway:'track',maxwidth:'1.5'},'atv'));A(!C.can({highway:'motorway'},'hike'))
 A(!C.can({highway:'path',access:'yes'},'truck'))});
t('sos number',()=>{const f=C.sosNumber;A.equal(f('ca',null),'911');A.equal(f('AU',null),'000');A.equal(f('nz',null),'111');A.equal(f('de',[-79,45]),'112');A.equal(f('',[-79,45]),'911');A.equal(f('',[174.8,-41.3]),'111');A.equal(f('',[-176.5,-44]),'111');A.equal(f('',[151,-33.8]),'000');A.equal(f('',[8,47]),'112');A.equal(f('sim:ca',null),'911');A.equal(f('sim:ca',[151,-33.8]),'000');A.equal(f('sim:',null),'112');A.equal(f('',null),'112')});
t('land shading area',()=>{A(C.landHere([-79,45,-78,46]));A(C.landHere([-110,38,-109,39]));A(!C.landHere([151,-34,152,-33]));A(!C.landHere([-123,50.5,-122,51]))});
t('kind',()=>{A.equal(C.kind({highway:'path',snowmobile:'designated'}),'snow');A.equal(C.kind({highway:'path',atv:'yes'}),'atv');A.equal(C.kind({highway:'path'}),'hike');A.equal(C.kind({highway:'unclassified',surface:'gravel'}),'gravel');A.equal(C.kind({highway:'path',motor_vehicle:'yes'}),'track')});
t('grade',()=>{A.equal(C.grade({}),0);A.equal(C.grade({tracktype:'grade1'}),1);A.equal(C.grade({tracktype:'grade2',smoothness:'very_horrible'}),4)});
const g=C.buildGraph(net,'truck');
t('trail pref takes the track',()=>{const r=C.route(g,p(.0005,.0001),p(.0199,.0001),'trail');A(r);const l=C.length(C.join(r.legs));A(l>3500&&l<4000,'dist '+l)});
t('to far side of trail',()=>{const r=C.route(g,p(.012,0),p(.011,.0101),'short');const nm=r.legs.map(l=>l.w.i);A(!nm.includes(3),'must avoid private');A(nm.includes(2))});
t('road detour is taken only when cheap',()=>{const r=C.route(g,p(0,.005),p(.02,.005),'trail');A(r.legs.every(l=>l.w.i===2));const s=C.route(g,p(0,.002),p(.02,.002),'fast');A(s.legs.some(l=>l.w.i===1))});
t('path not reachable by truck but by foot',()=>{const h=C.buildGraph(net,'hike'),r=C.route(h,p(0,0),p(.02,.02),'short');const c=C.join(r.legs);A(C.hav(c[c.length-1],p(.02,.02))<3);A(r.legs.some(l=>l.w.i===4))});
t('same edge',()=>{const r=C.route(g,p(.012,0),p(.018,0),'short'),c=C.join(r.legs);A(Math.abs(C.length(c)-C.hav(c[0],c[c.length-1]))<1);const b=C.join(C.route(g,p(.018,0),p(.012,0),'short').legs);A(b[0][0]>b[b.length-1][0])});
t('oneway',()=>{const h=C.buildGraph([W(1,{oneway:'yes'},[p(0,0),p(.01,0)]),W(2,{},[p(.01,0),p(.01,.01),p(0,.01),p(0,0)])],'truck'),r=C.route(h,p(.009,0),p(.001,0),'short');A(C.length(C.join(r.legs))>2500)});
t('contiguous + unique optimum vs brute force',()=>{ // random grids: A* must equal Bellman-Ford
 let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let k=0;k<40;k++){const ws=[];let id=1;const N=6,q=(x,y)=>p(x*.005+((x*7+y*3)%5)*.0004,y*.005);for(let x=0;x<N;x++)for(let y=0;y<N;y++){if(x<N-1&&rnd()>.25)ws.push(W(id++,{highway:rnd()>.5?'track':'tertiary',oneway:rnd()>.85?'yes':undefined},[q(x,y),q(x+1,y)]));if(y<N-1&&rnd()>.25)ws.push(W(id++,{highway:rnd()>.5?'track':'tertiary'},[q(x,y),q(x,y+1)]))}
  const G=C.buildGraph(ws,'truck'),a=q(0,0),b=q(5,5),r=C.route(G,a,b,'short');const D=G.pos.map(()=>1/0),ni=z=>G.pos.findIndex(v=>C.hav(v,z)<2);const S=ni(a),T=ni(b);if(S<0||T<0)continue;D[S]=0;for(let i=0;i<G.pos.length;i++)for(const e of G.edges){if(e.ow!==-1&&D[e.a]+e.len<D[e.b])D[e.b]=D[e.a]+e.len;if(e.ow!==1&&D[e.b]+e.len<D[e.a])D[e.a]=D[e.b]+e.len}
  if(D[T]===1/0)continue;const L=C.length(C.join(r.legs));A(Math.abs(L-D[T])<2,`k${k} ${L} vs ${D[T]}`)}});
t('turns',()=>{const r=C.route(g,p(0,.004),p(.012,0),'fast'),x=C.turns(r.legs);A.equal(x.length,1);A.match(x[0].say,/left onto Highway 1/)});
t('along',()=>{const c=[p(0,0),p(.01,0),p(.01,.01)],u=C.cumul(c),a=C.along(c,u,p(.005,.0002));A(Math.abs(a.d-22)<2);A(Math.abs(a.at-u[1]/2)<5)});
t('nearest point between far-apart vertices',()=>{const g=[-7900000,4500000,-7800000,4500000],r=C.nearest(g,[-78.5,45.001]);A(Math.abs(r.d-111)<2);A(Math.abs(r.q[0]+78.5)<1e-4);A(C.nearest(g,[-79.01,45]).q[0]===-79)});
t('distance to a map square',()=>{const b=[-79,45,-78.75,45.25];A.equal(C.boxDist([-78.9,45.1],b),0);A(Math.abs(C.boxDist([-78.9,44],b)-111195)<50);A(Math.abs(C.boxDist([179.9,0],[-180,-1,-179.75,1])-11119)<20);
 for(const p of[[-60,45.1],[-100,47],[-78.8,60],[-120,30]]){let m=1/0;for(let i=0;i<=50;i++)for(let j=0;j<=50;j++)m=Math.min(m,C.hav(p,[-79+i*.005,45+j*.005]));const d=C.boxDist(p,b);A(d<=m+1&&d>m-300,`${d} ${m}`)}});
t('coords',()=>{A.deepEqual(C.parseCoord('45.5, -79.25'),[-79.25,45.5]);A.deepEqual(C.parseCoord('45.5 N 79.25 W'),[-79.25,45.5]);const d=C.parseCoord(`45°30'00"N 79°15'00"W`);A(Math.abs(d[0]+79.25)<1e-9&&d[1]===45.5);A.equal(C.parseCoord('Bear Lake'),null);A.equal(C.parseCoord('99 200'),null)});
t('clip',()=>{const r=C.clipPolys({type:'Polygon',coordinates:[[[-1,-1],[2,-1],[2,2],[-1,2],[-1,-1]]]},[0,0,1,1]);const xs=r[0][0].flat();A(Math.min(...xs)===0&&Math.max(...xs)===1);A.equal(C.clipPolys({type:'Polygon',coordinates:[[[5,5],[6,5],[6,6],[5,5]]]},[0,0,1,1]).length,0)});
t('cells+tiles',()=>{A.equal(C.cellsFor([-79.3,45.1,-78.9,45.3]).length,6);const b=[-79.3,45.1,-78.9,45.3];A.equal(C.tilesFor(b,0,14).length,C.countTiles(b,0,14))});
t('aerial photo areas',()=>{const bancroft=[-77.9,45,-77.8,45.1],moab=[-109.6,38.5,-109.5,38.6],alaska=[-149.6,63.4,-149.4,63.6];A(C.photoHere('on',bancroft));A(!C.photoHere('us',alaska));A(C.photoHere('qc',[-74.7,46.1,-74.5,46.3])&&C.photoHere('qc',[-80,44,-60,53])&&!C.photoHere('qc',[-79,44.9,-78.9,45.1])&&!C.photoHere('qc',[-66.7,46,-66.5,46.2]));A(!C.photoHere('on',moab)&&C.photoHere('us',moab))});
t('Quebec outline',()=>{const at=(lon,lat,z=14)=>{const n=2**z;return C.cutTile(C.PHOTOS.qc.cut,z,Math.floor((lon+180)/360*n),Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n)).at};for(const q of[[-74.6,46.2],[-73.7,45.5],[-66,48.8],[-67,50.8],[-78.2,48.3],[-63,49.5]])A.equal(at(...q),1,q+'');for(const q of[[-66.6,46],[-67.5,47.6],[-74,52],[-60,51],[-79,45],[-72.6,44.6],[-64.8,46.1]])A.equal(at(...q),0,q+'');let edge=0;for(let lon=-68.6;lon<-67.4;lon+=.01)edge+=at(lon,47.95)===2;A(edge>0)});
t('overpass',()=>{const r=C.parseOverpass({elements:[{type:'way',id:9,tags:{highway:'track',foo:'x'},geometry:[{lat:45,lon:-79},{lat:45.1,lon:-79}]},{type:'relation',id:3,tags:{tourism:'camp_site',name:'X'},center:{lat:45,lon:-79}}]});A.equal(r.w.length,1);A(!r.w[0].t.foo);A.equal(r.p[0].k,'camp');A.throws(()=>C.parseOverpass({elements:[],remark:'runtime error: Query timed out'}))});
t('gpx',()=>{A.match(C.gpx({wps:[{x:1,y:2,name:'A&B<',type:'camp'}]}),/A&amp;B&lt;/)});
t('climb',()=>{A.equal(C.climb([0,2,1,3,2,1]).up,0);A.equal(C.climb([0,10,0]).up,10)});
t('merge squares',()=>{const w=(i,x)=>({i,t:{},g:[100,200,x,1]}),A2={v:2,w:[w(1,5),w(2,5)],p:[{i:'n1'}],g:[{i:'g1',who:'ON',g:[1,1,1,1]}]},B={v:2,w:[w(2,5),w(3,7)],p:[{i:'n1'},{i:'n2'}],g:[{i:'g2',who:'ON',g:[1,1,1,1]}]},m=C.mergeCells([{id:'a',c:A2},{id:'b',c:B}]);
 A.deepEqual(m.w.map(x=>x.i),[1,2,3]);A.deepEqual(m.w[2].g,[100,200,107,201]);A.equal(m.p.length,2);A.equal(m.g.length,2);
 const saved={v:1,w:[],p:[],g:[{i:'z',who:'ON',g:[]}],l:[1]},m2=C.mergeCells([{id:'',c:saved},{id:'b',c:{v:2,w:[w(9,1)],p:[],g:[{i:'g2',who:'ON',g:[1,1]},{i:'g3',who:'BC',g:[1,1]}],l:[]}}]);A.equal(m2.l.length,1);A.equal(m2.w.length,1);A.deepEqual(m2.g.map(g=>g.i),['z','g3'])});
t('each item keeps the date of its own copy',()=>{const m=C.mergeCells([{id:'',c:{v:1,t:5,w:[],p:[],g:[{i:'a',who:'ON',g:[]},{i:'b',who:'BC',g:[],at:2}],l:[]}},{id:'u',c:{v:2,t:9,w:[{i:1,t:{},g:[1,1,1,1]}],p:[{i:'n1'}],g:[],l:[]}}]);A.deepEqual(m.g.map(g=>g.at),[5,2]);A.equal(m.w[0].at,9);A.equal(m.p[0].at,9)});
/* Track recording. log() plays a drive through the same 4 m filter Android uses: steps of [seconds, metres a second east, wander in metres, speed the phone reports]. */
const log=(steps,acc=8)=>{let seed=7,t=1e12,x=0,id=0,l=null;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647-.5,o=[],M=1/111195;
 for(const s of steps){if(typeof s==='string'){t+=s==='on'?6e5:0;o.push([++id,t,0,0,0,0,s==='off'?-1:-2]);l=null;continue}const[n,v,w=0,sp=v]=s;for(let i=0;i<n;i++){t+=1000;x+=v;const p=[(x+rnd()*w)*M,rnd()*w*M];if(l&&C.hav(l,p)<4)continue;l=p;o.push([++id,t,p[0],p[1],300,sp,acc])}}return o};
const play=l=>{const r=C.trip();l.forEach(r.add);return{...r,...C.sum(r.pts)}},near=(a,b,e,m)=>A(Math.abs(a-b)<=e,`${m||''} ${a} not within ${e} of ${b}`);
t('a parked stop is left out of moving time',()=>{const r=play(log([[300,10],[1800,0],[300,10]]));near(r.mv,600,10);near(r.s,2400,10);near(r.d,6000,30)});
t('GPS wander while parked adds neither distance nor time',()=>{const r=play(log([[300,10],[7200,0,26,.1],[300,10]],20));near(r.d,6000,80);near(r.mv,600,70);A(r.pts.length<650,'points '+r.pts.length)});
t('a hard crawl is never mistaken for parking',()=>{for(const v of[.15,.3,.6]){const r=play(log([[60,3],[3600,v,3],[60,3]]));near(r.mv,3720,60,v+' time');A(r.d>=(360+3600*v)*.97,v+' distance '+r.d)}});
t('working one ledge for ten minutes counts as moving',()=>{const r=play(log([[60,3],...Array(30).fill([[10,.8],[10,-.8,0,.8]]).flat(),[60,3]]));near(r.mv,720,15)});
t('a pause is a gap, not a straight line',()=>{const r=play(log([[100,10],'off',[600,20],'on',[100,10]])),g=C.parts(r.pts);A.equal(g.length,2);near(r.d,2000,40);near(r.mv,200,5);A.equal(r.paused,0);near(r.off,12e5,1);const x=C.gpx({tracks:[{name:'a',pts:r.pts}]});A.equal(x.split('<trkseg>').length,3);A.equal(x.split('</trkseg>').length,3)});
t('still paused when the app reopens',()=>{const r=play(log([[100,10],'off']));A(r.paused>0)});
t('one bad reading does not set the top speed',()=>{const l=log([[60,10]]);l[30][5]=60;near(play(l).top,10,.01)});
t('tracks from older versions still add up',()=>{const old=[[0,0,300,1e12],[.001,0,300,1e12+2e4],[.001,.00001,300,1e12+1e6],[.002,0,300,1e12+102e4]],q=C.sum(old);A.equal(C.parts(old).length,1);near(q.d,223,2);near(q.mv,40,1);A.deepEqual(C.sum([[0,0,0,0],[1,0,0,0]]).mv,0)});
t('tiles along a route',()=>{const c=[p(0,0),p(.6,.02),p(.6,.5)],bs=C.boxesAlong(c,5000),T=new Set(C.tilesAlong(bs,0,14)),cs=new Set(C.cellsAlong(bs));
 for(let i=1;i<c.length;i++)for(let f=0;f<=1;f+=.01)for(let a=0;a<360;a+=30)for(const m of[0,2500,4800]){const q=[c[i-1][0]+(c[i][0]-c[i-1][0])*f+m*Math.sin(a/57.3)/(111195*Math.cos(45.3/57.3)),c[i-1][1]+(c[i][1]-c[i-1][1])*f+m*Math.cos(a/57.3)/111195];for(const z of[8,12,14])A(T.has(C.tilesFor([...q,...q],z,z)[0]),`z${z} ${q}`);A(cs.has(C.cellsFor([q[0],q[1],q[0]+1e-7,q[1]+1e-7])[0]))}
 const box=C.countTiles([o[0],o[1],o[0]+.6,o[1]+.5],0,14);A(T.size<box*.8,T.size+' of '+box);A.equal(new Set(C.tilesAlong(bs,14,14)).size,C.tilesAlong(bs,14,14).length)});
t('thinning keeps the ends',()=>{const c=[...Array(500)].map((_,i)=>p(i*1e-4,0)),r=C.thin(c,100);A(r.length<60&&r.length>30);A.deepEqual(r[r.length-1].map(v=>v.toFixed(4)),c[499].map(v=>v.toFixed(4)));for(let i=1;i<r.length;i++)A(C.hav(r[i-1],r[i])<120)});
console.log(n+' tests passed');
