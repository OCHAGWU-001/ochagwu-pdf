#!/bin/bash
set -euo pipefail
export JAVA_HOME="$HOME/workspace/tools/jdk17"
export PATH="$JAVA_HOME/bin:$PATH"
BT="$HOME/workspace/tools/android-sdk/build-tools/34.0.0"
AJAR="$HOME/workspace/tools/android-sdk/platforms/android-34/android.jar"
APP="$HOME/workspace/github-apps/ochagwu-pdf/android"
OUT="$APP/builds"; mkdir -p "$OUT" "$APP/obj/classes" "$APP/gen" "$APP/assets"
cd "$APP"
ROOT="$(dirname "$APP")"
cp "$ROOT/index.html" "$ROOT/spell-dict.js" "$ROOT/spell-core.js" "$ROOT/pdf-core.js" "$ROOT/doc-core.js" "$ROOT/suite-core.js" "$ROOT/premium.js" "$ROOT/seasonal.js" "$ROOT/logo-splash.png" assets/
cp "$ROOT/lib/tesseract.min.js" "$ROOT/lib/worker.min.js" "$ROOT/lib/tesseract-core-simd.wasm.js" "$ROOT/lib/tesseract-core-simd.wasm" "$ROOT/lib/eng.traineddata.gz" assets/
cp "$ROOT/lib/pdf-lib.min.js" "$ROOT/lib/pdf.min.js" "$ROOT/lib/pdf.worker.min.js" assets/
"$BT/aapt2" compile --dir res -o obj/res.zip
"$BT/aapt2" link -o obj/unsigned.apk -I "$AJAR" --manifest AndroidManifest.xml -A assets --min-sdk-version 24 --target-sdk-version 34 --version-code 13 --version-name 1.3 obj/res.zip
"$JAVA_HOME/bin/javac" -source 17 -target 17 -cp "$AJAR" -d obj/classes src/com/isaac/ochagwupdf/MainActivity.java
"$BT/d8" --lib "$AJAR" --output obj $(find obj/classes -name '*.class')
cd obj && zip -q unsigned.apk classes.dex && cd ..
"$BT/zipalign" -f 4 obj/unsigned.apk obj/aligned.apk
if [ ! -f debug.keystore ]; then
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore debug.keystore -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Isaac Ochagwu Ijachi,O=Isaac,C=NG" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks debug.keystore --ks-pass pass:android --key-pass pass:android --out "$OUT/ochagwu-pdf-v1.3.apk" obj/aligned.apk
"$BT/apksigner" verify --verbose "$OUT/ochagwu-pdf-v1.3.apk"
"$BT/aapt2" dump badging "$OUT/ochagwu-pdf-v1.3.apk" | head -5 || true
ls -lh "$OUT/ochagwu-pdf-v1.3.apk"
