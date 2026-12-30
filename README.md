# Roamly • connected Android client and API

Requires an updated Android System WebView, Android 8 or later and a trusted HTTPS deployment. This client has no offline catalog. The first user can create a listing through Profile → Hosting. A second registered account can search for that listing, chat and request dates. Open Profile → Activity to accept. Open the same section as the guest to pay and check payment. Prices are flat per reservation. Times use IST. Stay intervals exclude checkout day. Dining reservations lock one arrival minute.

## Deploy
Use Node 24 with a single persistent volume and TLS reverse proxy. The included Render blueprint specifies a paid service and disk. Review pricing before deploying. Alternatively build Dockerfile and mount writable storage at /data owned by UID 1000. Expose only HTTPS through the proxy. Check GET /health. Set RZP_ID and RZP_SECRET in the server secret manager for Razorpay Payment Links, first using sandbox keys. Free listings work without these settings. No merchant secrets belong in the APK, Git or chat. Back up SQLite with its backup API.

Set GitHub Actions variable ROAMLY_URL to the HTTPS origin without a trailing slash and run Android test APK. Without the variable, enter your own trusted HTTPS origin before registration. A custom server receives your credentials. Use unique passwords. Local builds require Linux, JDK 17, SDK 35 and build-tools 35.0.0. Set ANDROID_HOME and run bash build.sh. The test key in build/ is generated per clean build. Configure stable protected release signing before publishing.

## Checks
Run node payment-test.mjs for API boundaries with a simulated payment provider. Run python smoke.py with Playwright and Chromium installed at /usr/bin/chromium for two sessions against an isolated in-memory API. No real charge occurs.

## Operational limits
The application polls every 2.5 seconds while open. No push alerts, identity verification, account recovery, user photo uploads, automated payouts or refunds. All members can see profile names, cities, public bios and reviews. Listings use supplied cover images. Payments go to one merchant. Payment status requires manual refresh by the guest. Reconcile expired or interrupted payment links in the merchant dashboard. Unpaid accepted bookings retain the slot. Before public launch add payment reconciliation, expiration and cancellation policies, moderation, backup recovery tests, pagination, proxy rate limiting and a privacy notice. Test on Android and verify checkout with the actual merchant.
