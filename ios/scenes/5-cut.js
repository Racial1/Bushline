/* The app was closed while it recorded. */
ok('the recording goes on',+N.rec()>0&&rec.id>0,N.rec());const go=()=>document.querySelector('#re');rec.show();await zz(600);go().click();await zz(1500);go().click();await until(()=>!rec.id);await zz(800);ok('it stops',!+N.rec());await shot('12-track');ok('and the track is kept',keys('trk/').length===1,N.keys('trk'));
ok('trails are still here',cells.regs.length===1);close();ok('nothing went wrong',!errs.length,errs);return R;
