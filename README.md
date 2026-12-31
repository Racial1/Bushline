# Bushline

A free, open source Android map for off-roading, camping and hiking in places with no signal.

![Bushline on Android in Haliburton Forest, Ontario: trails, 3D, camping, offline maps and satellite](docs/screens.jpg)

![Map layers: night, steepness in 3D, lidar ground detail and satellite](docs/layers.jpg)

> **Don't rely on this app alone.** Trails can be wrong, closed, washed out or on private land, and difficulty is estimated from map tags. Crown land shading includes private lots that aren't marked. Signs and gates on the ground always win. Carry another way to navigate and call for help. The software comes with no warranty.

## What it does
- **Trail regions:** download only the countries, provinces or states you want. Trails for 4x4, ATV, dirt bike, hiking, cycling and snowmobile, from OpenStreetMap plus Ontario, BC, US Forest Service and Bureau of Land Management data
- **Camping and outdoors:** campgrounds, backcountry sites, fishing, swimming, paddling, climbing, waterfalls, hot springs, caves, trailheads, viewpoints, fuel and water
- **Navigation:** routes that snap to trails, spoken turns, off-route alerts, and Backtrack
- **Offline map:** topo, hills, contours, steepness shading, 3D terrain, 10 m satellite and Canadian lidar, with a live size estimate before you download
- **Also:** track recording with the screen off, photo waypoints, trail reports, weather, SOS screen, Ontario Crown land and US public land
- **Your files:** GPX import and export of tracks, routes and waypoints, saved on the phone. No account or subscription, and it works with no signal

There are no accounts, ads or tracking. Your tracks, waypoints and reports stay on your phone unless you export or share them, or Android's own backup copies them. The map, trail and weather servers see the areas you ask for.

## Install
Needs Android 8 or newer. Download `Bushline.apk` from **Releases** and open it on your phone. On Wi-Fi, tap **Offline**, choose your **Trail regions**, then save the background map for where you're going.

The app checks GitHub once a day for a new version and can download and install it itself: **Settings (the gear) > App updates**.

## Trail regions
The **Build trail regions** workflow (Actions tab) builds the region files in GitHub's cloud and puts them on the `trails` release, where the app finds them. Run it with `all`, a country such as `austria` or `germany`, or a group such as `europe`. After that it refreshes monthly, a group at a time over several days; `PLAN` in `packer/regions.py` and the cron lines in the workflow set which day. Only one more run can wait in line, so let one finish before you start another. GitHub pauses scheduled runs after 60 days without activity in the repo; press **Run workflow** to wake it. The repo must be public for the app to reach the files.

To build regions on a Windows PC instead, open `packer` and double-click **BUILD TRAIL PACKS.bat**, copy the `.blp` files to your phone, and use **Trail regions > Load from file**.

## For developers
- `src/` Android side: storage, downloads, GPS, background recording
- `assets/www/` the app: `core.js` (routing, access rules, GPX), `style.js` (map look), `app.js` (screens)
- `packer/` turns OpenStreetMap and government data into one `.blp` file per region. `regions.py` lists the regions, `gov.py` the government sources.
- `test/run.sh` runs every test in Chrome with made-up data

`JAR=/path/to/android-34/android.jar BUSHLINE_PASS=yourpassword BUSHLINE_REPO=owner/repo sh build.sh` builds the app. `BUSHLINE_REPO` is where it looks for trail regions. The first build makes your own signing key, `bushline.keystore`: keep it private and backed up, because updates only install over an app signed with the same key. It needs javac, aapt, dalvik-exchange, zipalign and apksigner.

## Publishing a new version
Raise `versionCode` and `versionName` in `AndroidManifest.xml`, build with the same signing key, then make a GitHub release tagged with the version (for example `v3.3`), mark it as the latest, and attach the file as `Bushline.apk`. Phones find it by themselves. Leave the `trails` release as a pre-release.

## Fixing a trail
Tap the trail, then **Something wrong here?** It shows who the data came from and what to do:
- **OpenStreetMap:** opens that exact trail on [openstreetmap.org](https://www.openstreetmap.org), where anyone with a free account can edit it. With no signal, share the link to yourself for later. Go by what you saw, never by copying another map.
- **Government data:** only the agency that owns it can change it. The app names the agency and shares the trail's name and position so you can send it to them.

Corrections reach the app after the next region rebuild and an Update on your phone. Until then, **Report conditions** marks the trail on your own phone, and routes avoid it if you mark it closed.

## Questions people ask
**Where do the maps and trails come from?** OpenStreetMap and government open data, listed in [DATA.md](DATA.md). The code that collects it is in `packer/`, so you can check. Tap any trail to see its source and the date it was copied.

**Was the data made by AI?** No. No trail, place or rating in Bushline was made by AI. The *code* was written with AI help. It has automated tests, but no professional review.

**Can I trust it with my life?** No, and don't trust any single map that way. OpenStreetMap is edited by volunteers, government data can be years old, and nobody has driven these trails to check them for Bushline. Difficulty is a guess from map tags. Use it to plan, compare it with an official map, and carry a backup.

**How does it stay up to date?** The region files are set to rebuild monthly from the sources. Your phone doesn't replace them by itself: open **Offline > Trail regions** and tap **Update**. Each region shows its date, with a note once it is over three months old. A new copy date doesn't mean someone rechecked the trail.

**Do the driving rules fit my country?** Only roughly. In Austria, Denmark, Germany, Norway, Poland and Switzerland, tracks with no access rule on the map are treated as closed to motor vehicles, because that is the usual rule there. In other countries outside Canada, the US, Mexico, Australia and New Zealand the app says "Local rules not known here, check before driving", and still routes over such tracks. `CLOSED` in `packer/regions.py` lists each rule and its source.

**Who does the upkeep?** OpenStreetMap volunteers and the agencies look after the trail data. The app itself is a small open project with no guaranteed schedule, and anyone can help. Report app problems under [Issues](https://github.com/Racial1/Bushline/issues).

**Who pays, and will it stay free?** Bushline runs no server and has no logins, so there is little to pay for. Your saved things live on your phone. It does rely on free services run by others: GitHub for the app and regions, OpenFreeMap, terrain tiles on AWS, EOX, Natural Resources Canada and Open-Meteo. Any of them could change or stop. Maps already on your phone would keep working. The released code is GPL-3.0, which can't be taken back, so anyone may copy it, rebuild the regions and carry on. Open-Meteo's free service is for non-commercial use, so a paid version would need another weather source.

**Is this allowed? Did you copy onX?** Nothing comes from onX or any other trail app. The sources publish their data for reuse, and [DATA.md](DATA.md) lists the terms and credits.

**Do you use PAD-US, USGS or NOAA?** USGS and NOAA only indirectly: the terrain tiles include USGS elevation and NOAA sea floor data. PAD-US, the US protected areas database, is not used. US public land shading comes from the Bureau of Land Management's national map, which also covers other agencies' land.

**Can I see my group's Meshtastic radios?** Not today.

## Licence
Code: [GPL-3.0](LICENSE). Map data has its own terms: see [DATA.md](DATA.md).
