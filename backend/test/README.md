# Finder Backend End-to-End Scenario Test

This folder contains a repeatable, QA-record-only HTTP scenario for the Finder backend.

## Scenario runner safety rules

- Never run against production or a shared database.
- The runner requires `ALLOW_TEST_DB=1` and `CONFIRM_DISPOSABLE_DB_HOST` matching the database hostname.
- `DATABASE_URL` must point to a clearly disposable test/dev/local database:
  - host: `localhost`, `127.0.0.1`, or `::1`, or
  - database name containing `test`, `dev`, `local`, or `qa`.
- The server creates only the configured startup admin through `SEED_ADMIN_MAIL` and `SEED_ADMIN_PASSWORD`.
- The runner creates only explicitly named QA roles, modules, users, and interactions.
- Cleanup uses QA prefixes and preserves the configured administrator; it does not truncate tables.
- Cleanup runs through a Bash `trap` when setup has started.

## Prerequisites

Install and verify:

- Node.js and npm
- `curl`
- `jq`
- `psql` (PostgreSQL client)
- Project dependencies

```bash
command -v curl jq psql node npm
cd backend
npm install
```

If `psql` is missing, install the PostgreSQL client for your operating system before running the scenario.

## Configuration

Configure `backend/.env` for a local disposable database and valid JWT secrets:

```env
DATABASE_URL="postgresql://...local..."
DIRECT_URL="postgresql://...local..."
JWT_ACCESS_SECRET="replace-with-at-least-32-random-characters"
JWT_REFRESH_SECRET="replace-with-at-least-32-random-characters"
PORT=4000
SEED_ADMIN_MAIL="test-admin@finder.local"
SEED_ADMIN_PASSWORD="replace-with-a-strong-admin-password"
```

Do not copy production credentials into this test environment.

## Start the backend

In a separate terminal:

```bash
cd backend
npm run dev
```

Do not start a second server if port 4000 is already serving the intended backend.

## Run the scenario

```bash
cd backend
ALLOW_TEST_DB=1 CONFIRM_DISPOSABLE_DB_HOST=localhost BASE_URL=http://localhost:4000/api ./test/run-scenario.sh
```

The runner:

1. Checks required tools.
2. Checks the database host/name and explicit confirmation.
3. Checks API reachability.
4. Uses the administrator created or verified by server startup.
5. Executes HTTP scenarios.
6. Runs `test/cleanup.sql` on exit, including failures.
7. Prints totals and cleanup status.
8. Exits non-zero if required checks or cleanup fail.

## Test credentials

The administrator login uses `SEED_ADMIN_MAIL` and `SEED_ADMIN_PASSWORD` from the server environment.

QA users are created through the admin member API and then sign in using the test passwords. Public signup requires a real email inbox and is tested separately; automated QA creation does not send email.

## Logs

Timestamped logs are written to:

```text
test/logs/scenario-YYYYMMDD-HHMMSS.log
```

Logs include:

- step names
- HTTP method and URL
- redacted request headers
- redacted JSON bodies
- status code
- response headers with cookies redacted
- pretty JSON response data
- expected result
- PASS/FAIL status

Access tokens, refresh tokens, passwords, password hashes, database credentials, and `Set-Cookie` values are redacted.

## Cleanup verification

After the runner, cleanup SQL verifies no remaining records match:

- users with `qa+%@finder.local`
- roles with names beginning `QA `
- modules with keys beginning `qa_`

Cleanup is a transaction and does not use `TRUNCATE` or broad table reset commands.

If cleanup fails, the runner prints `CLEANUP_FAIL`, preserves the log, and exits non-zero.

## Expanded coverage

The scenario also verifies:

- Investor onboarding and Founder-Investor matching.
- PASS interactions and feed exclusion.
- Multi-page ranked feed pagination.
- Known scores for EXACT_MATCH, SET_OVERLAP, NUMERIC_MIN, RANGE_OVERLAP, BOOLEAN_EQUAL, and NONE.
- Answer deletion and role-module deletion safety.
- Module deactivation for modules still used by role configurations.
- Invalid role assignments and invalid normalized answer payloads.
- Post-cleanup queries for users, roles, assignments, modules, role modules, answers, interactions, and test administrator preservation.


## Two-member Postman test

1. Import either the [developer collection](../postman/Finder_API_Simple_Developer_Collection.json) or the [QA collection](../postman/Finder_Postman_Collection_Organized.json). Set `baseUrl` to the server origin without `/api`. Send **API health** and check for `features.community: true`.
2. Use two active onboarded test members who have never swiped on each other. For testing Discover on the phone as well, assign their roles to each other in admin. Log in through `POST /api/auth/login` separately with each member’s email and password. Copy the returned access tokens into local Postman values `flowTokenA` and `flowTokenB`.
3. Run only **09 - Like to match to chat** in the Collection Runner, in its listed order, for one iteration. Both member IDs and the message ID are captured inside the run. Other folders contain independent setup, mutation and cleanup examples.
4. A’s first Like returns `matched: false`. B sees A in incoming likes. B’s Like returns `matched: true` and A sees B in matches. A sends a message, B reads that exact message, and marking it read updates one row.
5. The match and message persist. Use a fresh pair to repeat the initial incoming-like assertion. A 409 on a Like can indicate a previous conflicting swipe. A 401 calls for a fresh member access token.

## Verify live chat after deployment

Import either collection linked above. In Postman set `baseUrl` to the deployment origin and set local values for `flowTokenA` and `flowTokenB` to fresh access tokens for two distinct, active test members. Use folder **09 - Like to match to chat** once to create their match, or use an existing mutual match. Close their mobile conversation screens during the read-receipt check so the test controls when the message is marked read.

1. Open two **New → WebSocket** tabs in Postman Desktop. For the hosted deployment connect both to `wss://fyndr.mahakarshan.com/api/chat/socket.io/?EIO=4&transport=websocket`. For the USB test server use `ws://127.0.0.1:4092/api/chat/socket.io/?EIO=4&transport=websocket`.
2. Each raw connection receives an Engine.IO open frame beginning with `0{`. In the **Text** message editor send `40{"token":"<member access token>"}` once per tab, substituting A’s actual token in the first and B’s in the second. A reply beginning with `40{` confirms member authentication. During a longer manual test, reply to each server text frame `2` with `3` to keep the connection alive. A reconnect requires a fresh handshake.
3. With both tabs connected, run only **10 - Verify chat after redeploy** in the HTTP Collection Runner, once and in order. It checks community health, identifies both accounts, verifies the match, sends one new message, fetches it as B, marks it read as B, and confirms its persisted read timestamp as A. Repeating the folder sends one more test message to the same pair.
4. Both tabs should receive `42["chat:changed",{"peerId":"..."}]` after the send and again after the read. A sees B’s user ID and B sees A’s. The event tells the client to fetch the latest state. A successful HTTP run plus these events verifies both paths. If HTTP succeeds but the socket never opens, check the reverse proxy’s WebSocket upgrade routing. If the connection opens then returns `44`, renew the member token and retry.

The HTTP collections carry these listener instructions in folder 10. Postman uses a separate tab for a raw WebSocket request. [Postman WebSocket request guide](https://learning.postman.com/docs/use/send-requests/protocols/websocket/create-a-websocket-request)

## Local community integration scenario

With a disposable database, apply the repository migrations, generate Prisma Client and start the API on `http://127.0.0.1:4092`. From `backend/`, supply the test admin email and password to the script via `SEED_ADMIN_MAIL` and `SEED_ADMIN_PASSWORD`, then run `node test/community.local.cjs`. The server bootstrap uses `SEED_ADMIN_MAIL` for its email setting.

The script creates or reuses the USB test roles, replaces their assigned targets and creates verified test members through the admin API. It assigns Premium via the administrator endpoint to exercise incoming likes and rewind without creating a payment. Configure that test plan with sufficient quotas and both permissions in the disposable database. It checks signed photo bytes, likes, rewind, chat retry, unread counts, notices, trust-file downloads and member deactivation. By default it deactivates the remaining test members after a successful run. Roles and stored test data persist. The Bash cleanup described above belongs to the other scenario.

## Verify email OTP, membership limits and identity after deployment

Import either [Developer collection](../postman/Finder_API_Simple_Developer_Collection.json) or [Organized QA collection](../postman/Finder_Postman_Collection_Organized.json). Set local Postman values for `baseUrl` (hosted origin without `/api`), `otpEmail`, `otpName`, and `otpPassword` using a disposable real email inbox. Use the folder **Email OTP, membership limits and Cashfree identity** and execute individual requests in the sequence below. Keep passwords, email codes and tokens in private Postman values.

1. Register: HTTP 202, no access token. Receive the signup email. If necessary, resend after the configured cooldown; only the latest unused code works.
2. Enter the received code in `signupOtp` and send **Verify signup email code**. The collection saves `otpMemberToken`; **Member after signup** saves `otpMemberId`. Password login is available for the verified account.
3. Request a sign-in OTP using the same email. Enter the fresh code in `loginOtp` and send **Sign in with email OTP**. Check **Same account after OTP sign-in**. It must return the same member ID. The used sign-in code must return HTTP 400 on replay.
4. Read **effective daily allowance**. A finite remaining count comes from the member's active plan. Null means unlimited. From admin's plan catalogue set finite test quotas. Choose disposable, unswiped candidate IDs in mutually discoverable roles. Swipe through the allowance, then use a different unswiped candidate in `quotaTargetId` to check HTTP 429 and the appropriate machine-readable code. Check 403 for rewind and incoming likes when those permissions are disabled. These are independent manual checks; an exhausted swipe quota takes precedence over an exhausted interest quota.
5. Use the admin assignment request for a complimentary test grant. Direct selection of a priced plan must return 402 PAYMENT_REQUIRED. The separate Razorpay checkout folder exercises a paid activation with provider confirmation.
6. Read **saved government ID status**, start DigiLocker, and open the returned HTTPS link on the member's phone or browser. Complete the user consent in Cashfree. Refresh provider status. The status cannot become VERIFIED without authenticated Aadhaar consent. The verified badge appears in the signed-in mobile app.
7. Request **Public DigiLocker return page** without a token. It returns HTML (200) with the fixed Match return link. A 401 indicates the deployed server still has the old authenticated route. If the native app cannot open the link, return to Match manually and check the status.

Cashfree calls originate from the backend. If Cashfree rejects a request with HTTP 403 and `ip_validation_failed`, whitelist the hosted backend's public IPv4 in the matching Secure ID environment. The local USB test backend uses the developer PC's outbound IP. The production app should point to the hosted backend. For environment variables and migration order, see [deployment and API acceptance](../README.md#deployment-and-api-acceptance).

Run the backend automated security suite with `npm test`. It checks OTP purpose separation, plan limits and calendar expiry, DigiLocker consent handling and safe return-page output. Provider tests require the configured sandbox environment and appropriate account permissions.

## Verify membership header, trust and payment

Import either collection and set baseUrl to the API origin. Use **Membership header and trust score (read-only)** with trustMemberToken (fresh token for an onboarded member) and trustPeerId (active peer ID). It checks current membership, saved identity status, trust score, public profile and visible verification flags in lists; empty lists do not exercise a visible verified person. The hidden incoming-like actor must not reveal verification. A 403 LIKES_NOT_INCLUDED is expected when the member's plan restricts incoming likes.

On Android, verify the single initial loader, expandable current-plan card, original full-size alternative cards, a crown and Go plus the preferred paid plan name for Free, crown and plan name for paid users, green verification badge and 0/33/67/100 trust score. The header and trust tests use the actual verified/status responses. The current test member had 33% from government identity only.

For checkout, use the separate **Razorpay membership checkout (manual)** folder. First point the backend at Razorpay test credentials and configure the payment webhook. Choose an inactive priced plan for the test member, enter checkoutPlanId and the displayed discounted amount in paise in checkoutAmountPaise. Execute requests individually:
1. Reject unpaid direct activation (402 PAYMENT_REQUIRED). Confirm membership still resolves to Free or the prior plan.
2. Create or resume checkout. Save checkoutPaymentId and checkoutUrl from the response. Creating a link does not activate membership or charge money. An incorrect expected amount must be rejected before a link is created.
3. Open the URL and complete a test-mode payment in Razorpay; alternatively cancel it and confirm the prior membership stays active.
4. Verify payment with the same member. Only a fully captured, matching payment sets paid and changes the grant. Repeat verification to check idempotency. A different member cannot verify the payment. Check history and the header when returning to Match.
5. Configure the provider webhook and check captured/expired/cancelled deliveries. Invalid raw-body signature must return 401 when configured. The read-only folder does not initiate transactions; the manual checkout folder is not an automatically runnable live payment suite.

The current live keys were validated read-only and no live purchase was performed during implementation. The backend build and all 11 security tests passed, including signature, charge-bypass and captured-amount/refund checks. Client TypeScript and all 45 mobile tests passed, including pending checkout, paid confirmation, Free selection and membership header cases. Hosted checkout acceptance requires migration, backend redeployment and a deliberately authorized payment.

## Verify optimistic chat and notifications

Import either Postman collection and use **Verify optimistic chat and notifications (two members)**. It uses the same local flowTokenA and flowTokenB values as folder 10, and requires the updated backend for unreadCount. Start with two already-matched disposable members, no unread messages from A in B's conversation, and no competing activity on either account. Close the receiving chat UI during the automated run so it cannot read the test message early. Execute this folder once in order.

1. Identify A and B and verify their mutual match. Capture B's unread count and the IDs in the latest notice page.
2. Send one test message with a fresh clientKey. B must have one new message notice and the count must increase by one.
3. Retry exactly the same request with the same clientKey. Confirm the persisted message ID and the notice count stay identical.
4. Fetch the message as B, mark it read and verify the conversation unread count is zero. As the mobile client does, mark the captured test notice read. The total returns to its original value. The sender can read the persisted readAt.
5. In the WebSocket tabs from [folder 10](#verify-live-chat-after-deployment), confirm chat:changed after send/read and notice:changed in B's authenticated room after marking the notice read. Separate manual Like/Super Like/match tests should also produce notice:changed for the intended members after redeployment.

The automated folder touches only its created chat message and corresponding notice. It does not clear other unread notifications or initiate payments.

**Phone acceptance (hosted API):** Keep A's receiving phone on Home while B sends a test message. A banner should appear and the bell should increase, up to 9+. The banner should dismiss after five seconds or open the relevant chat/inbox when tapped. Open the conversation from Matches and verify the badge decreases after the read and notice requests. With the same conversation already open, incoming chat should update the thread without a redundant popup. With network access disabled, send a message and confirm an immediate pending bubble and usable composer; after the send fails, restore connectivity, tap Retry and confirm a single server message. Repeat with an attachment. Existing chat notices and matching answers are kept separate. The Vivo hosted test observed 7 → 8 on receipt and 8 → 6 after opening a conversation containing two unread messages. The member confirmed the popup appeared. Client TypeScript and all 69 tests passed.

**Startup acceptance:** Cold-launch signed-out and signed-in debug sessions, then simulate a slow profile request or temporary network failure. Returning members with a saved profile continue after 1.5 seconds while cache restoration runs in the background. A definitive expired refresh token must return to login. A missing saved profile offers retry if the profile check reaches the eight-second timeout. Current release-build cold-start timing remains pending; do not use debug Metro timings as release acceptance. See [measurements](../../client/OPTIMIZATION.md#startup-measurements).

## Verify role change with disposable members

Import either Postman collection and open **Verify role change and preserve matches (disposable members)**. Create five distinct, verified disposable member accounts using User Management. Set the active role of the switching member to Test Founder and the other four to Test Investor. Ensure Test Founder and Test Investor are assigned to each other, and their active Investment stage module contains the Seed and Pre-seed options with an EXACT_MATCH strategy. Assign a published test plan that allows the switching member to see incoming likes and perform Rewind, with enough swipe, interest and mutual-match allowance. Do not use a real member or a pair with existing interactions. The collection uses each member's own fresh login access token:

| Variable | Purpose |
| --- | --- |
| roleResetTokenA | Switching Test Founder |
| roleResetTokenM | Test Investor who will become a mutual match |
| roleResetTokenL | Test Investor that A likes |
| roleResetTokenP | Test Investor that A passes and who passes A |
| roleResetTokenI | Test Investor who Super Likes A |

Set baseUrl to the updated backend origin without /api; use the local or redeployed test server. The collection identifies the roles and members, checks the test preconditions, saves test Seed matching answers and founder profile fields, creates one match, two outgoing unmatched swipes, two incoming unmatched swipes and one chat message. It captures the match and notice IDs, verifies same-role assignment preserves data, switches A to Test Investor, verifies old profile fields/answers and unmatched notices are removed, and rejects an old answer. GET matches and history must still return the original match and read chat message. A then returns to Founder, sets a Pre-seed requirement, checks the new 0% score and verifies previously reset peers reappear. A new pass of the previously passed peer must be counted and may be rewound. Deactivate the disposable members after the run.

When observing authenticated Socket.IO listener tabs as described in [live chat verification](#verify-live-chat-after-deployment), expect matching:changed with the changed member ID as peerId in affected peers' rooms and notice:changed for inbox changes. Saving the new module answers also emits matching:changed for matched peers. Read-only HTTP assertions check the persisted effects independently. Free-plan incoming-like notices can mask actor identity; the scenario captures the outgoing-like notice by its unique ID rather than exposing a masked actor.

**Local integration result:** The updated local backend used six disposable members, including an extra pair for unrelated notice preservation. Four unmatched directed rows were removed; the two mutual MATCH rows, both chat directions and an existing read timestamp survived. The switching member's total SwipeEvent count stayed at 3, old unmatched events were marked undone, a new pass consumed another swipe and Rewind succeeded. Same-role assignment preserved the saved data, old-role answer IDs returned 400, previously reset peers became discoverable, and the current match score went from 100% to unavailable on changing roles, then to 0% with the new comparable preference. Live room events were observed. All disposable members were deactivated. Backend 11 tests and client 70 tests passed; current hosted acceptance requires redeployment.

## Verify daily matches, intro playback and content

Use the updated collections with the local/test API. Redeploy the backend after applying `20261221000100_daily_match_allowance` before checking the same flow on the hosted service.

**Daily mutual matches:** Set Free's match limit to 0 on the designated test database and give it sufficient swipe and interest allowances. Use two new disposable Free members with compatible roles and no prior interactions. In **Daily mutual-match allowance (two members)** set their access tokens. After the likes in both directions, the second request must return `pendingMatch: true`, `matched: false` and `counted: true`. Replaying it returns `counted: false`. Neither member has a match in the match list yet. Raise the Free limit to at least one available slot for both members (or assign both an unlimited priced plan through Admin), then wait up to the next minute for the worker. Run the final match-list and entitlement checks for both members. Confirm that a match notice, matching refresh and chat availability occur once, and that each member's finite match allowance decreases once. Restore the intended Free configuration after testing. Existing role-reset and chat flows require enough mutual-match allowance to form their intended match.

**Introduction video:** In Profile media upload a disposable member's MP4 with `mediaSlot=intro`, then run Read profile media to capture the specific intro's fresh signed path. The playback requests validate a full download, bounded and suffix ranges (206 with Content-Range), and an invalid range (416). Upload and replay on the updated Android debug build from Home or Profile → Trust Profile. Check local preview, pause, replay, seeking, mute, replacement and the saved player after returning from upload. Reopen after a signed link expires to verify renewal.

**Formatted CMS:** Public reads cover the three policy slugs and FAQs without a bearer token. In **Content management (admin write examples)** use administrator credentials and the test environment. Only publish approved policy text. For FAQ testing, create the disposable formatted FAQ, read it from the public list, update it, verify the rendered marks, then remove the captured FAQ ID. The page and FAQ responses return readable plain text plus optional richContent. In the browser select existing text and apply Bold or Italic, switch pages, reload after publishing and confirm styles persist. Confirm Terms, Privacy, sign-in notice and expanded FAQ answers display the same formatting in Match.

**Production Razorpay:** The hosted endpoint returned 401 for an invalid signature and 200 for a valid signed diagnostic; the live Payment Links API returned 200 with the locally configured credentials. The live list for those keys did not include Match, although the dashboard screenshot showed an enabled registration. Verify the merchant/mode and the three enabled payment-link events from [webhook setup](../README.md#live-razorpay-webhook-verification). The test-mode validation error contained a space before the URL. No real transaction was triggered. The live merchant registration and actual provider delivery are pending confirmation.

Latest automated results: 16 backend tests and 89 mobile tests passed; Angular and Android debug compilation succeeded. The browser editor passed a mocked API flow including select-and-format, publish, reopen/restore, short notice and FAQ preview.
