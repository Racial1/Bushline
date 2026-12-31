const G=require('../assets/www/measure.js'),C=require('../assets/www/core.js'),A=require('assert');let n=0;const t=(s,f)=>{f();n++},near=(a,b,r=.01)=>A(Math.abs(a-b)<=Math.abs(b)*r,a+' is not '+b);
const sq=(x,y,m)=>{const d=m/111195,k=Math.cos((y+d/2)*Math.PI/180);return[[x,y],[x+d/k,y],[x+d/k,y+d],[x,y+d]]};
t('area',()=>{near(G.area(sq(-79,45,1000)),1e6);near(G.area(sq(-79,45,20)),400);near(G.area(sq(145,-37,5000).reverse()),25e6);near(G.area([[-100,40],[-99,40],[-99,41],[-100,41]]),2*Math.PI*6371008.8**2*(Math.sin(41*Math.PI/180)-Math.sin(40*Math.PI/180))/360,1e-6)});
t('crossed outline',()=>{const[a,b,c,d]=sq(-79,45,500);A(!G.crosses([a,b,c]));A(!G.crosses([a,b,c,d]));A(G.crosses([a,c,b,d]))});
t('evenly spaced points',()=>{const c=[[-79,45],[-78.99,45],[-78.99,45.01]],{p,step}=G.spread(c);A(step<=30&&step>29);near(C.length(p),C.length(c),.01);A.deepEqual(p[0],c[0]);near(p[p.length-1][1],45.01,1e-9);for(let i=1;i<p.length;i++)A(C.hav(p[i-1],p[i])<=step*1.001)});
/* A plane that rises 1 m per pixel to the east, across a tile edge. */
const plane=(z,k)=>{const[,x]=k.split('/').map(Number),d=new Uint8ClampedArray(262144);for(let i=0;i<65536;i++){const v=(x-1149)*256+i%256+100+32768;d[i*4]=v>>8;d[i*4+1]=v&255}return d};
t('heights are smooth, also across tiles',()=>{const z=12,lon=x=>(x/4096)*360-180,c=[[lon(1149.9),45.01],[lon(1150.1),45.01]],{p,step}=G.spread(c),ks=G.tiles(p,z),T=new Map(ks.map(k=>[k,plane(z,k)]));A.equal(ks.length,2);
  const e=p.map(q=>G.height(q,z,T));near(e[e.length-1]-e[0],51.2,.001);const s=G.steep(e,step,100);near(s.g,1/G.pixel(45.01,z),.005);A(s.win>=100&&s.win<160);T.delete(ks[1]);A(p.map(q=>G.height(q,z,T)).includes(null))});
t('steepest part',()=>{const e=[0,0,0,0,10,20,30,40,40,40,35],s=G.steep(e,30,100);A.equal(s.k,4);A.equal(s.at,3);near(s.g,40/120);A(G.steep([50,40,30,20,10],30,100).g<0);A.equal(G.steep([0,5],30,100),null)});
t('climb counts whole swings',()=>{const near5=(a,u,d)=>{const c=G.climb(a);near(c.up,u,1e-9);near(c.dn,d,1e-9)};near5([0,4,8,12,9,6,3,7,11],20,9);near5([0,2,1,3,2,1],0,0);near5([9,5,1,0,4,8],8,9);near5([5,5,5],0,0);near5([0,3,0,3,20,17,20],20,0)});
t('the sea floor is not a hill',()=>{A.equal(G.sea([-124.5,44.6],-58),0);A.equal(G.sea([-117.3,33],-300),0);A.equal(G.sea([-116.8,36.2],-81),-81);A.equal(G.sea([-79,45],340),340)});
console.log(n+' measuring tests passed');
