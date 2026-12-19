# Finder admin

The admin imported in commit `1abdba6` is an Angular application. Its entry points are `npm run dev` (Angular dev server) and `npm run build` (production build), run from `admin/`.

## Integration status

The admin uses `API_URL` from `admin/.env`. Sign in with a backend administrator account.

- **Dashboard** shows dated member registrations by role, directed interests and unique mutual matches. Revenue reporting awaits billing.
- **User Management** searches real members, creates accounts, updates their active or manual review status, and permanently deletes a selected member after confirmation. Manual review is separate from government ID verification.
- **Discover & plans** sets the minimum experience and manages membership plan names, INR prices, intervals, legacy display benefits, daily swipe and interest quotas, who-liked visibility, ad visibility, rewind access, ordering, popularity and publication. The Free plan stays published at ₹0. Quotas use `-1` for unlimited, `0` for disabled and positive values for per-day limits.

## Chat release handoff

Deploy the backend and mobile chat changes using the [backend guide](../backend/README.md#redeploy-and-verify-chat). Two already-matched member accounts can run [Postman folder 10](../backend/test/README.md#verify-live-chat-after-deployment) independently of the Angular dashboard.

## Membership and discounts

User Management includes active plan and expiry columns, plan filtering, transactional membership assignment and paginated membership history. Free is assigned during registration and to admin-created members; missing or expired memberships resolve to Free. Discover & plans includes scheduled percent and fixed INR discounts. Selecting Premium or Pro in the mobile app activates it immediately without payment in this initial phase; no payment is claimed or recorded.

## Styling and sessions

Tailwind is compiled locally by Angular from `src/styles.css` with `tailwind.config.cjs`. The admin refreshes expired or nearly expired access tokens using the backend’s HTTP-only refresh cookie and shares one refresh across concurrent API requests. If the refresh cookie is absent or invalid, the admin returns to sign-in. Hosted admin deployments also need a same-site API origin or proxy for cookie-based refresh.

## Authentication, allowances and identity

Configure daily swipe and interest limits in Discover & plans (-1 unlimited); the mobile app reflects effective allowances and plan access. Plan selection is enabled for testing without payment.

### Deployment and plan-limit testing

Use the deployed API URL ending in `/api` in `admin/.env`. Build the admin with `npm ci` and `npm run build` after the backend migration and redeployment. See the [backend deployment checklist](../backend/README.md#deployment-and-api-acceptance).

In **Discover & plans**, edit Free, Premium and Pro to match your approved quota policy. `-1` means unlimited; `0` disables a quota. A positive value is the maximum number per UTC day. Keep Free published and priced at ₹0. Use **User Management** to find the effective plan, review expiration, and assign a published plan. The app refreshes its effective allowance when Discover is focused. A server rejection opens the membership catalogue.

The member's government identity status comes from Cashfree in the mobile Trust Profile. The admin review flag is a separate manual review. Secure ID credentials and the outbound IP whitelist are managed on the backend/Cashfree account.
