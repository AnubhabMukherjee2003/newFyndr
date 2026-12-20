# FYNDR — Subscription Plan Management Implementation

> Historical implementation brief. The current paid-checkout requirements and status are described in the final follow-up section and the backend README. The old temporary no-payment rule has been superseded.

## 1. Project Objective

Implement a unified subscription plan management system across all three FYNDR codebases:

1. Backend — Node.js, Express, TypeScript, Prisma and PostgreSQL.
2. Admin Dashboard — Angular.
3. Mobile Application — React Native.

The backend must be the single source of truth for membership plans, prices, limits, entitlements and user subscriptions.

The system must support three initial plans:

- Free
- Premium
- Pro

Every newly registered user must automatically receive the Free plan.

For this initial implementation, users can browse available plans and select any published plan. Selecting a plan immediately activates it without payment. Administrators must also be able to manage plans and manually change users' memberships.

**Payment gateway integration is explicitly postponed.**

---

# PHASE 1 — BACKEND DATABASE AND SUBSCRIPTION FOUNDATION

## 2. Inspect Existing Implementation Before Changing Anything

First inspect the existing backend implementation:

- `prisma/schema.prisma`
- All existing Prisma migrations
- Membership-related services and controllers
- `src/modules/admin/catalog.ts`
- `src/modules/admin/membership.ts`
- `src/modules/admin/members.ts`
- User registration and onboarding services
- Authentication and user creation flows
- `src/modules/interactions/interactions.service.ts`
- Existing route registration
- Existing tests

Understand the current `MembershipPlan` and `MembershipGrant` models before modifying anything.

Do not create a completely separate subscription system.

Extend the existing membership architecture and preserve existing API compatibility wherever possible.

## 3. Database Schema Changes

### 3.1 MembershipPlan

Extend the existing `MembershipPlan` Prisma model.

Keep its existing fields:

- `id`
- `name`
- `description`
- `pricePaise`
- `interval`
- `features`
- `published`
- `popular`
- `position`
- Existing timestamps

Add the following fields:

| Field | Type | Purpose |
|---|---|---|
| `swipeLimit` | Int | Maximum daily swipes |
| `interestLimit` | Int | Maximum daily outgoing interests |
| `canSeeWhoLiked` | Boolean | Whether the user can see incoming likes |
| `adsVisible` | Boolean | Whether advertisements are displayed |
| `canRewindSwipe` | Boolean | Whether swipe rewind is available |

Use these conventions:

- `-1` = Unlimited.
- `0` = Disabled.
- Positive integer = Daily limit.

Keep `features` for backward compatibility where necessary, but structured entitlement fields must be authoritative.

Do not introduce these future features yet:

- Advanced filters
- Geography scope
- Monthly boost credits
- Priority placement
- Featured badges
- Profile analytics
- Ranking weights

### 3.2 MembershipGrant — User Subscription Mapping

Inspect and reuse the existing `MembershipGrant` model.

It already contains the essential relationship between a user and a membership plan:

- `userId`
- `planId`
- `startsAt`
- `expiresAt`
- `endedAt`

This model should remain the authoritative user membership assignment and history table.

Ensure the necessary Prisma relationships and database indexes exist.

Do not introduce another table that duplicates the existing membership grant functionality.

A membership grant represents an actual plan assignment.

### 3.3 Membership History

Preserve membership assignment history.

When a user's plan changes:

1. End the previously active membership grant.
2. Create a new membership grant for the selected plan.
3. Set its start date.
4. Set its expiry according to the applicable membership rules.
5. Preserve the previous grant for history.

Perform these operations in a database transaction.

Do not overwrite historical membership records.

For the initial no-payment implementation, a selected plan should not require a payment record.

### 3.4 Database Migration

Create a new Prisma migration.

Requirements:

- Never edit previously applied migrations.
- Never reset the production database.
- Preserve existing users.
- Preserve existing plans.
- Preserve membership history.
- Preserve existing discounts.
- Add appropriate defaults for the new plan fields.
- Add appropriate indexes and constraints.

Ensure the Free plan remains:

- ID: `free`
- Published: `true`
- Price: `0`

Protect the Free plan from being unpublished or assigned a non-zero price.

## 4. Initial Plan Data

Ensure the following plans exist in PostgreSQL.

Use stable IDs:

| ID | Plan |
|---|---|
| `free` | Free |
| `premium` | Premium |
| `pro` | Pro |

Use the previously agreed plan benefits as the basis for their initial configuration.

### Free

- Basic profile creation and publishing.
- Profile discovery.
- Limited daily swipes.
- Limited daily outgoing interests.
- Receive incoming interests.
- Accept or reject incoming interests.
- Chat after mutual acceptance.
- Basic discovery filters.
- Who-liked visibility disabled.
- Advertisements enabled.
- Swipe rewind disabled.

### Premium

- Everything in Free.
- Unlimited daily swipes.
- Increased daily interest limit.
- Who-liked visibility enabled.
- Advertisements disabled.
- Swipe rewind enabled.

### Pro

- Everything in Premium.
- Unlimited daily swipes.
- Unlimited daily interests.
- Who-liked visibility enabled.
- Advertisements disabled.
- Swipe rewind enabled.

Do not invent final commercial prices or daily limit values if they have not been explicitly established.

All prices and limits must be configurable from the Admin Dashboard.

Use an idempotent seed or migration strategy.

Important:

- Do not recreate plans on every application startup.
- Do not overwrite administrator-configured prices or entitlements on every deployment.
- Preserve existing plan IDs and existing administrator changes.
- Do not create duplicate plans if they already exist.

## 5. Default Free Membership During Onboarding

Modify the existing user registration/onboarding flow.

Whenever a new user is successfully created:

1. Retrieve the existing Free plan.
2. Create a `MembershipGrant` connecting the new user to the Free plan.
3. Set `startsAt` to the current timestamp.
4. Set `expiresAt` to `null`.
5. Set `endedAt` to `null`.

The user must receive the Free membership automatically.

Perform user creation and initial Free membership assignment transactionally where the existing registration architecture permits.

If membership creation fails, do not leave a newly registered user in an inconsistent state.

### Existing Users

Existing users without an explicit active grant must continue to resolve to the Free plan.

Create a safe backfill for existing users if appropriate.

Do not blindly create duplicate active Free grants for users who already have an active membership.

The existing fallback mechanism must remain available for compatibility.

## 6. Central Membership Service

Create or extend the central membership service.

It must provide reusable functionality for:

- Resolving a user's effective plan.
- Retrieving the active membership grant.
- Retrieving membership history.
- Assigning a membership plan.
- Changing a membership plan.
- Ending an existing membership.
- Falling back to Free when a membership expires.
- Retrieving structured plan entitlements.

The effective plan must always be resolved on the backend.

Never trust plan IDs, prices, limits or entitlements supplied by the client without validating them against the database.

If a paid membership expires or is ended, the user's effective plan must become Free.

Avoid duplicating membership resolution logic across controllers.

## 7. Membership APIs

Extend existing endpoints wherever possible.

### 7.1 Public Published Plan Catalogue

`GET /api/catalog/plans`

Return all published plans, ordered by their configured position.

Include:

- Plan ID
- Name
- Description
- Price in paise
- Billing interval
- Swipe limit
- Interest limit
- Who-liked visibility
- Advertisement visibility
- Swipe rewind availability
- Popular status
- Legacy features if required
- Applicable discount information, following the existing response contract

Do not expose unpublished plans to ordinary users.

### 7.2 Current Membership and History

`GET /api/catalog/membership`

Return:

- Current effective plan.
- Current membership information.
- Start date.
- Expiry date, when applicable.
- Membership history.
- Pagination information.

A user without an active membership grant must still receive a valid Free membership response.

### 7.3 User Self-Service Plan Selection

Introduce an authenticated endpoint for changing the currently signed-in user's plan.

Suggested endpoint:

`POST /api/catalog/membership/select`

Example request:

```json
{
  "planId": "premium"
}
```

Requirements:

1. Identify the user from the authenticated session/token.
2. Never accept a user ID from the request body for self-service assignment.
3. Verify that the requested plan exists.
4. Verify that the plan is published.
5. Verify that the user is allowed to select the requested plan.
6. End the previous active grant.
7. Create the new membership grant.
8. Return the updated effective membership.
9. Preserve membership history.
10. Perform the change transactionally.

For this initial phase, plan selection must activate the selected plan immediately without payment.

Selecting Free should also be supported.

Prevent unnecessary duplicate active grants when the user selects their already-active plan.

### Important Temporary Business Rule

This is a temporary no-payment activation flow.

Users can select Premium or Pro without completing a payment.

Do not pretend that a payment occurred.

Do not create fake payment transactions.

Keep the self-service activation logic clearly separated from future payment verification logic.

Before a payment gateway is introduced, this endpoint must be updated so paid plans cannot be activated without verified payment.

Do not make client-side changes to a user's membership directly.

### 7.4 Admin Plan Management

Keep and extend the existing endpoints:

- `GET /api/admin/catalog/plans`
- `POST /api/admin/catalog/plans`
- `PUT /api/admin/catalog/plans/:id`

Support creating, editing, publishing and unpublishing plans.

Validate:

- Price is a non-negative integer in paise.
- Limits are integers greater than or equal to `-1`.
- Entitlement fields are booleans.
- Interval is supported.
- Name is required.
- Free remains published and zero-priced.

All administrative endpoints must require authentication and ADMIN authorization.

### 7.5 Admin Membership Assignment

Preserve existing endpoints:

- `GET /api/admin/operations/members/:id/membership`
- `PUT /api/admin/operations/members/:id/membership`

Administrators must be able to:

- Inspect a member's current plan.
- Inspect membership history.
- Assign a different plan.
- Assign Free.
- Set or update an expiry date where supported.
- End or replace an existing membership.

Preserve existing transaction and validation safeguards.

Do not duplicate these endpoints.

## 8. Existing Interaction Entitlement Enforcement

Connect the plan entitlement service to the existing interaction service.

### Daily Swipe Limit

Use `swipeLimit`.

Count daily swipe events using a consistent UTC day boundary.

A swipe means either:

- LIKE
- PASS

Enforce the effective plan's daily swipe limit.

Return HTTP 429 when the user exceeds the configured limit.

### Daily Interest Limit

Use `interestLimit`.

An outgoing interest means:

- LIKE
- SUPER LIKE, if supported by the existing interaction implementation.

A PASS is not an interest.

Receiving an interest does not consume the receiving user's quota.

Accepting or rejecting an incoming interest does not consume the sender's quota.

Do not count reciprocal match processing as another outgoing interest.

Enforce limits safely under concurrent requests.

Inspect the existing interaction enum and implementation before introducing any new interaction type.

### Swipe Rewind

Keep the existing endpoint:

`POST /api/interactions/rewind`

Check `canRewindSwipe` before performing the rewind.

Return HTTP 403 when rewind is unavailable.

Preserve existing protection against rewinding mutual matches.

Do not create a duplicate rewind endpoint.

## 9. Backend Testing

Run Prisma Client generation and apply the migration to the intended development database.

Test:

- New user automatically receives Free.
- Free membership has no expiry.
- Existing users without grants resolve to Free.
- Existing membership history is preserved.
- Plan seeding does not create duplicates.
- Plan seeding does not overwrite admin settings.
- Public plan listing returns published plans.
- Admin plan creation works.
- Admin plan editing works.
- Publishing and unpublishing work.
- Free plan protection works.
- User can select Free.
- User can select Premium.
- User can select Pro.
- Selecting a plan ends the previous active grant.
- Membership history remains intact.
- Repeated selection does not create unnecessary duplicate active grants.
- Expired membership falls back to Free.
- Daily swipe limits work.
- Daily interest limits work.
- Unlimited limits work.
- Zero limits work.
- Rewind access is correctly restricted.
- Mutual-match rewind protection still works.
- Concurrent requests cannot bypass limits.
- Ordinary users cannot access admin APIs.
- A user cannot change another user's membership through self-service APIs.

Run the existing test suite and add regression tests.

Build the backend successfully before considering this phase complete.

## 10. Backend Documentation

Update `backend/README.md`.

Document:

- Updated database models.
- Membership assignment behaviour.
- Default Free onboarding behaviour.
- Plan selection endpoint.
- Admin plan APIs.
- Membership history APIs.
- Temporary no-payment activation behaviour.
- Entitlement rules.

---

# PHASE 2 — ANGULAR ADMIN DASHBOARD

## 11. Admin Objective

Integrate the Angular Admin Dashboard with the new backend membership and plan management APIs.

Administrators must be able to manage the Free, Premium and Pro plans without modifying the database manually.

Reuse the existing Subscription and Package System components where appropriate.

Do not create duplicate management pages.

## 12. Inspect Existing Admin Components

Inspect:

- `src/app/components/admin/subscription/subscription.component.ts`
- `src/app/components/admin/subscription/subscription.component.html`
- `src/app/components/admin/package-system/package-system.component.ts`
- `src/app/components/admin/package-system/package-system.component.html`
- `src/app/components/admin/user-management/user-management.component.ts`
- `src/app/components/admin/user-management/user-management.component.html`
- `src/app/services/resolver.service.ts`
- Sidebar configuration.
- `src/app/app.routes.ts`.

Understand which components are currently active in the sidebar.

The existing Subscription page handles older member subscription assignment functionality.

The Package System page contains an older plan management implementation.

Use the new backend MembershipPlan API contract instead of the old package model.

## 13. Admin Plan Management

Use:

- `GET /api/admin/catalog/plans`
- `POST /api/admin/catalog/plans`
- `PUT /api/admin/catalog/plans/:id`

Create or update a shared TypeScript interface:

```ts
export interface MembershipPlan {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  interval: 'month' | 'year' | 'once';
  swipeLimit: number;
  interestLimit: number;
  canSeeWhoLiked: boolean;
  adsVisible: boolean;
  canRewindSwipe: boolean;
  published: boolean;
  popular: boolean;
  position: number;
  features?: string[];
  createdAt?: string;
  updatedAt?: string;
}
```

Adjust optionality and types to match the actual backend response.

### Plan Management Table

Display:

- Plan name.
- Price in INR.
- Billing interval.
- Daily swipe limit.
- Daily interest limit.
- Who-liked visibility.
- Advertisement visibility.
- Swipe rewind.
- Published status.
- Popular status.
- Actions.

Support:

- Add plan.
- Edit plan.
- Publish plan.
- Unpublish plan.
- Mark popular.
- Remove popular status.

Do not implement hard deletion unless the backend explicitly supports it.

### Add/Edit Plan Form

Include:

- Name.
- Description.
- Price in INR.
- Billing interval.
- Daily swipe limit.
- Daily interest limit.
- Can see who liked.
- Ads visible.
- Can rewind swipe.
- Published.
- Popular.
- Position.

Convert INR into paise before sending the request:

```ts
const pricePaise = Math.round(priceInRupees * 100);
```

Convert paise into INR when editing an existing plan.

Clearly explain:

- `-1` means Unlimited.
- `0` means Disabled.
- Positive values represent daily limits.

Protect the Free plan from being unpublished or given a non-zero price.

Use the existing Tailwind and Angular styling conventions.

## 14. Admin Member Membership Management

Preserve the existing User Management membership functionality.

Use:

- `GET /api/admin/operations/members/:id/membership`
- `PUT /api/admin/operations/members/:id/membership`

Administrators should be able to inspect and assign plans to users.

Display the current plan and membership history.

Ensure that assigning a new plan updates the backend correctly and that the membership history remains visible.

Do not maintain a second independent membership state in Angular.

## 15. Admin Navigation

Ensure there is one clear navigation entry for subscription plan management.

Avoid duplicate Subscription and Package System navigation entries.

If the old Package System page is obsolete, remove or hide its duplicate plan-management navigation without unnecessarily deleting unrelated discount functionality.

Preserve existing admin permissions and routes.

## 16. Admin Testing

Verify:

- Plans load from the backend.
- Add plan works.
- Edit plan works.
- Price conversion works.
- Limit validation works.
- Publish and unpublish work.
- Free protection works.
- Member plan assignment works.
- Membership history works.
- Old package API calls are no longer used in the updated plan-management workflow.
- Existing dashboard functionality is unaffected.

Run the Angular production build and resolve all TypeScript and template errors.

Update the admin README.

---

# PHASE 3 — REACT NATIVE MOBILE APPLICATION

## 17. Mobile Objective

Allow users to:

1. View the available published membership plans.
2. View their current membership.
3. Compare plan benefits.
4. Select a different plan.
5. Immediately activate the selected plan under the temporary no-payment rule.
6. View their membership history.

The mobile app must use the backend as its source of truth.

Do not maintain hardcoded Premium or Pro plan configurations.

## 18. Inspect Existing Mobile Components

Inspect:

- `src/screens/PlansScreen.tsx`
- `src/screens/SubscriptionHistoryScreen.tsx`
- `src/services/membership.ts`
- `src/components/PremiumModal.tsx`
- `src/components/MainHeader.tsx`
- `src/navigation/AppNavigator.tsx`
- `src/navigation/types.ts`
- `SettingsScreen`
- `ProfileScreen`

Reuse existing screens and navigation.

Do not create duplicate subscription screens.

## 19. Membership API Integration

Use:

### Published Plans

`GET /api/catalog/plans`

### Current Membership

`GET /api/catalog/membership`

### Select Plan

`POST /api/catalog/membership/select`

Example:

```json
{
  "planId": "premium"
}
```

The backend must identify the authenticated user.

Never send an arbitrary user ID for self-service plan selection.

After a successful plan selection:

1. Display a success message.
2. Refresh the current membership from the backend.
3. Update the visible current-plan indicator.
4. Refresh membership history if necessary.

Do not update the membership locally as though the API succeeded before receiving a successful response.

## 20. Update membership.ts

Extend the existing Plan interface:

```ts
export interface Plan {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  interval: 'month' | 'year' | 'once';

  swipeLimit: number;
  interestLimit: number;
  canSeeWhoLiked: boolean;
  adsVisible: boolean;
  canRewindSwipe: boolean;

  published: boolean;
  popular: boolean;
  position: number;
  features?: string[];

  discount?: {
    name: string;
    pricePaise: number;
    expiresAt?: string;
  } | null;
}
```

Reconcile this with the actual backend response.

Preserve:

- Existing membership state.
- Existing membership history.
- Pagination.
- Loading states.
- Error handling.

Avoid creating multiple conflicting membership interfaces.

## 21. Plans Screen

Update the existing PlansScreen.

Display each published plan with:

- Plan name.
- Description.
- Price in INR.
- Billing interval.
- Popular badge.
- Current-plan indicator.
- Benefits derived from structured entitlement fields.

Convert paise to INR for display:

```ts
const formatPrice = (paise: number) =>
  '₹' + (paise / 100).toLocaleString('en-IN');
```

Convert limits into understandable text:

- `-1` = Unlimited.
- `0` = Disabled / Not included.
- Positive values = Numeric daily limit.

Display these benefits:

- Daily swipes.
- Daily interests.
- See who liked.
- Advertisements.
- Swipe rewind.

Do not show raw `-1` values to users.

Do not use legacy `features` as the authoritative entitlement source.

### Plan Selection Behaviour

If the displayed plan is the user's current plan:

Show:

`Current Plan`

For another published plan:

Show:

`Select Plan`

When the user selects a plan:

1. Show a confirmation dialog identifying the selected plan.
2. Explain that this initial version activates plans without payment.
3. Call `POST /api/catalog/membership/select`.
4. Handle success and errors.
5. Refresh membership from the backend.
6. Update the current-plan indicator.

Do not show a fake success message.

Do not call admin membership assignment APIs from the mobile application.

Do not implement payment or checkout.

### Important UI Note

Because Premium and Pro can be activated without payment in this initial release, make this behaviour clear in the UI.

Do not suggest that a payment has been made.

## 22. Subscription History Screen

Preserve the existing SubscriptionHistoryScreen.

Display:

- Current plan.
- Membership start date.
- Expiry date, when applicable.
- No-expiry state.
- Previous membership grants.
- Grant status.
- Start and end dates.

Preserve Load More pagination.

Provide a clear link to the Plans screen.

Do not display fake payment history, invoices or transactions.

## 23. Premium Modal and Navigation

Keep the existing PremiumModal.

Its View Plans action should open PlansScreen.

Keep the existing PRO badge behaviour in MainHeader.

Ensure users can easily find:

- Current membership.
- Available plans.
- Membership history.

Avoid duplicate navigation entries.

## 24. Mobile Error and Loading States

Handle:

- Plans API unavailable.
- Membership API unavailable.
- Plan selection failure.
- Empty published plan list.
- Missing optional descriptions.
- Missing optional features.
- Invalid discount information.
- Expired authentication.
- Network failure.

Provide loading indicators and retry actions.

Do not silently substitute hardcoded plans if the backend is unavailable.

Do not show a user as upgraded until the backend confirms the plan change.

## 25. Mobile Testing

Verify:

- Free plan is visible.
- Premium plan is visible.
- Pro plan is visible.
- Prices match the backend.
- Limits match the backend.
- Unlimited values display correctly.
- Current plan is identified by plan ID.
- Selecting Premium works.
- Selecting Pro works.
- Selecting Free works.
- Membership refreshes after selection.
- Membership history updates.
- Pagination works.
- API errors are handled correctly.
- Premium modal opens the Plans screen.
- Existing profile, discovery, interaction and chat functionality remains intact.

Run available TypeScript checks and the appropriate mobile build.

Update the mobile README.

---

# PHASE 4 — END-TO-END INTEGRATION AND VERIFICATION

## 26. Verify the Complete Flow

Test the following flow across all three codebases.

### Scenario A — New User Registration

1. User registers through the mobile app.
2. Backend creates the user.
3. Backend automatically assigns the Free plan.
4. Mobile app fetches current membership.
5. Mobile app displays Free as the current plan.

### Scenario B — User Selects Premium

1. User opens Plans.
2. Mobile app fetches the published plan catalogue.
3. User selects Premium.
4. Mobile app calls the self-service plan selection API.
5. Backend validates the plan.
6. Backend ends the previous membership grant.
7. Backend creates the Premium membership grant.
8. Backend returns the updated membership.
9. Mobile app refreshes and displays Premium as the current plan.

No payment is required in this initial phase.

### Scenario C — Admin Changes a User's Plan

1. Administrator opens User Management.
2. Administrator selects a user.
3. Administrator views current membership and history.
4. Administrator assigns another plan.
5. Backend updates the membership transactionally.
6. Mobile app displays the new effective membership after refresh.

### Scenario D — Admin Updates a Plan

1. Administrator opens plan management.
2. Administrator edits Premium's price or entitlements.
3. Backend saves the changes.
4. Mobile app fetches the updated catalogue.
5. Mobile app displays the latest backend values.

### Scenario E — Expired Membership

1. A membership grant expires or is ended.
2. Backend resolves the user's effective plan as Free.
3. Mobile app displays Free after membership refresh.
4. Historical membership records remain intact.

## 27. Security and Consistency Requirements

- Backend is the single source of truth.
- All self-service endpoints require authentication.
- All admin endpoints require ADMIN authorization.
- Users cannot modify another user's membership through self-service APIs.
- Clients cannot submit their own prices or entitlements.
- Membership changes must be transactional.
- Preserve membership history.
- Prevent duplicate active grants.
- Validate published plans before user selection.
- Preserve Free-plan protection.
- Resolve effective membership on the backend.

## 28. Explicitly Out of Scope

Do not implement any of the following in this phase:

- Razorpay.
- Stripe or another payment gateway.
- Checkout.
- Payment verification.
- Payment transaction records.
- Invoices.
- Refunds.
- Revenue reporting.
- Automatic renewal.
- Payment webhooks.
- Advanced filters.
- Geography entitlements.
- Boost credits.
- Priority placement.
- Featured badges.
- Profile analytics.
- Ranking weights.

The no-payment Premium and Pro activation flow is temporary and must be revisited before paid subscriptions are commercially launched.

## 29. Final Deliverables

At the end of implementation, provide:

### Backend
- Updated Prisma schema.
- New safe migration.
- Updated membership services.
- Default Free membership on onboarding.
- Plan catalogue APIs.
- Self-service plan selection API.
- Admin plan management APIs.
- Admin membership assignment APIs.
- Updated tests.
- Updated backend README.

### Admin Dashboard
- Integrated plan management UI.
- Create/edit/publish/unpublish plan functionality.
- Member membership management.
- Membership history.
- Updated navigation.
- Successful Angular production build.
- Updated admin README.

### Mobile Application
- Backend-driven plan catalogue.
- Current membership display.
- Functional plan selection and activation.
- Membership history.
- Loading and error handling.
- Successful available client build.
- Updated client README.

## 30. Implementation Order

Follow this order strictly:

1. Inspect all three codebases and identify existing membership functionality.
2. Implement backend database schema and migrations.
3. Implement plan seeding and default Free assignment during onboarding.
4. Implement backend membership and plan APIs.
5. Implement and test self-service plan selection.
6. Implement and test admin membership and plan APIs.
7. Finish backend build and tests.
8. Integrate Angular Admin Dashboard with the backend.
9. Finish Angular build and tests.
10. Integrate React Native application with the backend.
11. Finish mobile build and tests.
12. Run end-to-end verification across all three codebases.
13. Update documentation.

Do not start implementing the Admin or Mobile integration against an assumed API contract. First finish and verify the backend contract.

## 31. Final Instructions to the Coding Agent

Before modifying files, inspect the actual repository structure and existing implementation.

Do not blindly replace existing functionality.

Reuse existing services, Prisma models, API routes and UI components wherever possible.

Do not edit old migrations or reset the database.

Do not invent fields, API response structures or interaction types.

If an existing implementation differs from this document, inspect it and adapt the implementation while preserving existing functionality.

Keep the three codebases consistent with the same backend API contract.

Run builds and tests after each phase.

Report:

- Files changed.
- Database migration created.
- APIs added or updated.
- Tests executed and their actual results.
- Build results.
- Any unresolved issues.

Never claim a migration, test, API or build succeeded unless it was actually executed and verified.

**The final goal is a working subscription plan management foundation where every new user starts on Free, administrators manage plans through the dashboard, and users can select and activate published plans from the mobile app without payment during this initial phase.**

## Current implementation and superseding requirements

This initial planning brief describes the temporary no-payment membership behavior. The updated implementation supersedes that temporary rule: a new priced membership requires a fully captured Razorpay payment, and the direct selection API returns 402 PAYMENT_REQUIRED for a priced plan. A server-calculated no-charge plan remains selectable; admin manual assignment remains supported. The payment link is tied to a persisted purchase and the server validates its reference, currency and amount before granting membership. Each purchase covers one catalogue interval; automatic renewal, invoices and refunds remain separate work.

The mobile UI has one initial loader, a compact expandable current-plan card, original full-size alternative plan cards and custom payment confirmation. The shared header is membership-aware (Go plus the preferred paid plan name for Free, crown and active paid plan name for paid). Subscription history displays real grants and payment records. Three equal trust actions use saved government identity, commitment and uploaded intro video. Verified identity appears across the app using the boolean supplied by the backend. The [current backend guide](backend/README.md#razorpay-membership-checkout) and [Postman/device acceptance](backend/test/README.md#verify-membership-header-trust-and-payment) supersede earlier payment-related testing instructions.

## Related mobile release follow-up

The active membership and checkout contracts remain as described in the implementation follow-up. The subsequent mobile startup, optimistic chat and unread notification work adds no plan fields or payment requirements. Foreground banners respect the existing membership-based liker identity masking. The latest delivery and test status are maintained in the [mobile implementation plan](implementation_plan_client.md#startup-chat-queue-and-notifications-follow-up) and [backend README](backend/README.md#foreground-notices-and-optimistic-chat-delivery).

## Role switching and membership usage

The implemented role-change policy resets only unmatched swipes and their associated role data and notices. Mutual matches and chat history remain. Daily swipe and interest limits are based on retained SwipeEvent accounting, including events invalidated for Rewind by role switching. The current membership, price, expiry and payment history are preserved through a role change. See the [role-change semantics](backend/README.md#role-change-semantics) and [test guide](backend/test/README.md#verify-role-change-with-disposable-members).

## Current membership, content and video follow-up

The original implementation plan is further extended by a separate administrator-managed `matchLimit`, per-member UTC-day match accounting and automatic processing of pending reciprocal likes. Paid plans use unlimited swipe and mutual-match allowances; interest allowances remain configurable. Free's crown upgrade action uses the published popular or highest-priced paid plan, and Home only shows Unlock Matches after a configured daily limit is exhausted.

The application now supports previewing introductions before upload and viewing saved introductions inside Match. Terms, Privacy, sign-in notice and FAQ answers are editable in the admin with rich formatting. Their public API returns the plain text and an optional validated document for native rendering.

The local development database has the daily-match migration applied. Deploy it on the hosted backend before restarting, and update the native app for the video player. Current verification and Razorpay webhook status are documented in the [backend handoff](backend/README.md#current-deployment-handoff) and [acceptance checks](backend/test/README.md#verify-daily-matches-intro-playback-and-content).
