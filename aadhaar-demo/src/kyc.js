const crypto = require("crypto");
const express = require("express");
const rateLimit = require("express-rate-limit");
const store = require("./demoStore");
const config = require("./config");
const cashfree = require("./cashfree");

const router = express.Router();

const hmac = (aadhaar) => crypto.createHmac("sha256", config.hmacKey).update(aadhaar).digest("hex");
const log = store.logEvent;

const requireLogin = (req, res, next) =>
  req.session.userId ? next() : res.status(401).json({ error: "Please log in first." });

// Per-IP limiter on top of the per-user rules below
const kycLimiter = rateLimit({ windowMs: 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });

router.use(requireLogin, kycLimiter);

// ---- Step 1: send OTP ----
router.post("/aadhaar/otp", async (req, res) => {
  const userId = req.session.userId;
  const { aadhaar_number: aadhaar, consent } = req.body || {};

  if (consent !== true) return res.status(400).json({ error: "Consent is required to verify your Aadhaar." });
  if (typeof aadhaar !== "string" || !/^\d{12}$/.test(aadhaar))
    return res.status(400).json({ error: "Enter a valid 12-digit Aadhaar number." });

  const user = store.users.get(userId);
  if (!user) return res.status(401).json({ error: "Please log in again." });
  if (user.aadhaar_verified) return res.status(409).json({ error: "Your Aadhaar is already verified." });

  const now = Date.now();

  // Hourly cap per user (protects your Cashfree balance)
  const c = store.countEventsSince(userId, "otp_requested", now - 3600 * 1000);
  if (c >= config.maxOtpRequestsPerHour)
    return res.status(429).json({ error: "Too many OTP requests. Try again in an hour." });

  // Cooldown between OTPs
  const existing = store.kycSessions.get(userId);
  if (existing && now - existing.created_at < config.otpCooldownMs) {
    const wait = Math.ceil((config.otpCooldownMs - (now - existing.created_at)) / 1000);
    return res.status(429).json({ error: `Wait ${wait}s before requesting another OTP.`, retryAfter: wait });
  }

  const aadhaarHash = hmac(aadhaar);

  // Same Aadhaar can't be attached to two accounts
  const taken = store.findUserByAadhaarHmac(aadhaarHash, userId);
  if (taken) {
    log(userId, "duplicate_aadhaar_blocked", { ip: req.ip });
    return res.status(409).json({ error: "This Aadhaar is already linked to another account." });
  }

  log(userId, "otp_requested", { ip: req.ip });
  const r = await cashfree.generateOtp(aadhaar);

  if (!r.ok) {
    log(userId, "otp_failed", { detail: `${r.httpStatus}: ${r.message}`, ip: req.ip });
    const code = r.httpStatus === 409 ? 429 : r.httpStatus >= 500 || r.httpStatus === 422 ? 502 : 400;
    // 422 = your Cashfree balance is low: surface a generic message to users, alert yourself
    if (r.httpStatus === 422) console.error("[ALERT] Cashfree balance insufficient");
    return res.status(code).json({ error: r.httpStatus === 422 ? "Verification is temporarily unavailable." : r.message });
  }

  store.kycSessions.set(userId, { user_id: userId, ref_id: r.refId, aadhaar_hmac: aadhaarHash, created_at: now, expires_at: now + config.otpTtlMs, attempts: 0, last_attempt_at: null });

  log(userId, "otp_sent", { refId: r.refId, ip: req.ip });
  res.json({ message: "OTP sent to the mobile number linked with your Aadhaar.", resendAfter: config.otpCooldownMs / 1000 });
});

// ---- Step 2: verify OTP ----
router.post("/aadhaar/verify", async (req, res) => {
  const userId = req.session.userId;
  const { otp } = req.body || {};
  if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) return res.status(400).json({ error: "Enter the 6-digit OTP." });

  const s = store.kycSessions.get(userId);
  const now = Date.now();
  if (!s) return res.status(400).json({ error: "Request an OTP first." });
  if (now > s.expires_at) {
    store.kycSessions.delete(userId);
    return res.status(400).json({ error: "OTP expired. Request a new one." });
  }
  if (s.attempts >= config.maxVerifyAttempts) {
    store.kycSessions.delete(userId);
    return res.status(429).json({ error: "Too many wrong attempts. Request a new OTP." });
  }
  if (s.last_attempt_at && now - s.last_attempt_at < config.wrongOtpWaitMs) {
    const wait = Math.ceil((config.wrongOtpWaitMs - (now - s.last_attempt_at)) / 1000);
    return res.status(429).json({ error: `Wait ${wait}s before trying again.`, retryAfter: wait });
  }

  const r = await cashfree.verifyOtp(otp, s.ref_id);

  if (!r.ok) {
    s.attempts += 1;
    s.last_attempt_at = now;
    log(userId, "verify_failed", { detail: `${r.httpStatus}: ${r.message}`, refId: s.ref_id, ip: req.ip });
    // Per Cashfree: if the correct OTP fails verification, a fresh OTP is needed. Session/OTP expiry too.
    if (/expired|session/i.test(r.message)) store.kycSessions.delete(userId);
    return res.status(r.httpStatus >= 500 ? 502 : 400).json({ error: r.message });
  }

  // Success: only the status and a keyed hash are stored. Demographic data in the
  // Cashfree response is intentionally discarded.
  const user = store.users.get(userId);
  if (!user) return res.status(401).json({ error: "Please log in again." });
  if (!store.assignAadhaarHmac(userId, s.aadhaar_hmac))
    return res.status(409).json({ error: "This Aadhaar is already linked to another account." });
  user.aadhaar_verified = 1;
  user.aadhaar_verified_at = now;
  store.kycSessions.delete(userId);
  log(userId, "verified", { refId: s.ref_id, ip: req.ip });
  res.json({ verified: true });
});

module.exports = router;
