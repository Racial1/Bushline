const{dusk}=require('../assets/www/layers.js'),A=require('assert');let n=0;const t=(s,f)=>{f();n++};
/* Published sunset and sunrise times, to the minute. The sun must cross within two minutes of them. */
const edge=(iso,p,down)=>{const T=Date.parse(iso),d=m=>dusk.sun(T+m*6e4,p)<-.833;A.equal(d(-3),!down,iso);A.equal(d(3),down,iso)};
t('sunset and sunrise',()=>{edge('2026-06-21T01:03Z',[-79.38,43.65],true);edge('2026-06-21T09:36Z',[-79.38,43.65],false);edge('2026-06-21T06:54Z',[151.21,-33.87],true);edge('2026-03-20T18:13Z',[0,51.48],true)});
t('one night keeps one name past midnight, and the next has another',()=>{const p=[-79,45],k=s=>dusk.key(Date.parse(s),p);A.equal(k('2027-01-02T23:00Z'),k('2027-01-03T11:00Z'));A.notEqual(k('2027-01-02T23:00Z'),k('2027-01-03T23:00Z'));A.equal(k('2027-01-03T14:00Z'),k('2027-01-03T20:00Z'));A.match(k('2027-01-03T14:00Z'),/^d/)});
t('midnight sun and polar night',()=>{for(let h=0;h<24;h++){A.match(dusk.key(Date.parse('2026-06-21')+h*36e5,[20,72]),/^d/);A.match(dusk.key(Date.parse('2026-12-21')+h*36e5,[20,74]),/^n/)}});
console.log(n,'layers tests passed');
