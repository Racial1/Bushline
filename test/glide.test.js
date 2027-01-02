/* The vehicle between GPS positions: even, never backwards, and always on the route. */
const C=require('../assets/www/core.js'),G=require('../assets/www/glide.js'),A=require('assert');let n=0;const t=(name,f)=>{f();n++};
const o=[-79.6,43.7],P=(x,y)=>[o[0]+x/(111195*Math.cos(o[1]*Math.PI/180)),o[1]+y/111195],c=[P(0,0),P(0,400),P(300,400),P(300,900)],u=C.cumul(c),tot=u[u.length-1];
/* Drives with one position a second and looks 60 times a second. v(s): m/s. late(i): ms a position comes late. */
const run=(v,secs,{late=()=>0,err=()=>0,free=false,skip=()=>false}={})=>{const fix=[];let at=0;for(let i=0;i<=secs*100;i++){if(i%100===0&&!skip(i/100)){const s=G.spot(c,u,at+err(i/100));fix.push({w:i*10+late(i/100),s:{p:s.p,v:v(i/100),h:s.h,...(free?{}:{c,u,at:at+err(i/100)})}})}at+=v(i/100)/100}
  let s=null,j=0,out=[];for(let now=0;now<=secs*1e3;now+=1000/60){while(j<fix.length&&fix[j].w<=now){s=G.next(s,{...fix[j].s,t:now},now);j++}if(s)out.push({now,...G.where(s,now)})}return out};
const steps=l=>l.slice(1).map((q,i)=>C.hav(l[i].p,q.p)),after=(l,ms)=>l.filter(q=>q.now>ms);
t('even at a steady speed, though positions come early and late and are a little off',()=>{const s=steps(after(run(()=>17,40,{late:i=>[0,90,-0,140,30][i%5],err:i=>[0,1,-1,.5][i%4]}),1500)),m=17/60;A(Math.max(...s)<m*1.35&&Math.min(...s)>m*.65,Math.min(...s)/m+' '+Math.max(...s)/m)});
t('speeding up and braking never rolls back or leaps',()=>{const l=run(s=>s<10?s*2:s<18?20:Math.max(0,20-(s-18)*5),26),a=l.map(q=>q.at);A(a.every((x,i)=>!i||x>=a[i-1]-1e-9));A(Math.max(...steps(l))<.5);A(Math.abs(a.at(-1)-a.at(-60))<.01)});
t('goes around the corner on the road',()=>{for(const q of run(()=>17,40))A(C.along(c,u,q.p).d<.5)});
t('close to the real place',()=>{for(const q of after(run(()=>17,40),1500))A(Math.abs(q.at-17*q.now/1e3)<1,q.at-17*q.now/1e3)});
t('with no new position it stops after a moment, and catches up evenly',()=>{const l=run(()=>17,20,{skip:i=>i>5&&i<10}),s=steps(l);A(Math.abs(l.find(q=>q.now>9000).at-17*6.5)<1);A(Math.max(...s)<2,Math.max(...s))});
t('off a route it follows the heading',()=>{const s=steps(after(run(()=>17,20,{free:true}),1500));A(Math.max(...s)<17/60*1.3&&Math.min(...s)>17/60*.7)});
t('leaving the route and a new route do not make it leap',()=>{const s=G.next(null,{t:0,p:c[0],v:10,h:0,c,u,at:50},0),a=G.where(s,900).p,f=G.next(s,{t:900,p:P(20,60),v:10,h:90},900);A(C.hav(G.where(f,900).p,a)<.01);const c2=[P(0,40),P(500,40)],g=G.next(f,{t:1900,p:P(30,41),v:10,h:90,c:c2,u:C.cumul(c2),at:30},1900);A(C.hav(G.where(g,1900).p,G.where(f,1900).p)<.01);A(C.hav(G.where(g,1e4).p,P(45,40))<.1)});
t('somewhere else entirely is shown at once',()=>{const s=G.next(G.next(null,{t:0,p:c[0],v:0,h:null},0),{t:1e3,p:P(9000,0),v:0,h:null},1e3);A(C.hav(G.where(s,1e3).p,P(9000,0))<.01)});
t('never past the end of the route',()=>{const s=G.next(null,{t:0,p:c[3],v:30,h:0,c,u,at:tot-5},0);A(G.where(s,1400).at<=tot)});
t('turns the short way, at any frame rate',()=>{A(Math.abs(G.round(350,10,1e9,1)%360-10)<1e-6);A(Math.abs(G.near(G.near(0,1,8,300),1,8,300)-G.near(0,1,16,300))<1e-12)});
console.log(n+' glide tests passed');
