/* Data saver, for the phone app: satellite photos are asked for at half their usual sharpness, which takes about a quarter of the data. Settings has Always, When signal is weak, and Off.
   Shares S, N, C, map and the small helpers with app.js, whose tile() reports how long each picture took. */
const saver={weak:false,kept:false,since:0,seen:[],/* These servers draw each photo when asked, which takes seconds on any connection. */LIVE:/^(naip|nb|yka?|sk|pt|wa|sa|nt|us_(ct|in|md|nc|ny|oh|pa|wv))$/,SLOW:3000,FAST:1200,MIN:8,STAY:6e4,
  /* Only the app answers N.net(), so the website never saves data by itself. */
  can:()=>!!N.net,net(){try{return JSON.parse(N.net())}catch(e){return{}}},
  metered:()=>N.metered?!!N.metered():!!saver.net().metered,
  on:()=>saver.can()&&(S.saver==='on'||S.saver==='auto'&&saver.weak),
  /* What is already on the phone costs nothing, so saved photos keep their full detail. */
  soft:()=>saver.on()&&N.online()&&!saver.kept,
  /* How long a picture of the map took. Those from the phone's own storage come at once and say nothing about the signal, and some layers have slow servers of their own. */
  saw(k,ms){const s=k.split('/')[0];if(ms<60||!saver.can()||s!=='sat'&&s!=='base'&&(!C.PHOTOS[s]||s==='ustopo'||saver.LIVE.test(s)))return;const now=Date.now();saver.seen.push([now,ms]);saver.seen=saver.seen.filter(e=>now-e[0]<6e4).slice(-16);saver.judge()},
  judge(){if(!saver.can()||!N.online())return;const now=Date.now();if(now-(saver.last||0)<1500)return;saver.last=now;
    const n=saver.net(),l=saver.seen.map(e=>e[1]).sort((a,b)=>a-b),mid=l.length>=saver.MIN?l[l.length>>1]:0,low=n.metered&&(n.saver||n.kbps>0&&n.kbps<400);let w=saver.weak;
    if(!w)w=!!(low||mid>saver.SLOW);/* Good again only once photos arrive quickly, or after ten minutes with nothing to go by. */else if(!low&&now-saver.since>saver.STAY&&(mid&&mid<saver.FAST||!l.length&&now-saver.since>6e5))w=false;
    if(w===saver.weak)return;saver.weak=w;saver.since=now;saver.seen=[];if(S.saver!=='auto')return;if(w&&S.theme==='sat')toast('Weak signal: photos load softer to save data. Change this in Settings.');saver.sync()},
  /* Whether a saved area holds the photos of the middle of the map. */
  async look(){if(!saver.can())return;saver.judge();if(saver.on()&&S.theme==='sat'){const c=map.getCenter().wrap(),p=[c.lng,c.lat],b=[...p,...p],near=Object.keys(C.PHOTOS).filter(s=>s!=='ustopo'&&C.photoHere(s,b)),as=(await Promise.all(keys('area/').map(kv))).filter(Boolean);
      saver.kept=as.some(a=>a.opt&&a.b&&p[0]>=a.b[0]&&p[0]<=a.b[2]&&p[1]>=a.b[1]&&p[1]<=a.b[3]&&(near.length?near.some(s=>a.opt[s]):a.opt.sat))}saver.sync()},
  /* Loads the photos again at the new size. Only their layers are replaced, so the rest of the map stays as it is. */
  sync(){if(S.theme!=='sat'||!map.style||!map.getSource('sat'))return;const y=dress(),ids=Object.keys(y.sources).filter(k=>y.sources[k].type==='raster'&&map.getSource(k)&&map.getSource(k).tileSize!==y.sources[k].tileSize);
    for(const id of ids){const order=map.getLayersOrder(),mine=y.layers.filter(l=>l.source===id&&order.includes(l.id)),next=mine.map(l=>order.slice(order.indexOf(l.id)+1).find(q=>!mine.some(m=>m.id===q)));for(const l of mine)map.removeLayer(l.id);map.removeSource(id);map.addSource(id,y.sources[id]);mine.forEach((l,i)=>map.addLayer(l,next[i]))}
    if(ids.length)pinfo.soon()},
  html:()=>saver.can()?pick('saver','Data saver for satellite photos',[['auto','When signal is weak'],['on','Always'],['off','Off']],'Loads photos at half the sharpness, which takes about a quarter of the data. Photos you saved keep their full detail.'):''};
