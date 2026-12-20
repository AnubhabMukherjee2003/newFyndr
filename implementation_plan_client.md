# Finder mobile implementation plan

The React Native app uses dynamic role schemas for onboarding, administrator-defined modules for matching, and the backend score for Discover. The tables below describe the active integration. See the [mobile README](client/README.md) for startup and the [backend test guide](backend/test/README.md#two-member-postman-test) for a repeatable chat test.

## 2. Current backend API coverage required by the client

Base URL: `https://fyndr.mahakarshan.com`

All authenticated user requests should attach `Authorization: Bearer <accessToken>`. JSON requests should use `Content-Type: application/json`.

### 2.1 Authentication

| Method | Endpoint | Client use |
|---|---|---|
| POST | `/api/auth/register` | Create an account. |
| POST | `/api/auth/login` | Sign in. |
| POST | `/api/auth/refresh` | Refresh an access session when required by the backend's refresh-token contract. |

### 2.2 Public catalogue and onboarding schema

| Method | Endpoint | Client use |
|---|---|---|
| GET | `/api/roles` | Fetch available dynamic roles for role selection. |
| GET | `/api/roles/:id/onboarding-schema` | Fetch the dynamic onboarding form for the selected role. |
| GET | `/api/modules` | Fetch the active module catalogue if needed for display/labels or schema resolution. |

### 2.3 Authenticated user profile and onboarding

| Method | Endpoint | Client use |
|---|---|---|
| GET | `/api/users/me` | Load the current user's profile and selected role. |
| PATCH | `/api/users/me` | Update ordinary user profile fields supported by the backend. |
| POST | `/api/users/me/role` | Assign or change the member’s role and reset unmatched interactions on a true role change. |
| PUT | `/api/users/me/module-answers` | Create/update normalized answers for the user's RoleModules. |
| DELETE | `/api/users/me/module-answers/:roleModuleId` | Remove an answer for a particular RoleModule. |
| GET | `/api/users/:id/public-profile` | Load an allow-listed public profile for a candidate/profile detail page. |

Compatibility endpoints (prefer normalized endpoints for new work):

| Method | Endpoint | Notes |
|---|---|---|
| POST | `/api/users/me/modules` | Legacy compatibility batch answer endpoint. |
| DELETE | `/api/users/me/modules/:id` | Legacy compatibility answer removal. |

The normalized answer endpoint is the preferred integration. An answer belongs to a `RoleModule`, not merely to a reusable `Module`. The selected user's role and the RoleModule direction (`REQUIRE`/`PROVIDE`) are validated by the backend.

### 2.4 Discovery, matching, and interactions

| Method | Endpoint | Client use |
|---|---|---|
| GET | `/api/feed?cursor=<id>&limit=<1-100>` | Fetch eligible candidate profiles and matching metadata. |
| POST | `/api/interactions/like/:targetId` | Like a candidate. |
| POST | `/api/interactions/pass/:targetId` | Pass a candidate. |
| GET | `/api/interactions/matches` | Retrieve mutual matches. |

The feed is cursor-paginated. The client should preserve the returned cursor, request the next page when the current deck is running low, and avoid assuming that the entire candidate list is returned at once. Use the backend's returned matching score/tier/coverage fields where present; do not calculate a different match score in the UI.

### 2.5 Community and profile media

| Implemented flow | API |
|---|---|
| Profile photo picker and removal | POST and DELETE `/api/users/me/profile-photo` |
| Super Like and undo latest eligible swipe | POST `/api/interactions/super-like/:targetId` and `/api/interactions/rewind` |
| Incoming likes and active conversations | GET `/api/community/likes` and `/api/community/conversations` |
| Mutual-match chat, history and read receipts | GET and POST `/api/community/conversations/:peer/messages` and POST `/api/community/conversations/:peer/read` |
| Notification inbox and read state | GET `/api/community/notices` and POST `/api/community/notices/read` |
| Trust profile and uploads | GET `/api/media/profile/:id`, PATCH `/api/media/me`, PUT and DELETE `/api/media/me/:slot` |
| Hide a member profile and end the session | POST `/api/community/me/deactivate` |

## Implemented in the mobile app

- Email/password and optional email-OTP sessions, signup email verification, dynamic role selection, profile fields, matching answers and editable profiles. Startup names support letters or digits with punctuation such as `R&D Labs`. Team size takes a positive whole number.
- Discover opens with swipe cards. The feed supplies score, coverage and pagination. Discover sends selected experience bands to the feed API before pagination. Other browse filters operate on loaded results. Discover and Matches reuse account-specific snapshots.
- A reciprocal Like creates a mutual match when both members have allowance; otherwise the pair is queued. The Community and Conversation screens use the other member’s user ID for messages, incoming likes, notifications and read state.
- A member can select a profile image, record or choose an intro video, attach up to three PDFs and edit trust details. The mobile trust screen omits the pitch slot.
- The app reads `features.community` from `GET /api/health`. Profile actions show availability for the connected server. More detail and measurements are in the [mobile testing notes](client/OPTIMIZATION.md).

- The chat list and conversation use authenticated socket events to refresh saved messages and read state. Two matched accounts completed the local USB send, reply and receipt test.
- The active auth screens mask passwords and include visibility toggles. Discover and Matches use multi-select filters. The updated client includes the illustrated Discover empty state and circular loading and saving indicators.

## Pending implementation and release checks

- Pending: hosted Razorpay checkout acceptance, invoice/refund/automatic renewal handling, mobile-number OTP and ad integration. Plan-specific entitlements and Cashfree identity API integration are implemented.
- Offline writes, reconnection refresh and release-build photo timing are tracked in the [performance plan](client/OPTIMIZATION.md#next-steps-in-priority-order).
- On the target deployment, run the [HTTP and socket redeployment check](backend/test/README.md#verify-live-chat-after-deployment) through the public proxy. Then test the same flow on Android, including keyboard scrolling, icons and media selection in the release APK. Source coverage and device acceptance are tracked separately.

### Chat files and account deletion

Implemented private chat file uploads/downloads, optional captions, duplicate-send protection and password-confirmed account deletion. The backend requires the chat attachment migration and redeployment. Device acceptance includes picking and saving a file between two matched accounts in the updated mobile build.

## Discover and membership catalog

Implemented the admin-controlled Discover minimum and live published membership catalog. Razorpay-hosted checkout and captured-payment verification are implemented for redeployment. Membership history and structured plan enforcement are implemented.

## Membership and discounts

Membership status, expiry, admin grants, history and catalog discounts are connected. Free is the default for all members and automatically resumes when a grant expires. Payment processing is implemented with Razorpay; live checkout acceptance and invoices remain pending. The backend enforces daily quotas, likes access and rewind access.

## Authentication, allowances and identity

Implemented optional email-OTP sign-in, mandatory signup email verification/resend, server-enforced daily swipe and interest allowances with a membership prompt, plan-restricted rewind/likes, and Cashfree DigiLocker identity entry from Home and Trust Profile. SMS login remains pending. Razorpay payment integration is implemented and needs deployment acceptance.

Cashfree return-to-app callback is implemented with native scheme registration and status refresh. Automatic return requires the next installed native build; the existing app refreshes on manual return.

Deployment checklist: [backend deployment and API acceptance](backend/README.md#deployment-and-api-acceptance). Local OTP and Cashfree state transitions passed with mocked providers. Live Cashfree testing requires the deployed backend IP to be whitelisted in Secure ID and the public HTTPS callback to return 200.

## Membership and trust UI follow-up

Implemented the spaced same-row header, expandable current-plan summary, original alternative gradient cards, one initial loader, custom confirmation and real grant/payment history. Free shows a crown and Go followed by the preferred published paid plan name; active paid plans display their actual plan name with a crown. Priced self-service activation now requires a captured Razorpay payment. The existing admin assignment path supports manual grants. Checkout is one purchase per billing period. No automatic renewal or invoice generation is implemented.

Home uses the three equally weighted server-backed trust actions (identity, commitment, uploaded intro video). Verified people use a consistent green seal across profile, grid/swipe, matches, chats and visible notifications. See the [backend response contract](backend/README.md#verification-badges-and-trust-score), [payment integration](backend/README.md#razorpay-membership-checkout) and [acceptance guide](backend/test/README.md#verify-membership-header-trust-and-payment). The hosted API must be redeployed with the new payment migration and webhook settings. No APK was generated.

## Startup, chat queue and notifications follow-up

Implemented concurrent browse-cache restoration and a bounded cached-profile splash wait, with genuine session expiry handling preserved. Text and attachment chat sends now use a session-scoped optimistic queue with pending/sent/read indicators, same-clientKey retry, and one-bubble socket reconciliation. Pending messages survive navigation but not app termination. The notification bell counts unread inbox notices up to 9+; foreground banners open the chat or inbox, dismiss automatically and suppress duplicate banners for the active conversation. Fully read chats clear their own message notices. The hosted Vivo test verified the incoming popup and count sequence 7 → 8 → 6. Current backend redeployment adds unreadCount and immediate notice:changed events for likes, matches, Super Likes and inbox reads. The existing hosted backend continues to work through chat events and polling.

Pending: release-build startup and frame timing, offline queue persistence across process restarts, hosted OS push acceptance, live email OTP delivery troubleshooting (the backend accepted requests and invalidated codes immediately after the provider send failed; the specific provider error remains to be checked), and the previously listed Razorpay/Cashfree acceptance items. See [performance plan](client/OPTIMIZATION.md#startup-measurements) and [Postman acceptance](backend/test/README.md#verify-optimistic-chat-and-notifications).

## Member role switching and relationship history

The role-change dialog explains the reset before confirming. Same-role continuation preserves role data. A true change clears role-specific fields, old matching answers, incoming/outgoing unmatched likes and Super Likes, passes and their associated like notices. Reset swipes become unavailable for Rewind, and their quota consumption remains recorded. Existing mutual matches, chat history, attachments, read receipts, identity and membership persist. New role answers and eligibility rules recalculate match scores; earlier unmatched peers can reappear when eligible. Live matching:changed signals refresh affected members' caches and visible surfaces, including matched peers after new questions are answered.

Backend and app implementations and the local disposable-team acceptance passed. The hosted service must be redeployed to use the new policy; no migration is required. See the [role reset contract](backend/README.md#role-change-semantics) and [five-member Postman test](backend/test/README.md#verify-role-change-with-disposable-members).

## Current daily allowances, introduction player and CMS

Implemented separate admin-managed Free daily mutual-match allowance, pending reciprocal likes, automatic settlement and live matching updates. Paid plans have unlimited swipes and mutual matches. The current Home upgrade entry uses the published popular paid plan or highest-priced paid plan, and Unlock Matches appears for a Free member only when an effective daily limit is exhausted. Home's logo and avatar lead to Profile; Matches and Discover have consistent empty states; plan cards have skeleton loading.

Recorded and library-selected introduction videos now preview locally with in-app play/pause, replay, seek and mute. The saved introduction opens in-app, appears as a playback shortcut on Home and Trust Profile, and is accessible on other members' details when available. Signed links are renewed on opening or retrying; video ranges support seeking. The native dependency is linked in the current debug build.

Terms, Privacy, the login/signup notice and FAQ answers use admin-managed formatted documents with native rendering; existing plain text is supported. Android FCM registration and authenticated inbox reconciliation are implemented, with device and backend credential setup described in the READMEs.

Pending release checks include physical-device intro playback, hosted daily-match queue settlement after migration/redeployment, live Razorpay webhook registration for the configured production merchant account and a verified checkout, release performance, email OTP delivery, mobile-number OTP, and billing refunds/invoices/automatic renewal. See [current API handoff](backend/README.md#current-deployment-handoff) and [verification guide](backend/test/README.md#verify-daily-matches-intro-playback-and-content).
