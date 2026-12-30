# Roamly Android • offline preview

Android 8+ with an updated System WebView. Install build/Roamly.apk. Choose a host and request dates. Open Profile → Switch profile, choose the recipient, then Profile → Activity to accept. Messages and reviews use the same device. Use Profile → Hosting to create a local listing.

The catalog uses sample identities and image crops from the provided design references. All profiles share WebView localStorage without authentication. Clearing data or uninstalling loses changes. Avoid private data. No remote delivery, inventory guarantees, payments, identity verification or push notifications.

## Build
Use Linux, JDK 17, Android SDK platform 35 and build-tools 35.0.0. Set ANDROID_HOME and run bash build.sh. GitHub Actions builds on push and manual dispatch. Each clean build generates a new test key. Retain build/test.p12 locally for compatible development updates. Use a private release signing key before distribution.

## UI smoke test
Run python -m http.server 8178 --bind 127.0.0.1 -d assets and run python smoke.py in a second terminal with Python Playwright and /usr/bin/chromium installed. This checks browser behavior only.
