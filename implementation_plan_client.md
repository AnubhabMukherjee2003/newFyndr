# Finder Client App — Implementation Plan

> Audience: the developer/AI coding assistant adapting the existing React Native application.
> Backend source of truth: the current normalized Finder backend. The existing client is an older implementation and must be treated as a UI/UX starting point, not as an accurate API contract.

## 1. Goal and current state

The existing `client/` is a React Native application using TypeScript, React Navigation, AsyncStorage, and a centralized `src/services/api.ts` service. It already has useful visual components and flows for authentication, onboarding, profile editing, discovery/swiping, matches, and profile viewing.

However, much of its data model and API service reflects an older architecture with fixed personas and separate profile resources (`builder-profile`, `joiner-profile`, `investor-profile`, startup overview, vision/future plan, website links, trust board, etc.). The current backend is now a dynamic Role Schema + Module + RoleModule + UserModuleAnswer system. The app must be adapted to that model rather than recreating the old fixed-role API.

The existing app should be preserved visually where practical, but data models, screens, navigation assumptions, and API calls need to be aligned with the current backend.

## 2. Current backend API coverage required by the client

Base URL: `https://fyndr.mahakarshan.com`

All authenticated user requests should attach `Authorization: Bearer <accessToken>`. JSON requests should use `Content-Type: application/json`.

### 2.1 Authentication

| Method | Endpoint | Client use |
|---|---|---|
| POST | `/api/auth/register` | Create an account. |
| POST | `/api/auth/login` | Sign in. |
| POST | `/api/auth/refresh` | Refresh an access session when required by the backend's refresh-token contract. |

### 2.2 Public catalogue and onboarding schema

| Method | Endpoint | Client use |
|---|---|---|
| GET | `/api/roles` | Fetch available dynamic roles for role selection. |
| GET | `/api/roles/:id/onboarding-schema` | Fetch the dynamic onboarding form for the selected role. |
| GET | `/api/modules` | Fetch the active module catalogue if needed for display/labels or schema resolution. |

### 2.3 Authenticated user profile and onboarding

| Method | Endpoint | Client use |
|---|---|---|
| GET | `/api/users/me` | Load the current user's profile and selected role. |
| PATCH | `/api/users/me` | Update ordinary user profile fields supported by the backend. |
| POST | `/api/users/me/role` | Set/assign the user's selected role. |
| PUT | `/api/users/me/module-answers` | Create/update normalized answers for the user's RoleModules. |
| DELETE | `/api/users/me/module-answers/:roleModuleId` | Remove an answer for a particular RoleModule. |
| GET | `/api/users/:id/public-profile` | Load an allow-listed public profile for a candidate/profile detail page. |

Compatibility endpoints (prefer normalized endpoints for new work):

| Method | Endpoint | Notes |
|---|---|---|
| POST | `/api/users/me/modules` | Legacy compatibility batch answer endpoint. |
| DELETE | `/api/users/me/modules/:id` | Legacy compatibility answer removal. |

The normalized answer endpoint is the preferred integration. An answer belongs to a `RoleModule`, not merely to a reusable `Module`. The selected user's role and the RoleModule direction (`REQUIRE`/`PROVIDE`) are validated by the backend.

### 2.4 Discovery, matching, and interactions

| Method | Endpoint | Client use |
|---|---|---|
| GET | `/api/feed?cursor=<id>&limit=<1-100>` | Fetch eligible candidate profiles and matching metadata. |
| POST | `/api/interactions/like/:targetId` | Like a candidate. |
| POST | `/api/interactions/pass/:targetId` | Pass a candidate. |
| GET | `/api/interactions/matches` | Retrieve mutual matches. |

The feed is cursor-paginated. The client should preserve the returned cursor, request the next page when the current deck is running low, and avoid assuming that the entire candidate list is returned at once. Use the backend's returned matching score/tier/coverage fields where present; do not calculate a different match score in the UI.

### 2.5 API boundaries — do not assume these exist

The current documented backend route list does not include chat, message, notification, subscription, identity verification, video upload, profile-photo upload, or legacy role-specific profile endpoints. Do not wire these screens to guessed routes. Keep them hidden, clearly marked as not yet connected, or remove them from the active flow until the backend provides a supported API contract.

The older `Finder_Postman_Deployment_Test_Guide.md` is a scenario/test guide, not a complete route manifest. The backend's current README/API implementation is the authority if an endpoint is not listed above.

## 3. Existing app structure to preserve as a starting point

The supplied client source shows this structure:

- `src/components/`: shared visual elements such as `AuthHeader`, `Background`, `Screen`, `SearchFilterHeader`, `SelectionModal`, `SwipeDeck`, `MatchModal`, and upload/premium modals.
- `src/navigation/`: `AppNavigator`, `MainTabNavigator`, navigation types/ref/history.
- `src/screens/`: authentication, onboarding, discovery, swipe, matches, profile, role-specific profile, chat, notification, plan, verification, and other legacy screens.
- `src/services/api.ts`: centralized API service, token/user storage, request helper, and many old endpoint wrappers.
- `src/styles/` and `src/utils/`: theme/tokens and static discovery filter data.

Keep the reusable visual layer where it remains useful. Avoid a wholesale UI rewrite unless required; prioritize replacing stale data assumptions and API wiring.

## 4. Screen-by-screen recommendations

### 4.1 Authentication

**Keep and adapt:**
- `SplashScreen.tsx`
- `LoginScreen.tsx`
- `SignupScreen.tsx`

**Change:**
- Keep token persistence and authenticated session restoration, but align response parsing with the current auth response contract.
- Implement refresh-token handling using `POST /api/auth/refresh` according to the backend's actual request/response and storage contract.
- After login/signup, fetch `GET /api/users/me` when necessary to establish the current profile and onboarding state.
- Do not assume that the user is onboarded merely because a token exists.

### 4.2 Dynamic role selection and onboarding

**Keep/rework:**
- `OnboardingScreen.tsx`
- `OnboardingReason.tsx`
- `CreateProfileScreen.tsx`

**Remove fixed role assumptions:**
- The current UI contains role-specific paths and terminology such as Builder, Joiner, and Investor.
- The backend treats roles as administrator-configured Role Schemas. The client must load roles from `GET /api/roles`; do not hardcode role names or role IDs.
- After the user selects a role, call `POST /api/users/me/role`.
- Then fetch `GET /api/roles/:id/onboarding-schema` and render the returned schema dynamically.

**Dynamic form requirements:**
- Render controls based on backend `inputType`.
- Respect the backend's `valueType`, options, required/optional status, and matching strategy metadata where exposed.
- Submit answers through `PUT /api/users/me/module-answers`.
- Update/remove a specific answer through the normalized RoleModule answer API.
- Keep the RoleModule ID in the client form state; do not key answers only by Module ID because one canonical Module may appear in multiple role-specific configurations.
- Validate input locally for user experience, but let backend validation remain authoritative.

The dynamic form must support the contract types represented by the backend: `TEXT`, `TEXTAREA`, `SINGLE_SELECT`, `MULTI_SELECT`, `NUMBER`, `RANGE`, and `BOOLEAN`, with value types `STRING`, `STRING_ARRAY`, `NUMBER`, `NUMBER_RANGE`, and `BOOLEAN` as appropriate.

### 4.3 Discovery and swipe

**Keep/rework:**
- `DiscoverScreen.tsx`
- `SwipeScreen.tsx`
- `SwipeDeck.tsx`
- `DiscoverFilterModal.tsx`
- `SearchFilterHeader.tsx`
- `UserDetailScreen.tsx`

**Replace:**
- The current `SwipeDeck` profile shape assumes fields such as `name`, `role`, `industry`, `image`, and `matchPercent`. Build a mapper from the actual feed response into the UI card model. Treat optional fields as optional and use initials/fallback UI when no photo exists.
- Replace old `GET /users/feed` with `GET /api/feed?cursor=...&limit=...`.
- Replace old `POST /likes` with `POST /api/interactions/like/:targetId`.
- Replace old swipe/pass assumptions with `POST /api/interactions/pass/:targetId`.
- Use the backend's cursor pagination; do not increment an array index as if the server returned an unlimited static deck.
- Use the feed's matching score, coverage, and tier fields if returned. Do not manufacture a percentage from fields with different semantics.

**Filters:**
- `DiscoverFilterModal.tsx` currently exposes static role/industry lists and filters such as minimum experience and new-only.
- The current documented feed API only specifies `cursor` and `limit`; the backend route list does not establish role/industry/minimum-experience filter parameters.
- Do not send the old `minExpYr`, roles, industries, or `newOnly` parameters unless the backend explicitly supports them.
- Keep filters only if they are implemented client-side on already loaded results and the product accepts the limitations, or defer them until corresponding backend filters exist.
- Role labels/options must come from the role catalogue, not the static `discoverFilters.ts` list.

### 4.4 Matches

**Keep/rework:**
- `MatchesScreen.tsx`
- `MatchModal.tsx`

Replace the old `/matches/me` call with `GET /api/interactions/matches`. Adapt the match list model to the actual response. The match modal should appear only when the like endpoint confirms a match; do not infer a match from a successful like alone.

### 4.5 Profile and public profile

**Keep/rework:**
- `ProfileScreen.tsx`
- `EditProfileScreen.tsx`
- `UserDetailScreen.tsx`

Use:
- `GET /api/users/me` for the signed-in user's profile.
- `PATCH /api/users/me` for supported ordinary profile updates.
- `GET /api/users/:id/public-profile` for viewing another user's allow-listed public profile.

The public-profile endpoint intentionally returns a limited DTO. Do not expect private fields such as email or another user's private module answers. Display only fields actually returned by the API.

### 4.6 Legacy role-specific profile screens

**Review and likely retire from the active onboarding path:**
- `BuilderProfileScreen.tsx`
- `JoinerProfileScreen.tsx`
- `InvestorProfileScreen.tsx`
- `StartupOverviewScreen.tsx`
- `VisionFuturePlanScreen.tsx`
- `WebsiteLinksScreen.tsx`

These screens are based on fixed personas and old separate profile resources. Their concepts may still be useful as UI inspiration, but their fields should become dynamic Module answers only if an administrator configures equivalent modules and RoleModules. Do not preserve their old endpoint calls as the new backend contract.

### 4.7 Screens to defer until backend support exists

The existing navigation includes:
- `MessagesScreen.tsx`
- `ChatListsScreen.tsx`
- `NotificationsScreen.tsx`
- `PlansScreen.tsx`
- `SubscriptionHistoryScreen.tsx`
- `VerifyIdentityScreen.tsx`
- `RecordIntroVideoScreen.tsx`

The current documented backend route list does not provide APIs for these capabilities. Keep these screens out of the core working navigation, show a clear not-yet-available state, or remove them from the active build until the corresponding backend APIs and contracts are agreed.

`FileUpload.tsx`, `UploadModal.tsx`, and `filePicker.ts` should also be reviewed. The supplied `filePicker.ts` is currently a no-op returning `null`; don't present upload flows as functional until a real picker and supported upload endpoint are implemented.

## 5. Required API service refactor

The existing `src/services/api.ts` centralizes HTTP requests, token storage, and API wrappers, which is a good starting point. Refactor it around the current route namespaces rather than adding more legacy endpoint methods.

Suggested service groups:

- `auth`: register, login, refresh.
- `roles`: list roles, fetch onboarding schema.
- `modules`: list public modules if required.
- `users`: get current user, patch current user, assign role, public profile.
- `moduleAnswers`: normalized batch upsert and delete by RoleModule ID.
- `feed`: cursor-paginated feed.
- `interactions`: like, pass, matches.

Recommended implementation details:

- Define TypeScript DTOs from the actual backend response/request schemas; do not guess.
- Keep the base URL in environment/configuration rather than hardcoding it in screen files.
- Centralize bearer-token injection and error parsing.
- Handle `401`/expired access tokens with the backend's refresh flow, without infinite retry loops.
- Clear local auth state on logout or unrecoverable refresh failure.
- Keep API calls out of presentational components such as `SwipeDeck`.
- Avoid logging access tokens or sensitive answer payloads.
- Model IDs as strings or numbers according to the backend's actual serialized format; do not assume numeric IDs based on the old client types.

## 6. End-to-end user scenario

1. A new user opens the app and sees the splash screen.
2. The app checks whether a valid session exists. If not, it offers Sign Up or Login.
3. The user registers with `POST /api/auth/register` and signs in if registration does not establish a session automatically.
4. The app loads the current user with `GET /api/users/me`.
5. If no role has been selected, the app loads available roles using `GET /api/roles` and presents them dynamically.
6. The user selects a role. The app saves it using `POST /api/users/me/role`.
7. The app requests the role's onboarding schema using `GET /api/roles/:id/onboarding-schema`.
8. The app renders the dynamic questions and controls. The user completes the form and submits answers using `PUT /api/users/me/module-answers`.
9. The app opens the main tabs: Home, Discover, Matches, and Profile (the existing tab layout can be retained).
10. Discover requests the first page from `GET /api/feed?limit=...`, displays candidate cards, and fetches further pages using the returned cursor.
11. The user likes or passes candidates. The app calls the matching interaction endpoint for each action.
12. If a like response confirms a mutual match, the app shows `MatchModal`. The Matches tab loads `GET /api/interactions/matches`.
13. The user can view their own profile and edit supported fields. When viewing another candidate, the app loads the public profile endpoint and shows only the fields it returns.

## 7. Suggested implementation order

1. Audit existing `api.ts` calls against the current backend routes.
2. Refactor auth/session and current-user loading.
3. Implement dynamic role catalogue and role assignment.
4. Implement schema-driven onboarding form and normalized answer submission.
5. Adapt feed mapping and cursor pagination.
6. Wire like/pass and matches.
7. Adapt own profile and public profile.
8. Remove/defer unsupported screens and static legacy filters.
9. Add loading/empty/error states and integration tests against staging.

## 8. Acceptance checklist

- [ ] App can register, log in, restore a session, refresh as supported, and log out.
- [ ] App loads roles dynamically; no fixed role IDs or fixed persona list.
- [ ] User can assign a selected role.
- [ ] Onboarding form is generated from the backend onboarding schema.
- [ ] Answers are saved against RoleModule IDs using the normalized endpoint.
- [ ] Feed uses cursor pagination and backend-provided matching metadata.
- [ ] Like and pass use the current interaction endpoints.
- [ ] Matches load from the current matches endpoint.
- [ ] Own profile uses `/api/users/me`; other profiles use the allow-listed public-profile endpoint.
- [ ] No stale `/users/feed`, `/likes`, `/matches/me`, or fixed-role profile API calls remain in the active flow.
- [ ] Chat, notifications, subscriptions, verification, and uploads are not represented as working features until their APIs are available.
- [ ] Static role/industry filters are removed or not sent to the API without backend support.
- [ ] No private candidate data is assumed to be available in feed/public-profile responses.
