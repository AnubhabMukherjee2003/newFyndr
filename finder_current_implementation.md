# Finder Backend --- Current Implementation

> This document describes the backend represented by the supplied
> codebase. It distinguishes implemented behaviour from intended
> behaviour where the code has gaps.

## 1. Database and Prisma schema

### Current `prisma/schema.prisma`

``` prisma
generator client {
  provider   = "prisma-client-js"
  engineType = "library"
}

datasource db {
  provider = "postgresql"
}

model User {
  id           String      @id @default(cuid())
  name         String
  email        String      @unique
  passwordHash String
  role         UserRole    @default(USER)
  roleSchemaId String?
  roleSchema   RoleSchema? @relation(fields: [roleSchemaId], references: [id])
  profileData  Json        @default("{}")
  moduleData   Json        @default("[]")
  createdAt    DateTime    @default(now())

  sentInteractions     Interaction[] @relation("Sender")
  receivedInteractions Interaction[] @relation("Receiver")
}

enum UserRole {
  USER
  ADMIN
}

model RoleSchema {
  id              String   @id @default(cuid())
  roleName        String
  assignedRoles   String[]
  profileTemplate Json     @default("{}")
  requireModules  Json     @default("[]")
  provideModules  Json     @default("[]")
  createdAt       DateTime @default(now())
  users           User[]
}

model Interaction {
  id         String          @id @default(cuid())
  senderId   String
  receiverId String
  type       InteractionType
  createdAt  DateTime        @default(now())

  sender   User @relation("Sender", fields: [senderId], references: [id])
  receiver User @relation("Receiver", fields: [receiverId], references: [id])

  @@unique([senderId, receiverId])
}

enum InteractionType {
  LIKE
  PASS
  MATCH
}
```

### What each model represents

#### `User`

-   `id`: generated CUID primary key.
-   `name`: display name.
-   `email`: login identifier; unique in the database.
-   `passwordHash`: bcrypt hash, never the plain password.
-   `role`: platform permission, either `USER` or `ADMIN`. This is
    **not** the Finder persona.
-   `roleSchemaId`: nullable foreign key to the user's selected Finder
    role.
-   `roleSchema`: Prisma relation to the selected role schema.
-   `profileData`: JSON object for ordinary profile fields.
-   `moduleData`: JSON array containing answers to dynamic modules,
    shaped like `[{ module_id, data }]`.
-   `createdAt`: creation timestamp.
-   `sentInteractions` / `receivedInteractions`: relation collections
    for actions sent and received by this user.

#### `UserRole`

-   `USER`: normal platform account.
-   `ADMIN`: can manage role schemas and admin operations.

#### `RoleSchema`

-   `id`: generated role-schema identifier.
-   `roleName`: human-readable persona, e.g. Founder or Employee.
-   `assignedRoles`: string array of role-schema IDs eligible to appear
    in this role's feed.
-   `profileTemplate`: JSON definition for ordinary profile fields. The
    current code stores it but does not implement full template-driven
    validation.
-   `requireModules`: JSON array of modules this role wants from other
    roles.
-   `provideModules`: JSON array of modules this role offers to other
    roles.
-   `createdAt`: creation timestamp.
-   `users`: users assigned to this schema.

In the current implementation, module definitions are embedded in the
two JSON arrays. There is no separate `Module` or `RoleModule` table.

A current module entry typically contains: - `module_id`: shared
identifier linking a requirement to a provider. - `data`: schema-side
value is normally absent/null; user answers are stored separately. -
`weight`: importance used by scoring for the current user's
requirement. - `target_role`: role-schema ID this requirement targets;
null/undefined acts as a generic link in the current TypeScript
engine. - `question`: text shown to the user. - `input_type`: UI control
hint, e.g. `MULTI_CHOICE`. - `options`: optional choices. - `data_type`:
intended shape of the answer, e.g. `VECTOR`, `TEXT`, `RANGE`. -
`match_type`: algorithm selector, e.g. `OVERLAP_MATCH`.

#### `Interaction`

-   `id`: generated primary key.
-   `senderId`: user who initiated the action.
-   `receiverId`: user who received it.
-   `type`: `LIKE`, `PASS`, or `MATCH`.
-   `createdAt`: action timestamp.
-   `sender` / `receiver`: foreign-key relations to `User`.
-   `@@unique([senderId, receiverId])`: only one directed interaction
    record per user pair. The reverse direction is a separate record.

#### `InteractionType`

-   `LIKE`: sender likes receiver.
-   `PASS`: sender passes receiver.
-   `MATCH`: this directed record is marked matched after a reciprocal
    like is found. The implementation stores a `MATCH` record in both
    directions.

### Database design observations

-   Role configuration is flexible because JSON stores arbitrary module
    arrays.
-   User answers are also flexible JSON, but the database cannot enforce
    the shape of each answer.
-   `assignedRoles` is a string array of IDs, not a relational
    many-to-many relation; PostgreSQL does not enforce that each value
    references a real `RoleSchema`.
-   The code's live user service checks that an answer's `module_id`
    belongs to the selected role, but does not currently call the
    engine's input-type validator.
-   The current schema has no separate chat/conversation/message tables.

## 2. Features and APIs

All routes are mounted under `/api`. Protected routes require a bearer
access token unless stated otherwise.

### Feature 1 --- Admin role management

**Purpose:** Admin defines the Finder personas and the modules they
require or provide.

  --------------------------------------------------------------------------------
  Method            Endpoint                   Access            Purpose
  ----------------- -------------------------- ----------------- -----------------
  POST              `/api/admin/roles`         ADMIN             Create a role
                                                                 schema

  GET               `/api/admin/roles`         Authenticated     List roles for
                                                                 selection

  GET               `/api/admin/roles/:id`     ADMIN             Fetch one role

  PATCH             `/api/admin/roles/:id`     ADMIN             Update role
                                                                 configuration

  DELETE            `/api/admin/roles/:id`     ADMIN             Delete role if no
                                                                 users are
                                                                 assigned

  GET               `/api/admin/roles/hints`   ADMIN             Find
                                                                 require/provide
                                                                 module
                                                                 propagation gaps
  --------------------------------------------------------------------------------

**Behind the scenes** 1. Authenticate the caller; admin-only middleware
protects mutations and admin detail routes. 2. Zod validates the request
shape. In the current code, enum-like fields such as `input_type`,
`data_type`, and `match_type` are validated as strings, not strict
enums. 3. `roles.service.ts` creates or updates the `RoleSchema` row. 4.
The JSON arrays are stored as JSON columns. 5. Delete checks whether any
users still reference the role. 6. Propagation hints scan each
requirement with a `target_role` and check whether the target role has a
`provideModules` entry with the same `module_id`. It reports a hint; it
does not automatically add the module.

Pseudo-code:

``` text
createRole(admin, payload):
    require admin
    validate payload
    insert RoleSchema(payload)
    return created role

getPropagationHints():
    roles = load all RoleSchemas
    for each role and each requireModule:
        if target_role exists:
            target = role with that ID
            mirrored = target.provideModules contains same module_id
            return hint(mirrored or missing)
```

### Feature 2 --- User onboarding and profile/module answers

**Purpose:** A person registers, selects one dynamic role, fills profile
fields and answers that role's module questions.

  -----------------------------------------------------------------------------------
  Method            Endpoint                      Access            Purpose
  ----------------- ----------------------------- ----------------- -----------------
  POST              `/api/auth/register`          Public            Create account

  POST              `/api/auth/login`             Public            Authenticate

  POST              `/api/auth/refresh`           Refresh token     Issue new access
                                                                    token

  GET               `/api/users/me`               Authenticated     Get own user and
                                                                    role schema

  PATCH             `/api/users/me`               Authenticated     Update
                                                                    name/profile data

  POST              `/api/users/me/role`          Authenticated     Assign a role
                                                                    schema

  POST              `/api/users/me/modules`       Authenticated     Submit a batch of
                                                                    module answers

  DELETE            `/api/users/me/modules/:id`   Authenticated     Clear one module
                                                                    answer
  -----------------------------------------------------------------------------------

**Behind the scenes** 1. Registration lowercases/trims email, checks
uniqueness and hashes the password with bcrypt. 2. Login compares the
submitted password with `passwordHash`. 3. JWT access and refresh tokens
are issued. Refresh token is placed in an HTTP-only cookie by the
controller; the refresh endpoint also accepts a body fallback. 4. User
selects a role by sending `roleSchemaId`. 5. The service verifies the
role exists, assigns it, and resets `profileData` and `moduleData`. 6.
When answers arrive, the service verifies the user has a role and every
`module_id` exists in either that role's `requireModules` or
`provideModules`. 7. Answers are merged into the user's `moduleData`
JSON array. Existing answer for the same module is replaced.

Pseudo-code:

``` text
assignRole(user, roleSchemaId):
    role = find RoleSchema(roleSchemaId)
    if missing: error
    update user:
        roleSchemaId = role.id
        profileData = {}
        moduleData = []
    return user + role

saveAnswers(user, answers):
    require user and assigned role
    allowedIDs = module IDs from role.requireModules + role.provideModules
    reject any answer whose module_id is not in allowedIDs
    merge answers into user.moduleData by module_id
    save and return user
```

**Current limitation:** The database-backed `users.service.ts` does not
currently validate that an answer matches `input_type`/`data_type`. The
pure matching-engine file contains a `_validateModuleValue` helper, but
the live service does not call it. The role's `profileTemplate` is
stored but not fully enforced by the current profile update service.

### Feature 3 --- Feed discovery and scoring

  -----------------------------------------------------------------------
  Method            Endpoint          Access            Purpose
  ----------------- ----------------- ----------------- -----------------
  GET               `/api/feed`       Authenticated     Get up to 20
                                                        eligible
                                                        candidates,
                                                        scored from the
                                                        current user's
                                                        perspective

  -----------------------------------------------------------------------

**Behind the scenes** 1. Load current user; reject if no role is
assigned. 2. Load interactions sent by the current user. 3. Exclude the
current user and users already interacted with. 4. Load remaining users
with a role and load all relevant role schemas. 5. Convert Prisma
records to the engine's expected user/schema shape. 6. Candidate role
must be in the current role's `assignedRoles`. 7. Check whether a
requirement's `target_role` matches the candidate role (or is
null/undefined in the current TypeScript implementation) and the
candidate role provides the same `module_id`. 8. For a scored candidate,
merge the current user's answers into their requirement definitions and
candidate answers into their provider definitions. 9. Compare matching
module values and compute a weighted average. 10. Sort scored tier
before base tier, then descending score; return first 20.

Pseudo-code:

``` text
getFeed(currentUser):
    candidates = users with a role, excluding self and outgoing interactions
    for candidate in candidates:
        if candidate.roleSchemaId not in currentRole.assignedRoles:
            continue
        linked = a current requirement targets candidate role
                 (or is generic) and candidate provides same module_id
        if linked:
            score = weightedCompare(currentUser.requirements,
                                    candidate.providedAnswers)
            tier = SCORED
        else:
            score = 0
            tier = BASE
        add candidate
    sort SCORED before BASE, score descending
    return first 20
```

**Current match algorithms**

  -----------------------------------------------------------------------
  `match_type`            Intended value          Current calculation
  ----------------------- ----------------------- -----------------------
  `OVERLAP_MATCH`         Arrays / vectors        Jaccard: intersection
                                                  size divided by union
                                                  size

  `EXACT_MATCH`           Text                    Case-insensitive string
                                                  equality: 1 or 0

  `BOOLEAN_MATCH`         Boolean                 Strict equality: 1 or 0

  `NUMERIC_MATCH`         Numbers                 1 if provided \>=
                                                  required; otherwise
                                                  max(0,
                                                  provided/required);
                                                  required zero returns 1

  `RANGE_MATCH`           `{min,max}`             Overlap length divided
                                                  by required range
                                                  length; zero-length
                                                  required range has a
                                                  special overlap check
  -----------------------------------------------------------------------

Weighted score:

``` text
weightedTotal = 0
totalWeight = 0

for each current user's requirement:
    find candidate provider with same module_id
    skip if either answer is missing
    moduleScore = selected matcher(requirement.answer, provider.answer)
    weightedTotal += moduleScore * requirement.weight
    totalWeight += requirement.weight

finalScore = round(weightedTotal / totalWeight, 2)
```

If there are no comparable answered modules, score is 0. The
implementation uses the current user's requirement weight; candidate
`provideModules.weight` is not included.

**Important implementation detail:** `target_role: null` is treated as
generic for scored-candidate detection in the TypeScript engine, but
`assignedRoles` still gates whether the candidate can appear. The feed
is directional: A's feed scores B against A's requirements; B's feed
independently scores A against B's requirements.

### Feature 4 --- Swipe, likes, passes and matches

  ------------------------------------------------------------------------------------------
  Method            Endpoint                             Access            Purpose
  ----------------- ------------------------------------ ----------------- -----------------
  POST              `/api/interactions/like/:targetId`   Authenticated     Like another user

  POST              `/api/interactions/pass/:targetId`   Authenticated     Pass another user

  GET               `/api/interactions/matches`          Authenticated     List matches for
                                                                           current user
  ------------------------------------------------------------------------------------------

**Like pseudo-code**

``` text
like(A, B):
    reject if A == B
    verify B exists
    upsert interaction A -> B as LIKE
    reverse = find interaction B -> A
    if reverse.type == LIKE:
        transaction:
            update A -> B to MATCH
            update B -> A to MATCH
        return matched = true
    return matched = false
```

**Pass pseudo-code**

``` text
pass(A, B):
    reject if A == B
    verify B exists
    upsert interaction A -> B as PASS
    return passed = true
```

**Matches pseudo-code**

``` text
getMatches(A):
    find interactions where senderId = A and type = MATCH
    include receiver's basic profile
    return results
```

A match is created only when both users have liked each other. The two
directed interaction records are updated to `MATCH` in a Prisma
transaction. The unique `(senderId, receiverId)` constraint prevents
duplicate directed records.

### Upcoming feature 5 --- Chat (not implemented in current schema)

The current codebase has no chat APIs or chat database models. Chat
should be added after a mutual match exists.

## 3. Current stack and libraries

### Runtime and language

-   Node.js
-   TypeScript 6
-   CommonJS module configuration
-   Express 5

### Database and ORM

-   PostgreSQL
-   Prisma 7
-   `@prisma/client`
-   `@prisma/adapter-pg`
-   `pg`

### Authentication and validation

-   `jsonwebtoken` --- access and refresh JWTs.
-   `bcrypt` --- password hashing.
-   `cookie-parser` --- refresh-token cookie parsing.
-   `zod` --- request and environment validation.

### Server utilities

-   `cors` --- CORS middleware.
-   `dotenv` --- environment variables.

### Development dependencies

-   `typescript`
-   `prisma`
-   `ts-node-dev`
-   `@types/*` packages for Node, Express, PostgreSQL, bcrypt, JWT, CORS
    and cookie-parser.

### Project scripts

-   `npm run dev`: run `src/app.ts` with `ts-node-dev`.
-   `npm run build`: generate Prisma Client, then compile TypeScript.
-   `npm run start`: run compiled `dist/app.js`.
-   `npm run migrate`: `prisma migrate dev`.
-   `npm run generate`: generate Prisma Client.

### Current architecture summary

``` text
Express routes/controllers
        |
        v
Feature services (auth, roles, users, feed, interactions)
        |
        +------ Prisma ------ PostgreSQL
        |
        +------ Matching Engine (pure scoring functions)
```

The matching engine is separated from database access. The feed service
loads and shapes data, then calls the engine.
