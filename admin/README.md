# Finder admin

The admin imported in commit `1abdba6` is an Angular application. Its entry points are `npm run dev` (Angular dev server) and `npm run build` (production build), run from `admin/`.

## Integration status

The admin uses `API_URL` from `admin/.env`. Sign in with a backend administrator account.

- **Dashboard** shows dated member registrations by role, directed interests and unique mutual matches. Revenue reporting awaits billing.
- **User Management** searches real members, creates accounts, updates their active or manual review status, and permanently deletes a selected member after confirmation. Manual review is separate from government ID verification.
- **Discover & plans** sets the minimum experience in years and manages membership plan names, INR prices, intervals, benefits, ordering and publication. The app shows published plans on opening its membership page.

## Chat release handoff

Deploy the backend and mobile chat changes using the [backend guide](../backend/README.md#redeploy-and-verify-chat). Two already-matched member accounts can run [Postman folder 10](../backend/test/README.md#verify-live-chat-after-deployment) independently of the Angular dashboard.

## Membership and discounts

User Management includes active plan and expiry columns, plan filtering and a membership editor/history. Free is assigned automatically to every member and is the fallback on expiry. Discover & plans includes scheduled percent and fixed INR discounts.

## Styling and sessions

Tailwind is compiled locally by Angular from `src/styles.css` with `tailwind.config.cjs`. The admin refreshes expired or nearly expired access tokens using the backend’s HTTP-only refresh cookie and shares one refresh across concurrent API requests. If the refresh cookie is absent or invalid, the admin returns to sign-in. Hosted admin deployments also need a same-site API origin or proxy for cookie-based refresh.
