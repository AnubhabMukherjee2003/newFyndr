# Finder Backend

Express, TypeScript, Prisma, and PostgreSQL backend for the Finder dynamic-role matching platform.

## What changed

The backend has been migrated from role/module JSON fields to a normalized relational model.

The legacy fields `RoleSchema.assignedRoles`, `RoleSchema.requireModules`, `RoleSchema.provideModules`, and `User.moduleData` are no longer part of the Prisma schema or backend services.

Implemented changes:

- Added reusable `Module` catalogue records.
- Replaced role eligibility JSON with `RoleAssignment` relations.
- Replaced role module JSON arrays with `RoleModule` rows in `REQUIRE` or `PROVIDE` direction.
- Added normalized `UserModuleAnswer` records.
- Added module contract validation for input type, value type, options, and matching strategy.
- Added transactional REQUIRE/PROVIDE requirement creation.
- Added normalized onboarding and answer APIs.
- Refactored feed matching to use role assignments and canonical module identities.
- Added cursor/limit feed parameters and allow-listed public candidate profiles.
- Added repeatable development seed.
- Added an initial normalized Prisma migration.

## Database architecture

### Core models

- `User`: authentication identity, platform role, Finder persona, ordinary profile data, module answers, and interactions.
- `RoleSchema`: Finder persona such as Founder or Employee.
- `RoleAssignment`: source role to eligible target role many-to-many relation.
- `Module`: reusable canonical module definition and answer contract.
- `RoleModule`: role/module configuration with `REQUIRE` or `PROVIDE` direction.
- `UserModuleAnswer`: one current JSON answer for a user and role-module row.
- `Interaction`: directed LIKE, PASS, or MATCH interaction.

### Important cardinality

- A role can assign one or more eligible target roles through `RoleAssignment`.
- A source role can have separate REQUIRE rows for the same module across target roles.
- Multiple source roles reuse one target-role PROVIDE row for the same module.
- `providerKey` is `targetRoleId:moduleId` for PROVIDE rows.
- A user's answer attaches to a specific `RoleModule`, not only to a module ID.
- REQUIRE and PROVIDE answer direction is validated against the user's selected role.

### Enums

- User role: `USER`, `ADMIN`
- Module direction: `REQUIRE`, `PROVIDE`
- Input type: `TEXT`, `TEXTAREA`, `SINGLE_SELECT`, `MULTI_SELECT`, `NUMBER`, `RANGE`, `BOOLEAN`
- Value type: `STRING`, `STRING_ARRAY`, `NUMBER`, `BOOLEAN`, `NUMBER_RANGE`
- Match strategy: `NONE`, `EXACT_MATCH`, `SET_OVERLAP`, `BOOLEAN_EQUAL`, `NUMERIC_MIN`, `RANGE_OVERLAP`
- Interaction: `LIKE`, `PASS`, `MATCH`

## API architecture

All routes are mounted below `/api`.

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`

Protected routes require `Authorization: Bearer <access-token>`.

### Users

- `GET /api/users/me`
- `PATCH /api/users/me`
- `POST /api/users/me/role`
- `POST /api/users/me/modules` — legacy compatibility batch answer endpoint
- `DELETE /api/users/me/modules/:id` — legacy compatibility answer removal
- `PUT /api/users/me/module-answers` — normalized batch create/update
- `DELETE /api/users/me/module-answers/:roleModuleId`
- `GET /api/users/:id/public-profile` — allow-listed profile DTO

### Roles

- `GET /api/roles`
- `GET /api/roles/:id/onboarding-schema`
- `POST /api/admin/roles`
- `GET /api/admin/roles`
- `GET /api/admin/roles/:id`
- `PATCH /api/admin/roles/:id`
- `DELETE /api/admin/roles/:id`
- `PUT /api/admin/roles/:id/assigned-roles`
- `POST /api/admin/roles/:id/requirements`
- `PATCH /api/admin/role-modules/:roleModuleId`
- `DELETE /api/admin/role-modules/:roleModuleId`
- `GET /api/admin/roles/:id/propagation-preview`

Role mutations require `ADMIN`.

### Modules

- `GET /api/modules`
- `POST /api/admin/modules`
- `GET /api/admin/modules`
- `GET /api/admin/modules/:id`
- `PATCH /api/admin/modules/:id`
- `DELETE /api/admin/modules/:id`

Module mutations require `ADMIN`.

Module create/update validation rejects incompatible input/value types, invalid select options, and match strategies unsupported by a value type.

### Feed

- `GET /api/feed?cursor=<id>&limit=<1-100>`

The feed:

- Loads the current user's REQUIRE rows and answers.
- Loads eligible candidates through `RoleAssignment` links.
- Excludes the current user and already-interacted users.
- Matches REQUIRE answers against candidate PROVIDE answers for the same module.
- Returns weighted score, answer coverage, and `SCORED` or `BASE` tier.
- Sorts scored candidates before base candidates, then by score and candidate ID.
- Returns only allow-listed candidate fields, never email or private module answers.

### Interactions

- `POST /api/interactions/like/:targetId`
- `POST /api/interactions/pass/:targetId`
- `GET /api/interactions/matches`

## Matching behaviour

- `EXACT_MATCH`: case-insensitive string equality or JSON exact equality.
- `SET_OVERLAP`: Jaccard similarity for string arrays.
- `BOOLEAN_EQUAL`: equality for boolean values.
- `NUMERIC_MIN`: provided value is compared to required minimum.
- `RANGE_OVERLAP`: overlap length divided by the required range length.
- `NONE`: no score contribution.

Weighted score is calculated only from comparable answered requirements. Coverage is the comparable weight divided by applicable positive-weight requirements.

## Setup

Requirements:

- Node.js 20+
- PostgreSQL

Install dependencies:

```bash
npm install
```

Create `backend/.env`:

```env
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."
JWT_ACCESS_SECRET="replace-with-a-long-random-secret"
JWT_REFRESH_SECRET="replace-with-a-long-random-secret"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"
PORT=4000
CORS_ORIGIN="http://localhost:5173,http://localhost:5174"
SEED_ADMIN_USERNAME="test-admin@finder.local"
SEED_ADMIN_PASSWORD="replace-with-a-strong-admin-password"
```

Generate Prisma Client and build:

```bash
npm run generate
npm run build
```

Apply migration metadata:

```bash
npm run deploy:migration
```

For a disposable database during development, reset and recreate the schema from `prisma/schema.prisma`, but only after confirming `DATABASE_URL` points to dev:

```bash
npx prisma db push --force-reset
```

Start development mode:

```bash
npm run dev
```

## Admin bootstrap

On every server start, `scripts/seed-admin.ts` checks for `SEED_ADMIN_USERNAME` and creates or updates the corresponding account as `ADMIN` when needed.

Configure both values before deployment:

```env
SEED_ADMIN_USERNAME="test-admin@finder.local"
SEED_ADMIN_PASSWORD="replace-with-a-strong-admin-password"
```

If both variables are absent, startup continues without bootstrapping an admin. If only one is configured, startup fails so credentials cannot be partially initialized.

Optional manual bootstrap:

```bash
npm run seed:admin
```

## Verification completed

- Prisma Client generation succeeds.
- TypeScript backend build succeeds.
- Dev database schema was recreated from the normalized Prisma schema.
- Dev seed completes successfully.
- Authentication, onboarding, public profile, answer submission, and feed smoke tests pass.
- Public profile responses omit email and private module/answer fields.

## Remaining production work

- Add dedicated integration tests for all module matchers and API authorization cases.
- Add test coverage for concurrent requirement creation and reciprocal likes.
- Add block/report behavior if required by the product.
- Add cursor stability and filtering tests for larger feeds.
- Replace or supplement the legacy module answer endpoints with the normalized endpoints in clients.
- Review and document migration history before applying schema changes outside dev.
