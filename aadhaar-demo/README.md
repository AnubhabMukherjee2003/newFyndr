# Aadhaar verification test app (Cashfree)

Standalone Express app that calls the real Cashfree Verification Suite
(Generate OTP -> Submit OTP). Use it to test sandbox, then production, before
wiring the flow into your main app.

## Run

Requires Node 20+. This demo keeps user, session, and verification state in process memory; restarting the app clears it. It does not use a database or browser local storage.

    npm install
    cp .env.example .env      # fill in values
    npm start                 # http://localhost:3000

`CASHFREE_ENV=sandbox` uses https://sandbox.cashfree.com/verification
`CASHFREE_ENV=production` uses https://api.cashfree.com/verification

Sandbox test data (from Cashfree docs):
- 655675523712 + OTP 111000 -> success
- 655675523712 + OTP 000111 -> OTP invalid
- 655675523710 -> invalid Aadhaar
Check Cashfree's current test-data page, it can change.

## Going to production

1. Use production client ID/secret and `CASHFREE_ENV=production` (IP whitelisting
   may be required in your Cashfree dashboard).
2. Run behind HTTPS (nginx/ALB). Set `NODE_ENV=production` and `TRUST_PROXY=true`.
3. Generate fresh `SESSION_SECRET` and `AADHAAR_HMAC_KEY`; never rotate the HMAC key
   casually, it is what blocks one Aadhaar being used on two accounts.
4. Replace the in-memory demo store and session store with durable storage before using this as a real user service.
5. Replace the email-only demo login in server.js with real auth.

## What it does for safety

- Aadhaar number is never stored or logged. Only a keyed HMAC is kept in process memory (duplicate check).
- OTP is never stored or logged. Event log holds status codes and ref_id only.
- Consent required before sending an OTP.
- Per-user: 45s OTP cooldown, 5 OTPs/hour, 3 verify attempts, 50s wait after a wrong OTP, 10-min expiry.
- Per-IP rate limits, helmet headers, SameSite=strict cookies, JSON-only + origin check.
- Cashfree balance exhausted (HTTP 422) logs `[ALERT]` and shows users a generic message.
- Demographic data in Cashfree's success response is discarded on purpose.
