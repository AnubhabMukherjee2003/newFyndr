# Fyndr Admin Panel --- Migration & Implementation Plan

## Purpose

This is the implementation brief for an AI coding assistant working in
the existing Angular admin-panel repository. Update the current panel to
use the dynamic Finder backend model while preserving the existing
application structure and UI conventions where practical.

**This document records the original migration plan.** The implementation status at the end supersedes the historical mock-page requirements. Before coding, inspect the current frontend and backend
source. Actual controllers, validators, DTOs, Prisma models, and
response shapes are authoritative. Do not invent API fields or
capabilities.

## 1. Existing application and principles

The existing admin panel is an Angular application using standalone
components, Angular Router, signals, `HttpClient`, Tailwind CSS,
SweetAlert2, and shared UI components such as the table component.

The old panel assumes fixed roles and separate masters (Category, Role,
Skill, Stage, Matching Rules). The backend now uses dynamic Role Schemas
and reusable Modules. Replace the old fixed-role assumptions in the new
configuration UI.

Implementation principles:

-   Work in the existing Angular application; do not replace it with
    another framework.
-   Preserve the current layout, login, route guard, authentication
    service/interceptor, and useful shared components.
-   Follow existing Angular and styling conventions.
-   Put HTTP calls in services and use typed TypeScript DTOs based on
    verified backend contracts.
-   Implement loading, empty, validation, success, and error states.
-   Do not silently use mock data in areas that are supposed to be
    backed by the API.
-   Do not delete legacy page components merely because their navigation
    links are hidden.
-   Avoid unrelated refactors.

## 2. Navigation and page structure

The sidebar must expose **exactly four main destinations**:

1.  **Dashboard** --- live member, role, interest and match counts
2.  **User Management** --- mock data
3.  **Configuration Management** --- real backend integration
4.  **Feature Toggle** --- mock data

Configuration Management has exactly two internal tabs:

-   **Role Schema Master**
-   **Module Master**

Do not expose Category Master, Role Master, Skill Master, Stage Master,
or Matching Rules as separate sidebar destinations. Their old
responsibilities are superseded by the dynamic module/role-schema
configuration.

Keep these legacy page components in the repository, but remove their
sidebar links:

-   Subscription
-   Revenue
-   CMS
-   Notifications
-   Package System

Existing routes may remain if that is least disruptive, but these pages
must not appear in the main navigation.

The old **Admin Management** page is a separate legacy
admin-user/permission feature. It is not Role Schema Master. Do not
repurpose it or expose it in the main sidebar for this task.

Create/adapt one route such as `/admin/configuration` for Configuration
Management. Preserve the existing protected `/admin` layout and guard.

## 3. Authentication remains real

Authentication is not mock data.

-   Preserve the existing login page and real backend authentication.
-   Preserve/adapt `AuthService`, `authGuard`, and the HTTP interceptor
    to the current backend contract.
-   Keep admin routes protected.
-   Admin configuration endpoints require an authenticated platform
    administrator (`User.role === ADMIN`).
-   Inspect the actual token/header handling. Do not assume a new cookie
    or token mechanism.
-   Do not weaken authorization or route protection.

## 4. The three mock-data pages

Only the following three pages use mock/static frontend data in this
phase:

### Dashboard

Keep the existing dashboard UI and visual style. Use static sample
metrics, cards, charts, and summaries. Do not call analytics endpoints
unless a verified endpoint is explicitly in scope. Keep mock data
isolated for later replacement.

### User Management

Keep the existing user-management page as a mock-data UI. Use static
sample users for table rows, search, filters, and local interactions. Do
not call real APIs for activate/deactivate, ban/suspend, impersonation,
or other account-changing operations. If actions are demonstrated, they
must only update local mock state and the page must be clearly marked as
demo/mock.

The current backend does not provide the admin user-management APIs
needed for a real implementation. A self-service account-deactivation
endpoint, if present, is not an admin user-management API.

### Feature Toggle

Keep the existing feature-toggle page mock-only. Example toggles may
include investor mode, chat, category/geography features, or existing
toggle concepts in the old UI. Interactions update local state only. Do
not imply production features were changed.

## 5. Configuration Management

Create one parent page with two tabs:

``` text
Configuration Management
├── Role Schema Master
└── Module Master
```

Both tabs use real backend data and verified API contracts. Do not
silently fall back to hardcoded roles/modules.

## 6. Module Master

### Purpose and layout

Manage reusable canonical Modules. A Module defines a reusable data
field and answer contract that can be referenced by multiple Role
Schemas.

Use a list/table plus detail-editor pattern:

-   Load modules from the backend.
-   Provide search/filtering where useful.
-   Support create, view/edit, and delete only where the backend
    supports them.
-   Selecting a module opens its editor in a detail area, drawer, or
    modal consistent with the existing UI.
-   Show input type, value type, matching strategy, options, and
    provider question where applicable.

### Known model fields/concepts

Build the form from the verified backend schema. Known concepts include:

-   Name
-   Description
-   Input type
-   Canonical value type
-   Options (where relevant)
-   Provider question (`providerQuestion`)
-   Matching strategy
-   Other fields only if present in the real API contract

Known input types:

-   `TEXT`
-   `TEXTAREA`
-   `SINGLE_SELECT`
-   `MULTI_SELECT`
-   `NUMBER`
-   `RANGE`
-   `BOOLEAN`

Known canonical value types:

-   `STRING`
-   `STRING_ARRAY`
-   `NUMBER`
-   `BOOLEAN`
-   `NUMBER_RANGE`

Known matching strategies:

-   `NONE`
-   `EXACT_MATCH`
-   `SET_OVERLAP`
-   `BOOLEAN_EQUAL`
-   `NUMERIC_MIN`
-   `RANGE_OVERLAP`

Verify required fields, options shape, enums, and validation rules
before implementing requests.

### Static value-type recommendation

Add a static frontend helper that recommends a compatible canonical
value type based on input type. It is guidance only and must never
silently overwrite the admin's selection.

  Input type        Suggested value type
  ----------------- ----------------------
  `TEXT`            `STRING`
  `TEXTAREA`        `STRING`
  `SINGLE_SELECT`   `STRING`
  `MULTI_SELECT`    `STRING_ARRAY`
  `NUMBER`          `NUMBER`
  `RANGE`           `NUMBER_RANGE`
  `BOOLEAN`         `BOOLEAN`

Show the recommendation near the value-type control. Allow a different
choice if the backend permits it.

### Static matching-strategy recommendation

Add a **Matching Strategy Recommendation** helper. It recommends a
strategy and briefly explains why, but the admin must explicitly select
it.

  Value type / semantics                            Suggested strategy
  ------------------------------------------------- --------------------
  String / exact categorical answer                 `EXACT_MATCH`
  String array / multi-select skills or interests   `SET_OVERLAP`
  Boolean                                           `BOOLEAN_EQUAL`
  Number with minimum-threshold semantics           `NUMERIC_MIN`
  Numeric range                                     `RANGE_OVERLAP`
  Field should not affect matching                  `NONE`

Do not assume every numeric field is a minimum threshold. Do not
automatically change the selected strategy. Keep recommendation logic in
a small testable helper.

## 7. Role Schema Master

### Purpose

Manage dynamic personas/roles such as Founder, Investor, Builder, and
any new schemas created later. These are examples, not a fixed enum. Do
not hardcode a three-role-only interface.

Each Role Schema includes a `profileTemplate`. Do not invent its JSON
shape; inspect the backend schema and onboarding response.

### Role list

Load Role Schemas from the backend and support create, view, edit, and
delete only as allowed by backend constraints. Use backend IDs as stable
identifiers, not role names.

### Three-step create/edit wizard

#### Step 1 --- Basic Details

Collect the verified basic fields:

-   Role name
-   Description
-   `profileTemplate`

Provide a structured profile-template editor where practical, with a
JSON preview/advanced view. The accepted structure must come from
backend models, validators, examples, or onboarding-schema response.

-   Validate JSON if raw JSON editing is provided.
-   Show useful validation errors.
-   Preserve supported unknown fields when editing; do not destructively
    rebuild the object from only visible fields.
-   Let the admin review the template before saving.

#### Step 2 --- Assigned Roles

Allow the admin to select from the available Role Schemas returned by
the backend.

-   Support multiple target roles if the backend contract allows it.
-   Make it clear which role is being configured and which roles are its
    eligible/assigned targets.
-   Save using the verified assigned-role API contract.
-   Do not hardcode Founder, Investor, Builder as the only choices.

#### Step 3 --- Module Configuration

Use a two-column layout:

``` text
┌──────────────────────────────┬──────────────────────────────┐
│ REQUIREMENTS                 │ PROVIDED DATA                │
│                              │                              │
│ Modules this role needs      │ Data this role supplies      │
│ from eligible target roles   │ to other roles               │
│                              │                              │
│ [Add Requirement]            │ Backend-propagated mappings  │
│                              │ grouped by target role       │
└──────────────────────────────┴──────────────────────────────┘
```

**Left: Requirements (`REQUIRE`)**

-   List requirements for the current Role Schema.
-   Add a requirement by selecting an existing canonical Module from
    Module Master.
-   Allow edit/remove where supported by the backend.
-   The requirement has role-specific question text on `RoleModule`.
-   Configure matching strategy and weight only if accepted by the
    current API.
-   Avoid duplicates unless the backend explicitly permits them.
-   Explain that a requirement describes what this role wants from a
    compatible target role.

**Right: Provided Data (`PROVIDE`)**

-   Display provider mappings created/maintained by the backend as a
    consequence of requirements and role assignments.
-   Group mappings by target role. This grouping is the chosen UI
    design.
-   Use the canonical Module's `providerQuestion` as the provider-facing
    question where appropriate.
-   Treat propagated provider mappings as backend-managed/read-only in
    this panel.
-   Do not add a manual "Create Provider" action unless the backend
    explicitly supports it.
-   Allow canonical Module editing through Module Master, not by editing
    the provider mapping's module definition inline.

### Propagation preview and confirmation

Before applying requirement changes:

1.  Call the role-specific propagation-preview endpoint if it exists in
    the current backend.
2.  Display which target roles/provider mappings will be affected.
3.  Keep preview read-only.
4.  Require explicit confirmation before submitting the requirement
    changes.
5.  After success, refresh role details and provider mappings.
6.  If submission fails, preserve the admin's unsaved form state and
    show the error.

### Onboarding schema preview

Add a **Preview Onboarding** action on a Role Schema.

-   Fetch the actual onboarding schema from the backend.
-   Render a read-only preview based on the returned schema.
-   Do not submit answers or create a user.
-   Do not hardcode fields.
-   Handle unsupported field types gracefully.

## 8. Known backend endpoints and concepts to verify

These endpoints were discussed previously. Treat this list as a
discovery checklist, not as a replacement for source inspection. Verify
HTTP methods, exact paths, parameters, DTOs, response shapes,
validation, pagination, and errors.

### Role Schema/admin role endpoints

-   `GET /api/admin/roles`
-   `POST /api/admin/roles`
-   `GET /api/admin/roles/:id`
-   `PATCH /api/admin/roles/:id`
-   `DELETE /api/admin/roles/:id`
-   `PUT /api/admin/roles/:id/assigned-roles`
-   `POST /api/admin/roles/:id/requirements`
-   `PATCH /api/admin/roles/role-modules/:roleModuleId`
-   `DELETE /api/admin/roles/role-modules/:roleModuleId`
-   `GET /api/admin/roles/:id/propagation-preview`

### Module endpoints

-   `GET /api/admin/modules`
-   `POST /api/admin/modules`
-   `GET /api/admin/modules/:id`
-   `PATCH /api/admin/modules/:id`
-   `DELETE /api/admin/modules/:id`

### Onboarding preview

-   `GET /api/roles/:id/onboarding-schema`

### Domain concepts

-   `RoleSchema`: dynamic persona/role with `profileTemplate`.
-   `RoleAssignment`: source role → eligible target roles.
-   `Module`: reusable canonical definition and answer contract.
-   `RoleModule`: role/module configuration with `REQUIRE` or `PROVIDE`
    direction.
-   `UserModuleAnswer`: current JSON answer for a user and RoleModule.
-   `providerKey` for PROVIDE rows is understood to be
    `targetRoleId:moduleId`; verify exact usage.
-   One source role may require the same module from multiple target
    roles; a target role has a shared PROVIDE row per module.
-   `REQUIRE` question text belongs to RoleModule.
-   `PROVIDE` question text comes from `Module.providerQuestion`.
-   Matching compares a REQUIRE answer with a candidate PROVIDE answer
    for the same canonical Module using strategy and weight.
-   Feed scoring and onboarding submission are outside this admin UI
    task, except for the read-only onboarding preview.

**Do not build against `/api/admin/roles/hints`** based on the
previously reviewed README note that its route parameter may be
broken/missing. Verify the current source and prefer the role-specific
propagation-preview endpoint.

## 9. Suggested Angular structure

Adapt names to existing conventions; this is a suggested separation of
concerns:

``` text
admin/src/app/
├── components/admin/
│   ├── configuration-management/
│   │   ├── configuration-management.component.ts
│   │   ├── role-schema-master/
│   │   │   ├── role-schema-list/
│   │   │   ├── role-schema-wizard/
│   │   │   ├── role-module-configuration/
│   │   │   ├── propagation-preview/
│   │   │   └── onboarding-preview/
│   │   └── module-master/
│   │       ├── module-list/
│   │       ├── module-editor/
│   │       └── matching-strategy-assistant/
│   ├── dashboard/
│   ├── user-management/
│   └── feature-toggle/
├── services/
│   ├── admin-role-schema.service.ts
│   └── admin-module.service.ts
└── models/
    ├── role-schema.models.ts
    └── module.models.ts
```

A single `AdminConfigurationService` is also acceptable if that fits the
current code better. Avoid unnecessary component/service fragmentation.

Services should encapsulate HTTP calls and typed DTOs. Keep mock data
out of real configuration services. Inspect the existing
`ResolverService` before adding wrappers so API base URLs and
conventions are not duplicated.

## 10. Existing source areas to inspect/update

Inspect and update where appropriate:

-   `admin/src/app/app.routes.ts`
-   `admin/src/app/components/admin/sidebar/sidebar.component.ts`
-   `admin/src/app/components/admin/sidebar/sidebar.component.html`
-   `admin/src/app/components/admin/admin-layout.component.ts` and
    template
-   Dashboard, User Management, and Feature Toggle components
-   Legacy Category Master, Role Master, Skill Master, Stage Master, and
    Matching Rules components
-   Legacy Subscription, Revenue, CMS, Notifications, and Package System
    components
-   `ResolverService`
-   `AuthService`, `authGuard`, and authentication interceptor
-   Shared table and reusable UI components

Specific guidance:

-   Update `sidebar.component.ts` so only the four required main
    destinations appear.
-   Update `app.routes.ts` for Configuration Management while retaining
    the protected admin layout.
-   Reuse old styles/components where useful, but do not carry forward
    fixed-role assumptions or old global matching-rule fields.
-   Do not repurpose Admin Management as Role Schema Master.
-   Keep hidden legacy pages in the project.

## 11. UX requirements

-   Preserve the current admin visual language: spacing, typography,
    cards, tables, buttons, modal patterns, and responsive behavior.
-   Make the two Configuration Management tabs clear.
-   The Role Schema wizard must show its current step and allow backward
    navigation without losing entered data.
-   Requirements and Provided Data should sit side by side on wide
    screens and stack on narrow screens.
-   Group Provided Data by target role.
-   Clearly label `REQUIRE` and `PROVIDE` and explain their direction.
-   Confirm destructive actions.
-   Show propagation preview before final confirmation.
-   Use accessible labels, keyboard-friendly controls, and clear
    validation.
-   Avoid excessive nested modals.
-   Clearly mark mock/demo pages as mock data.

## 12. Data integrity and edge cases

Handle:

1.  No Role Schemas exist.
2.  No Modules exist.
3.  A role has no assigned target roles.
4.  A role has assignments but no requirements.
5.  A requirement is removed and provider mappings are recalculated by
    the backend.
6.  A canonical Module is edited after being referenced by Role Schemas.
7.  A role/module cannot be deleted due to backend references or
    constraints.
8.  Duplicate submissions and rapid repeated clicks.
9.  Network/API failures during CRUD, assignment, preview, and
    requirement operations.
10. Invalid `profileTemplate` JSON.
11. Unsupported onboarding field types.
12. Empty propagation preview.
13. A selected target role becomes unavailable before save.
14. Backend validation rejects a locally valid form.

After successful mutations, refresh authoritative backend data. Do not
leave optimistic UI state inconsistent with the server.

## 13. Test checklist

### Navigation and auth

-   [ ] Real login still works.
-   [ ] Unauthenticated users cannot access `/admin/*`.
-   [ ] Sidebar contains only Dashboard, User Management, Configuration
    Management, Feature Toggle.
-   [ ] Configuration Management has exactly Role Schema Master and
    Module Master tabs.
-   [ ] Legacy pages remain in the repository but are absent from
    sidebar navigation.

### Mock pages

-   [ ] Dashboard renders without analytics API calls.
-   [ ] User Management uses mock users and no unsupported admin-user
    APIs.
-   [ ] Feature Toggle updates local mock state only.
-   [ ] Mock/demo status is clear.

### Module Master

-   [ ] List/create/edit/delete use verified backend contracts.
-   [ ] Input/value types and options render correctly.
-   [ ] Provider question is edited on the canonical Module.
-   [ ] Static value-type suggestion works.
-   [ ] Static matching-strategy suggestion works and does not silently
    overwrite selection.
-   [ ] API validation errors are visible.

### Role Schema Master

-   [ ] Role list is dynamic.
-   [ ] Three-step create/edit flow works.
-   [ ] Basic details and profileTemplate use the real contract.
-   [ ] Assigned roles load/save dynamically.
-   [ ] Requirements select existing canonical Modules.
-   [ ] Requirement questions are role-specific.
-   [ ] Provided mappings are read-only and grouped by target role.
-   [ ] Propagation preview is read-only and precedes confirmation.
-   [ ] Mutations refresh provider mappings.
-   [ ] Onboarding preview renders the returned schema without
    submitting it.

### Quality

-   [ ] No hardcoded Founder/Investor/Builder-only assumptions in new
    configuration UI.
-   [ ] No legacy global matching-rule fields in the new matching
    helper.
-   [ ] TypeScript/lint checks pass.
-   [ ] Angular production build passes.
-   [ ] No console errors or unhandled observable errors.
-   [ ] Responsive behavior works.

## 14. Recommended implementation order

1.  Inspect current frontend and backend
    routes/controllers/DTOs/validators.
2.  Record exact API contracts and resolve discrepancies with this plan.
3.  Update sidebar and routing.
4.  Verify real authentication and route protection.
5.  Build Configuration Management parent page and two tabs.
6.  Implement Module Master and static recommendation helpers.
7.  Implement Role Schema list and three-step wizard.
8.  Implement assigned-role selection and two-column
    Requirements/Provided Data.
9.  Add propagation preview and confirmation.
10. Add read-only onboarding schema preview.
11. Verify the three mock pages remain mock-only.
12. Run formatting, lint/type checks, and production build; fix
    regressions.

## 15. Final instruction to the coding LLM

Implement the complete migration in the existing repository. Do not stop
after a plan, wireframe, or placeholder components.

Inspect the current frontend and backend first. Treat source code and
validation schemas as authoritative if they differ from this document.
Complete the UI, connect both configuration areas to verified backend
APIs, preserve real authentication, retain the three mock-data pages,
and verify the application builds.

At completion, report:

-   Files created/modified
-   Features implemented
-   Backend endpoints actually used
-   API/backend gaps discovered
-   Build/test commands run and results
-   Remaining limitations

## Discover and membership catalog

The dashboard, member management, Discover minimum and plan catalog now use persisted backend data. Prices and benefits can be published to Match. Revenue reporting remains pending; Razorpay checkout is implemented and requires deployment acceptance. Structured plan entitlements and mobile Cashfree verification are implemented.

## Membership and discounts

Implemented plan assignment and expiry, plan filtering and membership history for member management, plus scheduled discounts managed in Discover & plans. Razorpay-hosted checkout is implemented; financial reporting, refunds and invoices remain pending. Plan limits, likes access and rewind are enforced by the backend and configured through Discover & plans.

See the [admin README](admin/README.md) and [backend deployment checklist](backend/README.md#deployment-and-api-acceptance) for current configuration, migration order and acceptance checks.

## Membership UI and paid checkout follow-up

The admin catalogue remains authoritative for mobile entitlements, price and active plan name. The Free header opens Plans using Go plus the preferred paid plan name and a crown. Active paid memberships display their actual name with a crown. Member assignment remains an authorized manual grant and is independent of payment. The app's government verification badge derives from Cashfree, separate from manual admin review. The mobile trust score uses identity, saved commitment and uploaded intro video equally. The new backend payment migration, Razorpay credentials and webhook need deployment; see [checkout integration](backend/README.md#razorpay-membership-checkout).

## Mobile startup and notification release handoff

The current community release uses the existing role assignments, member records and plan capabilities managed in admin. The mobile startup timeout, optimistic chat queue, unread bell and foreground notification banners are implemented in the mobile app. The backend adds authenticated unreadCount and notice:changed without adding any admin controls or database migrations. The notification response continues to mask liker identity according to the plan. See the [current client plan](implementation_plan_client.md#startup-chat-queue-and-notifications-follow-up) and [two-member test](backend/test/README.md#verify-optimistic-chat-and-notifications); the older mock-page checklist above remains historical.

## Member role-change behavior

The administrator's active schemas, role assignments, profile templates and module questions remain the source for the next onboarding flow. A mobile member switching roles resets unmatched likes, Super Likes and passes in both directions, role data and answers, and corresponding like notices. Mutual matches and chat history continue, with recalculated scores and preserved membership usage. The same-role assignment is idempotent. Affected clients receive matching:changed. This policy requires no new admin controls or schema migration. The [current role-change contract](backend/README.md#role-change-semantics) and [disposable-member acceptance scenario](backend/test/README.md#verify-role-change-with-disposable-members) cover the deployed behavior after the updated backend is restarted.

## Daily matches and content management (current)

Discover & plans now includes a separate daily mutual-match quota. The Free limit is administrator-configurable, priced plans have unlimited swipes and mutual matches, and a pending reciprocal pair is promoted when both members regain allowance. The mobile upgrade target comes from the popular published paid plan or highest-priced paid plan, and the current paid membership name comes from the catalogue.

Content management is connected to the backend for Terms of Service, Privacy Policy, sign-in/signup notice and FAQ answers. The visual editor supports rich-text formatting, headings, lists and undo/redo. Mobiles render the same validated formatting with plain-text support. The introductory video viewer and byte-range streaming are active in code; the next device build includes the native player. Publish only approved policy and help text.

Deployment requires the daily-match migration and updated backend/admin/client. Formatted content and video range support require no additional schema changes. The browser editor flow and admin build passed. See [admin instructions](admin/README.md#daily-matches-and-visual-content-management) and [backend handoff](backend/README.md#current-deployment-handoff).
