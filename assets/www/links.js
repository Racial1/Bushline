'use strict';
/* Finds the place in a link from another map app, or in a text with such a link or with coordinates in it. Used when something is opened in or shared to Bushline (phone.js).
   read() gives {p:[lon,lat],n:name if the link has one}, {q:words to search for}, {m:a measurement, see Geo.tidy}, {short:true} for a link that only its maker can look up, or null. Nothing is sent anywhere. */
const Links=(()=>{
  const ok=(la,lo)=>{la=+la;lo=+lo;return Number.isFinite(la)&&Number.isFinite(lo)&&Math.abs(la)<=85&&Math.abs(lo)<=180&&(la||lo)?[lo,la]:null};
  const pair=s=>{const m=/^\s*(?:loc:|ll\.|point:)?\s*([+-]?\d{1,2}(?:\.\d+)?)\s*[,~_ ]\s*([+-]?\d{1,3}(?:\.\d+)?)(?!\d|\.\d)/.exec(s||'');return m&&ok(m[1],m[2])};
  const dec=s=>{try{return decodeURIComponent(s)}catch(e){return s}},tidy=s=>(s||'').replace(/[+_]/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
  const at=(p,n)=>p&&{p,...(n&&!pair(n)?{n}:{})},coord=s=>typeof Core!=='undefined'?Core.parseCoord(s):null;
  /* Organic Maps and Maps.me: a letter for the zoom, then latitude and longitude with their bits mixed. The reverse of share.short(). */
  const organic=s=>{const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';let y=0,x=0,n=0;for(const c of s.slice(1)){const v=A.indexOf(c);if(v<0)return null;y=y<<3|v>>3&4|v>>2&2|v>>1&1;x=x<<3|v>>2&4|v>>1&2|v&1;n+=3}const h=2**(30-n);return ok(((y*h+h/2)/(2**30-1)*180-90).toFixed(5),((x*h+h/2)/2**30*360-180).toFixed(5))};
  /* openstreetmap.org/go/…: the same idea, with longitude first and 32 bits each. */
  const osm=s=>{const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_~';let x=0,y=0,n=0;for(const c of s.replace(/@/g,'~').replace(/[-=]+$/,'')){const v=A.indexOf(c);if(v<0)return null;for(let i=5;i>=0;i-=2){x=x*2+(v>>i&1);y=y*2+(v>>i-1&1)}n+=3}const k=2**n;return ok(((y+.5)/k*180-90).toFixed(5),((x+.5)/k*360-180).toFixed(5))};
  /* Waze's own short links hold a geohash. */
  const hash=s=>{const A='0123456789bcdefghjkmnpqrstuvwxyz';let b=[-180,180,-90,90],e=0;for(const c of s){const v=A.indexOf(c);if(v<0)return null;for(let i=4;i>=0;i--){const m=(b[e]+b[e+1])/2;b[v>>i&1?e:e+1]=m;e=e?0:2}}return ok(((b[2]+b[3])/2).toFixed(5),((b[0]+b[1])/2).toFixed(5))};
  function geo(s){const[a,b='']=s.slice(4).replace(/^\/+/,'').split('?'),p=pair(dec(a)),q=dec((/(?:^|&)q=([^&]*)/.exec(b)||[])[1]||''),l=/\(([^)]*)\)\s*$/.exec(q),n=l?tidy(l[1]):'';
    return at(pair(q),n)||(p?at(p,n||tidy(q)):q?{q:tidy(q)}:null)}
  function web(s){let u;try{u=new URL(s)}catch(e){return null}const h=u.hostname.toLowerCase().replace(/^(www|m)\./,''),g=k=>u.searchParams.get(k)||'',path=u.pathname,seg=path.split('/').filter(Boolean).map(dec),any=(...k)=>{for(const x of k){const p=pair(g(x));if(p)return p}return null};
    if(/^(maps\.app\.)?goo\.gl$|^g\.co$/.test(h))return{short:true};
    if(/\.github\.io$/.test(h)){const ms=typeof Geo!=='undefined'&&Geo.read(u.hash);if(ms)return{m:ms};const m=/^#at=(.+)$/.exec(u.hash);return m?at(pair(dec(m[1]))):null}
    if(h==='osm.org'||h==='openstreetmap.org'){if(seg[0]==='go')return at(osm(seg[1]||''));const m=/map=\d+(?:\.\d+)?\/(-?[\d.]+)\/(-?[\d.]+)/.exec(u.hash);return at(ok(g('mlat')||NaN,g('mlon')||NaN)||m&&ok(m[1],m[2]))||(g('query')?{q:tidy(g('query'))}:null)}
    if(/(^|\.)google\.[a-z.]{2,6}$/.test(h)){const i=seg.indexOf('place'),name=i>=0&&seg[i+1]&&seg[i+1][0]!=='@'?tidy(seg[i+1]):'',pin=[...s.matchAll(/!3d(-?[\d.]+)!4d(-?[\d.]+)/g)].pop(),eye=/@(-?[\d.]+),(-?[\d.]+)/.exec(path),to=seg.indexOf('dir')>=0?seg.filter(x=>pair(x)&&x[0]!=='@').pop():'',num=name&&coord(name);
      const q=g('q')||g('query')||g('destination')||g('daddr'),near=/^(.*?)@\s*(-?[\d.]+,\s*-?[\d.]+)$/.exec(q);
      return at(num)||at(pin&&ok(pin[1],pin[2]),name)||at(near&&pair(near[2]),near&&tidy(near[1]))||at(any('q','query','destination','daddr','ll','center'))||at(pair(to))||(q?{q:tidy(q)}:null)||at(pair(seg[seg.indexOf('search')+1]))||(name&&!eye?{q:name}:at(eye&&ok(eye[1],eye[2]),name))}
    if(h==='maps.apple.com'||h==='maps.apple')return at(any('ll','coordinate','q','daddr','sll','center'),tidy(g('q')||g('name')).replace(/^Shared place$/,''))||(g('address')||g('q')?{q:tidy(g('address')||g('q'))}:null);
    if(h==='waze.com'||h==='ul.waze.com'){const m=/^\/ul\/h([0-9b-hjkmnp-z]{5,12})$/.exec(path);return at(m&&hash(m[1])||any('ll','to','latlng'))||(g('q')?{q:tidy(g('q'))}:null)}
    if(/(^|\.)here\.com$/.test(h))return at(pair((seg[1]||'').split(',').slice(0,2).join()),tidy((seg[1]||'').split(',').slice(2).join(',')))||at(any('map'));
    if(h==='bing.com'){const m=/point\.(-?[\d.]+)_(-?[\d.]+)(?:_([^~]*))?/.exec(g('sp'));return at(m&&ok(m[1],m[2]),m&&tidy(m[3]).replace(/^Shared place$/,''))||at(any('cp'))||(g('q')||g('where1')?{q:tidy(g('q')||g('where1'))}:null)}
    if(h==='omaps.app'||h==='ge0.me')return seg[0]?at(organic(seg[0].slice(0,10)),tidy(seg[1])):null;
    return null}
  function read(t){t=String(t||'').trim();let short=null,words=null;if(/^geo:[^\n]*$/i.test(t))return geo(t); // a label in it can have spaces
    for(const m of t.match(/(?:geo:|https?:\/\/)[^\s<>"]+/gi)||[]){const u=m.replace(/[.,;!?\]]+$/,''),r=/^geo:/i.test(u)?geo(m):web(u);if(!r)continue;if(r.p||r.m)return r;if(r.short)short=r;else words=words||r}
    const rest=t.replace(/(?:geo:|https?:\/\/)[^\s<>"]+/gi,' ').trim();
    for(const l of[rest,...rest.split('\n')]){const s=l.trim();let p=s&&s.length<80&&coord(s);if(!p){const m=/(?:^|[^\d.-])(-?\d{1,2}\.\d{3,})°?\s*[,; ]\s*(-?\d{1,3}\.\d{3,})(?!\d|\.\d)/.exec(s);p=m&&ok(m[1],m[2])}if(p&&Math.abs(p[1])<=85)return{p}}
    return words||short}
  return{read,organic,osm,hash}})();
if(typeof module!=='undefined')module.exports=Links;
