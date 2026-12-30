# Roamly • connected Android client and API

Requires an updated Android System WebView, Android 8 or later and a trusted HTTPS deployment. This client has no offline catalog. An approved subscriber can create a listing through Profile → Hosting. A second registered account can search for that listing, chat and request dates. Open Profile → Activity to accept. Open the same section as the guest to pay and check payment. Prices are flat per reservation. Times use IST. Stay intervals exclude checkout day. Dining reservations lock one arrival minute.

## Deploy
Use Node 24 with a single persistent volume and TLS reverse proxy. The included Render blueprint specifies a paid service and disk. Review pricing before deploying. Alternatively build Dockerfile and mount writable storage at /data owned by UID 1000. Expose only HTTPS through the proxy. Check GET /health. Set RZP_ID and RZP_SECRET in the server secret manager for Razorpay Payment Links, first using sandbox keys. Free listings work without these settings. No merchant secrets belong in the APK, Git or chat. Back up SQLite with its backup API.

Set GitHub Actions variable ROAMLY_URL to the HTTPS origin without a trailing slash and run Android test APK. Without the variable, enter your own trusted HTTPS origin before registration. A custom server receives your credentials. Use unique passwords. Local builds require Linux, JDK 17, SDK 35 and build-tools 35.0.0. Set ANDROID_HOME and run bash build.sh. The test key in build/ is generated per clean build. Configure stable protected release signing before publishing.

## Checks
Run node payment-test.mjs for API boundaries with a simulated payment provider. Run python smoke.py with Playwright and Chromium installed at /usr/bin/chromium for two sessions against an isolated in-memory API. No real charge occurs.

## Operational limits
The application polls every 2.5 seconds while open. No push alerts, identity verification, account recovery, user photo uploads, automated payouts or refunds. All members can see profile names, cities, public bios and reviews. Listings use supplied cover images. Payments go to one merchant. Payment status requires manual refresh by the guest. Reconcile expired or interrupted payment links in the merchant dashboard. Unpaid accepted bookings retain the slot. Before public launch add payment reconciliation, expiration and cancellation policies, moderation, backup recovery tests, pagination, proxy rate limiting and a privacy notice. Test on Android and verify checkout with the actual merchant.

## Listing membership
Create the designated administrator account through Sign up before configuring admin access. On the server, confirm ownership and inspect the users table for the account's one-based id and lowercase login. Set ADMIN_USER_ID and ADMIN_LOGIN in the hosting dashboard and restart. Never preassign these values to an unregistered user. Only this account sees Profile → Approvals. It cannot approve itself. Review requests independently before approving. Approval is manual profile review, with no automated KYC.

Members use Profile → Hosting → Request admin approval. After approval, select ₹99 for a property. Complete hosted checkout, return and tap Check payment. Activation begins at successful server verification and lasts 30 days with manual renewal. No automatic debit. Even free stays require an active listing plan. Expired listings are hidden and blocked for new bookings. One account has one listing slot. Editing the account name or city resets approval.

Results default to the profile city. Use current location requests approximate Android network location and uses Android Geocoder to resolve a city. The customer location lookup stays separate from the published listing pin. Type a city or neighbourhood to override it. Matching is exact after normalization, with Delhi/New Delhi and Hindi Delhi/Manali aliases. The client filters the public directory. It does not restrict access to listings by geography.

## Restaurant owners and public addresses
Use Sign up as a restaurant owner and return via Owner login. The separate owner role can only submit, pay for and manage its own listing. Submit the restaurant information, sponsor offer, exclusions, content requirements, self-reported follower threshold and public address for review. Admin approval unlocks ₹299 checkout. Verify payment, then publish. Resubmission hides the listing until reapproved. Collaboration requests are handled by the administrator under Approvals because owners have publishing-only access. Follower counts are self-reported.

Both listing forms require explicit consent to publish a precise address and coordinates. GPS uses a one-time Android location request. Address search uses Android Geocoder. Confirm the pin via Maps or correct coordinates manually. The API validates coordinate ranges, not physical presence or ownership. Admin reviewers see submitted locations. Published pins are available to signed-in members. Unpublishing stops distribution on subsequent directory refreshes. It does not erase stored data or cancel bookings.
