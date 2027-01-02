#!/bin/sh
# Needs Node, a JDK (javac), Chrome (set CHROME to its path) and: pip install osmium numpy shapely rasterio pyogrio cryptography
set -e; cd "$(dirname "$0")"; npm install --no-audit --no-fund --silent; mkdir -p tmp
# Runs the tests named after the first word, keeps what they say in tmp/<first word>.txt, and stops here if one of them failed or crashed.
t(){ l=tmp/$1.txt; shift; for x in "$@"; do node $x.js || echo "ERR $x.js crashed"; done | tee $l; if grep -E '^(FAIL|ERR)' $l; then exit 1; fi; }
node core.test.js; node grid.test.js; node measure.test.js; node rules.test.js; node facts.test.js; node camp.test.js; node camproads.test.js; node avy.test.js; node fires.test.js; node satellite.test.js; node tidy.test.js; node addr.test.js; node drive.test.js; node links.test.js; node rivers.test.js; node layers.test.js; node glance.test.js; node where.test.js; node glide.test.js; node radar.test.js; node moon.test.js; node calls.test.js; node stops.test.js
python3 maps.test.py; python3 land.test.py; python3 crown.test.py; python3 stops.test.py
t match match vault webvault trip page
t dem dem
node mkosm.js tmp/testland.osm
python3 -c "import osmium,os;p='tmp/testland.osm.pbf';os.path.exists(p) and os.remove(p);w=osmium.SimpleWriter(p);[w.add(o) for o in osmium.FileProcessor('tmp/testland.osm')];w.close()"
rm -f tmp/testland.v4.pbf; cp tmp/testland.osm.pbf tmp/utah.osm.pbf
rm -rf tmp/out tmp/utah.v4.pbf; BL_OUT=tmp/out python3 ../packer/build_pack.py tmp testland --keep --nogov --test; BL_OUT=tmp/out python3 ../packer/build_pack.py tmp utah --keep --nogov
python3 ../packer/catalog.py tmp/out - tmp/catalog.json
# A US region with public land. Its government files are made up here, so nothing is downloaded.
rm -f tmp/vermont.v4.pbf; cp tmp/testland.osm.pbf tmp/vermont.osm.pbf; python3 mkland.py tmp/gov vermont; BL_OUT=tmp/out python3 ../packer/build_pack.py tmp vermont --keep
rm -rf tmp/maps; node mkmap.js; BL_OUT=tmp/maps python3 ../packer/build_map.py tmp testland --keep --test; python3 ../packer/catalog.py tmp/maps - tmp/maps.json
t dash dash dashnet
if command -v javac >/dev/null; then javac -d tmp/java ../src/app/bushline/Pm.java MapCheck.java; java -cp tmp/java app.bushline.MapCheck tmp/maps/testland-*.pmtiles tmp/tiles.txt; fi
t log setup simple daily update regions pack feat layers credits settings search past addr towns names near here camp stops snaps camproads backup osmstyle ustopo ustopo2 standby photo ahead measure msave facts places spots glance share size themes sos easier polish steep strip e2e motion back reroute hazard combo nasa radar land crown tidy drive calls glide where guide phone site webtrip webkeep bring weboffline webapp steps
