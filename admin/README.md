# Finder admin

The admin imported in commit `1abdba6` is an Angular application. Its entry points are `npm run dev` (Angular dev server) and `npm run build` (production build), run from `admin/`.

## Integration status

The admin uses `API_URL` from `admin/.env`. Sign in with a backend administrator account.

- **Dashboard** shows dated member registrations by role, directed interests and unique mutual matches. Revenue reporting awaits billing.
- **User Management** searches real members, creates accounts, updates their active or manual review status, and permanently deletes a selected member after confirmation. Manual review is separate from government ID verification.
- **Discover & plans** sets the minimum experience and manages membership plan names, INR prices, intervals, legacy display benefits, daily swipe, interest and mutual-match quotas, who-liked visibility, ad visibility, rewind access, ordering, popularity and publication. The Free plan stays published at ₹0. Quotas use `-1` for unlimited, `0` for disabled and positive values for per-day limits.

## Chat release handoff

Deploy the backend and mobile chat changes using the [backend guide](../backend/README.md#redeploy-and-verify-chat). Two already-matched member accounts can run [Postman folder 10](../backend/test/README.md#verify-live-chat-after-deployment) independently of the Angular dashboard.

## Membership and discounts

User Management includes active plan and expiry columns, plan filtering, transactional membership assignment and paginated membership history. Free is assigned during registration and to admin-created members; missing or expired memberships resolve to Free. Discover & plans includes scheduled percent and fixed INR discounts. For priced plans the mobile app now requires a server-verified Razorpay payment. Admin assignment remains available for authorized manual grants and testing.

## Styling and sessions

Tailwind is compiled locally by Angular from `src/styles.css` with `tailwind.config.cjs`. The admin refreshes expired or nearly expired access tokens using the backend’s HTTP-only refresh cookie and shares one refresh across concurrent API requests. If the refresh cookie is absent or invalid, the admin returns to sign-in. Hosted admin deployments also need a same-site API origin or proxy for cookie-based refresh.

## Authentication, allowances and identity

Configure daily swipe, interest and mutual-match limits in Discover & plans (-1 unlimited); the mobile app reflects effective allowances and plan access. Use the administrator assignment action for a complimentary test entitlement, or use configured Razorpay test-mode checkout to exercise the payment flow.

### Deployment and plan-limit testing

Use the deployed API URL ending in `/api` in `admin/.env`. Build the admin with `npm ci` and `npm run build` after the backend migration and redeployment. See the [backend deployment checklist](../backend/README.md#deployment-and-api-acceptance).

In **Discover & plans**, edit Free, Premium and Pro to match your approved quota policy. `-1` means unlimited; `0` disables a quota. A positive value is the maximum number per UTC day. Keep Free published and priced at ₹0. Use **User Management** to find the effective plan, review expiration, and assign a published plan. The app refreshes its effective allowance when Discover is focused. A server rejection opens the membership catalogue.

The member's government identity status comes from Cashfree in the mobile Trust Profile. The admin review flag is a separate manual review. Secure ID credentials and the outbound IP whitelist are managed on the backend/Cashfree account.

## Membership and trust display

The mobile header reflects the effective plan managed here. Free displays a crown and Go followed by the preferred published paid plan name; active paid plans display their actual name with a crown. Members see expiry and history from the existing membership APIs. The Cashfree identity seal is distinct from the manual review flag, and the mobile trust score uses Cashfree identity, commitment and intro upload equally. Other-member verified badges require the updated backend response fields.

Payment checkout uses a new backend migration and Razorpay environment configuration. Plan prices and scheduled discounts continue to be configured here; the server determines the final amount. Configure a test mode before checkout testing or explicitly authorize a live transaction. Admin assignment does not fabricate a payment record. Revenue reporting, invoices, refunds and automatic renewal remain pending. See the [backend deployment and checkout guide](../backend/README.md#razorpay-membership-checkout).

## Mobile chat and notification handoff

Use two already-matched test members from User Management or the existing onboarding flow. The mobile bell uses unread inbox notices, not an admin-managed metric. The mobile app now supports pending message bubbles, same-key retry, foreground banners and clearing message notices when a conversation is caught up. The backend update adds unreadCount to the member notification response and notice:changed to the existing socket; neither requires an admin setting or database migration. Existing admin role, module and membership controls continue to supply the server-defined matching questions and actor visibility rules. See the [two-member verification folder](../backend/test/README.md#verify-optimistic-chat-and-notifications).

## Member role-change acceptance

Role Schema Master continues to define the active roles, their profile templates, eligible target roles and matching modules. A member changes their role in the mobile profile with explicit confirmation. Existing unmatched likes, Super Likes and passes reset in both directions, and the related like notices are removed. Mutual matches, chats, saved billing entitlements and current daily quota consumption persist. The new role's questions and assignments determine Discover eligibility and score. For the role-switch test, create distinct disposable members with compatible roles and grant the required test plan using User Management; the five-member scenario is in [backend acceptance](../backend/test/README.md#verify-role-change-with-disposable-members). The backend needs redeployment; admin configuration and database schema are sufficient as they are.

## Daily matches and visual content management

In **Discover & plans**, set separate daily swipe, interest and mutual-match quotas for Free. Values are -1 (unlimited), 0 (no allowance) or a positive daily count. Priced plans enforce unlimited swipes and mutual matches, while their interest quota remains configurable. Free starts with an unlimited match allowance until an administrator sets it. The mobile upgrade badge uses the published popular paid plan or the highest-priced published paid plan. Existing mutual matches and chat remain accessible at the limit, and reciprocal likes queue until both members have allowance.

**Content management** edits Terms of Service, Privacy Policy, the sign-in/sign-up notice and FAQ answers. Select text and use bold, italic, underline, strikethrough, headings, lists, undo, redo or clear formatting. The short notice has inline formatting controls. The editor shows the result immediately and enforces visible text limits before publishing (20,000 characters for policies, 300 for the notice, and 5,000 for FAQ answers). The app displays the published styles in its native text renderer. Existing text remains editable.

Deploy the backend migration `20261221000100_daily_match_allowance` before updating the admin and client. Rich content uses the existing CMS text fields and needs no additional migration. See [CMS API](../backend/README.md#formatted-content-management), [acceptance checks](../backend/test/README.md#verify-daily-matches-intro-playback-and-content) and [payment webhook verification](../backend/README.md#live-razorpay-webhook-verification).
