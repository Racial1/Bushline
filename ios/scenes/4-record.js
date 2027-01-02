/* sim:location BOOT clear */
/* Driving with the GPS, recording, and leaving the app meanwhile. */
if(sheet.id)close();await ask('do-walk');ok('the GPS is followed',await until(()=>!!me.p,20000),N.gps());N.recStart();ok('recording starts',await until(()=>+N.rec()>0&&rec.id>0),N.rec());await zz(8000);rec.show();await shot('10-recording');const a=rec.t.n||rec.t.d||0;
await ask('do-home');await zz(12000);await ask('do-back');await zz(2500);const id=+N.rec(),p=(await fetch('/points?rec='+id+'&from=0').then(r=>r.text()).catch(()=>''));N.test('log','points '+p.slice(0,400));ok('it is still the same recording',id===rec.id&&id>0,[id,rec.id]);await shot('11-after');
close();const tr=rec.t;N.test('log','trip '+JSON.stringify({d:tr.d,s:tr.s}));ok('distance was counted, also while away',rec.q.d>200||tr.d>200||C.sum(tr.c||[]).d>200,JSON.stringify(rec.q)+JSON.stringify(tr).slice(0,300));
N.say('Turn left in two hundred metres');N.buzz();ok('nothing went wrong',!errs.length,errs);return R;
