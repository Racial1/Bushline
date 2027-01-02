/* Each theme with a real map, a screen open over it, and the colour of the strips at the top and bottom. */
if(sheet.id)close();document.querySelectorAll('#tip button').forEach(b=>b.click());map.jumpTo({center:[-71.62,41.55],zoom:13});
for(const t of THEMES){look.pick(t.id);await until(()=>document.documentElement.dataset.look===t.id&&map.loaded(),12000);await zz(1800);await shot('30-'+t.id);
  const r=$('#tabs').getBoundingClientRect(),out=[...document.querySelectorAll('#tabs button,#sq0,#sos,#layersB')].filter(b=>{const q=b.getBoundingClientRect();return q.width&&(q.left<-1||q.right>innerWidth+1||q.top<-1||q.bottom>innerHeight+1)});ok(t.id+': all buttons are on the screen',!out.length,[out.map(b=>b.id||b.textContent),r.bottom,innerHeight])}
look.pick('above');await zz(1500);offline.show();await shot('31-panel');close();look.pick(THEMES[1].id);ok('nothing went wrong',!errs.length,errs);return R;
