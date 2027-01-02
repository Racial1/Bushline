#!/bin/sh
# Runs the iPhone app's readers on this computer and compares them with the Android ones. Needs swiftc, a JDK and Node. test/run.sh, or the lines of it that make test/tmp, must have run first.
# On Linux the parts that use Apple's own encryption are left out, and SHIM names a folder with a stand-in for it.
set -e; cd "$(dirname "$0")"; T=../../test/tmp; O=$T/ios; S=../../src/app/bushline; rm -rf $O; mkdir -p $O/java $O/tiles
A=../app; L="$A/Util.swift $A/Store.swift $A/Match.swift $A/Pack.swift $A/Maps.swift $A/Dem.swift $A/Hash.swift main.swift"; MAC=; [ "$(uname)" != Darwin ] || { MAC=1; L="$L $A/Vault.swift $A/Backup.swift"; }
swiftc -O -suppress-warnings -import-objc-header $A/C.h $L ${SHIM:+-I $SHIM -L $SHIM -lCryptoKit} -lz -lsqlite3 -o $O/check
javac -nowarn -encoding UTF-8 -d $O/java $S/Match.java $S/Vault.java $S/Dem.java ../../test/MatchCheck.java ../../test/DemCheck.java Cross.java
{
node pairs.js > $O/pairs.txt; java -cp $O/java app.bushline.MatchCheck < $O/pairs.txt > $O/m1; $O/check match < $O/pairs.txt > $O/m2; cmp $O/m1 $O/m2 && echo "PASS names match as on Android, $(wc -l < $O/m1) pairs" || echo "FAIL names match as on Android"
$O/check maps $(ls $T/maps/testland-*.pmtiles) $T/tiles.txt $O/tiles; node pairs.js $T/tiles.txt $O/tiles
$O/check pack $T/out; $O/check store
Z=$(node pairs.js lzw); [ "$(java -cp $O/java app.bushline.DemCheck self $Z)" = "$($O/check dem self $Z)" ] && echo "PASS heights unpack as on Android" || echo "FAIL heights unpack as on Android"
if [ -n "$MAC" ]; then $O/check vault $O/v1 make; java -cp $O/java app.bushline.Cross read $O/v1; java -cp $O/java app.bushline.Cross make $O/v2; $O/check vault $O/v2 read; $O/check backup
  if [ -n "$NET" ]; then for q in "hca 15 9158 11959" "hus 14 3112 6166"; do java -cp $O/java app.bushline.DemCheck tile $q $O/d1 >/dev/null; $O/check dem tile $q $O/d2; python3 heights.py $O/d1 $O/d2 "$q"; done; fi; fi
} | tee $O/log.txt
if grep -E '^FAIL' $O/log.txt; then exit 1; fi; grep -q '^PASS' $O/log.txt
