/* Topo is two maps under one name: Bushline's own, and the US government's (USGS) up close in the US. This picks between them as the map moves, so nobody has to.
   Up close the US map stops at the border, so it is only drawn while nothing but the US is on screen. Where it has no pictures, or none are saved and there is no signal, Bushline's own map takes its place.
   S.usgs is the switch in Map layers, missing until someone uses it. S.us is the last answer, kept so that the app opens with the right map. Shares S, N, C, map, where, stand and the small helpers with app.js. */
const ustopo={run:0,t:0,bad:null,
  /* It comes on from zoom IN and stays until OUT, so that a small pinch doesn't swap it back and forth. */
  IN:9,OUT:8.5,
  /* Until someone uses the switch, a theme that brings its own Topo colours keeps its own map. */
  on:()=>S.usgs??!look.now.map,
  /* The style that is meant to be drawn: S.theme, with Topo told apart. */
  style:()=>S.theme==='topo'&&S.us&&ustopo.on()?'ustopo':S.theme,
  /* What a spot is: 1 in the US, 0 on US water or at sea nearby, -1 anywhere else. */
  spot(p){const q=[((p[0]+180)%360+360)%360-180,p[1]],a=where.at(where.w.areas,q)[0];if(a)return where.w.land[a.c]==='United States'?1:-1;return!where.at(where.w.world,q)[0]&&C.photoHere('ustopo',[...q,...q])?0:-1},
  /* Whether only the US is in this box. Coming on, a little more around it has to be too, for the same reason as above. */
  only([w,s,e,n],more){const a=(e-w)*more,b=(n-s)*more;let us=false;for(let i=0;i<7;i++)for(let j=0;j<7;j++){const k=ustopo.spot([w-a+(e-w+2*a)*i/6,s-b+(n-s+2*b)*j/6]);if(k<0)return false;us=us||k>0}return us},
  view(){const b=map.getBounds();return[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()]},
  /* A place where it just failed. After a while one picture is asked for before it is tried again, less and less often. */
  near(){const b=ustopo.bad;return!!b&&!b.ok&&C.hav(map.getCenter().wrap().toArray(),b.at)<b.r},
  async back(){const b=ustopo.bad;if(!b||Date.now()<b.until||!N.online())return false;const ok=await stand.ask(b.key);if(ustopo.bad!==b)return false;if(ok)return b.ok=true;b.wait=Math.min(6e5,b.wait*2);b.until=Date.now()+b.wait;return false},
  /* The picture wanted for the middle of the map. */
  mid(){const c=map.getCenter().wrap().toArray(),z=ustopo.z();return C.tilesFor([...c,...c],z,z)[0].split('/').map(Number)},z:()=>Math.min(16,Math.round(map.getZoom()+1)),
  /* With no signal it only comes on where it is on the phone: that picture or a coarser one over it. */
  async saved(){let[z,x,y]=ustopo.mid();for(;z>11;z--,x>>=1,y>>=1)if(await stand.ask(`ustopo/${z}/${x}/${y}`))return true;return false},
  soon(ms=150){clearTimeout(ustopo.t);ustopo.t=setTimeout(ustopo.look,ms)},
  /* Until there is signal, only the phone's own connection state is looked at. */
  later(ms){clearTimeout(ustopo.t);ustopo.t=setTimeout(()=>N.online()?ustopo.look():ustopo.later(ms),ms)},
  async look(){if(!map||!where.w)return;const run=++ustopo.run,z=map.getZoom(),v=ustopo.view();let us=z>=(S.us?ustopo.OUT:ustopo.IN)&&ustopo.only(v,S.us?0:.08);
    if(us&&ustopo.near()){us=await ustopo.back();if(run!==ustopo.run)return;if(!us)ustopo.later(Math.max(5e3,N.online()?ustopo.bad.until-Date.now():0))}
    else if(us&&!S.us&&!N.online()){us=await ustopo.saved();if(run!==ustopo.run)return;if(!us)ustopo.later(5e3)}
    ustopo.set(us)},
  set(us){if(us===S.us)return;const was=ustopo.style();S.us=us;saveS();if(us)for(const g of gaps)if(g.startsWith('ustopo/'))gaps.delete(g);/* each picture gets a new chance */if(ustopo.style()!==was)ustopo.swap()},
  /* Called when pictures are missing and whenever the map has settled. Coarser ones that were loaded before will do, and with no signal so will a saved area that doesn't fill the screen, as long as its middle is there. */
  gap(){if(map.isMoving()||stand.trying||!map.areTilesLoaded())return;const v=ustopo.view(),c=map.getCenter().wrap().toArray(),z=ustopo.z(),l=(N.online()?C.tilesFor(v,z,z):[ustopo.mid().join('/')]).map(t=>'ustopo/'+t).filter(t=>gaps.has(t)&&!under(t));if(!l.length)return;
    const old=ustopo.bad,wait=old&&C.hav(c,old.at)<old.r?Math.min(6e5,old.wait*2):3e4;
    ustopo.run++;ustopo.bad={key:l[0],at:c,r:Math.max(3e3,C.hav([v[0],v[1]],[v[2],v[3]])),wait,until:Date.now()+wait};ustopo.set(false);ustopo.later(wait)},
  /* The swap itself. The map goes blank for a moment while the other one loads, so a still of what was there covers it until then. */
  swap(){if(sheet.id==='layers')vis.flat();if(document.hidden)return restyle();const from=map.getCanvas(),e=ustopo.pic=ustopo.pic||from.parentNode.insertBefore(Object.assign(document.createElement('canvas'),{id:'still',hidden:true}),from.nextSibling);
    map.once('render',()=>{e.width=from.width;e.height=from.height;e.getContext('2d').drawImage(from,0,0);e.hidden=false;const off=()=>{map.off('movestart',off);map.off('idle',off);clearTimeout(ustopo.st);e.hidden=true;e.width=e.height=0};
      clearTimeout(ustopo.st);ustopo.st=setTimeout(off,2500);setTimeout(()=>{restyle();map.on('movestart',off);map.on('idle',off)})});map.triggerRepaint()}};
if(typeof module!=='undefined')module.exports=ustopo;
