# Finder admin

The admin imported in commit `1abdba6` is an Angular application. Its entry points are `npm run dev` (Angular dev server) and `npm run build` (production build), run from `admin/`.

## Integration status

The imported lockfile pins TypeScript 5.8.3. Angular compiler 21.0.8 declares TypeScript 5.9.x as its supported range. Align these versions before treating the Angular build as release-ready.

The [API resolver](src/app/services/resolver.service.ts) currently calls the legacy endpoints, including `/auth/admin/login` and `/admin/users`. The backend in this repository mounts the normalized API under `/api` and authenticates via `POST /api/auth/login`. Review endpoint and response contracts before pointing the imported dashboard at this backend. The [admin implementation plan](../implementation_plan_admin.md) describes the normalized integration target.

## Chat release handoff

Deploy the backend and mobile chat changes using the [backend guide](../backend/README.md#redeploy-and-verify-chat). Two already-matched member accounts can run [Postman folder 10](../backend/test/README.md#verify-live-chat-after-deployment) independently of the Angular dashboard.
