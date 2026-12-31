#!/bin/sh
# check-apk.sh APK CERT_SHA256: stops a release that phones could not install as an update
set -e
apksigner verify --min-sdk-version 26 "$1"
C=$(apksigner verify --min-sdk-version 26 --print-certs "$1" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p')
[ "$C" = "$2" ] || { echo "::error::Signed with a different key ($C), so it would not install over the current app"; exit 1; }
I=$(aapt dump badging "$1" | sed -n '/^package:/p')
V=$(echo "$I" | sed -n "s/.* versionName='\([^']*\)'.*/\1/p")
case "$I" in "package: name='app.bushline' "*) ;; *) echo "::error::Wrong app: $I"; exit 1;; esac
grep -q "versionName=\"$V\"" AndroidManifest.xml || { echo "::error::Version $V is not the one in AndroidManifest.xml"; exit 1; }
[ -s "docs/releases/v$V.md" ] || { echo "::error::Write docs/releases/v$V.md first"; exit 1; }
echo "OK: Bushline $V, signing key matches"
