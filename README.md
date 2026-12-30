# Bushline

A free, open source Android map for off-roading, camping and hiking in places with no signal.

![Bushline on Android in Haliburton Forest, Ontario: trails, 3D, camping, offline maps and satellite](docs/screens.jpg)

> **Don't rely on this app alone.** Trails can be wrong, closed, washed out or on private land, and difficulty is estimated from map tags. Crown land shading includes private lots that aren't marked. Signs and gates on the ground always win. Carry another way to navigate and call for help. The software comes with no warranty.

## What it does
- **Trail regions:** download only the provinces and states you want, or Mexico. Trails for 4x4, ATV, dirt bike, hiking, cycling and snowmobile, from OpenStreetMap plus Ontario, BC, US Forest Service and Bureau of Land Management data
- **Camping and outdoors:** campgrounds, backcountry sites, fishing, swimming, paddling, climbing, waterfalls, hot springs, caves, trailheads, viewpoints, fuel and water
- **Navigation:** routes that snap to trails, spoken turns, off-route alerts, and Backtrack
- **Offline map:** topo, hills, contours, steepness shading, 3D terrain, 10 m satellite and Canadian lidar, with a live size estimate before you download
- **Also:** track recording with the screen off, photo waypoints, trail reports, weather, SOS screen, GPX import and export, Ontario Crown land and US public land

There are no accounts, ads or tracking. Your tracks, waypoints and reports stay on your phone unless you export or share them, or Android's own backup copies them. The map, trail and weather servers see the areas you ask for.

## Install
Needs Android 8 or newer. Download `Bushline.apk` from **Releases** and open it on your phone. On Wi-Fi, tap **Offline**, choose your **Trail regions**, then save the background map for where you're going.

The app checks GitHub once a day for a new version and can download and install it itself: **Settings (the gear) > App updates**.

## Trail regions
The **Build trail regions** workflow (Actions tab) builds the region files in GitHub's cloud and puts them on the `trails` release, where the app finds them. Run it once with `all`, then it refreshes monthly. GitHub pauses scheduled runs after 60 days without activity in the repo; press **Run workflow** to wake it. The repo must be public for the app to reach the files.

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
Trail errors are best fixed at the source, on [OpenStreetMap](https://www.openstreetmap.org), so every map benefits.

## Licence
Code: [GPL-3.0](LICENSE). Map data has its own terms: see [DATA.md](DATA.md).
