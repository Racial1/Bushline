# Building Bushline

## Layout
- `src/`: Android side (storage, downloads, GPS, background recording)
- `assets/www/`: the app. `core.js` handles routing, access rules and GPX, `rules.js` who may use a trail on which day and the road network built from that, `near.js` the distance slider and the Near me list, `access.js` how that is shown and new routes after a missed turn, `style.js` the map look, `app.js` the screens, `measure.js` the measuring tool.
- `packer/`: turns OpenStreetMap and government data into one `.blp` file per region. `regions.py` lists the regions, `gov.py` the government sources.
- `packer/sky.py`: makes the light pollution layer, `assets/www/sky.bin`. It only needs running again to use newer satellite images.
- `packer/parks.py`: makes the built-in parks list, `assets/www/parks.json`.
- `test/`: automated tests, using made-up data

## Building the app
Needs `javac`, `keytool`, `aapt`, `dalvik-exchange`, `zipalign`, `apksigner` and the android-34 `android.jar`.

```sh
JAR=/path/to/android-34/android.jar BUSHLINE_PASS=signing-password BUSHLINE_REPO=owner/repo sh build.sh
```

`BUSHLINE_REPO` is the GitHub repo the app checks for trail regions and app updates.

> **Keep the signing key private and backed up.** The first build creates it as `bushline.keystore`. Updates only install over an app signed with the same key.

## OpenStreetMap corrections
Sign-in is hidden until the app is registered, so a build without an id works as before. Each fork needs its own registration.

1. Open [openstreetmap.org/oauth2/applications/new](https://www.openstreetmap.org/oauth2/applications/new) while signed in.
2. Redirect URI: `app.bushline://oauth`. Untick **Confidential application**.
3. Tick only these permissions: read user preferences, modify the map, modify notes.
4. Put the **Client ID** in `CLIENT` in `src/app/bushline/Osm.java`. It is public. The client secret is not used and should never be committed.

**Testing:** never test on the live map. OpenStreetMap's [development server](https://master.apis.dev.openstreetmap.org) has separate accounts and data. Register there the same way and build with `BUSHLINE_OSM_DEV=<its client id>`. That build can only reach the development server and says so on every review screen. Real trails don't exist there, so detail corrections stop at "no longer on OpenStreetMap", but sign-in and notes work.

**Rules to keep:** a person reviews and confirms each correction, one at a time. Recorded tracks, government data and anything copied from another map are not uploaded. See the [automated edits](https://wiki.openstreetmap.org/wiki/Automated_Edits_code_of_conduct) and [import](https://wiki.openstreetmap.org/wiki/Import/Guidelines) rules.

## Tests
Needs Node, Chrome (with `CHROME` set to its path) and Python.

```sh
pip install osmium numpy cryptography
sh test/run.sh
```

## Trail regions
**On GitHub:** the **Build trail regions** workflow in the Actions tab builds the region files and puts them on the `trails` release, where the app finds them.
- The first run is started by hand with `all`. After that it runs monthly.
- GitHub pauses scheduled runs after 60 days without repo activity. The workflow then has to be re-enabled in the Actions tab.
- The repo must be public for the app to reach the files.

**On a Windows PC:** `packer/BUILD TRAIL PACKS.bat` asks which regions to build and saves the `.blp` files in `packer/regions`. Once copied to a phone, they open with **Offline > Trail regions > Load from file**.

**On other systems:**

```sh
pip install osmium numpy
python packer/build_pack.py work ontario utah
```

## Publishing a version
1. Raise `versionCode` and `versionName` in `AndroidManifest.xml`.
2. Write what changed in `docs/releases/v<version>.md` (for example `v3.5.md`). The app's update popup shows the first 2,000 characters. Use plain lines and `-` bullets.
3. On `main`, run the **Publish app** workflow in the Actions tab. It builds and signs the app, checks that the signing key is the usual one, and publishes the release as `Bushline.apk`.

The workflow needs two repository secrets (**Settings > Secrets and variables > Actions**):
- `BUSHLINE_KEYSTORE_BASE64`: the file `bushline.keystore`, encoded as base64
- `BUSHLINE_PASS`: the password of that file

To publish by hand instead, build with the same signing key and make a GitHub release tagged with the version, marked as latest, with the file attached as `Bushline.apk`.

The app finds the new version by itself. The `trails` release stays a pre-release so that it is never picked as the latest.

## Data terms
Map data has its own licences, separate from the code. Shared builds must keep the credits in [DATA.md](../DATA.md).
