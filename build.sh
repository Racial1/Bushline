#!/bin/sh
# Needs: javac, keytool, curl, unzip, aapt, zipalign, apksigner and an android-34 android.jar (set JAR).
# The libraries for the car's screen and two build tools are in libs.txt with their checksums. They are fetched once, into LIBS.
set -e; cd "$(dirname "$0")"; J=${JAR:?Set JAR to the android-34 android.jar from the Android SDK}; L=${LIBS:-.libs}
[ -z "$BUSHLINE_REPO" ] || printf %s "$BUSHLINE_REPO" > assets/www/repo.txt   # owner/name of the GitHub repo that hosts the trail regions
mkdir -p "$L"; L=$(cd "$L" && pwd)
while read -r h u; do f="$L/${u##*/}"
  if ! [ -f "$f" ]; then ok=
    for m in https://dl.google.com/android/maven2 https://repo1.maven.org/maven2 https://maven-central.storage-download.googleapis.com/maven2; do curl -sfL --retry 3 -o "$f.part" "$m/$u" && ok=1 && break; done
    [ "$ok" ] || { echo "Could not fetch $u" >&2; exit 1; }; echo "$h  $f.part" | sha256sum -c --quiet; mv "$f.part" "$f"; fi
  echo "$h  $f" | sha256sum -c --quiet
  case $u in *.aar) [ -d "${f%.aar}" ] || { rm -rf "$f.x"; unzip -q "$f" -d "$f.x"; mv "$f.x" "${f%.aar}"; };; esac
done < libs.txt
A="$L/tools/aapt2"; [ -x "$A" ] || unzip -q -o "$L"/aapt2-*.jar aapt2 -d "$L/tools"
rm -rf out; mkdir -p out/gen out/cls out/res
for r in "$L"/*/res; do n=${r%/res}; "$A" compile --dir "$r" -o "out/res/${n##*/}.zip"; done; "$A" compile --dir res -o out/own.zip
"$A" link -I "$J" --manifest AndroidManifest.xml --java out/gen --proguard out/manifest.txt --auto-add-overlay -0 arsc -A assets --extra-packages androidx.activity:androidx.car.app:androidx.core:androidx.lifecycle.runtime:androidx.lifecycle.viewmodel:androidx.media:androidx.savedstate:androidx.versionedparcelable -o out/a.apk out/res/*.zip out/own.zip
set --; for f in "$L"/*/classes.jar "$L"/*.jar; do case $f in */r8-*|*/aapt2-*) ;; *) set -- "$@" "$f";; esac; done
javac -nowarn -Xlint:-options --release 8 -cp "$J:$(IFS=:; echo "$*")" -d out/cls $(find out/gen src -name '*.java')
(cd out/cls && jar cf ../app.jar .)
cat "$L"/*/proguard.txt proguard.txt out/manifest.txt > out/rules.txt   # manifest.txt keeps what AndroidManifest.xml names, some of it in the libraries
java -cp "$L"/r8-*.jar com.android.tools.r8.R8 --release --min-api 26 --lib "$J" --pg-conf out/rules.txt --output out "$@" out/app.jar
unzip -q -o "$L/app-1.7.0/classes.jar" car-app-api.level -d out   # the library looks for it in the app's top folder and stops without it
(cd out && aapt add a.apk classes*.dex car-app-api.level >/dev/null)
zipalign -f 4 out/a.apk out/b.apk
P=${BUSHLINE_PASS:?Set BUSHLINE_PASS to a password for your own signing key}
[ -f bushline.keystore ] || keytool -genkeypair -keystore bushline.keystore -storepass "$P" -alias k -keyalg RSA -keysize 2048 -validity 12000 -dname CN=Bushline
apksigner sign --ks bushline.keystore --ks-pass "pass:$P" --out Bushline.apk out/b.apk
