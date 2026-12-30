#!/bin/bash
set -eu
B=${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}
J=${PLATFORM:-$ANDROID_HOME/platforms/android-35/android.jar}
mkdir -p build/classes
mkdir -p build/assets
cp assets/* build/assets/
cp Main.java build/Main.java
if [[ -z "${ROAMLY_URL:-}" ]]; then
  echo "Set ROAMLY_URL to an HTTPS origin before building" >&2
  exit 1
else
  [[ "$ROAMLY_URL" =~ ^https://[A-Za-z0-9.-]+$ ]] || exit 1
  sed -i "s|ROAMLY_ENDPOINT|$ROAMLY_URL|" build/assets/index.html build/Main.java
fi
if command -v javac; then javac -source 8 -target 8 -bootclasspath "$J:$B/core-lambda-stubs.jar" -d build/classes build/Main.java
else java -jar "$ECJ" -1.8 -bootclasspath "$J:$B/core-lambda-stubs.jar" -d build/classes build/Main.java; fi
"$B/d8" --min-api 26 --lib "$J" --output build build/classes/in/roamly/travel/*.class
"$B/aapt" package -f -M AndroidManifest.xml -S res -A build/assets -I "$J" -F build/base.apk
zip -jq build/base.apk build/classes.dex
"$B/zipalign" -f 4 build/base.apk build/aligned.apk
test -e build/test.p12 || keytool -genkeypair -keystore build/test.p12 -alias test -keyalg RSA -validity 5000 -storepass android -dname CN=RoamlyTest
"$B/apksigner" sign --ks build/test.p12 --ks-pass pass:android --out build/Roamly.apk build/aligned.apk
"$B/apksigner" verify --verbose build/Roamly.apk
