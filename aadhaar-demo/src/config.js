require("dotenv").config();

const required = ["CASHFREE_CLIENT_ID", "CASHFREE_CLIENT_SECRET", "SESSION_SECRET", "AADHAAR_HMAC_KEY"];
const missing = required.filter((k) => !process.env[k] || process.env[k].startsWith("change_me") || process.env[k].startsWith("your_"));
if (missing.length) {
  console.error("Missing or placeholder env vars: " + missing.join(", "));
  process.exit(1);
}

const env = process.env.CASHFREE_ENV === "production" ? "production" : "sandbox";

module.exports = {
  isProd: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT || 3000),
  trustProxy: process.env.TRUST_PROXY === "true",
  dbPath: process.env.DB_PATH || "./data/app.db",
  sessionSecret: process.env.SESSION_SECRET,
  hmacKey: process.env.AADHAAR_HMAC_KEY,
  cashfree: {
    env,
    base: env === "production" ? "https://api.cashfree.com/verification" : "https://sandbox.cashfree.com/verification",
    clientId: process.env.CASHFREE_CLIENT_ID,
    clientSecret: process.env.CASHFREE_CLIENT_SECRET,
    timeoutMs: 30000, // Cashfree averages 8-10s per call
  },
  // OTP validity is 10 min on Cashfree's side
  otpTtlMs: 10 * 60 * 1000,
  otpCooldownMs: 45 * 1000, // Cashfree returns 409 if you regenerate sooner
  wrongOtpWaitMs: 50 * 1000, // Cashfree asks to wait 50s after a wrong OTP
  maxVerifyAttempts: 3,
  maxOtpRequestsPerHour: 5,
};
