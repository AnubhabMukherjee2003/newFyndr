# Finder API — EC2 Deployment & Postman Test Guide

This guide accompanies **Finder_Postman_Collection.json**. The collection contains the 102 request events recorded in the latest local E2E log, ordered by scenario phase. The log reports **112 checks passed, 0 failed, 0 skipped**, with cleanup PASS. This is a strong regression baseline, not a guarantee that every route in the repository is represented.

## 1. Before importing

1. Deploy the backend to EC2 and confirm the API is reachable from your machine.
2. Prefer HTTPS through Nginx/Caddy/ALB with a domain and TLS certificate. Do not expose a raw Node port publicly unless your security group and deployment design require it.
3. Confirm production environment variables, database URL, JWT secrets, CORS allowlist, upload provider, and process manager are set. Never use the disposable QA database credentials in production.
4. Run database migrations against the intended deployment database before testing. Take a backup first if this is not a disposable database.
5. Import the collection into Postman. Open collection variables and set:
   - `baseUrl`: origin only, e.g. `https://api.your-domain.example` (no trailing slash and no `/api`). If you intentionally expose port 4000, use `http://EC2_PUBLIC_IP:4000` only for a temporary controlled test.
   - `adminEmail`: must equal `SEED_ADMIN_USERNAME` configured on the backend.
   - `adminPassword`: must equal `SEED_ADMIN_PASSWORD` configured on the backend.
   - `qaPassword`: a strong password to use for the test accounts registered by this collection.
6. Keep the collection private. Do not export tokens or passwords into a shared workspace.

> **Important:** The attached test log used a Supabase host and an explicitly confirmed disposable database. Do not point this Postman collection at a production/shared database unless you deliberately want to create QA roles, modules, users, answers and interactions there. The collection has no automatic cleanup step.

## 2. How variables and authentication work

The collection uses `{{baseUrl}}` for the deployed origin. Login response scripts save `accessToken` into the matching collection variable: `adminToken`, `founder1Token`, `founder2Token`, `employee1Token`, `employee2Token`, `employee3Token`, `investor1Token`, `investor2Token`, or `investor3Token`.

Create-role and create-module responses are inspected to capture their IDs. Role/module/answer IDs returned inside nested response objects are also captured when present. Feed page 1 and page 2 save `nextCursor` into `feedCursor1` and `feedCursor2`. Refresh requests rely on Postman's cookie jar to retain the refresh cookie for the same host. Do not manually paste a refresh token from logs.

The request order matters. Run requests in sequence, preferably using **Collection Runner**. If you run an individual request, make sure its prerequisite variables already exist. Some negative requests intentionally expect 400, 401, 404 or 409; a non-2xx response is not automatically a failure for those cases.

## 3. Chronological run order

| Folder | Purpose | Main expected outcomes |
|---|---|---|
| 01 — Authentication and access | Missing/invalid token and admin login | protected route rejects missing/invalid token; admin login returns access token |
| 02 — Register test users | Create Founder, Employee and Investor test accounts | registration returns 201 and sets refresh cookie |
| 03 — Roles | Create/list/get/update roles and invalid role payloads | create 201, list/get 200, update 200, duplicate 409, invalid 400 |
| 04 — Module catalogue | Create representative module contracts and test invalid contracts | create 201, catalogue reads 200, invalid contract 400, duplicate key 409 |
| 05 — Role eligibility and requirements | Configure source/target roles and REQUIRE/PROVIDE propagation | assignment and requirement creation succeed; self-assignment is rejected |
| 06 — User onboarding | Login test users, inspect profile, assign role, read onboarding schema | login and profile 200; role assignment 200; schema exposes role modules |
| 07 — Module answers, refresh and profile | Submit valid and invalid typed answers, refresh session, update/delete profile photo | valid answers 200; invalid payloads rejected; refresh 200; photo update/delete 200 |
| 08 — Feed, pagination and PASS | Page through feed, check scores, pass a candidate, inspect Founder/Investor feeds | feed 200, cursor pagination, PASS returns `{"passed":true}` |
| 09 — Refresh token checks | Invalid refresh and valid cookie refresh | invalid refresh rejected; valid cookie refresh 200 |
| 10 — Answer and module lifecycle | Delete an answer, delete REQUIRE row, verify PROVIDE deletion restriction, deactivate used module | answer/REQUIRE deletion succeeds; PROVIDE deletion safely rejected; used module deactivates |

## 4. Key request body examples

The collection contains the complete request bodies from the scenario log. These are the main shapes to understand while testing manually.

### Register

`POST {{baseUrl}}/api/auth/register`

```json
{
  "name": "QA Founder 1",
  "email": "qa+founder-1@finder.local",
  "password": "{{qaPassword}}"
}
```

### Login

`POST {{baseUrl}}/api/auth/login`

```json
{
  "email": "{{adminEmail}}",
  "password": "{{adminPassword}}"
}
```

For a normal QA user, use its `qa+...@finder.local` address and `{{qaPassword}}`.

### Create a role

`POST {{baseUrl}}/api/admin/roles`

```json
{
  "roleName": "QA Founder",
  "description": "QA scenario role",
  "isActive": true,
  "profileTemplate": {}
}
```

### Create a module

`POST {{baseUrl}}/api/admin/modules`

```json
{
  "key": "qa_skills",
  "name": "QA Skills",
  "providerQuestion": "Which skills can you provide?",
  "inputType": "MULTI_SELECT",
  "valueType": "STRING_ARRAY",
  "options": [
    { "value": "react", "label": "React" },
    { "value": "node", "label": "Node" }
  ],
  "defaultMatchStrategy": "SET_OVERLAP",
  "isActive": true
}
```

Other logged module examples cover `TEXT`, `TEXTAREA`, `SINGLE_SELECT`, `NUMBER`, `RANGE`, and `BOOLEAN`, with `STRING`, `NUMBER`, `STRING_ARRAY`, `NUMBER_RANGE`, and `BOOLEAN` value types.

### Set roles a role can discover

`PUT {{baseUrl}}/api/admin/roles/{{roleFounderId}}/assigned-roles`

```json
{
  "targetRoleIds": [
    "{{roleEmployeeId}}",
    "{{roleInvestorId}}"
  ]
}
```

### Add a requirement

`POST {{baseUrl}}/api/admin/roles/{{roleFounderId}}/requirements`

```json
{
  "targetRoleId": "{{roleEmployeeId}}",
  "moduleId": "{{moduleSkillsId}}",
  "requirementQuestion": "Which skills should the employee have?",
  "matchStrategy": "SET_OVERLAP",
  "weight": 0.7
}
```

### Assign the logged-in user a role

`POST {{baseUrl}}/api/users/me/role`

```json
{
  "roleSchemaId": "{{roleFounderId}}"
}
```

### Submit module answers

`PUT {{baseUrl}}/api/users/me/module-answers`

```json
{
  "answers": [
    { "roleModuleId": "{{roleFounder_skills_requireId}}", "value": ["react", "node"] },
    { "roleModuleId": "{{roleFounder_experience_requireId}}", "value": 3 },
    { "roleModuleId": "{{roleFounder_funding_range_requireId}}", "value": { "min": 8, "max": 12 } },
    { "roleModuleId": "{{roleFounder_relocation_requireId}}", "value": true }
  ]
}
```

The actual roleModule IDs are created by your deployed API. The collection attempts to capture IDs from returned nested role-module data. If a variable remains empty, run the relevant role assignment/requirement request first and inspect its response; do not paste IDs from the old local log because your deployed database will generate different IDs.

### Feed and cursor pagination

`GET {{baseUrl}}/api/feed?limit=2` then the next requests use `cursor={{feedCursor1}}` and `cursor={{feedCursor2}}`. The test script saves each `nextCursor` response automatically. Feed requests use the active user token, so make sure the corresponding login has run first.

### PASS interaction

`POST {{baseUrl}}/api/interactions/pass/{{employee2UserId}}`

No JSON body is required in the scenario log. Expected response shape:

```json
{ "passed": true }
```

### Profile photo URL update

`POST {{baseUrl}}/api/users/me/profile-photo`

```json
{
  "profilePhotoUrl": "https://example.test/qa-employee.png"
}
```

The log demonstrates a URL-based JSON update, not a multipart image upload route.

## 5. Endpoint inventory represented in the collection

| Method | Endpoint | Use |
|---|---|---|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Login and obtain access token |
| POST | `/api/auth/refresh` | Refresh using refresh cookie; invalid body-token negative case also included |
| GET | `/api/users/me` | Current user profile |
| POST | `/api/users/me/role` | Assign role to current user |
| GET | `/api/roles/:roleId/onboarding-schema` | Fetch onboarding schema |
| PUT | `/api/users/me/module-answers` | Submit typed module answers |
| DELETE | `/api/users/me/module-answers/:roleModuleId` | Delete an answer |
| POST / DELETE | `/api/users/me/profile-photo` | Update/delete profile photo URL |
| GET | `/api/modules` | Public active module catalogue |
| GET / POST / PATCH | `/api/admin/roles` and `/api/admin/roles/:id` | Admin role CRUD/list/detail |
| PUT | `/api/admin/roles/:id/assigned-roles` | Configure role eligibility |
| POST | `/api/admin/roles/:id/requirements` | Add a role requirement |
| DELETE | `/api/admin/roles/role-modules/:id` | Delete role-module configuration |
| GET / POST / DELETE | `/api/admin/modules` and `/api/admin/modules/:id` | Admin module catalogue and deactivation |
| GET | `/api/admin/modules/:id` | Module detail |
| GET | `/api/feed` | Candidate feed and cursor pagination |
| POST | `/api/interactions/pass/:candidateId` | Pass candidate |

This inventory is derived from the attached scenario log. It is not a complete route manifest for the source repository. Routes not exercised in that log (for example, any LIKE/match retrieval, chat, or other user/profile endpoints) are intentionally not invented here.

## 6. Recommended first deployment smoke test

Before running the entire collection against the deployed API:

1. Run only `GET /api/modules` and confirm a 200 response.
2. Run admin login and verify `adminToken` is populated.
3. Run `GET /api/admin/roles` and confirm admin authorization works.
4. Register one disposable QA user, login, and call `GET /api/users/me`.
5. Only after these pass, run the complete ordered collection against a disposable/staging database.

## 7. Data and cleanup warning

The collection creates persistent records and deliberately has **no cleanup request**. Do not run it repeatedly on a production database. For repeatable testing, create a separate staging database/project, or use the existing QA-prefixed cleanup SQL only after confirming it targets the same disposable database and only QA-prefixed rows. Never use broad `TRUNCATE` statements on a shared or production database.

## 8. Expected result baseline

The attached 2026-12-14 scenario log reports 112 checks passed, 0 failed, 0 skipped, and cleanup verification showed zero QA users/roles/assignments/modules/role-modules/answers/interactions while one dedicated test-admin row remained. The Postman collection is intended to reproduce the API workflow on the deployed host; exact response data and generated IDs will differ.

Set these backend environment variables before deployment:

```env
SEED_ADMIN_USERNAME="test-admin@finder.local"
SEED_ADMIN_PASSWORD="your-deployment-admin-password"
```

On server startup, the backend creates or promotes this account as `ADMIN` if it does not exist.
