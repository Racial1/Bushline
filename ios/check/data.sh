#!/bin/sh
# Makes test/tmp, the made-up regions and maps that check.sh reads, on a computer that hasn't run test/run.sh. These are the lines of run.sh that make them, taken from it so that they can't drift apart.
set -e; cd "$(dirname "$0")/../../test"; python3 -m venv tmp/py; tmp/py/bin/pip install -q osmium numpy shapely cryptography; npm install --no-audit --no-fund --silent
grep -E '^(node mkosm|python3 -c|rm -f tmp/|rm -rf tmp/|python3 \.\./packer/catalog|if command -v javac)' run.sh > tmp/data.sh; [ "$(wc -l < tmp/data.sh)" -ge 7 ] || { echo "run.sh has changed: see ios/check/data.sh"; exit 1; }
mkdir -p tmp; PATH="$PWD/tmp/py/bin:$PATH" sh -e tmp/data.sh
