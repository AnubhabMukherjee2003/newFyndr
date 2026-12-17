# Finder Admin Web App — Implementation Plan

The current admin is the Angular import from commit `1abdba6`. This plan describes the normalized role and module integration target. See the [admin README](admin/README.md) for setup and the [backend test guide](backend/test/README.md#two-member-postman-test) for the downstream member test.

## 1. Purpose and scope

Build a web application for authenticated administrators to configure Finder without code changes. The admin panel manages:

- The reusable Module catalogue and each module's answer/matching contract.
- Dynamic Role Schemas.
- Which target roles a source role can discover/match with.
- REQUIRE and PROVIDE RoleModule configurations.
- A preview of requirement propagation before/after changes.

The admin panel is a configuration tool. It is not the user-facing onboarding, discovery, or matching application.

### Authorization

Configuration writes require an authenticated administrator (`ADMIN`). The server also allows an authenticated member to read `GET /api/admin/roles`. The dashboard checks the platform role from `GET /api/users/me`. The admin UI should hide admin navigation when unauthenticated, but backend authorization remains the security boundary.

## 2. API inventory

Base URL: `https://fyndr.mahakarshan.com`

Send `Authorization: Bearer <accessToken>` for protected requests and `Content-Type: application/json` for JSON bodies.

### 2.1 Public/authenticated non-admin APIs the admin app needs

| Method | Endpoint | Why the admin app uses it |
|---|---|---|
| POST | `/api/auth/login` | Sign in an administrator and obtain the session/token. |
| GET | `/api/roles` | Load the role catalogue for selectors and role configuration. |
| GET | `/api/roles/:id/onboarding-schema` | Inspect the generated onboarding schema for a role; useful for verifying the user-facing result of configuration. |
| GET | `/api/modules` | Load the active public module catalogue where a public view is needed. |

`GET /api/roles/:id/onboarding-schema` is a read/preview endpoint. It does not replace the admin configuration endpoints.

### 2.2 Admin APIs

#### Role schema management

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/admin/roles` | Create a Role Schema. |
| GET | `/api/admin/roles` | List role schemas for the management table. |
| GET | `/api/admin/roles/:id` | Load one role schema and its configuration. |
| PATCH | `/api/admin/roles/:id` | Update role metadata. |
| DELETE | `/api/admin/roles/:id` | Delete a role schema, subject to backend relationship/validation rules. |
| PUT | `/api/admin/roles/:id/assigned-roles` | Configure the target roles that users with this source role may discover/match with. |
| POST | `/api/admin/roles/:id/requirements` | Create REQUIRE/PROVIDE RoleModule configuration for a role/relationship. |
| GET | `/api/admin/roles/:id/propagation-preview` | Preview the effects/propagation of a role configuration change. |
| PATCH | `/api/admin/roles/role-modules/:roleModuleId` | Edit an existing RoleModule configuration. |
| DELETE | `/api/admin/roles/role-modules/:roleModuleId` | Remove a RoleModule configuration. |

#### Module catalogue management

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/admin/modules` | Create a reusable Module definition. |
| GET | `/api/admin/modules` | List modules in the admin catalogue. |
| GET | `/api/admin/modules/:id` | Inspect one module and its contract. |
| PATCH | `/api/admin/modules/:id` | Update a module's definition/answer contract. |
| DELETE | `/api/admin/modules/:id` | Delete/deactivate a module according to backend behaviour and relationship constraints. |

The exact JSON request/response schemas must be taken from the backend README, Postman examples, or the live API implementation. Do not invent fields or assume that the request shape is identical to the database model. In particular, verify the payloads for role creation, assigned-role configuration, requirements creation, and RoleModule patching before implementing forms.

## 3. Recommended admin information architecture

Use a persistent left sidebar and a main content area.

### Navigation

1. **Dashboard**
   - Counts/quick links only if the backend exposes the necessary data.
   - Recent activity is not currently represented by a documented API; do not fabricate it.
2. **Role Schemas**
   - Role list, create, edit, details.
3. **Module Catalogue**
   - Module list, create, edit, details.
4. **Role Configuration**
   - Assigned target roles.
   - REQUIRE/PROVIDE configuration.
   - Propagation preview.
5. **Onboarding Preview**
   - Read-only preview using the public onboarding-schema endpoint.
6. **Account**
   - Admin sign-out and session state.

Avoid building user-management, moderation, billing, analytics, notifications, or chat administration screens unless new backend APIs are added. They are not part of the documented admin API surface in this implementation plan.

## 4. Page-by-page behaviour

### 4.1 Admin Login

- Accept administrator credentials.
- Call `POST /api/auth/login`.
- Store the returned access token using the project's chosen secure session strategy.
- On subsequent requests, attach the bearer token.
- Handle expired/invalid credentials and unauthorized responses.
- Do not treat a successful login as proof of ADMIN permissions; call a protected admin endpoint and handle `403`.

### 4.2 Dashboard

- Provide entry points to Roles and Modules.
- Display only counts that can be derived from loaded list endpoints.
- Do not show fabricated charts or "recent activity" without API support.

### 4.3 Role Schemas list

- Call `GET /api/admin/roles`.
- Show role name/identifier and available summary metadata returned by the API.
- Provide Create, View/Edit, and Delete actions.
- Use server IDs as stable identifiers; do not use role names as primary keys.
- Confirm destructive actions and display backend validation errors.

### 4.4 Create/Edit Role Schema

- Create with `POST /api/admin/roles`.
- Load details with `GET /api/admin/roles/:id`.
- Update with `PATCH /api/admin/roles/:id`.
- Keep this form focused on role metadata. Do not hardcode personas such as Builder, Founder, Investor, Employee, or Joiner into the UI. Role names are administrator-configured data.
- Show validation errors returned by the API next to the relevant fields where possible.

### 4.5 Assigned Roles configuration

- Open from a role's detail page.
- Load the role's existing configuration using `GET /api/admin/roles/:id`.
- Use the role catalogue to select eligible target roles.
- Save the complete selected target-role set with `PUT /api/admin/roles/:id/assigned-roles`.
- Explain the meaning in the UI: a user assigned to this source role can be considered for users in the configured target roles.
- Do not confuse assigned-role eligibility with REQUIRE/PROVIDE answer matching; these are separate configuration dimensions.

### 4.6 Module Catalogue

- List using `GET /api/admin/modules`.
- Create using `POST /api/admin/modules`.
- Inspect using `GET /api/admin/modules/:id`.
- Edit using `PATCH /api/admin/modules/:id`.
- Delete/deactivate using `DELETE /api/admin/modules/:id`, after confirmation.
- Present the module contract clearly. The backend's module concepts include:
  - Input type: `TEXT`, `TEXTAREA`, `SINGLE_SELECT`, `MULTI_SELECT`, `NUMBER`, `RANGE`, `BOOLEAN`.
  - Value type: `STRING`, `STRING_ARRAY`, `NUMBER`, `BOOLEAN`, `NUMBER_RANGE`.
  - Matching strategy: `NONE`, `EXACT_MATCH`, `SET_OVERLAP`, `BOOLEAN_EQUAL`, `NUMERIC_MIN`, `RANGE_OVERLAP`.
- These are distinct contract properties. Do not infer value type solely from the label or input widget; use the backend's accepted contract.
- For select inputs, display options in the form supported by the actual API contract.

### 4.7 Role Configuration — REQUIRE and PROVIDE

This is the most important configuration workflow.

The data model distinguishes:
- `Module`: reusable canonical definition.
- `RoleModule`: a role-specific use of a module, with direction `REQUIRE` or `PROVIDE`.
- `RoleAssignment`: which target roles are eligible.
- `UserModuleAnswer`: the user's answer to a particular RoleModule.

The configuration UI should make the source/target relationship explicit. An administrator should be able to see which role is asking for a requirement, which target role supplies the corresponding answer, which canonical module is involved, and which direction applies.

- Add configuration using `POST /api/admin/roles/:id/requirements`.
- Edit an existing configuration using `PATCH /api/admin/roles/role-modules/:roleModuleId`.
- Remove it using `DELETE /api/admin/roles/role-modules/:roleModuleId`.
- Use backend-returned IDs and values. Do not synthesize `providerKey` or other persisted identifiers in the browser unless the API contract explicitly requires it.
- The backend uses a canonical provider identity for PROVIDE configurations (`targetRoleId:moduleId`); treat it as backend-owned unless the request schema says otherwise.
- Validate that the selected Module's input/value/matching contract is compatible with the RoleModule configuration. The backend remains authoritative.

### 4.8 Propagation Preview

- Call `GET /api/admin/roles/:id/propagation-preview`.
- Show the returned preview before a consequential configuration change where appropriate.
- Clearly distinguish preview data from saved configuration.
- Do not assume this endpoint commits changes.
- Do not create a client-side substitute for server-side propagation rules.

### 4.9 Onboarding Preview

- Select a role and call `GET /api/roles/:id/onboarding-schema`.
- Render the returned schema as a read-only preview of what the mobile client should ask.
- Use this page to catch missing or incompatible configuration before publishing/using a role.
- The endpoint's response is authoritative for the dynamic onboarding form.

## 5. End-to-end administrator scenario

1. An administrator signs in.
2. The administrator opens **Module Catalogue** and creates reusable modules such as "Skills", "Preferred industry", or "Experience range". The examples are data examples only, not fixed personas or required modules.
3. The administrator opens **Role Schemas** and creates the roles the platform needs.
4. For a source role, the administrator configures its eligible target roles.
5. The administrator adds the appropriate REQUIRE and PROVIDE RoleModule configurations, connecting the source role's requirements to the target role's supplied information.
6. Before finalizing, the administrator checks the propagation preview.
7. The administrator opens Onboarding Preview for the relevant role and confirms the generated form matches the intended configuration.
8. A user selecting that role in the client app receives the dynamic onboarding schema and submits answers against the configured RoleModules.
9. The feed uses the configured role eligibility and comparable answers to calculate matching results.

## 6. Important product and implementation rules

- **No hardcoded role personas.** Role schemas and modules are dynamic data.
- **Keep Module and RoleModule separate.** A Module is reusable; RoleModule is a role-specific requirement/provision.
- **Keep role eligibility separate from answer matching.** `RoleAssignment` determines eligible role relationships; matching strategies compare compatible answers.
- **Use IDs, not display names, for relationships.**
- **Backend validation is authoritative.** Client-side validation improves UX but cannot replace it.
- **Handle empty, loading, error, and forbidden states** on every page.
- **Protect destructive operations** with confirmation and clear feedback.
- **Do not expose user answers or private profile data** in the admin UI unless a separately authorized API is introduced.
- **Do not assume undocumented endpoints exist.** The current API list does not establish user moderation, chat administration, subscriptions, audit logs, or analytics endpoints.

## Previous React admin implementation

These features describe the previous React dashboard. Porting and validating them in the imported Angular app remains pending.

- Email/password sign-in checks the platform role. Local Vite proxies `/api`, and a protected request that receives a 401 shares a refresh attempt and retries with the renewed access token.
- Role Schemas supports create, edit, delete, activation and dynamic profile fields. Matching settings saves assigned target roles and configures REQUIRE entries for reusable modules. The backend maintains the corresponding PROVIDE entries.
- Module catalogue supports create, edit and removal. Propagation Hints uses the selected role’s propagation preview. Active roles also have an onboarding schema preview.

The role configuration can support the two-member chat acceptance test. Once the members match, use their member tokens for [socket and HTTP verification](backend/test/README.md#verify-live-chat-after-deployment). The admin dashboard has no socket setup step.

## Pending verification and backend follow-up

- On the target deployment, verify admin refresh across access-token expiry, ordinary-member denial at dashboard entry, and a fresh two-role setup through to a mobile match.
- The unscoped `GET /api/admin/roles/hints` handler expects a role ID absent from that route. The admin uses `GET /api/admin/roles/:id/propagation-preview`. The backend owner can define or retire the unscoped route.
- Member messaging, media and account deactivation are member-facing features. The server exposes no corresponding admin moderation or billing workflow.
