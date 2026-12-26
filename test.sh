#!/bin/sh
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -f "$tmp/six.cjs" "$tmp/nine.cjs"; rmdir "$tmp"' EXIT
cat work/six/math.js work/six/engine.js work/six/ai.js work/six/regression.js > "$tmp/six.cjs"
cat work/nine/math.js work/nine/engine.js work/nine/strategy.js work/nine/test.js > "$tmp/nine.cjs"
node "$tmp/six.cjs" 100
node "$tmp/nine.cjs" 25
