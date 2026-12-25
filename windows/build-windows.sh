#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
ROOT=".."
mkdir -p resources/icons
cp "$ROOT/index.html" "$ROOT/spell-dict.js" "$ROOT/spell-core.js" "$ROOT/pdf-core.js" "$ROOT/doc-core.js" "$ROOT/suite-core.js" "$ROOT/premium.js" "$ROOT/seasonal.js" "$ROOT/logo-splash.png" resources/
cp "$ROOT/lib/tesseract.min.js" "$ROOT/lib/worker.min.js" "$ROOT/lib/tesseract-core-simd.wasm.js" "$ROOT/lib/tesseract-core-simd.wasm" "$ROOT/lib/eng.traineddata.gz" resources/
cp "$ROOT/lib/pdf-lib.min.js" "$ROOT/lib/pdf.min.js" "$ROOT/lib/pdf.worker.min.js" resources/
if [ ! -d node_modules ]; then npm install --no-audit --no-fund; fi
./node_modules/.bin/neu build --release --embed-resources
ls -lh dist/
