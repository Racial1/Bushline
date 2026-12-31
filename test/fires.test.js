const F=require('../assets/www/fires.js');let bad=0;const ok=(n,v,x='')=>{console.log(v?'PASS':'FAIL',n,v?'':JSON.stringify(x));if(!v)bad=1};
const now=Date.UTC(2026,7,10),DAY=864e5,pt=(p,x,y)=>({properties:p,geometry:{type:'Point',coordinates:[x,y]}}),sq=(x,y,r)=>[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r],[x-r,y-r]],pg=(p,...r)=>({properties:p,geometry:{type:'Polygon',coordinates:r}});
/* agencies */
let us=F.read('us',[pt({IrwinID:'{A}',IncidentName:'BIG RIDGE',IncidentSize:10000,PercentContained:20,FireDiscoveryDateTime:now-9*DAY},-110,40),pt({IrwinID:'{B}',IncidentName:'Speck',IncidentSize:.1,FireDiscoveryDateTime:now-30*DAY},-111,40),pt({IrwinID:'{C}',IncidentName:'New one',IncidentSize:null,FireDiscoveryDateTime:now-DAY},-112,40)],[pg({attr_IrwinID:'{A}'},sq(-110,40,.05)),pg({attr_IrwinID:'{D}',attr_IncidentName:'No point',poly_GISAcres:500},sq(-113,40,.01))],now);
ok('US: names, acres to hectares, old specks dropped, lone outlines kept',us.length===3&&us[0].n==='Big Ridge'&&Math.abs(us[0].ha-4046.9)<.1&&us[0].g&&us[1].n==='New one'&&us[1].ha===null&&us[2].n==='No point'&&Math.abs(us[2].x+113)<1e-9,us);
ok('BC: a link elsewhere is not followed',F.read('bc',[pt({FIRE_NUMBER:'K1',INCIDENT_NAME:'X',CURRENT_SIZE:5,FIRE_STATUS:'Being Held',FIRE_URL:'javascript:alert(1)'},-120,50)],[],now)[0].url==='https://wildfiresituation.nrs.gov.bc.ca');
const ab=s=>F.read('ab',[pt({LABEL:'CWF1',FIRE_STATUS:s,AREA_ESTIMATE:9,FIRE_STATUS_DATE:now-40*DAY},-115,55)],[],now);ok('Alberta: fires handed over long ago are gone, others stay',!ab('Turned Over').length&&ab('Under Control')[0].st==='ctrl');
const op=[pt({FIELD_AGENCY_FIRE_ID:'NIP_FIRE_060',FIELD_FIRE_SIZE:50,FIELD_STAGE_OF_CONTROL_STATUS:'OC'},-88,49)];ok('Ontario: outline found by number',F.read('on',op,[pg({FIRENUMB:'NIP060'},sq(-88,49,.02))],now)[0].g);
ok('Ontario: only the listed fires are asked for',decodeURIComponent(F.ask(F.AGENCY.on.ln,0,F.keysOf('on',op,now))).includes("FIRENUMB IN ('NIP060')"));
/* heat */
const csv='latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,confidence\n50.0001,-100.0001,1,1,1,2026-08-09,0835,N21,nominal\n50.0002,-100.0002,1,1,1,2026-08-09,2010,N21,high\n51,-101,1,1,1,2026-08-09,35,N21,low\n';
const hot=F.heat(csv);ok('heat: weak readings out, close ones joined, newest time kept',hot.length===1&&hot[0][2]===Date.UTC(2026,7,9,20,10),hot);
ok('heat: an error page is not a list',(()=>{try{F.heat('<html>busy</html>')}catch(e){return true}})());ok('heat: a list with no rows is just empty',F.heat(csv.split('\n')[0]).length===0);
/* smoke */
const pm=(d,e,r)=>`<Placemark><description>Density: ${d} End Time: ${e} UTC</description><Polygon><outerBoundaryIs><LinearRing><coordinates>${r.map(q=>q.join()+',0').join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`,sm=F.smoke(`<kml>${pm('Heavy','2026221 1600',sq(-110,40,1))}${pm('Light','2026221 1500',sq(-110,40,3))}${pm('Heavy','2026219 1500',sq(-90,40,3))}</kml>`);
ok('smoke: density and time read',sm.length===3&&sm[0].d===3&&sm[0].t===Date.UTC(2026,7,9,16));const l=F.lately(sm);ok('smoke: older than a day before the newest is out, heavy last',l.length===2&&l[1].d===3);ok('smoke: thickest one counts',F.smokeAt(l,[-110,40])===3&&F.smokeAt(l,[-112,40])===1&&F.smokeAt(l,[-90,40])===0);
/* distance */
const A=us[0];ok('inside an outline is 0 away',F.dist(A,[-110,40])===0);ok('distance to an edge',Math.abs(F.dist(A,[-110,40.15])-11119)<60,F.dist(A,[-110,40.15]));
ok('an unburnt island inside an outline is not inside',F.dist({g:[[sq(-110,40,.05),sq(-110,40,.02)]]},[-110,40])>1500);ok('no outline: size becomes a circle',Math.abs(F.dist({x:-110,y:40,ha:31416},[-110,40.15])-6679)<60,F.dist({x:-110,y:40,ha:31416},[-110,40.15]));
/* routes. Points are far apart on purpose: a fire between them must still be found. */
let r=F.along([[-111,40],[-109,40]],us);ok('a route through a fire, found between far points',r.fires.length===1&&r.fires[0].d===0&&r.fires[0].at<r.fires[0].near,r);
r=F.along([[-111,40.2],[-109,40.2]],[A]);ok('a big fire 17 km off is mentioned',r.fires.length===1&&Math.abs(r.fires[0].d-16679)<150,r.fires[0]&&r.fires[0].d);ok('a big fire 30 km off is not',!F.along([[-111,40.32],[-109,40.32]],[A]).fires.length);ok('one under control only close by',!F.along([[-111,40.2],[-109,40.2]],[{...A,pc:100}]).fires.length);
ok('a long route across the continent',F.along([[-124,49],[-110,40],[-90,35]],[A]).fires.length===1);
const h=[[-110,40.03,now],[-110,40.5,now],[-109.5,40.02,now-1]];r=F.along([[-111,40],[-109,40]],[],h);ok('heat near a route is counted, far heat is not',r.heat&&r.heat.n===2&&Math.abs(r.heat.d-2224)<40&&r.heat.t===now,r.heat);r=F.along([[-111,40],[-109,40]],[A],h);ok('heat inside a listed fire is not counted twice',r.heat.n===1,r.heat);
ok('smoke along a route',F.along([[-116,40],[-110,40]],[],[],l).smoke===3);ok('a single point or no line is harmless',F.along([],us).fires.length===0&&F.along([[-110,40]],us).fires.length===1);
/* air */
ok('air: bands',F.aqi(50.4).n==='Good'&&F.aqi(51).n==='Moderate'&&F.aqi(420).n==='Hazardous');ok('air: right hour, and nothing once it ran out',F.airAt({time:[3600,7200],us_aqi:[10,90]},7e6)===90&&F.airAt({time:[3600,7200],us_aqi:[10,90]},9e7)===null);
ok('covered area',F.here([-100,60])&&F.here([-156,20])&&!F.here([-100,20])&&!F.here([10,50])&&!F.here(null));process.exit(bad);
