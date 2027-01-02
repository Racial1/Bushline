/* Opened once more: the theme is there from the start. */
ok('the theme was kept',document.documentElement.dataset.look===THEMES[1].id,document.documentElement.dataset.look);ok('also for the first picture',localStorage.look===THEMES[1].id,localStorage.look);ok('nothing went wrong',!errs.length,errs);return R;
