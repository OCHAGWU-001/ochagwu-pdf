#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
ROOT=".."
mkdir -p resources/icons
cp "$ROOT/index.html" "$ROOT/pdf-core.js" "$ROOT/seasonal.js" resources/
cp "$ROOT/lib/pdf-lib.min.js" "$ROOT/lib/pdf.min.js" "$ROOT/lib/pdf.worker.min.js" resources/
if [ ! -d node_modules ]; then npm install --no-audit --no-fund; fi
./node_modules/.bin/neu build --release --embed-resources
ls -lh dist/
