#!/bin/sh
# Needs Node, Chrome (set CHROME to its path) and: pip install osmium numpy cryptography
set -e; cd "$(dirname "$0")"; npm install --no-audit --no-fund --silent; mkdir -p tmp
node core.test.js
node mkosm.js tmp/testland.osm
python3 -c "import osmium,os;p='tmp/testland.osm.pbf';os.path.exists(p) and os.remove(p);w=osmium.SimpleWriter(p);[w.add(o) for o in osmium.FileProcessor('tmp/testland.osm')];w.close()"
rm -f tmp/testland.v2.pbf; cp tmp/testland.osm.pbf tmp/utah.osm.pbf
rm -rf tmp/out tmp/utah.v2.pbf; BL_OUT=tmp/out python3 ../packer/build_pack.py tmp testland --keep --nogov --test; BL_OUT=tmp/out python3 ../packer/build_pack.py tmp utah --keep --nogov
rm -rf tmp/out2 tmp/switzerland.v2.pbf; cp tmp/testland.osm.pbf tmp/switzerland.osm.pbf; BL_OUT=tmp/out2 python3 ../packer/build_pack.py tmp switzerland --keep --nogov
python3 ../packer/catalog.py tmp/out - tmp/catalog.json
for t in update regions pack feat e2e motion; do node $t.js || echo "ERR $t.js crashed"; done | tee tmp/log.txt
! grep -E '^(FAIL|ERR)' tmp/log.txt
