#!/bin/bash
# Jalankan SEMUA suite jsdom. Penggunaan:  bash tools/ujian/jalankan.sh [direktori-tapak]   (lalai: akar repo; guna "$PWD/dist" selepas `npm run build`)
# Prasyarat (sekali sahaja):  mkdir -p /tmp/t && cd /tmp/t && npm i jsdom@22.1.0   &&   cp -r <repo>/tools/ujian/* /tmp/t/
set -u
T=/tmp/t; D="${1:-$(pwd)}"
cd "$T" || exit 1
echo "== Tapak diuji: $D"
timeout 60 node sim.js "$D" | tail -1 | sed 's/^/akaun: /'
timeout 100 node sim2.js "$D" | awk '/^LULUS/{p++} /^GAGAL/{g++;print} /^RALAT/{r=$0} END{print "projek16: "p+0" lulus, "g+0" gagal, "r}'
for s in sim3 sim4 sim5 sim6 sim7 sim8 sim9 sim10 sim11; do
  node $s.js >/dev/null 2>&1 && timeout 200 node sim3_run.js "$D" 2>&1 | awk -v n=$s '/^LULUS/{p++} /^GAGAL/{g++;print} /^RALAT/{r=$0} END{print n": "p+0" lulus, "g+0" gagal, "r}'
done
