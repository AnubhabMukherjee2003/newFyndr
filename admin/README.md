# Finder admin

The dashboard configures the roles and questions used by mobile onboarding and Discover. Sign in with an account whose platform role is `ADMIN`.

## Run locally

From `admin/`, run `npm ci` and `npm run dev`. Vite forwards browser requests under `/api` to `http://localhost:4000/api` by default. To test another server, set `VITE_API_BASE` in `.env.local` to its full API base including `/api`, then restart Vite. For a production build, set the target before running `npm run build`. The admin uses a bearer access token and the refresh cookie.

## Configure two members for Discover

1. Under **Role Schemas**, create two active roles and define the profile fields each member should complete.
2. In each role’s **Matching settings**, assign the other as a discoverable target.
3. In **Module catalogue**, create a comparable module, for example an investment stage with single-select options. Add a weighted requirement for the target in matching settings. Check the generated questions in **Propagation Hints**.
4. Onboard a test member into each role. Matching answers give Discover data for a score. The reciprocal Like test uses their member access tokens.

The [admin plan](../implementation_plan_admin.md) records implemented screens and pending release checks. The [Postman instructions](../backend/test/README.md#two-member-postman-test) cover Like, match and chat.
