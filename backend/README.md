# Fynder Backend — Technical Overview & Developer Guide

**Stack:** Node.js · Express · TypeScript · Prisma · PostgreSQL  
**Purpose:** Dynamic role-based discovery and matching platform  
**API Base Path:** `/api`

---

## Cashfree identity and email authentication

The backend supports Cashfree DigiLocker identity verification and email OTP verification during signup and optional OTP sign-in. Configure the backend-only variables in `.env.example`; never expose Cashfree or Resend credentials to the mobile app. Signup mail uses Resend, and the sender `onboarding@resend.dev` is for limited testing only.

Identity endpoints (authenticated): `POST /api/identity-verification/start`, `POST /api/identity-verification/status` to refresh from Cashfree, and `GET /api/identity-verification/status` for the stored state. The application requests only Aadhaar consent; it does not retrieve the document.

Signup email endpoints: `POST /api/auth/register` sends the initial code and returns HTTP 202 without an access token; `POST /api/auth/verify-email-otp` accepts `{ "email": "...", "otp": "123456" }` and returns the access token after successful verification; `POST /api/auth/resend-email-otp` accepts `{ "email": "..." }` and returns a generic response. Existing database users default to email verified in the migration so they do not need to repeat signup verification.

See [Deployment and API acceptance](#deployment-and-api-acceptance) for the migration, provider configuration and verification sequence.

---

# 1. Dynamic Role Matching Plan

## 1.1 What is Finder?

Finder is a dynamic role-based matching platform.

The platform allows users to create profiles based on a selected role, provide information about themselves, define what they are looking for, and discover other users whose profiles match their requirements.

Unlike a traditional application where roles and their fields are hardcoded, Finder uses a **dynamic role and module system**.

Examples of roles might include Founder, Employee, Investor, or other personas. These are examples of data configured by an administrator, not fixed backend entities.

The backend must support new roles and their requirements without requiring changes to the database schema or application code for every new role.

## 1.2 The three main concepts

The matching system is built around three concepts:

### A. Role Schema

A Role Schema represents a type of user or persona on the platform.

Examples:
- Founder
- Employee
- Investor

A role schema defines how a user participates in the matching system.

Roles are created and managed dynamically by administrators.

### B. Module

A Module is a reusable definition of a piece of information.

Examples:
- Skills
- Industry
- Experience
- Location
- Funding range

A module defines:
- Its unique key and display name.
- The question presented to the user.
- The expected input type.
- The expected value type.
- Available options, where applicable.
- The matching strategy used when comparing answers.

A module is reusable across multiple role schemas.

For example, the same Skills module can be used by different roles without creating separate copies of its underlying definition.

### C. Role Module

A Role Module connects a Role Schema to a Module.

It defines how that module is used by a particular role.

There are two directions:

- `REQUIRE`: Information a role expects from an eligible target role.
- `PROVIDE`: Information a role supplies about itself.

For example, one role may require information about skills from another role, while that target role provides its skills through a corresponding PROVIDE configuration.

The question and configuration belong to the Role Module relationship, not exclusively to the reusable Module definition.

## 1.3 Dynamic matching example

Consider two dynamically configured roles:

- Role A
- Role B

Role A is configured to discover Role B.

The administrator configures:
- A Role Assignment connecting Role A to Role B.
- A REQUIRE Role Module for Role A, referencing a module such as Skills and targeting Role B.
- A PROVIDE Role Module for Role B, referencing the same canonical Skills module.

The users then interact with the platform:

1. A user registers and selects Role A.
2. The user answers the onboarding questions associated with Role A.
3. Their answers are stored against the relevant REQUIRE Role Module records.
4. Another user registers and selects Role B.
5. That user answers the questions associated with Role B's PROVIDE Role Modules.
6. When the Role A user requests the feed, the backend finds eligible Role B users.
7. The backend compares the answers for corresponding canonical modules.
8. Matching candidates receive a score and coverage value.
9. The feed returns eligible candidates in the appropriate order.

The backend does not need to know what Role A or Role B represents. It operates on role IDs, module IDs, Role Module records, answers, and matching strategies.

## 1.4 Important matching rules

- A role can be connected to multiple eligible target roles.
- A source role can have separate REQUIRE configurations for the same module across different target roles.
- Multiple source roles can reuse one target-role PROVIDE configuration for the same module.
- REQUIRE and PROVIDE configurations are separate Role Module records.
- A user's answer belongs to a specific Role Module, not just to a Module.
- Answers must be compatible with the direction and the user's selected role.
- Matching compares answers for the same canonical Module.
- Only comparable, answered requirements contribute to the weighted score.

This design makes role creation and matching data-driven rather than hardcoded.

---

# 2. Backend Architecture

## 2.1 Technology stack

| Component | Technology | Responsibility |
|---|---|---|
| Runtime | Node.js 20+ | Backend runtime |
| Language | TypeScript | Application implementation |
| HTTP framework | Express | Routing and middleware |
| ORM | Prisma | Database access and schema management |
| Database | PostgreSQL | Persistent relational data |
| Authentication | JWT | Access and refresh token authentication |

## 2.2 Database structure

The backend uses a normalized relational database model.

The earlier implementation relied on JSON fields for role assignments, module requirements, module provisions, and user module data. Those fields have been removed from the current Prisma schema and replaced with relational records.

### Core database models

#### 1. User

Represents an account on the platform.

Responsibilities:
- Stores authentication identity.
- Stores platform authorization role.
- Stores the user's selected Finder role/persona.
- Stores ordinary profile information.
- Connects users to their module answers and interactions.

Important distinction:

- `User.role` represents platform access: `USER` or `ADMIN`.
- The user's selected Finder persona is represented through the role-schema relationship.

#### 2. RoleSchema

Represents a dynamically configured Finder role.

Responsibilities:
- Defines a role/persona.
- Connects to eligible target roles.
- Connects to REQUIRE and PROVIDE Role Module configurations.
- Provides the structure used to generate onboarding questions.

Role schemas are administrator-managed data, not hardcoded TypeScript enums.

#### 3. RoleAssignment

Represents the relationship between a source role and an eligible target role.

It implements the many-to-many role eligibility relationship.

Example:

`Source Role → Target Role`

This relationship determines which role types can appear as candidates in the source role's feed.

It replaces the previous `RoleSchema.assignedRoles` JSON field.

#### 4. Module

Represents a reusable canonical module definition.

Responsibilities:
- Stores the module key and name.
- Defines the question and input contract.
- Defines the expected answer value type.
- Stores options for select-based inputs.
- Defines the matching strategy.

A Module is reusable across different role schemas.

#### 5. RoleModule

Connects a Role Schema to a Module and defines how that module is used.

It contains:
- The associated role.
- The associated canonical module.
- Direction: `REQUIRE` or `PROVIDE`.
- Role-specific question/configuration.
- Matching-related configuration and relationships.

Important cardinality rules:

- A source role can have separate REQUIRE rows for the same module across different target roles.
- Multiple source roles can reuse one target-role PROVIDE row for the same module.
- The `providerKey` for PROVIDE rows follows the format `targetRoleId:moduleId`.

RoleModule replaces the previous role-level JSON module arrays.

#### 6. UserModuleAnswer

Stores a user's current answer for a specific Role Module.

Responsibilities:
- Associates an answer with a user.
- Associates the answer with a specific Role Module.
- Stores the answer as JSON.

An answer is attached to a Role Module rather than only to a Module.

This is important because the same canonical module can be configured differently across roles and directions.

The backend validates that the answer belongs to a compatible role and direction.

#### 7. Interaction

Stores directed interactions between users.

Supported interaction types:
- `LIKE`
- `PASS`
- `MATCH`

Interactions are used to prevent already-interacted users from repeatedly appearing in the feed and to support match-related functionality.

### Database relationship overview

```text
User
 ├── selected Finder Role
 ├── UserModuleAnswer
 │    └── RoleModule
 │         ├── RoleSchema
 │         └── Module
 │
 └── Interaction
      ├── source User
      └── target User


RoleSchema
 ├── RoleAssignment
 │    ├── source Role
 │    └── target Role
 │
 └── RoleModule
      ├── Module
      └── direction
           ├── REQUIRE
           └── PROVIDE
```

The diagram is conceptual. The actual Prisma schema defines the concrete relation names, foreign keys, uniqueness constraints, and deletion behaviour.

### Enums

**Platform user role**

- `USER`
- `ADMIN`

**Role Module direction**

- `REQUIRE`
- `PROVIDE`

**Module input type**

- `TEXT`
- `TEXTAREA`
- `SINGLE_SELECT`
- `MULTI_SELECT`
- `NUMBER`
- `RANGE`
- `BOOLEAN`

**Module value type**

- `STRING`
- `STRING_ARRAY`
- `NUMBER`
- `BOOLEAN`
- `NUMBER_RANGE`

**Matching strategy**

- `NONE`
- `EXACT_MATCH`
- `SET_OVERLAP`
- `BOOLEAN_EQUAL`
- `NUMERIC_MIN`
- `RANGE_OVERLAP`

**Interaction type**

- `LIKE`
- `PASS`
- `MATCH`

## 2.3 Backend architecture and request flow

The backend follows a layered Express application structure.

The general request flow is:

```text
Client
  |
  v
Express Application
  |
  v
API Routes
  |
  v
Authentication / Authorization Middleware
  |
  v
Controllers
  |
  v
Services
  |
  v
Prisma Client
  |
  v
PostgreSQL
```

### Routes

Routes define the HTTP endpoints and connect them to the appropriate controller functions.

They organize APIs by feature, such as authentication, users, roles, modules, feed, and interactions.

### Middleware

Middleware handles shared request processing.

Important responsibilities include:
- Authentication using JWT access tokens.
- Protecting routes that require a logged-in user.
- Restricting administrator operations to users with platform role `ADMIN`.
- Request validation and other shared processing where implemented.

### Controllers

Controllers handle the HTTP layer.

They:
- Read request parameters, query strings, and bodies.
- Obtain the authenticated user context.
- Call the relevant service.
- Return the appropriate HTTP response.

Business logic should remain in services rather than being duplicated across route handlers.

### Services

Services contain the backend business logic.

Examples:
- Authentication and account operations.
- Dynamic role creation and updates.
- Module contract validation.
- REQUIRE/PROVIDE configuration management.
- Onboarding schema generation.
- User answer validation and persistence.
- Feed candidate selection and matching.
- Interaction processing.

### Prisma

Prisma provides the application-to-database interface.

Services use Prisma to:
- Read and write normalized records.
- Resolve relational data.
- Enforce application-level relationship rules.
- Execute database transactions.

Operations that create related REQUIRE/PROVIDE configurations use transactional handling so the related changes are committed together.

### Database migrations and seed

Prisma migrations track database schema changes.

The development seed provides repeatable development data.

The admin bootstrap script checks configured environment variables and creates or updates the configured administrator account during server startup.

---

# 3. Features and APIs

All API routes are mounted below:

`/api`

Protected endpoints require:

`Authorization: Bearer <access-token>`

Administrator-only endpoints require an authenticated account with platform role `ADMIN`.

The endpoint descriptions below explain the documented API behaviour. Exact request and response contracts should be checked in the corresponding route, controller, service, and validation implementation.

## 3.1 Authentication

Authentication handles account registration, login, and session refresh.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create an unverified member on Free and send a signup code (202). |
| POST | `/api/auth/resend-email-otp` | Request another signup code (202). |
| POST | `/api/auth/verify-email-otp` | Verify the signup code and begin the session (200). |
| POST | `/api/auth/request-login-otp` | Request a sign-in code for a verified active member (202). |
| POST | `/api/auth/verify-login-otp` | Authenticate the same account by email code (200). |
| POST | `/api/auth/login` | Authenticate a user and issue authentication tokens. |
| POST | `/api/auth/refresh` | Refresh the authentication session using the refresh mechanism. |

**Behind the scenes:**

- Registration creates the user, a Free grant and an email-verification challenge before issuing a session. Password login requires a verified email.
- Login validates the supplied credentials and issues JWT authentication tokens.
- Protected API requests use the access token.
- Refresh allows the client to obtain a renewed access session through the configured refresh mechanism.

## 3.2 Users and profiles

User APIs manage the authenticated user's profile, role selection, and answers.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/users/me` | Get the current authenticated user's profile. |
| PATCH | `/api/users/me` | Update ordinary profile information. |
| POST, DELETE | `/api/users/me/profile-photo` | Set a profile photo using `profilePhotoUrl`, or clear it. |
| POST | `/api/users/me/role` | Assign or change the current member’s role; a genuine change resets unmatched interactions and role-specific data. |
| POST | `/api/users/me/modules` | Legacy compatibility batch answer endpoint. |
| DELETE | `/api/users/me/modules/:id` | Legacy compatibility answer removal endpoint. |
| PUT | `/api/users/me/module-answers` | Create or update normalized module answers in a batch. |
| DELETE | `/api/users/me/module-answers/:roleModuleId` | Delete the answer associated with a Role Module. |
| GET | `/api/users/:id/public-profile` | Return an allow-listed public profile for another user. |

**Behind the scenes:**

- The current-user endpoints derive the user identity from the authenticated request rather than trusting a client-supplied user ID.
- Role assignment associates the user with a selected Role Schema. Reassigning the same active role is idempotent. A change removes previous role answers, profile fields and unmatched swipes as described in [role-change semantics](#role-change-semantics).
- The onboarding and answer APIs work with Role Module records.
- Normalized answers are validated against the user's selected role and the applicable REQUIRE/PROVIDE direction.
- Public profile responses use an allow-listed DTO so private fields such as email and module answers are not exposed.

**Important:** The `/modules` user endpoints are legacy compatibility APIs. The normalized answer APIs are the preferred implementation for new client integrations.

## 3.3 Public role APIs

These endpoints expose role information needed by clients.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/roles` | List available role schemas. |
| GET | `/api/roles/:id/onboarding-schema` | Retrieve the onboarding schema for a selected role. |

**Behind the scenes:**

- The role list provides dynamically configured roles.
- The onboarding-schema endpoint resolves the selected role's configured Role Modules.
- The response provides the information needed by the client to render role-specific onboarding questions.
- The onboarding structure is generated from database configuration rather than a hardcoded list of personas.

## 3.4 Administrator role-schema management

These APIs allow administrators to create and manage dynamic roles and their relationships.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/admin/roles` | Create a Role Schema. |
| GET | `/api/admin/roles` | List Role Schemas. |
| GET | `/api/admin/roles/:id` | Retrieve a Role Schema by ID. |
| PATCH | `/api/admin/roles/:id` | Update a Role Schema. |
| DELETE | `/api/admin/roles/:id` | Delete a Role Schema. |
| PUT | `/api/admin/roles/:id/assigned-roles` | Configure eligible target roles. |
| POST | `/api/admin/roles/:id/requirements` | Create REQUIRE/PROVIDE requirement configuration. |
| PATCH | `/api/admin/roles/role-modules/:roleModuleId` | Update a Role Module configuration. |
| DELETE | `/api/admin/roles/role-modules/:roleModuleId` | Delete a Role Module configuration. |
| GET | `/api/admin/roles/:id/propagation-preview` | Preview the effects of role-configuration propagation. |

**Behind the scenes:**

- Role creation stores a new Role Schema.
- Role updates modify the corresponding role record.
- Assigned-role updates maintain the normalized RoleAssignment relationships.
- Requirement creation configures the appropriate Role Module relationships.
- REQUIRE and PROVIDE rows are created using transactional logic.
- Role Module updates and deletions operate on individual relational records.
- The propagation-preview endpoint provides a preview of configuration propagation without assuming that the caller should directly modify related records.

All role mutations require `ADMIN`.

## 3.5 Module management

Modules are reusable definitions used by role schemas.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/modules` | List public/active modules. |
| POST | `/api/admin/modules` | Create a Module. |
| GET | `/api/admin/modules` | List modules through the admin API. |
| GET | `/api/admin/modules/:id` | Retrieve a Module by ID. |
| PATCH | `/api/admin/modules/:id` | Update a Module. |
| DELETE | `/api/admin/modules/:id` | Deactivate a Module. |

**Behind the scenes:**

- Module creation stores a reusable canonical definition.
- Module updates modify the module's metadata and answer contract.
- Module listing provides the catalogue used by role configuration and client interfaces.
- The backend validates module contracts before accepting create/update operations.

Validation checks include:
- Compatibility between input type and value type.
- Valid options for select-based inputs.
- Whether the selected matching strategy supports the configured value type.

Module mutations require `ADMIN`.

## 3.6 Feed and dynamic matching

The feed is the core discovery feature.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/feed?limit=20&experienceBands=1-2,10-plus` | Optional cursor, limit (1–100), minExperience (inclusive), and comma-separated experienceBands: under-1, 1-2, 3-5, 6-9, 10-plus. Selected bands are combined before ranking and pagination. Repeat the same filters with each cursor. |

**Behind the scenes:**

1. The backend identifies the authenticated user and their selected role.
2. It loads that role's REQUIRE Role Modules and the user's corresponding answers.
3. It loads eligible target roles through RoleAssignment relationships.
4. It finds candidate users belonging to those eligible roles.
5. It excludes the current user.
6. It excludes users who have already interacted with the current user in the relevant feed logic.
7. It compares the current user's REQUIRE answers with candidate users' PROVIDE answers.
8. It matches answers using the same canonical Module identity.
9. It calculates weighted scores and answer coverage.
10. It sorts and returns candidates with cursor/limit pagination.

The response includes:
- Candidate profile information.
- Weighted matching score.
- Answer coverage.
- Matching tier: `SCORED` or `BASE`.

Only allow-listed public candidate fields are returned. Private information such as email and private module answers must not be exposed.

## 3.7 Interactions

Interactions record actions between users.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/interactions/like/:targetId` | Like another user. |
| POST | `/api/interactions/pass/:targetId` | Pass on another user. |
| POST | `/api/interactions/super-like/:targetId` | Send an incoming Like marked as a Super Like. |
| POST | `/api/interactions/rewind` | Undo the latest eligible one-way swipe. A mutual match returns 409. |
| GET | `/api/interactions/matches` | Retrieve matches with the viewer’s current questionnaire score, coverage and match tier. |

**Behind the scenes:**

- The authenticated user is the source of the interaction.
- The target user is identified by the route parameter.
- The interaction is stored as a directed relationship.
- Interaction records are used by feed logic to exclude previously interacted users.
- LIKE and reciprocal interaction handling support the match functionality.

---

## 3.8 Community and media

`GET /api/health` advertises `features.community: true` in this implementation. A reciprocal Like returns `matched: true`. In the match list, `receiver.id` is the peer user ID for chat. The interaction row also has its own ID.

| Method | Endpoint under `/api` | Contract |
|---|---|---|
| GET | `/community/likes` | Incoming likes, sender, Super Like indicator and count |
| GET | `/community/conversations` | Active mutual matches, last message and unread count |
| GET, POST | `/community/conversations/:peer/messages` | Read history, or send `body` and `clientKey`. Reuse the same key, peer and body to retry a send. |
| POST | `/community/conversations/:peer/read` | Mark received messages read with an `ids` array |
| GET, POST | `/community/notices` (GET), `/community/notices/read` (POST) | List the member’s inbox or mark notice IDs read |
| POST | `/community/me/deactivate` | Deactivate the signed-in member and clear the refresh cookie |
| GET | `/media/profile/:id` | Trust fields and signed asset paths for an active member. Use `me` for yourself. |
| PATCH | `/media/me` | Send both `linkedinUrl` and `commitment`. Either field accepts null. |
| PUT, DELETE | `/media/me/:slot` | Replace a file with multipart field `file`, or remove it. Intro MP4/MOV up to 16 MiB, PDF slots up to 8 MiB. The API also accepts the legacy pitch slot. |
| GET | `/media/asset/:id?ticket=…` | Download with the returned 10-minute ticket. Byte ranges are supported. |
| GET | `/media/photo/:id/:version/:expires/:signature` | Download the signed photo path returned in Discover for a stored JPEG, PNG or WebP. |

Messages and notices return up to 50 items with a `next` cursor for the optional `before` parameter. GET /api/community/notices also returns unreadCount for all unread notices belonging to the authenticated member, regardless of the page. Read requests accept 1–100 IDs. Plan-based quotas supersede the legacy optional `DAILY_SWIPE_LIMIT` setting.

## Membership plans and entitlements

`MembershipPlan` is the source of truth for price, publication and structured entitlements. `swipeLimit` and `interestLimit` use `-1` for unlimited, `0` for disabled and positive daily limits. `canSeeWhoLiked`, `adsVisible` and `canRewindSwipe` are booleans. Legacy `features` remain available for old clients but are not used to enforce entitlements. Plan prices remain in paise.

Every newly registered USER receives a Free `MembershipGrant` in the same transaction as account creation. Admin-created members also receive Free. Free grants have no expiry; existing users without a live grant resolve to Free, and the new migration backfills grants without replacing open memberships or deleting history. A paid grant that expires or ends resolves to Free.

| Method | Endpoint | Access and behaviour |
|---|---|---|
| GET | `/api/catalog/plans` | Published plans only, ordered by position; includes structured entitlements and the applicable active discount. |
| GET | `/api/catalog/membership?page=1` | Authenticated current effective plan, current grant, paginated grant history and `nextPage`. |
| GET | `/api/catalog/entitlements` | Authenticated effective plan ID/name, remaining swipes and interests, rewind/likes access, UTC reset timestamp. Unlimited is JSON null. |
| POST | `/api/catalog/membership/select` | Authenticated `{ "planId": "premium" }`; validates a published plan and changes the signed-in user's grant transactionally. |
| GET, POST, PUT | `/api/admin/catalog/plans` and `/api/admin/catalog/plans/:id` | ADMIN only; list/create/update plans and entitlements. Free is protected at ₹0 and published. |
| GET, PUT | `/api/admin/operations/members/:id/membership` | ADMIN only; inspect history or assign a plan and optional expiry. |

Priced self-service plan selections return HTTP 402 PAYMENT_REQUIRED. A server-calculated no-charge plan (including a valid zero-price discount) can be selected directly. A captured Razorpay payment activates a priced plan through the payment service. Admin assignments remain separate. Month and year selections expire one calendar month or year after activation; one-time and Free plans do not expire unless an administrator supplies a date.

Daily swipe and outgoing-interest limits are enforced in the interaction transaction using a UTC day boundary. Like, Pass and Super Like consume swipe quota; Like and Super Like also consume interest quota. An idempotent retry does not consume quota again. `SwipeEvent.isInterest` preserves the outgoing-interest count when reciprocal likes become matches. User-row locks serialize requests for the same member. Rewind checks `canRewindSwipe` and retains mutual-match protection. Exhausted quotas return 429 with `SWIPE_LIMIT` or `INTEREST_LIMIT`; restricted rewind and incoming likes return 403 with `REWIND_NOT_INCLUDED` or `LIKES_NOT_INCLUDED`. Incoming-like notifications hide the actor when the plan restricts incoming likes.

The backend registers `GET /api/admin/roles/hints`, but its handler expects a missing route parameter. Use the role-specific propagation preview. Both [developer](postman/Finder_API_Simple_Developer_Collection.json) and [QA](postman/Finder_Postman_Collection_Organized.json) collections include the registered routes. See the [two-member test](test/README.md#two-member-postman-test).

## Live chat delivery

The mobile chat list and open thread connect to Socket.IO at `/api/chat/socket.io` using the member’s access token in the handshake. HTTP handles message creation, retry keys, paginated history and read receipts. After a successful write, the server sends a `chat:changed` event to each participant’s authenticated room. A focused view then reads the saved state. It also catches up on reconnect and on returning to the foreground. If the socket is unavailable, the app checks for updates every six seconds.

Deploy the updated backend and mobile build to enable live delivery. Forward WebSocket upgrades for `/api/chat/socket.io/` to the same HTTP server as the API. The included Socket.IO adapter delivers events within one Node process. Multiple backend workers need a shared Socket.IO adapter to notify clients connected to different workers. This change uses the existing community tables and requires no additional database migration.

### Redeploy and verify chat

From the updated `backend/` checkout, load the service’s existing environment and run:

```sh
npm ci
npm run build
npm run deploy:migration
```

The migration command applies outstanding repository migrations, including the community tables on an older database. Restart the existing API service with its normal production process manager using `npm start` (entry point `dist/server.js`). Use the updated lockfile and include `src/modules/community/chatSocket.ts` in the checkout. The Socket.IO handshake uses the same access-token configuration as HTTP.

At the public proxy, preserve the full `/api/chat/socket.io/` path and query string, forward the HTTP/1.1 `Upgrade` and `Connection` headers, and allow an idle timeout longer than the socket heartbeat. A successful WebSocket upgrade returns HTTP 101. Check the authenticated connection and both member events with the [Postman redeployment test](test/README.md#verify-live-chat-after-deployment). The community health flag also exists on earlier HTTP-only deployments.

# 4. Matching Logic

## 4.1 How answers are compared

The backend compares a source user's REQUIRE answer against a candidate user's PROVIDE answer.

The comparison uses:
- The canonical Module identity.
- The relevant Role Module configuration.
- The configured matching strategy.
- The source and candidate answer values.

The matching strategy determines how two values are compared.

## 4.2 Supported matching strategies

| Strategy | Behaviour |
|---|---|
| `NONE` | Does not contribute to the matching score. |
| `EXACT_MATCH` | Case-insensitive string equality or JSON exact equality. |
| `SET_OVERLAP` | Calculates Jaccard similarity for string arrays. |
| `BOOLEAN_EQUAL` | Compares boolean values for equality. |
| `NUMERIC_MIN` | Compares the provided numeric value against the required minimum. |
| `RANGE_OVERLAP` | Calculates overlap length divided by the required range length. |

## 4.3 Weighted score

The feed calculates a weighted score using comparable answered requirements.

Only requirements with comparable answers contribute to the score.

A simplified conceptual representation is:

`Weighted Score = Sum of (Requirement Weight × Match Score) / Sum of Comparable Requirement Weights`

The exact implementation in the matching service is authoritative for normalization, edge cases, and response formatting.

## 4.4 Answer coverage

Coverage represents how much of the applicable requirement weight has comparable answers.

Conceptually:

`Coverage = Comparable Requirement Weight / Applicable Positive Requirement Weight`

This helps distinguish a candidate with a strong score across a small number of answered requirements from one with a similarly strong score across more of the applicable requirements.

## 4.5 Feed tiers and ordering

The feed supports two tiers:

- `SCORED`: Candidates with comparable answered requirements that contribute to matching.
- `BASE`: Candidates without a comparable scored result.

The feed sorts:
1. Scored candidates before base candidates.
2. Higher scores before lower scores.
3. Candidate IDs as a deterministic tie-breaker.

The API also supports cursor and limit parameters.

---

# 5. Environment Setup

## 5.1 Requirements

- Node.js 20+
- PostgreSQL
- npm

## 5.2 Install dependencies

```bash
npm install
```

## 5.3 Environment variables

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

Use real environment-specific values. Do not commit secrets or production credentials to source control.

## 5.4 Generate Prisma Client and build

```bash
npm run generate
npm run build
```

## 5.5 Apply migrations

```bash
npm run deploy:migration
```

This applies the migration history configured by the project.

For a disposable development database, the schema can instead be recreated from `prisma/schema.prisma`:

```bash
npx prisma db push --force-reset
```

**Warning:** `--force-reset` destroys existing database data. Confirm that `DATABASE_URL` points to the intended disposable development database before running it. Do not use this command against production or a shared database.

## 5.6 Start development server

```bash
npm run dev
```

---

# 6. Admin Bootstrap and Development Seed

## 6.1 Admin bootstrap

The backend includes `scripts/seed-admin.ts`.

On server startup, it checks the configured administrator environment variables and creates or updates the corresponding account as `ADMIN` when needed.

Required configuration:

```env
SEED_ADMIN_USERNAME="test-admin@finder.local"
SEED_ADMIN_PASSWORD="replace-with-a-strong-admin-password"
```

Behaviour:
- If both variables are configured, the admin bootstrap runs.
- If both are absent, startup continues without bootstrapping an admin.
- If only one is configured, startup fails to prevent partial credential initialization.

Manual execution:

```bash
npm run seed:admin
```

## 6.2 Development seed

The project includes a repeatable development seed.

Its purpose is to create the data needed for local development and testing.

The seed should be used against the intended development database, not an environment containing production data.

---

# 7. Database Migration Notes

The backend has moved from a JSON-oriented role/module model to a normalized relational model.

The following legacy fields are no longer part of the current Prisma schema or backend services:

- `RoleSchema.assignedRoles`
- `RoleSchema.requireModules`
- `RoleSchema.provideModules`
- `User.moduleData`

Their responsibilities are now handled by:

| Legacy responsibility | Current model |
|---|---|
| Role eligibility | `RoleAssignment` |
| Role requirements | `RoleModule` with `REQUIRE` direction |
| Role provisions | `RoleModule` with `PROVIDE` direction |
| User module answers | `UserModuleAnswer` |
| Reusable module definitions | `Module` |

The initial normalized migration is followed by the [community migration](prisma/migrations/20261216000100_community/migration.sql) for member activity, messaging, notices, swipes and stored media. Apply outstanding migrations and regenerate Prisma Client for the deployed backend.

Before applying schema changes outside development:
- Review the migration history.
- Confirm the target database.
- Back up existing data where necessary.
- Understand how existing JSON data is migrated or retained.
- Do not assume that a development schema reset is a production migration strategy.

---

# 8. Verification Status

The following checks were recorded for the normalized backend. For community changes, the [test guide](test/README.md) describes the local integration scenario and the hosted acceptance flow. Verify the deployed server and database separately.

- Prisma Client generation succeeds.
- TypeScript backend build succeeds.
- Development database schema was recreated from the normalized Prisma schema.
- Development seed completes successfully.
- Authentication smoke tests pass.
- Onboarding smoke tests pass.
- Public profile smoke tests pass.
- Normalized answer submission smoke tests pass.
- Feed smoke tests pass.
- Public profile responses omit email and private module/answer fields.

These are the documented verification results. They should not be interpreted as proof that every possible API input, authorization case, concurrency condition, or matching edge case has been tested.

---

# 9. Remaining Production Work

The following items are identified as outstanding work:

1. Add dedicated integration tests for every module matching strategy.
2. Add API authorization tests covering administrator and ordinary-user access.
3. Test concurrent REQUIRE/PROVIDE requirement creation.
4. Test reciprocal LIKE operations and match creation under concurrent requests.
5. Add cursor stability and filtering tests for larger feeds.
6. Replace or supplement legacy module-answer endpoints in clients with the normalized endpoints.
7. Review and document migration history before applying schema changes outside development.
8. Add block/report functionality if required by the product.

---

# 10. Developer and AI Coding Assistant Guidelines

This section describes the rules that should be followed when extending the backend.

## 10.1 Understand the dynamic model first

Do not assume that Finder roles such as Founder, Employee, or Investor are hardcoded backend entities.

They are examples of dynamically configured Role Schemas.

New functionality should work with arbitrary role IDs and module IDs.

## 10.2 Keep Module and RoleModule responsibilities separate

- `Module` defines the reusable canonical module and answer contract.
- `RoleModule` defines how a role uses that module.
- Role-specific questions and REQUIRE/PROVIDE configuration belong to RoleModule.
- Do not create duplicate Module catalogue records simply because different roles ask different questions about the same information.

## 10.3 Keep answers attached to RoleModule

A `UserModuleAnswer` belongs to a specific Role Module.

Do not redesign answer storage around only a Module ID. The Role Module determines the role-specific context and direction of the answer.

## 10.4 Preserve relational integrity

Use the normalized relations:
- `RoleAssignment`
- `Module`
- `RoleModule`
- `UserModuleAnswer`
- `Interaction`

Do not reintroduce the removed legacy JSON fields.

When an operation creates or updates multiple related records, use a database transaction where required to prevent partial configuration.

## 10.5 Validate module contracts

Any new module input or update logic must preserve compatibility between:
- Input type.
- Value type.
- Select options.
- Matching strategy.

Do not accept a matching strategy that cannot operate on the configured answer value type.

## 10.6 Keep feed matching generic

The feed must:
- Resolve eligible candidates through RoleAssignment.
- Compare REQUIRE and PROVIDE answers.
- Use canonical Module identity.
- Respect matching strategy and weights.
- Exclude the current user and already-interacted users.
- Return only allow-listed public profile data.
- Preserve deterministic ordering and pagination behaviour.

Do not add hardcoded persona-specific matching branches.

## 10.7 Protect authentication and private data

- Derive the current user from the authenticated request.
- Do not trust client-supplied user IDs for current-user operations.
- Restrict administrator mutations to `ADMIN`.
- Do not expose email or private module answers through public profile or feed responses.
- Keep JWT secrets and database credentials in environment variables.

## 10.8 Check the existing implementation before changing behaviour

Before implementing a new feature, inspect the relevant:
- Prisma model and relations.
- Route definition.
- Middleware.
- Controller.
- Service.
- Validation logic.
- Existing tests.

The actual code and Prisma schema are the source of truth for implementation details. This document describes the intended architecture and currently documented behaviour; if code and documentation disagree, verify the implementation and update this document accordingly.

---

# 11. Quick Backend Reference

| Area | Main responsibility |
|---|---|
| Authentication | Registration, login, JWT access and refresh |
| Users | Profile, selected role, onboarding answers |
| Role Schemas | Dynamic Finder personas |
| Role Assignments | Eligible source-to-target role relationships |
| Modules | Reusable question and answer contracts |
| Role Modules | Role-specific REQUIRE/PROVIDE configuration |
| User Module Answers | User answers attached to Role Modules |
| Feed | Candidate discovery, matching score, coverage, pagination |
| Interactions | Like, pass, mutual match, Super Like and rewind |
| Community and media | Incoming likes, conversations, notices, trust files, signed photos and member deactivation |
| Admin | Role and module configuration |
| Prisma | Relational database access and migrations |
| Seed/Admin Bootstrap | Development data and administrator initialization |

**Core design principle:** Finder is a data-driven dynamic role-matching backend. Roles define who can discover whom, Modules define reusable information contracts, Role Modules define what each role requires or provides, User Module Answers store user responses, and the feed compares those responses to discover relevant candidates.
### Chat attachments and permanent account deletion

Apply the Prisma migrations with `npm run deploy:migration`, then build and restart the API. Configure the reverse proxy to accept an 8 MiB file plus multipart overhead. Attachment bytes are stored in PostgreSQL and cascade with the message.

| Method | Path under /api | Request and result |
|---|---|---|
| POST | /community/conversations/:peer/messages | Existing text JSON or multipart with one file (PDF, JPEG, PNG up to 8 MiB), clientKey and optional body caption. A retry with the same key must match the original message. |
| GET | /community/conversations/:peer/messages/:id/attachment | Bearer-authenticated binary download for either active participant. History includes filename, MIME type and size. |
| DELETE | /community/me | Bearer token and JSON containing the member’s current password. Removes the member and related records, including shared conversations, and clears the session cookie. |

The two Postman collections include upload, download and deletion in folder 07. Use a disposable account for the deletion request.

## Administrative operations and membership catalog

Deploy migration `20261219000100_admin_catalog` before starting the updated server. Requests below require an admin bearer token, except the app catalog which accepts any active signed-in member.

| Endpoint under /api | Purpose |
| --- | --- |
| GET /admin/operations/dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD | UTC-inclusive date window and comparison to the preceding window of equal duration. Interests include likes converted into matches. |
| GET /admin/operations/members | Search by name or email with optional search, roleId and 1-based page (50 per page). Admin accounts are excluded. |
| POST /admin/operations/members | Create a member with name, email, password and nullable roleSchemaId. |
| PATCH or DELETE /admin/operations/members/:id | Set isActive or adminVerified, or permanently delete a member. |
| GET or PUT /admin/catalog/discover-policy | Read or save minExperience (null disables the floor, 0–100 enables it). An active floor excludes profiles with unknown experience. |
| GET or POST /admin/catalog/plans | List all plans or create one. |
| PUT /admin/catalog/plans/:id | Replace plan display fields or unpublish a plan. Prices are integer paise. |
| GET /catalog/plans | Published membership plans ordered by position and ID. |

The server combines the Discover policy with the requested minimum and experience bands before scoring and pagination. Plans supply prices, discounts and enforced entitlements. Checkout and payment records use Razorpay; revenue reporting remains pending.

## Membership assignments and discounts

Deploy migration `20261219000200_memberships`. New members receive a persisted Free grant. Existing members without an active grant resolve to the protected, published, zero-price `free` plan. A published non-default plan can be assigned to a member until a future UTC expiry; expired or ended grants automatically resolve to Free on reads. No background task or payment provider is required. Grants remain in assignment history, and deleting a member cascades to their grants.

| Endpoint under /api | Purpose |
| --- | --- |
| GET /catalog/membership?page=1 | Signed-in member's effective plan, expiry and assignment history (50 per page). |
| GET /admin/operations/members?planId=free | Filter members by effective plan; each result includes membership and expiry. |
| GET /admin/operations/members/:id/membership | Admin view of the same history (page optional). |
| PUT /admin/operations/members/:id/membership | Assign with `{ "planId": "premium", "expiresAt": "2027-12-31T23:59:59Z" }`. Reset to Free with `{"planId":"free","expiresAt":null}`. |
| GET or POST /admin/catalog/discounts | List or create scheduled offers. |
| PUT /admin/catalog/discounts/:id | Replace offer details or disable an offer. |
| GET /catalog/plans | Includes the best active discount per published plan, if any. |

Discount fields are planId, name, kind (percent or fixed), value (whole percentage or integer paise), startsAt, expiresAt (ISO date-time with timezone), and enabled. Offers do not stack; the lowest price wins. Publishing and price edits cannot remove the default Free plan. These endpoints record memberships and display prices. Structured plan access is enforced. Razorpay checkout and payment records are implemented; invoices, refunds and automatic renewal remain pending.

## Sign-in email OTP, entitlements and verification

Apply `20261219000500_email_login_otp` after the existing signup and subscription migrations. Password login remains available. Public registration verifies the email using the signup code. Existing verified member accounts can choose email OTP as an alternative login; this uses the same account, never creates a new member, and is separate from signup verification. OTP delivery uses the existing backend-only Resend settings and cooldown/expiry configuration.

- `POST /api/auth/request-login-otp` accepts `{email}` and returns HTTP 202. Ineligible, unknown and throttled accounts get the same response.
- `POST /api/auth/verify-login-otp` accepts `{email,otp}` and returns the usual access token and refresh cookie after one-time verification.
- `GET /api/catalog/entitlements` returns the member’s effective plan, daily remaining swipe and interest counts, rewind/likes access and UTC reset time. Unlimited remaining is JSON null. Set limits from the admin catalog; -1 is unlimited.
- `POST /api/catalog/membership/select` activates a published no-charge plan. A priced plan returns 402 PAYMENT_REQUIRED.
- `POST /api/identity-verification/start`, `GET /api/identity-verification/status` and `POST /api/identity-verification/status` start DigiLocker, read current status, and refresh the status from Cashfree. Only verified Aadhaar consent sets the verified identity flag.

Configure `RESEND_API_KEY`, `EMAIL_FROM`, `OTP_HMAC_SECRET`, `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET` and `CASHFREE_REDIRECT_URL` on the backend. The app does not need provider credentials. Cashfree identity verification is separate from payments.

## DigiLocker return to Match

Configure the hosted backend with:

```env
CASHFREE_REDIRECT_URL=https://fyndr.mahakarshan.com/api/identity-verification/callback
```

`GET /api/identity-verification/callback` is the public browser handoff after DigiLocker. It attempts to reopen `match://identity-verification` and has an Open Match button. It does not read callback query parameters or mark identities verified. The signed-in mobile app refreshes its stored verification status from Cashfree and displays a green verified badge only after successful Aadhaar consent. Deploy the callback route before using this URL. Existing mobile builds can return to Match manually; automatic app return requires a build containing the new Android intent filter and iOS URL scheme.

## Deployment and API acceptance

The mobile production origin is `https://fyndr.mahakarshan.com`. The backend calls Cashfree and Resend directly. The provider sees the backend's outbound IP; for a local USB test, that is the development machine's public IP. In Cashfree **Secure ID → Developers → Two-Factor Authentication → IP Whitelist**, approve the hosted backend's public IPv4 address in the matching sandbox or production environment. A 403 with `ip_validation_failed` means the calling backend IP is not allowed. The environment, API credentials and whitelist must belong to the same Secure ID account. See the [Cashfree IP whitelisting guide](https://www.cashfree.com/docs/secure-id/get-started/integration/ip-whitelisting-verification).

Set these backend-only environment variables through the deployment's secret configuration. Keep real values out of Git and Postman.

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Mail provider credential |
| `EMAIL_FROM` | Approved sender address |
| `OTP_HMAC_SECRET` | At least 32 characters; server-only OTP hash secret |
| `SIGNUP_OTP_TTL_MINUTES` | Expiry of signup and login codes, default 10 minutes |
| `SIGNUP_OTP_RESEND_COOLDOWN_SECONDS` | Resend interval, default 60 seconds |
| `CASHFREE_ENV` | `sandbox` or `production`, matching the Secure ID credentials |
| `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET` | Secure ID credentials |
| `CASHFREE_REDIRECT_URL` | `https://fyndr.mahakarshan.com/api/identity-verification/callback` |

The current Cashfree client uses the Secure ID client credentials and IP whitelist. If additional Public Key signature authentication is enabled on that account, its server-side signature integration is still required.

From the updated backend checkout using the configured deployment environment:

```bash
cd backend
npm ci
npm run deploy:migration
npm run build
```

Restart the existing Node service with its normal deployment process (`npm start` for a direct process). Prisma must report the following migrations applied: `20261219000300_identity_and_signup_email_otp`, `20261219000400_subscription_entitlements`, and `20261219000500_email_login_otp`, along with their predecessors. The latest return callback itself needs no additional database migration.

Post-deployment checks:

1. `GET /api/health` returns 200. Open `GET /api/identity-verification/callback` without authentication; it must return 200 HTML.
2. Import either [Developer Postman](postman/Finder_API_Simple_Developer_Collection.json) or [Organized QA Postman](postman/Finder_Postman_Collection_Organized.json). Set `baseUrl` to the hosted origin without `/api`. Use the email OTP, plan, and identity folder and the manual test instructions in [test/README.md](test/README.md#verify-email-otp-membership-limits-and-identity-after-deployment).
3. From admin, configure positive finite Free swipe, interest and mutual-match quotas for testing. All three initial plans may still have `-1` (unlimited), so the upgrade prompt appears only when a configured allowance is exhausted. Validate both the API response and the mobile prompt.
4. Test Cashfree from a disposable signed-in member: start the session, complete consent in DigiLocker, and refresh the authenticated status. Expect `VERIFIED` only after the provider confirms authentication and Aadhaar consent. The currently installed app can return manually; automatic deep-link return requires the native update.

The latest local tests exercised signup, email OTP login, plan limits and mocked Cashfree status transitions. A live local Cashfree request returned `ip_validation_failed` before a verification session could be created. Hosted production Cashfree verification succeeded for a test member, and the phone displayed the confirmed identity. Automatic browser return remains a separate device acceptance check.

## Verification badges and trust score

The Cashfree-confirmed government identity status is exposed as a boolean isVerified. An admin manual review flag remains separate.

| Authenticated API | Verification flag |
|---|---|
| GET /api/users/me | isVerified and identityVerificationStatus |
| GET /api/users/:id/public-profile | isVerified |
| GET /api/feed | items[].candidate.isVerified |
| GET /api/interactions/matches | receiver.isVerified in each match |
| GET /api/community/likes | items[].sender.isVerified |
| GET /api/community/conversations | isVerified for each conversation peer |
| GET /api/community/notices | items[].isVerified for visible actors only |
| GET /api/media/profile/:id | isVerified with commitment and assets (use me for self) |

No Aadhaar or provider identifiers are included in the public lists. Hidden incoming-like actors do not reveal verification. The mobile trust score counts confirmed identity, saved nonempty commitment and an existing intro slot, each with equal weight. Rounded percentages are 0, 33, 67 and 100. These additional response fields require backend redeployment and no schema migration of their own.

## Razorpay membership checkout

The previous temporary direct paid activation has been closed. Direct selection is limited to server-calculated zero-price plans or an already active plan. Paid membership uses Razorpay-hosted Payment Links, one purchase per selected billing period, with no automatic renewal. The existing member and plan identifiers, paid amount, currency and captured link/payment IDs are checked on the server. Client prices are used only to detect stale quotes; the active admin catalogue and discounts determine the amount. The backend stores the purchase reference before issuing a payment link, reuses pending purchases, and fulfills the grant and payment record in one transaction. Replayed payment confirmations and webhooks are idempotent.

| Method and endpoint | Contract |
|---|---|
| POST /api/catalog/membership/select | Select a no-charge plan. Priced activation returns 402 PAYMENT_REQUIRED. |
| POST /api/catalog/payments | Authenticated body planId and expectedAmountPaise. Creates or resumes a pending Razorpay checkout, returns id, checkoutUrl, status, amountPaise and expiry. |
| GET /api/catalog/payments?page=1 | Authenticated payment records, pending checkout and nextPage. |
| POST /api/catalog/payments/:id/verify | Member-owned payment verification via server-side Razorpay link retrieval. Returns payment and current membership; only a fully captured exact-amount INR payment activates the plan. |
| POST /api/catalog/payments/:id/cancel | Cancels a provider-confirmed pending link or reconciles the latest state. Returns payment and current membership. |
| POST /api/catalog/payments/webhook | Provider-only raw JSON webhook, X-Razorpay-Signature HMAC verified with the webhook secret; re-fetches the matched link before fulfillment. |

Deploy the additive migration 20261219000600_membership_payments, regenerate Prisma Client, build, restart and verify the API. Do not place any Razorpay secret in the mobile client or collection. Use backend environment RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET. The currently configured live credentials were checked using read-only Orders and Payment Links requests, both HTTP 200. No live checkout or charge was created during development.

In Razorpay Dashboard configure the HTTPS webhook https://fyndr.mahakarshan.com/api/catalog/payments/webhook with a shared secret and payment_link.paid, payment_link.expired and payment_link.cancelled events, and enable payment capture as required by your account configuration. Store the same secret in RAZORPAY_WEBHOOK_SECRET and restart. The mobile check can reconcile a captured link when the member returns even before the webhook arrives. Test with Razorpay test keys first, then explicitly authorized live payments. Admin manual grants remain available and produce no payment transaction. Existing historical test grants are retained. A payment already refunded when verification occurs is recorded as refunded and cannot activate a plan. Refund or dispute reconciliation after a grant was activated, refunds/invoices UI, financial reporting and automatic renewal remain follow-up work. Account deletion requires resolving a pending checkout first; stored transaction references remain with the member association cleared.

References: [Razorpay Payment Links](https://razorpay.com/docs/api/payments/payment-links/), [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate/). See the [Postman and device verification guide](test/README.md#verify-membership-header-trust-and-payment).

## Foreground notices and optimistic chat delivery

Existing chat message creation requires the sender's clientKey. Both POST /api/community/conversations/:peer/messages and GET history return the saved clientKey and message ID. The unique sender/clientKey constraint ensures that a retry of identical text or attachment data returns the existing message and creates only one notice; a different payload for the same key returns 409. The mobile app now uses that contract for immediate pending bubbles, ordered background delivery and retry.

GET /api/community/notices adds the authenticated member's total unreadCount to its existing items and next fields. Each chat message creates one inbox notice, so the mobile bell uses the inbox unread count directly. Keep the existing plan-aware actor masking for likes and Super Likes.

The existing authenticated member Socket.IO room still receives chat:changed on successful message creation and read receipts. The new notice:changed event signals successful likes, Super Likes, mutual matches and notice read writes. Only authorized rooms receive the signals; clients fetch the actual notices through authenticated HTTP. There is no added environment variable or Prisma migration for this update.

The mobile app reconciles message and notice read state using the existing HTTP endpoints. POST /api/community/conversations/:peer/read marks specified incoming messages. Once the conversation is caught up, the client obtains unread message notices from that peer, verifies the conversation unread count is zero, and calls POST /api/community/notices/read with the captured IDs. Other notice kinds and peers remain untouched. The current hosted server supports those requests before redeployment; the updated server additionally provides unreadCount and notice:changed.

Deploy the current backend build and restart the existing service to enable the additive count and notification event. Existing WebSocket proxy settings apply. Foreground clients on older deployments still refresh notifications every 15 seconds while connected and every six seconds when disconnected. Android background push delivery is implemented through Firebase Cloud Messaging, once the server credentials and migration below are deployed. Run the [optimistic chat and notification acceptance scenario](test/README.md#verify-optimistic-chat-and-notifications).

## Role-change semantics

POST /api/users/me/role accepts { "roleSchemaId": "<active role ID>" } and returns the same current-user profile contract as before. Reassigning the same active role is idempotent and preserves existing data. An invalid or inactive role is rejected before any reset.

A genuine change locks the member row and performs the following in a transaction:

| Data | Result |
| --- | --- |
| Role-specific profileData and UserModuleAnswer records | Clear, then use the new active role's onboarding schema |
| Unmatched LIKE, Super Like and PASS Interaction rows involving the member | Remove in both directions |
| Like and Super Like notices for removed interactions | Remove the corresponding notices |
| SwipeEvent rows for reset interactions | Mark undone to exclude them from Rewind; retain consumption history for daily swipe and interest quotas |
| Mutual MATCH Interaction rows | Preserve both directions |
| ChatMessage, ChatAttachment, read receipts, match/message notices | Preserve |
| Account, identity verification, membership, photo, trust assets | Preserve |

Matching-answer writes lock the same member while validating the currently assigned role. Old-role RoleModule IDs are rejected with HTTP 400. Feed eligibility is recalculated from the new role's assigned targets. Eligible reset peers may reappear; mutual matches stay excluded from Discover and remain accessible in GET /api/interactions/matches. The score uses the current viewer requirements and candidate provider answers. A missing comparable answer yields score null and matchTier BASE.

After commit, affected member rooms receive notice:changed and matching:changed (payload {peerId: "<changing member ID>"}). Matched peers also receive matching:changed after matching answers are saved or deleted. These signals trigger authenticated HTTP reconciliation; the public response does not expose private answer values. The existing notice unreadCount reflects removed notices.

No schema migration or new environment variable is required. Redeploy the compiled backend to enable the policy. The local integration test used six disposable members and covered both directions of unmatched swipes, same-role retries, retained matches and chat, unrelated notices, unchanged swipe usage, rediscovery and score recalculation. Test accounts were deactivated. See [Postman role-change acceptance](test/README.md#verify-role-change-with-disposable-members).


## Firebase Cloud Messaging (Android)

The Android app registers a device token for the authenticated member using `PUT /api/community/push-devices` with `{"token":"…","previousToken":"…"}` (the second value is optional). `DELETE /api/community/push-devices` removes the current member's token. Both succeed with HTTP 204. Token changes replace the old token and account deletion cascades to device registrations.

New persisted chat, match, like and Super Like notices trigger data-only FCM messages with generic notification copy. The client checks the recipient before displaying a notification, then opens the authenticated inbox when tapped. Socket.IO and the stored inbox remain authoritative. FCM failures do not affect successful messages or swipes. Invalid registration tokens are removed automatically.

For EC2, enable the Firebase Cloud Messaging API (HTTP v1) in the `match-ea4b2` Firebase project and provision a service account with Firebase Cloud Messaging API Admin access. Save the service account JSON to a protected path on the server, readable by the service user. Add to `backend/.env`:

```dotenv
FIREBASE_PROJECT_ID=match-ea4b2
GOOGLE_APPLICATION_CREDENTIALS=/etc/newfyndr/firebase-service-account.json
```

Use Node.js 22 or newer with the installed Firebase Admin SDK. Run `npm ci`, `npm run deploy:migration`, `npm run build`, then restart `newfyndr.service`. The new migration is `20261220000200_push_devices`. `GET /api/health` advertises `pushNotifications` and `pushDelivery`; the latter indicates credentials are configured, while a real device delivery verifies access. The service account private key belongs only on the backend.


## Daily mutual-match allowance

The plan catalogue and admin editor accept an optional `matchLimit` (-1 unlimited, 0 queues all mutual matches, positive values allow that many new mutual matches per UTC day). Existing Free limits remain administrator-configured; paid plans have unlimited swipes and mutual matches. `GET /api/catalog/entitlements` adds `matchesRemaining`, which is null for unlimited plans. The `MatchEvent` ledger counts each newly created mutual match once per member, including when the recipient initiated the first like. Existing matches are backfilled using their match timestamp.

When a reciprocal like arrives and either member has used their daily match allowance, both LIKE rows are kept and the response includes `pendingMatch: true`. Likes and swipes are consumed normally. A server worker checks reciprocal likes every minute in the order they became mutual; it locks both members and checks their current plans and UTC-day consumption before promoting the pair, recording both match events and sending the existing match notices, push notifications and socket events. Changing role or rewinding a pending like cancels the pending pair using the existing interaction removal logic. Existing matches and chats remain available when new matches are limited.

Deploy migration `20261221000100_daily_match_allowance` before restarting the server. The Free match limit starts unlimited so the administrator can choose the policy from Discover & plans. Interest allowances remain independently configurable on all plans.

## Formatted content management

The existing CMS tables were introduced by `20261220000100_cms_content`. Public reads preserve plain-text compatibility and optionally return `richContent` (a restricted JSON document). Publishing using the admin rich editor stores the validated document in the original text column. The backend derives the plain-text value from the document. Existing plain-text records are served unchanged. Format-only changes need no schema migration.

| Method and path | Contract |
| --- | --- |
| GET /api/cms/pages/:slug | Public page, slug terms, privacy, or auth-notice |
| GET /api/faqs | Public FAQs ordered by displayOrder and ID |
| GET /api/admin/cms/pages/:slug | Administrator page read |
| PATCH /api/admin/cms/pages/:slug | Administrator, content string and optional richContent |
| GET /api/admin/faqs | Administrator FAQ list |
| POST /api/admin/faqs | Administrator, question, answer, optional richContent and displayOrder |
| PATCH /api/admin/faqs/:id | Administrator, partial update of those fields |
| DELETE /api/admin/faqs/:id | Administrator, remove selected FAQ |

For example, a policy PATCH accepts:

```json
{
  "content": "Review our policies.",
  "richContent": {
    "type": "doc",
    "content": [
      {
        "type": "paragraph",
        "content": [
          {"type": "text", "text": "Review our policies.", "marks": [{"type": "bold"}]}
        ]
      }
    ]
  }
}
```

The allowed document elements are paragraphs, headings (levels 1–3), ordered and unordered lists, list items, hard breaks and text. Marks are bold, italic, underline and strike. Unknown formatting is rejected. Visible text is limited to 20,000 characters for policies, 300 for the sign-in notice, 300 for FAQ questions and 5,000 for FAQ answers. Administrator writes return 204 except FAQ creation (201). Public responses remain readable without a member session. See the CMS folders in both collections.

## Introduction video streaming

`PUT /api/media/me/intro` replaces the introduction with an MP4 or MOV (up to 16 MiB). `GET /api/media/profile/:id` returns the intro asset and a 10-minute signed path; use `me` for the owner. The app previews a local recording before upload and opens the saved video player after a successful upload. It obtains a fresh link whenever a saved introduction is opened or retried.

`GET /api/media/asset/:id?ticket=…` returns the file at HTTP 200 or a requested byte segment at 206 with Content-Range. Bounded, open-ended and suffix ranges are supported; invalid or out-of-bounds ranges return 416. Expired tickets return 403. The updated byte-range handling makes seeking compatible with native video players. There is no media schema change.

## Live Razorpay webhook verification

The expected production endpoint is `https://fyndr.mahakarshan.com/api/catalog/payments/webhook`. Paste the URL with no leading or trailing whitespace. Configure it in the Razorpay account and mode corresponding to the server's API keys. Select `payment_link.paid`, `payment_link.expired` and `payment_link.cancelled`, enable the webhook, and use the same secret as `RAZORPAY_WEBHOOK_SECRET` on EC2. Live and Test have separate registrations and credentials. An enabled dashboard row establishes registration; a successful delivery for a real payment-link event establishes end-to-end delivery.

Latest diagnostic: the configured local live API keys returned HTTP 200 for the read-only Payment Links API. The hosted endpoint rejected a dummy signature with HTTP 401 and accepted a correctly signed, non-payment diagnostic with HTTP 200. The live webhook list returned two active registrations for other sites and no matching Match URL for those keys. A dashboard screenshot showed a Match webhook enabled, so compare the dashboard merchant account with the actual EC2 live credentials. Test-mode URL validation failed for an input containing a leading space. No live charge, payment link or provider configuration was changed during this check. Automatic provider delivery and production checkout acceptance remain to be verified with the intended merchant account. Reconciliation on app return remains available.

See [Razorpay webhook setup and delivery guidance](https://razorpay.com/docs/webhooks) and [test steps](test/README.md#verify-daily-matches-intro-playback-and-content).

## Current deployment handoff

Run `npm ci`, `npm run deploy:migration`, `npm run build` and restart the backend systemd service. In particular, the new `20261221000100_daily_match_allowance` migration adds the match quota and ledger; it has already been applied to the configured development database. Deploy any other pending migrations in order. Rebuild the admin, and install a new Android debug or later release build to include the native introduction player. Backend 16 tests and client 89 tests passed. The Angular build and native Android debug compilation and installation succeeded. The editor was exercised with mocked browser API responses; device video recording and live provider delivery remain manual acceptance checks.
