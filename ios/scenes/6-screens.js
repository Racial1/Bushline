/* Every main screen, larger parts, other themes, and typing. */
if(sheet.id)close();map.jumpTo({center:[-71.62,41.55],zoom:13});for(const s of['route','mark','saved']){tap(`[data-s=${s}]`);await shot('20-'+s);close()}
tap('[data-s=mark]');$('#wn').focus();await zz(1500);await shot('21-typing');document.activeElement.blur();close();
settings();await shot('22-settings');about();await shot('23-about');ok('about has no Android words',!/Android|Google Drive/.test(txt()),(txt().match(/.{60}(Android|Google Drive).{60}/)||[])[0]);close();
S.size=1.3;saveS();document.documentElement.style.getPropertyValue('--x');settings();close();await zz(500);await shot('24-larger');S.size=1;saveS();
update.r={v:'99.0',url:'https://github.com/Racial1/Bushline/releases/latest/download/Bushline.ipa',size:3e6,sha:'',notes:'- One\n- Two'};update.err='';update.show();await shot('25-update');ok('the update popup fits an iPhone',/AltStore/.test(txt('#pb')),txt('#pb'));update.hide();
if(typeof backup!=='undefined'&&backup.show){backup.show();await shot('26-backup');close()}ok('nothing went wrong',!errs.length,errs);return R;
