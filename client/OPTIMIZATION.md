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

## Next steps in priority order

1. Measure request durations and payload sizes for the feed and matches. If photo payloads dominate, serve small cacheable thumbnail URLs and fetch larger images only on detail views.
2. Refresh stale visible lists when connectivity returns. Share one reconnect request per list and use backoff after repeated failures.
3. If users need to finish onboarding without a connection, persist a draft per account and role. Check schema version and changed answers before an explicit retry. Queued interaction writes would also need idempotency and conflict handling on the server.
4. If larger datasets slow the first feed request, profile database reads and ranking before changing pagination. Verify identical ordering, scores and eligibility on a representative dataset.
