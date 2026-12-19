# Mobile performance and offline plan

## Current behavior

Home, Discover, Matches, Profile and profile details reuse successful reads for one minute. Home shows three suggestions from the same first feed page that Discover uses. Opening another tab during an existing request joins that request. Pull-to-refresh in Discover or Matches checks the server immediately. Subsequent feed pages follow the server cursor.

The app keeps the first feed page and matches on the phone for the signed-in account. A returning user can see those snapshots while refreshing or when the connection fails. Snapshots expire after 24 hours. Each list has a storage cap of 350,000 serialized characters because avatar data can be large. Oversized lists remain in memory during the session. Role lists are cached for five minutes, role schemas and public profiles for one minute in memory. Signing out clears the browsing cache.

The server confirms profile edits, likes and passes before the client invalidates the affected reads. Going back to a tab or tapping Refresh reconciles the view. A failed profile save keeps the current form open for retry. Offline swipes and edits require a connection to complete.

## Verification

- Compare a first visit to Home with a return through Discover, Matches and Profile within one minute. The warm visits should add zero requests for the same reads. A manual feed refresh should add one.
- Edit a matching answer, return to Discover and confirm the new server score. Like or pass a test candidate and check that the next feed omits them.
- Load the two lists, disconnect and reopen them. Restore the connection and tap Refresh. Switch accounts and confirm the previous account's cached rows never appear.
- On a physical Android device, measure time to first visible card on cold and warm visits and check scrolling in a photo-heavy feed. Compare the same dataset and network in a release-mode build.

## Discover photo measurements

On a Vivo V2111 using the hosted development API, one photo accounted for 32,575 of the 32,837 characters in a one-card JSON response (99.2%). Three full refreshes took 1,745–2,864 ms, with a median of 1,758 ms. Conditional refreshes of the same feed returned HTTP 304 with zero response-body bytes in 1,696 and 1,883 ms. These samples measure the request from the app, including network and server work. They establish a transfer saving, not a reliable improvement in first-card latency.

The local backend returns a versioned image link for uploaded JPEG, PNG and WebP photos by default. The native image loader can download visible photos independently of text and scores. A separately tested 16,340-byte PNG occupied 122 characters in the local feed JSON, and the image endpoint returned the original bytes with private caching. Replacing a photo changes the URL. Signed links last through the mobile list cache window. External photo URLs continue to load directly.

## Testing the community features locally

The Android USB test build uses application ID `com.fyndr.localtest`. It connects to the local API on port 4092 and Metro on 8082 through `adb reverse`. The normal Match build uses the configured API origin. The community menus appear when the connected API advertises the feature in `GET /api/health`.

- Discover uses the role assignments configured in admin. Assign two roles to each other, create one member in each role and fill their profiles. A percentage needs a weighted requirement and comparable answers on both profiles.
- One member's Like or Super Like appears under **Matches → Who liked me** for the recipient. Liking back creates a match and enables chat. Sending a message updates the recipient's conversation and notification inbox. Rewind applies to the latest unmatched swipe when allowed by the plan.
- Under **Profile → Trust profile & documents**, add a LinkedIn profile, commitment, intro video or up to three additional PDFs. A viewer opens these through the person's profile details. Profile deactivation signs the member out and hides them from server results.
- The backend needs the community Prisma migration and generated client before serving these routes. Uploaded profile files use PostgreSQL. Structured plan quotas supersede the legacy server-wide daily limit. The Discover feed keeps the allowance summary out of the browsing header. Server-side quota enforcement remains authoritative, and rejected swipes prompt the member to select a plan. Cashfree identity requests use the backend and require the appropriate backend IP whitelist. Payment checkout uses server-verified Razorpay Payment Links after deployment.

## Chat refresh and USB verification

An open thread and the chat list refresh when Socket.IO signals a change. The client coalesces changes received during a fetch, catches up on reconnect, and checks every six seconds while disconnected. Backgrounding the app or leaving the view closes that view’s socket.

On the Vivo V2111 USB test, a native member sent a message to a matched member using a browser session on the same phone. The local test server recorded 47 ms from the successful send response to the browser’s receive checkpoint and 412 ms from the reply response to the browser observing its read receipt. These are single loopback measurements. Public deployment verification is tracked in the [chat test guide](../backend/test/README.md#verify-live-chat-after-deployment).

## Next steps in priority order

1. Measure cold first-card and image paint in a release build on a representative multi-photo feed. Check whether uploaded source images also need smaller derived thumbnails.
2. Refresh stale visible lists when connectivity returns. Share one reconnect request per list and use backoff after repeated failures.
3. If users need to finish onboarding without a connection, persist a draft per account and role. Check schema version and changed answers before an explicit retry. Queued interaction writes would also need idempotency and conflict handling on the server.
4. If larger datasets slow the first feed request, profile database reads and ranking before changing pagination. Verify identical ordering, scores and eligibility on a representative dataset.

## Membership and trust reads

The shared header reuses GET /api/catalog/membership for 30 seconds and shares pending fetches. Plans and Subscription History refresh membership on focus. Successful selection or payment verification invalidates the account-scoped membership cache. Home reuses GET /api/media/profile/me for one minute; successful commitment edits, media uploads or removals invalidate the trust entry. Both caches clear on sign-out. Verification flags arrive with the existing profile lists, avoiding a verification request for every displayed person. The Plans screen combines initial loading states and keeps the original full-size plan cards.

The app checks server-owned pending payment state when returning from Razorpay. A repeated checkout for the same pending purchase reuses its reference. Payment and grant history are paginated separately. See the [read-only and checkout scenarios](../backend/test/README.md#verify-membership-header-trust-and-payment).
