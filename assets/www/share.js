/* Sharing a place: the coordinates as text, and a link to the map service the person picks. The last pick is kept for next time (S.link).
   Until someone picks, it is OpenStreetMap: it opens on any phone and nothing goes to Google. A link holds the spot only, never its name. */
const share={box:document.getElementById('shr'),
  /* The website of the repo this app came from, on GitHub Pages. web/site.js has its own answer. */
  site(){const[o,n]=(update.repo||'').split('/');return n?`https://${o.toLowerCase()}.github.io/${n}/`:''},
  /* Organic Maps' own short form, which every version of that app understands: a letter for the zoom, then latitude and longitude with their bits mixed. */
  short(la,lo){const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',M=2**30,y=Math.min(M-1,Math.floor((la+90)/180*(M-1))),x=Math.min(M-1,Math.floor((lo+180)/360*M));let s=A[(16-4)*4];
    for(let i=27;i>0;i-=3){const a=y>>i&7,b=x>>i&7;s+=A[(a&4)<<3|(b&4)<<2|(a&2)<<2|(b&2)<<1|(a&1)<<1|b&1]}return s},
  TO:{osm:['OpenStreetMap','Shows many trails and opens in any browser.',(a,o)=>`https://www.openstreetmap.org/?mlat=${a}&mlon=${o}&zoom=16`],
    google:['Google Maps','Whoever opens the link contacts Google.',(a,o)=>`https://maps.google.com/?q=${a},${o}`],
    apple:['Apple Maps','Good for iPhones. Other phones open it in a browser.',(a,o)=>`https://maps.apple.com/?ll=${a},${o}&q=Shared%20place`],
    waze:['Waze','For driving there. Waze belongs to Google, so whoever opens the link contacts Google.',(a,o)=>`https://waze.com/ul?ll=${a},${o}&z=14`],
    here:['HERE WeGo','Opens in the HERE WeGo app or in a browser.',(a,o)=>`https://share.here.com/l/${a},${o}?z=16&t=normal`],
    bing:['Bing Maps','Opens in a browser. Bing belongs to Microsoft.',(a,o)=>`https://www.bing.com/maps?cp=${a}~${o}&lvl=16&sp=point.${a}_${o}_Shared%20place`],
    organic:['Organic Maps','For people with that app, which works offline. Others see the spot on a web page.',(a,o)=>`https://omaps.app/${share.short(+a,+o)}`],
    bushline:['Bushline','Opens the spot on Bushline\'s website.',(a,o)=>`${share.site()}#at=${a},${o}`],
    none:['No link','Only the coordinates are sent.',()=>'']},
  pick:()=>share.TO[S.link]&&(S.link!=='bushline'||share.site())?S.link:'osm',
  url:(k,p)=>share.TO[k][2](p[1].toFixed(5),p[0].toFixed(5)),
  text:(k,p,n)=>[`${n?n+': ':''}${told(p)}`,share.url(k,p)].filter(Boolean).join('\n'),
  /* An emergency text always has a link that shows the exact spot in any browser, so Waze and "No link" don't count here. Nothing is asked first. */
  sos:p=>share.url(/^(google|apple)$/.test(S.link)?S.link:'osm',p),
  /* A map panned past the date line counts on beyond 180 degrees, which no map service understands. */
  /* m: a measurement to share with its figures, see Geo.tidy. Other map services can't show one, so its link is always Bushline's own, or none. */
  MS:{bushline:['Bushline link','Shows it on Bushline\'s website, or in the app if that opens Bushline links. Anyone with the link can see it.',m=>share.site()+'#'+Geo.link(m)],none:['No link','Only the figures are sent.',()=>'']},
  show(p,n,m){p=[((p[0]+180)%360+360)%360-180,p[1]];const TO=m?share.MS:share.TO,can=k=>k!=='bushline'||share.site();let k=m?can('bushline')?'bushline':'none':share.pick();const b=share.box,back=document.activeElement,text=()=>m?[(n?n+': ':'')+measure.say(m),(m.a?'At ':'Starts at ')+told(p),TO[k][2](m)].filter(Boolean).join('\n'):share.text(k,p,n);
    b.innerHTML=`<div><h2 id="sht" tabindex="-1">${m?'Share this measurement':n==='My location'?'Share my location':'Share this place'}</h2><p id="sht2"></p><h3>${m?'Link':'Map link'}</h3><div class="chips">${Object.entries(TO).filter(([k])=>can(k)).map(([k,[t]])=>`<button data-m="${k}">${t}</button>`).join('')}</div><p class="dim" id="shn" aria-live="polite"></p><div class="row"><button class="btn" id="shx">Cancel</button><button class="btn a" id="shg">Share</button></div></div>`;
    const draw=()=>{$('#sht2').textContent=text();$('#shn').textContent=TO[k][1];b.querySelectorAll('[data-m]').forEach(x=>{const on=x.dataset.m===k;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)})};
    b.onclick=e=>{const d=e.target.dataset.m;if(d){k=d;draw()}else if(e.target===b||e.target.id==='shx')share.hide();else if(e.target.id==='shg'){if(!m){S.link=k;saveS()}share.hide();N.share(text())}};
    share.back=back;b.hidden=false;draw();$('#sht').focus()},
  hide(){share.box.hidden=true;if(share.back&&share.back.isConnected)share.back.focus()}};
