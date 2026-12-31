# Common questions

## Safety

**Can it be relied on alone?** No. Trails can be wrong, closed, washed out or on private land, and nobody has driven them to check them for Bushline. A backup way to navigate and to call for help is needed, and signs and gates on the ground always win.

**How is difficulty worked out?** It is estimated from OpenStreetMap tags, not surveyed. Government trails are not rated.

**Does Crown land shading mean camping is allowed?** Not by itself. The shading includes private lots that are not marked, and posted signs or local policy can restrict camping. Crown land shading covers Ontario only, and US public land shading covers the lower 48 states only.

**What does the SOS button do?** It shows the GPS position and opens the dialer with the local emergency number, or 112 where that is unknown. The number is picked from the mobile network, GPS position or SIM and could be wrong, so it is worth checking before a trip. It cannot call without a cell or satellite connection.

**Is there a warranty?** No. The software comes with no warranty.

## Data

**Where do the maps and trails come from?** OpenStreetMap and government open data, listed with terms and credits in [DATA.md](../DATA.md). Tapping a trail shows its source and the date it was copied.

**How is light pollution worked out?** Satellites photograph the lights on the ground. A published method then estimates how far that light spreads into the sky, out to 300 km, compared with a natural night sky. The colours start at 0.1, 1/3, 1, 3 and 10 times the natural brightness, averaged over the whole sky. It is an estimate for clear, moonless nights without snow, and it leaves out hills, clouds, smoke and northern lights. It is not the Bortle scale. It covers Canada, the US, Mexico, Australia and New Zealand. Above about 65° N the satellite has too few dark nights, so towns can be missing.

**Which places have government trail data?** Ontario, BC and the US. Everywhere else, including Australia, New Zealand and Mexico, trails come from OpenStreetMap only. A track with no access rules on the map may still be private or need a permit.

**Was AI used?** The code was written with AI help. It has automated tests but no professional review. No trail, place or rating was made by AI.

**Does anything come from onX or other trail apps?** No. The sources used publish their data for reuse.

**Are PAD-US, USGS or NOAA used?** PAD-US is not. USGS elevation and NOAA sea floor data are included in the terrain tiles. The US aerial photos come from USGS. US public land shading comes from the Bureau of Land Management's national map, which also covers other agencies' land.

**How is it kept up to date?** Region files are set to rebuild monthly, and **Offline > Trail regions > Update** fetches the new copy. Regions over three months old are flagged. A new copy date does not mean the trail was rechecked.

## Fixing a trail

**How is a mistake corrected?** Tapping the trail, then **Something wrong here?**, shows who the data came from. OpenStreetMap trails can be edited by anyone with a free account, from first-hand knowledge and never by copying another map. Government data can only be changed by the agency that owns it, so the app shares the details to send there.

**Can corrections be sent from the app?** In copies of Bushline registered with OpenStreetMap, yes, after signing in with a free OpenStreetMap account. The name, surface, roughness, firmness and 4x4 need of a trail can be corrected. Anything else, including a missing trail, goes in as a note for local mappers. Corrections can be written with no signal and are kept under **Saved > Map corrections**. Each one is compared with the live map and has to be confirmed before it is sent. Drawing new trails and uploading recorded tracks are left to OpenStreetMap's own editors.

**When does a fix appear?** After the next region rebuild and an **Update** in the app. Until then, **Report conditions** marks the trail on that phone only, and routes avoid it if it is marked closed.

## Privacy and cost

**What leaves the phone?** No account is needed, and there are no ads or tracking. Tracks, waypoints and reports stay on the phone unless exported, shared or copied by Android's own backup. Signing in to OpenStreetMap is optional and happens in the browser, so the app never sees the password. Corrections sent there are public, with the account's name and the position. The map, trail and weather servers see the areas requested.

**Will it stay free?** The released code is GPL-3.0, which cannot be taken back, so anyone may copy it and carry on. Open-Meteo's free weather service is for non-commercial use, so a paid version would need another source.

**Why is satellite sharp in some places and blurry in others?** Ontario, southern Quebec and the lower 48 US states have government aerial photos, which take over when zoomed in. Quebec's need a connection and can't be saved for offline use. Ontario's far north and every other region only have satellite images with 10 m detail.

**Can parts of the map be hidden?** Yes. The layers button has a switch for each part, including roads and road names, plus **Show all** and **Hide all**. Closed and private markings disappear with the trails they belong to, so an orange dot on the button shows when trails, roads, water, waypoints or hazards are hidden.

**What does it depend on?** Free outside services: GitHub, OpenFreeMap, Overpass, terrain tiles on AWS, EOX, Natural Resources Canada, Open-Meteo, and Ontario, Quebec and US government servers. Any of them could change or stop. Maps already saved on the phone would keep working.

**Who maintains it?** OpenStreetMap volunteers and government agencies look after the trail data. The app is a small open project with no guaranteed schedule. Problems can be reported under [Issues](https://github.com/Racial1/Bushline/issues).

**How are app updates installed?** The app checks GitHub about once a day when online. When there is a new version, a popup shows what changed and downloads it there, then Android asks to confirm. **Settings > App updates** opens it any time.

**Does it show Meshtastic radios?** No.
