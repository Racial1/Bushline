'use strict';
/* What is different on an iPhone. Loaded after the app. Sentences that only fit Android are changed by build.py. */
(()=>{
/* ---- updates: iOS lets no app install another, so the popup says where to get the new version ---- */
const draw=update.draw;
update.draw=wait=>{const r=update.r;if(wait||update.err||!update.has())return draw(wait);
  $('#pb').innerHTML=`<h2 id="pt" tabindex="-1">Bushline ${E(r.v)} is available</h2><p class="dim">You have ${E(N.version())} · ${mb(r.size)} download</p><div id="pn">${r.notes?'<h3>What\'s new</h3>'+update.notes(r.notes):''}</div>
    <p>If you use AltStore with the Bushline source, open AltStore, go to My Apps and tap Update. Otherwise, download the file and install it the way you did the first time.</p><div class="row"><button class="btn" id="ul">Later</button><a class="btn a" id="ug" href="${E(r.url)}" target="_blank" rel="noopener">Download the file</a></div><p class="dim">Install it over the old one. Don't delete Bushline first, or everything in My Places goes with it.</p>`;
  $('#ul').onclick=update.hide;$('#ug').addEventListener('click',()=>setTimeout(update.hide,300));update.tell()};

/* ---- the strips around the camera and the home line take the colour of the bar at the bottom ---- */
let was='';const see=c=>/^rgb\(/.test(c),probe=el('<i hidden style="background:var(--bg)"></i>');document.body.append(probe);
/* A theme whose bar lets the map show through has no colour of its own there, so its background is used. */
const tint=()=>{const t=getComputedStyle($('#tabs')).backgroundColor,c=see(t)?t:getComputedStyle(probe).backgroundColor;if(c!==was&&see(c)){was=c;N.tint(c)}};
/* Again after the colours have faded over. */
let tm;const eye=new MutationObserver(()=>{requestAnimationFrame(tint);clearTimeout(tm);tm=setTimeout(tint,700)});
for(const e of[document.documentElement,document.body])eye.observe(e,{attributes:true,attributeFilter:['class','style','data-theme','data-look']});tint();

/* iOS greys out files it has no name for, so the GPX picker takes any file. phone.js says when one isn't GPX. */
$('#file').removeAttribute('accept');
})();
