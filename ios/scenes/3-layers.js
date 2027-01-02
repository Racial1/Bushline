/* Map looks that need the phone's servers, heights, and saving an area. */
if(sheet.id)close();map.jumpTo({center:[-71.62,41.55],zoom:13});
for(const[n,u]of[['the base map','/tile/base/10/308/381'],['heights','/tile/dem/10/308/381'],['satellite','/tile/sat/12/1233/1525'],['US photos','/tile/us/14/4932/6101']]){const a=await fetch(u),b=a.ok?(await a.arrayBuffer()).byteLength:0;ok(n+' arrive',a.ok&&b>100,[u,a.status,b])}
await offline.show();await shot('07-offline');const go=$('#go');ok('there is a button to save this area',!!go&&/^Save /.test(go.textContent),txt());
/* A small area can be done before the next look. */
const done=()=>/^Saved /m.test(txt());go&&go.click();await zz(1500);if(!offline.busy&&!done()&&$('#sheet .btn.a'))$('#sheet .btn.a').click();ok('saving begins',await until(()=>offline.busy||done(),8000),txt());ok('and ends',await until(()=>!offline.busy,150000),offline.msg);await shot('08-saved');ok('pieces are on the phone',+N.space().split(',')[0]>1e6,N.space());

/* With no signal. */
N.test('net','off');await zz(700);ok('it knows there is no signal',N.online()===false);const at=map.getCenter(),T=C.tilesFor([at.lng,at.lat,at.lng,at.lat],13,13)[0],X=C.tilesFor([-78,44,-78,44],13,13)[0];
ok('the saved map is there',(await fetch('/tile/base/'+T)).ok,T);ok('a place not saved is not',!(await fetch('/tile/base/'+X)).ok);close();await shot('08-no-signal');map.jumpTo({center:[-71.68,41.58],zoom:12.5});ok('trails are there, also where no map was saved',await until(()=>map.querySourceFeatures('trails').length>20),map.querySourceFeatures('trails').length);await shot('08-no-map');
search.show();$('#sq').value='arcadia';$('#sq').dispatchEvent(new Event('input'));const t0=Date.now();ok('search works',await until(()=>/Hiking trail/.test(txt('#sheet')))&&Date.now()-t0<8000,(Date.now()-t0)+' ms '+txt('#sheet'));close();N.test('net','on');await zz(700);ok('and the signal is back',N.online()===true);
layers();await shot('09-layers');close();ok('nothing went wrong',!errs.length,errs);return R;
