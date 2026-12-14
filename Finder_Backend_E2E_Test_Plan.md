# Finder Backend: End-to-End Scenario Test Plan

## Objective

Create a repeatable end-to-end test that exercises Finder through its HTTP APIs using `curl`, records readable request/response logs, and removes **only the records created by this test** afterward.

The current database is being cleared manually before the first run. Do not assume it will always be empty.

## 1. Inspect Before Implementing

- Re-read the current routes, controllers, services, Prisma schema, and `.env` configuration.
- Use the actual request/response contracts in the code. Do not invent API payloads.
- Confirm the configured `DATABASE_URL` is a disposable development/test database before running SQL or cleanup.
- Do not change production code or API contracts just to make the test pass. Report bugs separately.
- The README's existing smoke-test claims are not proof that every endpoint works.

## 2. Required Test Files

Create a `test/` folder alongside `src/`:

```text
backend/
├── src/
├── test/
│   ├── admin.sql
│   ├── run-scenario.sh
│   ├── cleanup.sql
│   ├── logs/
│   │   └── .gitkeep
│   └── README.md
```

Add generated logs to `.gitignore`, for example:

```gitignore
/test/logs/*.log
```

Use Bash + `curl` for API calls. Use `jq` to parse JSON and `psql` for the SQL setup/cleanup. Check that required tools exist before starting.

## 3. Admin Setup SQL

Create `test/admin.sql` to insert one dedicated test administrator:

- Email: `test-admin@finder.local`
- Name: `Finder Test Admin`
- Role: `ADMIN`
- Use a bcrypt password hash compatible with the application's existing `bcrypt.compare()` login.
- Do not store a plaintext password in SQL.
- Make the insert repeatable/idempotent.
- Use a dedicated test account; do not modify or promote a real administrator.

Generate the bcrypt hash using the project's installed `bcrypt` package in the runner, then pass it to `psql` as a safely quoted variable. The SQL file should use that variable for `passwordHash`.

Document the test login password in `test/README.md` as a local-only test credential. Never reuse it outside a disposable local database.

## 4. Scenario Data

Use clearly identifiable test-only records:

- Roles: `QA Founder`, `QA Employee`, `QA Investor`
- Module keys: prefix every key with `qa_`
- User emails: `qa+<scenario-name>@finder.local`

Create three users for each persona where useful, so the scenario can test multiple outcomes:

- Founder users
- Employee users
- Investor users

Use unique names, emails, and passwords for every account. Register users through the public registration API; do not insert normal users directly through SQL.

## 5. End-to-End API Flow

The runner must execute the following steps in order. Capture IDs and access tokens from actual API responses; never hardcode generated database IDs.

### A. Preflight and admin authentication

- Verify the API is reachable.
- Verify `DATABASE_URL` points to the intended disposable database.
- Run `test/admin.sql`.
- Log in as the test administrator.
- Verify a missing token is rejected on protected endpoints.
- Verify a normal user cannot access admin endpoints.

### B. Create roles

Using admin APIs:

- Create Founder, Employee, and Investor roles.
- List roles and fetch each role by ID.
- Update a role and verify the updated value.
- Try duplicate role names and invalid role payloads; expect a client error.
- Verify inactive roles are not available for normal onboarding.

### C. Create modules

Create representative modules that cover all supported value/input contracts:

| Input type | Value type | Example |
|---|---|---|
| `TEXT` | `STRING` | Industry |
| `TEXTAREA` | `STRING` | Founder bio / project description |
| `SINGLE_SELECT` | `STRING` | Work mode |
| `MULTI_SELECT` | `STRING_ARRAY` | Skills |
| `NUMBER` | `NUMBER` | Years of experience |
| `RANGE` | `NUMBER_RANGE` | Funding range |
| `BOOLEAN` | `BOOLEAN` | Willing to relocate |

Use compatible match strategies:
- `EXACT_MATCH`
- `SET_OVERLAP`
- `NUMERIC_MIN`
- `RANGE_OVERLAP`
- `BOOLEAN_EQUAL`
- `NONE`

Also test invalid contracts:
- Input/value type mismatch.
- Select module without options.
- Duplicate option values.
- Options supplied to a non-select module.
- Incompatible match strategy.
- Duplicate module key.

Expect invalid requests to return a 4xx response, not 500. If they return 500, record it as a backend bug and continue where safe.

### D. Configure role eligibility and requirements

Configure a clear test matrix, for example:

- Founder can discover Employee and Investor.
- Employee can discover Founder.
- Investor can discover Founder.

Use the assigned-role API and requirement API. Add REQUIRE configurations for the relevant target roles. Confirm the backend automatically creates/reuses the corresponding PROVIDE configurations.

Test:
- Self-assignment of a role.
- Unknown/inactive target role.
- Requirement for an unassigned target role.
- Requirement referencing a missing/inactive module.
- Negative weight.
- Zero weight.
- Repeated requirement creation (should update/reuse rather than create duplicates).
- Role details and propagation preview.
- Update a REQUIRE configuration.
- Attempt to delete a configuration while answers exist; verify the expected safe rejection.

### E. Register and onboard users

Register test users through `/api/auth/register`, then log in and retain each access token.

For every persona:

- Fetch `/api/users/me`.
- Update profile fields.
- Assign the appropriate role.
- Fetch the public role list and onboarding schema.
- Submit answers using the normalized `roleModuleId` endpoint.
- Fetch `/api/users/me` again and verify saved answers.
- Fetch another user's public profile and verify private fields such as email and module answers are not exposed.
- Update and delete a profile photo if the endpoint supports it.

Use realistic answers covering every module type. Include valid boundary values, such as:
- Number equal to zero.
- Number equal to the required minimum.
- Empty string array, if allowed by the contract.
- Range where `min === max`.
- Boolean `false`.

Test invalid answers:
- Wrong JSON type.
- Invalid select option.
- Array containing an unavailable option.
- Range with `min > max`.
- Non-finite/invalid numeric input where representable.
- Answer using another role's `roleModuleId`.
- Duplicate answer entries in one batch.
- Empty answer batch.
- Missing role assignment.

Verify that changing a user's role clears or otherwise handles previous answers according to the implementation.

### F. Feed and matching

For each persona:

- Fetch `/api/feed`.
- Verify only eligible target roles appear.
- Verify the current user never appears in their own feed.
- Verify already-interacted users are excluded.
- Verify `SCORED` and `BASE` tiers.
- Verify score ordering and tie-breaking.
- Verify expected scores for exact, set-overlap, boolean, numeric-min, range-overlap, and `NONE`.
- Verify incomplete/unanswered requirements do not crash matching.
- Verify `limit` boundaries and invalid cursor handling.
- Fetch multiple pages using `nextCursor`; check for duplicate candidates or skipped candidates in a stable dataset.

### G. Interactions and matches

Test the full interaction lifecycle:

- Like another user; verify no match before a reciprocal like.
- Reciprocal like; verify both sides become a match.
- Fetch matches from both users.
- Pass another user; verify they disappear from that user's feed.
- Verify self-like and self-pass are rejected.
- Verify unknown target IDs return 404.
- Verify repeated like/pass requests do not create duplicate interaction rows.
- Verify a pass does not accidentally create a match.
- Verify a previously passed/liked interaction behaves consistently if updated.

### H. Remaining endpoints and authorization

Exercise every route listed in `README.md` and every additional route discovered in the actual route files, including:

- Auth register/login/refresh.
- User profile, role assignment, normalized answers, answer deletion, public profile, profile-photo operations.
- Public role listing and onboarding schema.
- Admin role CRUD, assigned roles, requirements, role-module update/delete, propagation preview.
- Public module listing and admin module CRUD/deactivation.
- Feed and interactions/matches.

For every admin-only route, verify both:
- Admin token succeeds for a valid request.
- Normal user token is rejected.

For protected routes, verify missing and invalid tokens are rejected.

Do not silently skip an endpoint. If an endpoint cannot be tested safely, record why in the final report.

## 6. Request and Response Logging

`test/run-scenario.sh` must create a timestamped log such as:

```text
test/logs/scenario-YYYYMMDD-HHMMSS.log
```

For every request, log a readable block containing:

- Step number and descriptive name.
- HTTP method and URL.
- Request headers (redact tokens/cookies/secrets).
- Request JSON body.
- HTTP status code.
- Response headers when useful.
- Pretty-printed response JSON.
- Expected result.
- `PASS` or `FAIL`.

At the end, print and log:
- Total checks.
- Passed checks.
- Failed checks.
- Skipped checks and reasons.
- Cleanup result.

Use clear section separators and timestamps. Do not log passwords, access tokens, refresh tokens, database credentials, or other secrets. Preserve logs even if a test fails.

## 7. Cleanup

Create `test/cleanup.sql` and invoke it automatically at the end of the run, including when a test fails (use a Bash `trap`).

Cleanup must delete **only records created by this scenario**, identified by the reserved QA prefixes and dedicated test-admin email. Do not use `TRUNCATE`, `DELETE FROM` without a restrictive condition, or broad database reset commands.

Delete in foreign-key-safe order:

1. `UserModuleAnswer` rows belonging to QA test users.
2. QA test users (their interactions should cascade; explicitly remove QA interactions if needed).
3. QA `RoleModule` rows.
4. QA `RoleAssignment` rows.
5. QA `RoleSchema` rows.
6. QA `Module` rows.
7. The dedicated `test-admin@finder.local` account, if created for this run.

Use a transaction. Verify that no QA-prefixed test records remain. Do not delete unrelated users, roles, modules, answers, or the developer's real admin account.

If cleanup fails, report it prominently and preserve the log. Never hide cleanup failure behind a successful test exit code.

## 8. Runner Behaviour

- Run against a local development server by default (`http://localhost:4000/api`); allow `BASE_URL` override.
- Do not start a second server if one is already running.
- Stop before setup if the database URL is missing or does not look like a local/test database. Require an explicit `ALLOW_TEST_DB=1` confirmation for destructive cleanup.
- Run setup, API scenarios, and cleanup in a predictable order.
- Continue after independent assertion failures when safe, but stop when later steps depend on missing IDs/tokens.
- Exit non-zero if any required check or cleanup fails.
- Do not modify application source code as part of this test implementation unless a real blocker is found; document blockers separately.

## 9. Run Instructions

Document the exact commands in `test/README.md`, including:

1. Install/check prerequisites (`curl`, `jq`, `psql`, Node.js, project dependencies).
2. Configure the local `.env`.
3. Start the backend in a separate terminal.
4. Run the scenario with explicit test-database confirmation.
5. Open the generated log.
6. Understand the exit code and cleanup status.

## 10. Final Deliverables

- `test/admin.sql`
- `test/run-scenario.sh`
- `test/cleanup.sql`
- `test/README.md`
- `.gitignore` update for generated logs
- One sample log from a successful local run (do not commit secrets)

At completion, report:
- Every endpoint tested.
- Passed/failed/skipped checks.
- Bugs discovered (with endpoint, request, status, and response).
- Whether cleanup completed and QA records were verified absent.
- Any API or schema changes made, with justification.

**Safety rule:** Never run this scenario against production or a shared database. Never wipe all database rows. The test must clean up only its own QA records.
