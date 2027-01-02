# Themes

A theme changes how the whole app and website look. Settings > Themes and sizes picks one. The original look is the default, and nothing about it may change when a theme is added.

## Adding one

1. **An entry in `assets/www/themes.js`**, in the list `THEMES`. The comment above the list explains every field. `id` is also the file name, so lower-case letters only.
2. **A stylesheet, `assets/www/themes/<id>.css`.** It is loaded after `app.css` and `site.css`, and only while the theme is on, so it needs no prefix. Start from the theme nearest to yours.
3. **A picture for the picker, `assets/www/themes/<id>.jpg`**, 312 by 480 pixels, of the phone map screen. `test/themeshots.js` makes them.
4. **Fonts in `assets/www/fonts/`**, as woff2 split in Latin and Latin Extended, because the app works offline. Their licence goes in `fonts/LICENSES.txt` and the name in About (`app.js`) and DATA.md. Map labels keep their own font.
5. Add the theme's id nowhere else. `test/themes.js` goes through the list by itself.

## The stylesheet

- Begin with `:root{...}`, which sets the variables from the top of `app.css`. Most screens need nothing more: colours are never written out in `app.js` or in the HTML.
- A light theme also needs `html.dim{...}` with dark values for the same variables, for the Night map, and `input[type=date]{color-scheme:light}`. A theme with `dark:true` keeps its own map colours on Night. `night` in an entry is the palette of its dark map, with the same names as `map`. With it the theme has both versions, and people get the choice "Light or dark" for it in Themes and sizes (`S.shade`, by theme: `day`, `light`, `dark`). Then `html.dim` is on whenever the panels are dark, and `html.mapdark` whenever the map on screen is, for words that lie on the map. It also needs a second picture, `<id>-dark.jpg`, from `node test/themeshots.js OUT <id>-dark`.
- `html.wide` is on for the website from 900 pixels. Use `html:not(.wide)` for phone layout, never a width query, because the app is also a phone layout on a tablet.
- On a wide screen the lengths in `wide()` arrive as `--bl --bt --br --bb` (taken off the map) and `--fl --ft --fr --fb` (taken or covered, with the panel open or not). Place things by those.
- On a phone `--tab` is the height of the buttons at the bottom, `--home` the height of the list on top of them, `--dy` how much taller the top is, and `--foot` where panels stand.
- `phone.side` is for a theme whose buttons stand down one side of a phone. `--side` is the width of that bar and `--panel` the height of an open panel or the strip under a drive, both before `--ui`. `html.twin` is on where one column would leave too little height, as on a phone on its side. `#acts` holds Back, Share, Save and Route here for the bar, and presses the real buttons in the panel. See `spruce.css`.
- `site.css` uses selectors such as `.site #sheet.find` and `.site.left #at`. Write `.wide.site #sheet[class]` and `.wide.site.left #at` to win without `!important`.
- Parts over the map are enlarged by `--ui` and text by `--tx`. Write heights of panels as `calc(50*var(--vh))` and titles as `calc(24px*var(--tx,1))`.

- `style` in an entry names the map style that belongs to the theme. `look.swap()` turns it on with the theme and puts the old one back after, unless the user picked a style themselves, and it asks for no photos with no signal or while saving data. `mark` gives the picked trail and the route their colours on every map style.
- `--cred` is the height of the line at the bottom of the map, for themes that place things above it. It holds the credits for the first five seconds, and after that is mostly empty, so 0.

## What no theme may change

- SOS: a round red button, inside `#side`, first in the row (`order:-1`) so an open panel never covers it. Nothing else looks like it. Only simple mode leaves it out.
- Difficulty and trail colours (`TRAIL` in `style.js`) and shapes, the open and closed signs, and every word.
- Buttons are at least 48 pixels, the main ones 56. Text has a contrast of 4.5 to 1, and 3 to 1 from 24 pixels.
- Everything reachable in the original look stays reachable, also left-handed (`html.left`) and with text and buttons at their largest.
- Simple mode: its three buttons, the menu and My location have to fit in the new theme too. `THEMES=<id> node test/simple.js` checks that, light and dark.

## Traps

- `#home` and a panel with square corners get `border-radius:1px`. With none, Chrome can leave the top of the map unpainted.
- `window.map` is the page's box until the map is made. Use `look.up()`.
- `#sos` and `#loc` are inside `#side`, and while driving only `#sos` is left there.
