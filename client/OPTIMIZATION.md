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

The Android USB test build uses application ID `in.matchapp.localtest` and Metro on 8082 through `adb reverse`. Set MATCH_USB_TEST=1 when intentionally testing a local API on port 4092. The usual hosted development configuration and the normal Match release use the origin in mobileConfig.ts. The community menus appear when the connected API advertises the feature in `GET /api/health`.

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

## Startup measurements

The splash no longer waits for Discover/Matches disk hydration. Returning members wait up to 1.5 seconds for a fresh profile and can proceed with the saved profile while the actual session check finishes. The profile and shared token refresh HTTP requests have separate eight-second abort timers. A late invalid refresh/session still navigates to login. Background hydration cannot restore a list invalidated during the disk read.

Measured on the Vivo V2111 with the hosted API and the existing USB debug app (three traced cold launches, warm Metro):

| Stage | Observed |
| --- | --- |
| Launch to Metro bundle request | 2.3–2.6 s |
| Metro bundle request to HTTP delivery completion | 0.27–0.43 s for approximately 7.4 MB |
| Bundle delivered to first app JavaScript timing mark | 3.2–3.7 s |
| JavaScript timing mark to splash restore | 4.6–4.8 s |
| Splash restore to Home navigation | about 1.7 s |
| Navigation to Home layout | 1.2–1.6 s |

Home layout was ready at 13.8–14.3 s in debug. USB screenshot readback added time to earlier visual samples. Disk cache hydration took about 0.2 s and ran off the critical path. The live profile took about four seconds; every traced launch used the 1.5-second fallback. The installed 1.0.2 release, built before this change, displayed Home within 5.7–6.1 s in three visual checks. These are observed debug and prior-release measurements; current release startup and jank still require acceptance on a newly built release. Temporary timing instrumentation was removed.

## Optimistic message delivery and notification synchronization

The chat composer releases on tap and a session-scoped queue keeps text and attachments pending while HTTP writes execute in order per conversation. Socket/history rows reconcile by sender clientKey and preserve confirmed read timestamps, including when the socket wins the race with POST. Sends time out after 30 seconds for text and 90 seconds for attachments. Retry reuses the original clientKey and file. Failed drafts survive screen navigation; persistence after the process is killed remains pending. Android background push is implemented using FCM, with hosted device acceptance tracked separately.

A shared foreground notification listener counts unread inbox notices and uses the 9+ cap. It reacts to chat:changed and notice:changed, reconciles on reconnect/resume, polls every 15 seconds while connected for older deployments and every six seconds when disconnected. The server count avoids paginating older notices; the legacy fallback pages until 10 unread or the end. Once reading a chat is confirmed the client collects that peer's unread message notice IDs, checks that their conversation has no unread messages, then marks only those IDs in batches of up to 100. This runs without blocking the chat refresh. A hosted two-account test confirmed 7 → 8 on receipt and 8 → 6 after opening the conversation with two unread messages.

## Role-change cache consistency

The successful role assignment and subsequent profile saves invalidate the changing member's current-user, feed and match cache entries. The updated backend sends matching:changed to members affected by the role change; their shared foreground socket invalidates the peer's public profile plus feed and matches. Visible Home, Discover, Matches and community views reconcile through their focus and matching-version hooks. Existing matches also receive matching:changed when the member saves or clears matching answers. Stale pending browse reads are invalidated using the existing cache consistency guards.

Role switching removes the old role's profile data, answers and unmatched interactions in one transaction, with swipe-event accounting retained. This enables Discover to return previously liked or passed peers if they are eligible under the new role, while chat and mutual match history remain accessible. The user can resume unfinished new-role setup using the persisted setup marker. The local disposable-account scenario verified score changes, both-direction cleanup and updated cache signals; the hosted server needs the new build for this behavior.

## Daily allowance, content and video loading

The app caches plan/membership data for 30 seconds and reconciles effective daily usage on focus, app resume, UTC-day reset and matching updates. The current-day remaining counts are adjusted optimistically after confirmed swipes, and a matching event refreshes the server state. Home uses a skeleton until the initial allowance is known; Free's locked preview is conditional on an exhausted allowance. The Plans screen uses skeletons for the initial current-plan and catalogue content, while empty Discover/Matches states use shared presentation.

Introduction playback streams file bytes from a fresh signed URL instead of fetching the video in a JSON profile response. Native playback supports byte ranges and pauses on screen blur or app background. Local camera/gallery previews play before upload; completion and removal invalidate the cached trust profile. Public CMS reads have an eight-second timeout and retain the existing cache; native text renders the bounded structured document without a web view.

The current Android debug build includes the native player and 89 client tests passed. Device recording/playback and release frame/startup measurements remain pending.
