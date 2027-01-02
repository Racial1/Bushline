/* The first start, and every kind of question to the phone. */
ok('the version is the Android one',/^\d+\.\d+/.test(N.version()),N.version());ok('the safety note is there',!$('#safe').hidden);await shot('01-first');
ok('no strip of the page is off screen',document.documentElement.scrollWidth<=innerWidth&&$('#tabs').getBoundingClientRect().bottom<=innerHeight+1,[innerWidth,innerHeight,$('#tabs').getBoundingClientRect().bottom]);
put('x/a',{n:'Čáslav 😀 "q" \\ \n'});ok('what is stored reads back',(await kv('x/a')).n==='Čáslav 😀 "q" \\ \n',await kv('x/a'));ok('and is listed',N.keys('x/')==='["x/a"]',N.keys('x/'));N.del('x/a');ok('and forgotten',await kv('x/a')==null);
ok('space is told',/^\d+,\d{8,}$/.test(N.space()),N.space());ok('it is online',N.online()===true);ok('not metered',N.metered()===false);ok('the GPS is allowed',N.gps()!=='off',N.gps());ok('a missing function is undefined',N.nothing===undefined);
/* The best of ten goes: a busy Mac can slow any one of them, but not all. */
let each=99;for(let k=0;k<10;k++){const t=performance.now();for(let i=0;i<20;i++)N.keys('nope/');each=Math.min(each,(performance.now()-t)/20);await zz(50)}ok('a question takes little time',each<4,each);N.test('log',`a question takes ${each.toFixed(2)} ms`);
ok('the key of a canvas in a worker',typeof OffscreenCanvas!=='undefined');ok('a server that is not listed is refused',await new Promise(r=>{const g=nat.got;nat.got=(i,c)=>{if(i===99991){nat.got=g;r(c!==200)}else g(i,c)};N.fetch(99991,'https://example.com/')}));
tap('#sk');await zz(500);ok('how much to show is asked first',sheet.id==='much',sheet.id);await shot('02-much');tap('#sb [data-v=""]');await zz(500);ok('setup follows',sheet.id==='setup',sheet.id);await shot('02-setup');ok('nothing went wrong',!errs.length,errs);return R;
