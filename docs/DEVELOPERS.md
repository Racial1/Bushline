# Building Bushline

## Layout
- `src/`: Android side (storage, downloads, GPS, background recording)
- `assets/www/`: the app. `core.js` handles routing, access rules and GPX, `grid.js` UTM and MGRS coordinates (test: `grid.test.js`, compared with PROJ and GEOTRANS), `rules.js` who may use a trail on which day and the road network built from that, `near.js` the distance slider and the Near me list, `stops.js` ethanol-free gas and the Stops list, `camproads.js` where a forest map allows camping beside a road, `camp.js` campsite prices and public land for the Camping list, `access.js` how that is shown and new routes after a missed turn, `fires.js` reads wildfire, heat and smoke data and measures how close a route comes, `hazard.js` when that is loaded and how it is shown, `radar.js` the rain radar, `moon.js` the moon's phase, rise and set, `standby.js` the second map that takes over when the first one's server fails or stalls, `ustopo.js` which of Topo's two maps is drawn, `ahead.js` the order in which map pictures load and the photos fetched before you zoom in, `style.js` the map look, `layers.js` the Map layers screen, its one-tap sets and the Night map at sunset, `app.js` the screens, `measure.js` the measuring tool, saved measurements and the links to share one, `drive.js` driving directions over ordinary roads, `calls.js` the closures, water crossings and steep parts called out on a route (`calls.test.js`, `calls.js`), `glide.js` how the vehicle and the map move evenly between GPS positions, `phone.js` what comes in from outside the app's own screens (GPX files, map links, icon shortcuts) and downloads in the background, `links.js` how links of other map apps are read, `setup.js` the guided setup, the "Ready for no signal" check and the one-time tips, `backup.js` the Backup screen, `spots.js` the kinds and colours of saved spots and how the Save form picks them (to add a kind, add its id and name to `LIST`, a drawing to `ART` and other words for it to `ALSO`; never rename an id), `places.js` the My Places list, `snaps.js` photos pinned along a recording (test: `snaps.js`; the camera gets its file from `src/app/bushline/Cam.java`), folders, saved trails, moving a pin and undo after deleting, `glance.js` the one-line summary of a trail and how long trails and routes take, `share.js` the map links in a shared location, `past.js` the recent searches. `DlService.java` is the notification that lets a download go on out of sight, `Quick.java` takes the icon's shortcuts, `Trip.java` works out the distance in the recording notification by the same rules as `core.js`. `Page.java` finds the page's own files, folders included. `Vault.java` is the locked backup file, `Backup.java` saves and loads it, `facts.js` the Trail facts page, `photos.js` where the government aerial photos are, `tidy.js` how satellite images and aerial photos are blended into one picture (colours, faded edges, smoothing, sharpening; its workers do the pixel work), `nasa.js` the recent NASA images, `pinfo.js` the note about the photo in the middle of the map (its `ASK` table looks up dates with the providers), `saver.js` the data saver, `steps.js` makes Back go one screen at a time, both Android's button and the browser's (add a new screen to its `BY` list), `reach.js` what screen readers and keyboards need on every screen and the SOS button in tall panels, `steep.js` steepness and slope direction, `avy.js` avalanche forecasts. To drop or add a forecast service, change its line in `SRC` in `avy.js` and its host in `Net.java`.
- `src/app/bushline/Dem.java`: reads sharp heights out of the lidar files of Natural Resources Canada and from the USGS service. `NET=1 node test/dem.js` tries it on the real ones.
- `src/app/bushline/Car.java` and `assets/www/dash.js`: the car's screen. [ANDROID-AUTO.md](ANDROID-AUTO.md) explains both, and how to get it to show up.
- `packer/`: turns OpenStreetMap and government data into one `.blp` file per region. `regions.py` lists the regions, `gov.py` the government sources.
- `packer/land.py`: adds US public land to US regions. `packer/camping.json` holds the camping page of each national forest (part of the address after `www.fs.usda.gov/`), national park (by its four-letter code) and state park system.
- `packer/sky.py`: makes the light pollution layer, `assets/www/sky.bin`. It only needs running again to use newer satellite images.
- `packer/e0.py`: makes the list of ethanol-free gas stations, `assets/www/e0.json`. Run it again before a release when the list is some months old. Its licence doesn't allow commercial use, so it must not go into the region files.
- `packer/towns.py`: makes the built-in towns list, `assets/www/towns.json`.
- `packer/areas.py`: makes the names of countries, provinces, states, counties and districts, `assets/www/areas.json`. `names.js` draws them and hands them to search. Run it after `towns.py`.
- `packer/bounds.py`: makes the outlines of towns, counties, provinces and countries, `assets/www/bounds/`. `where.js` uses them for the line by the search box that names the spot in the middle of the map. Run it after `areas.py`.
- Trail colours live in `TRAIL` in `style.js`, one set for light maps and one for dark maps. The key and the website's print read them from there. Other shared colours are variables at the top of `app.css`.
- `assets/www/rivers.js`: river and creek names come from the base map. This adds a smoother line for each river to the map tiles, and `style.js` writes the name along it.
- `packer/camproads.py`: reads the Forest Service's map PDFs and makes `assets/www/camproads.json`. Read its first lines before adding a forest: each forest's maps have to be looked at first.
- `packer/parks.py`: makes the built-in parks list, `assets/www/parks.json`.
- `packer/outlines.py`: makes the outlines that aerial photos are cropped to.
- `assets/www/themes.js`, `home.js` and `themes/`: the themes people can pick. [THEMES.md](THEMES.md) says how to add one.
- `assets/www/simple.js`: simple mode, with its rules at the end of `app.css`. It hides parts of the full version and keeps the layer choices it changed in `S.full`. A new button on the map, or a new layer, has to be left out or switched off there too. Test: `simple.js`, which goes through every theme.
- `web/`: the website. `build.py` puts it together from `assets/www/` and these files: `native.js` stands in for `src/` (storage, map servers, region files), `trip.js` answers for GPS, voice, recording and calls (test: `webtrip.js`), `store.js` keeps maps and regions for use with no signal, `offline.js` fits the Offline screens to a browser and `sw.js` opens the site with no signal (test: `weboffline.js`), `site.js` and `site.css` change what only fits a phone, `print.js` prints maps, `vault.js` and `keep.js` make and read backups, `open.js` takes map links and files, `import.js` has the steps for other map services and reads their files (test: `bring.js`), `install.js` offers to put the site on a phone's home screen and looks after it there (test: `webapp.js`), `satellite.js` reads heat and smoke, `under.js` shows photos that web pages may not read, `regions.txt` says which regions go on which of the two sites, and `second/` holds the files of the second one.
- `test/`: automated tests, using made-up data

## Building the app
Needs `javac`, `keytool`, `curl`, `unzip`, `aapt`, `zipalign`, `apksigner` and the android-34 `android.jar`. The first run also fetches what `libs.txt` lists (the library for the car's screen and two build tools, about 30 MB) into `.libs` and checks each file against its checksum.

```sh
JAR=/path/to/android-34/android.jar BUSHLINE_PASS=signing-password BUSHLINE_REPO=owner/repo sh build.sh
```

`BUSHLINE_REPO` is the GitHub repo the app checks for trail regions and app updates.

> **Keep the signing key private and backed up.** The first build creates it as `bushline.keystore`. Updates only install over an app signed with the same key.

## Tests
Needs Node, Chrome (with `CHROME` set to its path) and Python.

```sh
pip install osmium numpy shapely rasterio pyogrio cryptography
sh test/run.sh
```

## Trail regions
**On GitHub:** the **Build trail regions** workflow in the Actions tab builds the region files and puts them on the `trails` release, where the app finds them.
- The first run is started by hand with `all`. After that it runs monthly.
- GitHub pauses scheduled runs after 60 days without repo activity. The workflow then has to be re-enabled in the Actions tab.
- The repo must be public for the app to reach the files.

**On a Windows PC:** `packer/BUILD TRAIL PACKS.bat` asks which regions to build and saves the `.blp` files in `packer/regions`. Once copied to a phone, they open with **Offline > Download trails > Load from file**.

**On other systems:**

```sh
pip install osmium numpy shapely rasterio pyogrio
python packer/build_pack.py work ontario utah
```

## Map pictures
The **Build background maps** workflow makes one `.pmtiles` file per region (roads, lakes, names, forest, buildings) and puts it on the `maps` release. The app then offers **Map picture** with that region. It only runs by hand, for the regions named when it is started. Regions without a file are simply not offered one.

`packer/build_map.py` does the work with [Planetiler](https://github.com/onthegomap/planetiler) from the same Geofabrik extracts as the trails. Nothing is copied from OpenFreeMap, whose terms allow 3,000 tiles and 50 MB per download. One file has to stay under GitHub's 2 GiB limit. Nunavut would be 3 GB, so its map stops at 75° north and has slightly simpler outlines (`TRIM` in `build_map.py`). The app loads the rest online. The build stops if the extract cuts lakes at its border, because they would be missing from the map. Geofabrik keeps them complete, other sources may not.

```sh
pip install osmium numpy
PLANETILER=planetiler.jar python packer/build_map.py work ontario   # needs Java 25
```

## Publishing a version
1. Raise `versionCode` and `versionName` in `AndroidManifest.xml`.
2. Write what changed in `docs/releases/v<version>.md` (for example `v3.5.md`). The app's update popup shows the first 2,000 characters. Use plain lines and `-` bullets.
3. On `main`, run the **Publish app** workflow in the Actions tab. It builds and signs the app, checks that the signing key is the usual one, and publishes the release as `Bushline.apk`.

The workflow needs two repository secrets (**Settings > Secrets and variables > Actions**):
- `BUSHLINE_KEYSTORE_BASE64`: the file `bushline.keystore`, encoded as base64
- `BUSHLINE_PASS`: the password of that file

To publish by hand instead, build with the same signing key and make a GitHub release tagged with the version, marked as latest, with the file attached as `Bushline.apk`.

The app finds the new version by itself. The `trails` and `maps` releases stay pre-releases so that neither is ever picked as the latest.

## The website
The website is the app's own screens with `web/native.js` in place of the Android code, so a change to `assets/www/` reaches both. Map servers are read from `Net.java`. When you add an action to `MainActivity.java` that the screens use, answer it in `native.js`, or list it in `test/site.js` as having no use on the web.

To try it, build it and serve the folder with any web server that supports range requests. Without `--regions` it has no trails of its own.

```sh
python3 web/build.py out/site --repo owner/repo --regions https://github.com/owner/repo/releases/download/trails
```

**Publishing:** turn on **Settings > Pages > Source: GitHub Actions** once, then run the **Publish website** workflow in the Actions tab. After that it also runs by itself after each new app version and each rebuild of the trail regions. Until that first run by hand has worked, those runs do nothing.

**With no signal:** `build.py` writes the list of the site's own files, each with a fingerprint of its content, into `sw.js`. The browser keeps one matching set of them and swaps the whole set when a new version is published, so the page and its scripts always fit together. Files added to `web/` must be in that list to work with no signal. Saved areas and map pictures are in the browser database `bushline-maps`, and regions are in the same place as opened region files. Add `--maps https://github.com/owner/repo/releases/download/maps/catalog.json` to list the map pictures. Web pages can't read release downloads, so the browser saves a map picture as a file and the person opens it with **Load from file**.

**As an app on a phone:** `app.webmanifest` names the icons, the shortcuts and the pictures in `web/shots/` that Chrome shows before installing. Those pictures must all have the same shape. An installed site has no reload button, so `install.js` looks for a new version when it comes back to the front and changes over the next time, if nothing is open or going on.

**Limits:** GitHub allows a site 1 GB in size and about 100 GB of traffic a month. The build stops adding regions at 900 MB, and all regions together are larger than that, so a second site holds the rest.

**The second site:** the repository `bushline-regions`, under the same owner, publishes region files only. It has the same web address in front (`owner.github.io`), so browsers treat both as one site. The website is filled from the top of `web/regions.txt`, the second site from the bottom, and the regions in the middle are on both, so neither has to know what the other holds and regions can grow. The website reads both lists and uses the newer copy. The second site looks for rebuilt regions once a day by itself. To set it up: make a public repository with that name, turn on Pages as above, copy `web/second/publish.yml` to `.github/workflows/publish.yml` and `web/second/README.md` to the top folder, and run **Publish regions**. Without it the website simply has fewer regions: for the rest, it offers the region file, which people can open from their computer, and loads trails around a spot from OpenStreetMap when asked.

## The iPhone app
`ios/` holds a small Swift app that shows `assets/www` unchanged in a web view and answers `window.Native` the way the Android code does. There is no Xcode project: `sh ios/build.sh phone` on a Mac with Xcode makes `Bushline.ipa`, and `sh ios/build.sh sim` makes one for the simulator.

- `ios/build.py` copies the screens, adds `ios/page`, changes the few sentences that only fit Android (`WORDS`), and reads the map servers from `Net.java`. When a sentence can't be found any more it prints a warning and goes on, so a change for Android never breaks it. Look at the warnings in the "iPhone app" run and correct `WORDS`.
- A new function on `Native` needs a name in `ios/page/native.js` and a case in `ios/app/Bridge.swift`. Until then it is missing on an iPhone, so the screens should check that it exists.
- A change to how `Match`, `Pack`, `Pm`, `Dem`, `Vault` or `Backup.java` read or write things has to be made in the Swift file too. `ios/check/check.sh` compares the two.
- `ios/test.py` tries the app on a simulated iPhone with a real region.
- After each "Publish app", the workflow "iPhone app" (`ios.yml`) attaches `Bushline.ipa` to the same release, and puts a copy of it and `altstore.json` on the release called `iphone`, whose addresses never change. It always builds from the release's own tag. When GitHub has no Mac free, the run fails, and the workflow tries again within six hours. It can also be started by hand from main. It needs no secrets, because the person's own tool signs the app.

## Data terms
Map data has its own licences, separate from the code. Shared builds must keep the credits in [DATA.md](../DATA.md).
