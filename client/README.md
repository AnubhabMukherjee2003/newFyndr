# Match mobile app

The React Native client supports password and email-OTP sign-in, dynamic role onboarding, profile photos, Discover, matches and mutual-match chat. The mobile API origin is set in [mobileConfig.ts](src/services/mobileConfig.ts). It should be an origin such as `https://fyndr.mahakarshan.com`; request paths already include `/api`.

## Test a match

Use two active test members with mutually discoverable roles. Complete both profiles, Like from A to B, then Like back as B. Open Matches and send a message. The recipient can open the thread and mark it read. The app checks `GET /api/health` for `features.community` when determining server availability for community actions.

See the [implementation plan](../implementation_plan_client.md) for available features and pending billing and release checks, the [mobile testing notes](OPTIMIZATION.md) for cache and media checks, and the [Postman test](../backend/test/README.md#two-member-postman-test) to exercise the same flow directly.

## Test the updated mobile build

Install locked dependencies with `npm ci`. The existing USB development build can use Metro to test JavaScript changes. For an explicitly requested release build, run `gradlew.bat assembleRelease` from `client/android/` on Windows or `./gradlew assembleRelease` on macOS/Linux; the output is `app/build/outputs/apk/release/app-release.apk`.

Open the chat between two matched members. A new message and its read receipt should appear while the conversation stays open. Reopen the chat after reconnecting to check history. The [Postman redeployment test](../backend/test/README.md#verify-live-chat-after-deployment) exercises the same actions independently. For this build also check the password eye on both auth forms, the multi-select Discover filters, the empty Discover illustration and the profile-save indicator.

# Getting Started

> **Note**: Make sure you have completed the [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) guide before proceeding.

## Step 1: Start Metro

First, you will need to run **Metro**, the JavaScript build tool for React Native.

To start the Metro dev server, run the following command from the root of your React Native project:

```sh
# Using npm
npm start

# OR using Yarn
yarn start
```

## Step 2: Build and run your app

With Metro running, open a new terminal window/pane from the root of your React Native project, and use one of the following commands to build and run your Android or iOS app:

### Android

```sh
# Using npm
npm run android

# OR using Yarn
yarn android
```

### iOS

For iOS, remember to install CocoaPods dependencies (this only needs to be run on first clone or after updating native deps).

The first time you create a new project, run the Ruby bundler to install CocoaPods itself:

```sh
bundle install
```

Then, and every time you update your native dependencies, run:

```sh
bundle exec pod install
```

For more information, please visit [CocoaPods Getting Started guide](https://guides.cocoapods.org/using/getting-started.html).

```sh
# Using npm
npm run ios

# OR using Yarn
yarn ios
```

If everything is set up correctly, you should see your new app running in the Android Emulator, iOS Simulator, or your connected device.

This is one way to run your app — you can also build it directly from Android Studio or Xcode.

## Step 3: Modify your app

Now that you have successfully run the app, let's make changes!

Open `App.tsx` in your text editor of choice and make some changes. When you save, your app will automatically update and reflect these changes — this is powered by [Fast Refresh](https://reactnative.dev/docs/fast-refresh).

When you want to forcefully reload, for example to reset the state of your app, you can perform a full reload:

- **Android**: Press the <kbd>R</kbd> key twice or select **"Reload"** from the **Dev Menu**, accessed via <kbd>Ctrl</kbd> + <kbd>M</kbd> (Windows/Linux) or <kbd>Cmd ⌘</kbd> + <kbd>M</kbd> (macOS).
- **iOS**: Press <kbd>R</kbd> in iOS Simulator.

## Congratulations! :tada:

You've successfully run and modified your React Native App. :partying_face:

### Now what?

- If you want to add this new React Native code to an existing application, check out the [Integration guide](https://reactnative.dev/docs/integration-with-existing-apps).
- If you're curious to learn more about React Native, check out the [docs](https://reactnative.dev/docs/getting-started).

# Troubleshooting

If you're having issues getting the above steps to work, see the [Troubleshooting](https://reactnative.dev/docs/troubleshooting) page.

# Learn More

To learn more about React Native, take a look at the following resources:

- [React Native Website](https://reactnative.dev) - learn more about React Native.
- [Getting Started](https://reactnative.dev/docs/environment-setup) - an **overview** of React Native and how setup your environment.
- [Learn the Basics](https://reactnative.dev/docs/getting-started) - a **guided tour** of the React Native **basics**.
- [Blog](https://reactnative.dev/blog) - read the latest official React Native **Blog** posts.
- [`@facebook/react-native`](https://github.com/facebook/react-native) - the Open Source; GitHub **repository** for React Native.

In a matched chat, tap the paperclip, choose one PDF, JPEG or PNG (up to 8 MiB), optionally add a caption, then send. Tap **Save** on a file message to choose a device destination. Native builds must include `react-native-blob-util` for downloads. On iOS install pods after installing dependencies.

**Settings → Delete my account** asks for the current password and a final confirmation. Deactivation remains available separately in Profile.

## Discover and membership catalog

Discover applies the administrator’s minimum years of experience alongside the selected ranges. Open the membership page to fetch published plan prices and benefits. Paid checkout and payment history use the Razorpay-backed payment APIs after deployment.

## Membership and discounts

Plans loads the published backend catalogue and structured entitlements. Users can select a no-charge plan directly. A priced plan opens Razorpay hosted checkout and activates only after the backend verifies a captured payment. The app uses the confirmed membership response and invalidates the membership cache. Prices and limits come from the backend. Subscription History shows actual membership grants plus paginated payment records. Invoices and automatic renewal remain pending. The header displays Explore plans with a sparkle for Free and a crown with the active paid plan name.

## Authentication, allowances and identity

Password login and email OTP login are separate options for the same verified account. Signup uses email verification and resumes onboarding. Discover opens membership plans after a server-reported limit and keeps the feed header focused on browsing; Likes and Rewind honor plan access. Trust Profile opens the Cashfree DigiLocker flow and refreshes server verification after returning from the browser.

The Cashfree verification return uses `match://identity-verification` from the backend HTTPS callback. The app waits for session restoration, opens Identity Verification, and checks the backend. Verified users see a green check. Android and iOS require the native URL scheme configuration in the next installed build.

### Test with the hosted backend

After the backend owner redeploys, run Metro in hosted mode (Windows PowerShell, from `client/`):

```powershell
Remove-Item Env:MATCH_USB_TEST -ErrorAction SilentlyContinue
npm start -- --port 8082
```

Connect the existing development app using `adb reverse tcp:8082 tcp:8082` and reload it. Setting `MATCH_USB_TEST=1` instead routes requests to the local backend via port 4092. The normal Match API origin is the hosted HTTPS server. When testing Cashfree, the IP whitelist applies to whichever backend actually sends the verification request.

Sign in with password or request a one-time email code. Set a finite limit in admin, exhaust it on a disposable member in Discover, and verify the membership prompt. Assign a published test plan through admin or complete a verified test-mode Razorpay payment, then check the remaining allowances. In Home or Profile, open Trust Profile → Identity verification. Follow Cashfree, consent to Aadhaar verification, and return to Match. A green verified badge appears when the confirmed status is VERIFIED.

For backend deployment, provider setup and API smoke checks, see the [backend redeployment guide](../backend/README.md#deployment-and-api-acceptance).

## Membership and trust UI

The Plans screen has a spaced header, an expandable Current Plan card (expiry, benefits and history link), the original full-size alternative plan cards and a single initial loader. A custom confirmation shows the price and opens Razorpay for a priced plan. The pending checkout can be reopened, checked or cancelled; the app checks payment when returning to the foreground. A successful provider-backed confirmation updates the header, current plan and Subscription History. Free and expired plans display Explore plans and the Home locked matches preview; active paid plans show their catalogue name with a crown and omit the locked preview. Home search opens Discover and focuses its shared name/role search field.

Home calculates trust score from confirmed government identity, saved commitment and uploaded intro video (equal thirds, rounded to 0%, 33%, 67%, 100%). The aligned cards display real completion states. The green identity seal appears in Home, Profile, Edit Profile, Discover grid/swipe, Matches, peer details, chat and visible notifications. Other-member list badges require the updated backend. The hosted test member's 33% score and Free header were visually checked on the Android development app.

See the [payment deployment guide](../backend/README.md#razorpay-membership-checkout) and the [Postman and phone test guide](../backend/test/README.md#verify-membership-header-trust-and-payment). Checkout uses the existing browser, so the development app can test it through Metro once the new backend is deployed. No release APK was generated.

## Startup, instant chat and foreground notifications

- Returning members see the saved profile after a maximum 1.5-second splash wait for the profile request. Discover and Matches snapshots restore in the background. Profile and token refresh requests each have an 8-second timeout. A confirmed invalid session returns to login; a temporary network error preserves it. Without a saved profile, an unsuccessful profile check offers retry.
- Tap Send to immediately add a pending message and clear the composer. Per-conversation queues send text, captions and attachments in order. The clock changes to a single tick when the API confirms the write and to a double tick when the recipient reads it. A failed bubble offers Retry, which reuses its original clientKey. The in-memory queue survives navigation within the authenticated app session. It clears when signing out and does not persist across process restarts.
- The bell displays unread inbox notices as 1–9 or 9+. New messages, likes, Super Likes and matches produce a five-second in-app banner while Match is in the foreground. Tap a message banner to open the chat; other banners open Notifications. Already-open chats suppress their own banners. Reading a conversation clears its message notices once the server confirms no unread messages remain. The app leaves unrelated notices untouched.
- Chat notifications update through the existing Socket.IO connection. A 15-second foreground check covers older servers that lack notice:changed; the existing six-second disconnected check remains. The updated backend supplies unreadCount and emits notice:changed for likes, matches, Super Likes and notice reads. Android background OS push notifications use Firebase Cloud Messaging when the backend is deployed with its service account. Foreground banners and counts continue using the existing notification inbox.

**Acceptance:** On the connected Vivo, the hosted API bell went from 7 to 8 after a test message. The recipient confirmed the popup appeared; opening the conversation from Matches cleared two unread messages and reduced the bell to 6. TypeScript and all 69 client tests passed, including optimistic send, retry, socket/HTTP deduplication, attachment payloads, expiry and timeout paths, and notification counts. See [backend test steps](../backend/test/README.md#verify-optimistic-chat-and-notifications) and [startup measurements](OPTIMIZATION.md#startup-measurements).

## Changing a member role

Open **Profile → Change role** and select an active role. The confirmation explains that a genuine change clears role-specific profile fields, matching answers, unmatched incoming and outgoing likes (including Super Likes), and passes. Existing mutual matches, chat messages, attachments and read receipts are kept. Daily swipe and interest usage remains recorded. Choosing the current role continues profile setup without clearing it.

After confirming a different role, complete the new role's administrator-defined questions. Discover uses the new role's assigned targets, and eligible previously liked or passed members can appear again. Existing matches remain in Matches even if the new role pairing lacks comparable requirements. Their percentage is recalculated from the saved answers; the app shows an unavailable score when no criterion is comparable. Affected members receive matching:changed through their authenticated socket room; the app invalidates the peer profile and its Discover and Matches caches and refreshes visible lists. This also happens for matched peers after matching answers are edited.

The updated backend was exercised locally against the configured test database using disposable members. Both sides of a mutual match and chat history survived, four unmatched swipes were reset, stale answer IDs were rejected, previously swiped eligible profiles reappeared, and a new pass could be rewound. All 70 client tests passed. The existing member on the connected phone was preserved. Redeploy the backend before testing the new reset policy against the hosted API. See [role-change acceptance](../backend/test/README.md#verify-role-change-with-disposable-members).


## Android Firebase push notifications

The Android application ID is `in.matchapp`; place its Firebase config at `android/app/google-services.json`. The separate `in.matchapp.localtest` USB variant uses the local backend without Firebase until registered separately. The regular debug build uses the hosted API and the same Firebase project as release.

After signing in, Android requests notification permission and the app associates its FCM token with the active account. Token rotation and app resume reconcile registration. Signing out removes local notification access and requests server-side token removal. Foreground deliveries reconcile the existing inbox and banners; background messages appear in the Android notification tray and tap through to Notifications. Notification permissions are also accessible from Profile > Settings > Notification settings.

For testing, run the ordinary debug build on a Google Play services device, sign in, allow notifications, and send a chat message or create a new match from another account while the recipient is in the background. The backend must be redeployed with the push-device migration and the Firebase credentials described in the [backend README](../backend/README.md#firebase-cloud-messaging-android). The debug log tag `MatchFcm` confirms Firebase token registration without printing the token.
