#!/bin/sh
# Needs: javac, aapt, dalvik-exchange, zipalign, apksigner and an android-34 android.jar (set JAR).
set -e; cd "$(dirname "$0")"; J=${JAR:?Set JAR to the android-34 android.jar from the Android SDK}
[ -z "$BUSHLINE_REPO" ] || printf %s "$BUSHLINE_REPO" > assets/www/repo.txt   # owner/name of the GitHub repo that hosts the trail regions
rm -f assets/www/osm-dev.txt; [ -z "$BUSHLINE_OSM_DEV" ] || printf %s "$BUSHLINE_OSM_DEV" > assets/www/osm-dev.txt   # test builds only: sends corrections to OpenStreetMap's development server
rm -rf out; mkdir -p out/gen out/cls
aapt package -f -m -J out/gen -M AndroidManifest.xml -S res -A assets -I $J -0 arsc -F out/a.apk
javac -nowarn -Xlint:-options --release 8 -cp $J -d out/cls out/gen/app/bushline/R.java src/app/bushline/*.java
dalvik-exchange --dex --min-sdk-version=26 --output=out/classes.dex out/cls
(cd out && aapt add a.apk classes.dex >/dev/null)
zipalign -f 4 out/a.apk out/b.apk
P=${BUSHLINE_PASS:?Set BUSHLINE_PASS to a password for your own signing key}
[ -f bushline.keystore ] || keytool -genkeypair -keystore bushline.keystore -storepass "$P" -alias k -keyalg RSA -keysize 2048 -validity 12000 -dname CN=Bushline
apksigner sign --ks bushline.keystore --ks-pass "pass:$P" --out Bushline.apk out/b.apk
