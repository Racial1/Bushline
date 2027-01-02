/* A real region and its map picture, downloaded, and search in it. */
if(sheet.id)close();regions.show();ok('the list of regions loads',await until(()=>regions.cat&&regions.cat.regions.length>50&&maps.cat));await shot('03-regions');
const r=regions.cat.regions.find(r=>r.id==='rhode-island');regions.add(r.id);ok('a region downloads',await until(()=>cells.regs.some(x=>x.id===r.id),90000),txt('#toast'));
close();map.jumpTo({center:[-71.62,41.55],zoom:12});ok('its trails are on the map',await until(()=>map.querySourceFeatures('trails').length>20&&map.queryRenderedFeatures().some(f=>/^t_/.test(f.layer.id)),30000),[map.querySourceFeatures('trails').length,...new Set(map.queryRenderedFeatures().map(f=>f.layer.id))]);await zz(2500);await shot('04-map');
search.show();await shot('05-search');const q=$('#sq');q.value='arcadia';q.dispatchEvent(new Event('input'));ok('search answers from the phone',await until(()=>/Arcadia/.test(txt('#sheet'))),txt('#sheet'));await shot('06-found');
close();
/* The map pictures of whole regions are over 1 GB, so one is begun, stopped, gone on with and thrown away. */
const big=maps.cat.regions.find(r=>r.id==='ontario');maps.add(big);ok('a map picture begins',await until(()=>maps.got>4e6,60000),maps.got);N.cancel(maps.job);ok('and stops',await until(()=>!maps.id),maps.id);await maps.sync();const had=maps.part(big);ok('what came is kept',had>=4e6,had);maps.add(big);const from=maps.got;ok('it goes on from there',await until(()=>maps.got>had+1e6,60000)&&from===had,[from,had,maps.got]);N.cancel(maps.job);await until(()=>!maps.id);N.mapDel('ontario');await zz(300);await maps.sync();ok('and it can be thrown away',!maps.part(big));
ok('nothing went wrong',!errs.length,errs);return R;
