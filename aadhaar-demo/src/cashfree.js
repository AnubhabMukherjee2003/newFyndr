const config = require("./config");

const { base, clientId, clientSecret, timeoutMs } = config.cashfree;

async function call(path, payload) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": clientId,
        "x-client-secret": clientSecret,
      },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    let body = {};
    try {
      body = await res.json();
    } catch (_) {}

    console.error("[Cashfree diagnostic]", {
      endpoint: path,
      httpStatus: res.status,
      message: body.message || body.error || "No message",
      type: body.type || null,
      code: body.code || null,
      requestId:
        res.headers.get("x-request-id") ||
        res.headers.get("x-correlation-id") ||
        null
    });

    return { httpStatus: res.status, body };
  } catch (err) {
    if (err.name === "AbortError") return { httpStatus: 504, body: { message: "Cashfree timed out" } };
    return { httpStatus: 502, body: { message: "Could not reach Cashfree" } };
  } finally {
    clearTimeout(timer);
  }
}

// Step 1: sends OTP to the mobile linked with the Aadhaar
async function generateOtp(aadhaarNumber) {
  const { httpStatus, body } = await call("/offline-aadhaar/otp", { aadhaar_number: aadhaarNumber });
  // Note: Cashfree can return HTTP 200 with "Aadhaar not linked to mobile number",
  // so we also require a ref_id and an OTP-sent style message.
  const sent = httpStatus === 200 && body.ref_id && !/not linked/i.test(body.message || "");
  return { ok: !!sent, httpStatus, refId: body.ref_id ? String(body.ref_id) : null, message: body.message || "Unknown error" };
}

// Step 2: submits OTP + ref_id
async function verifyOtp(otp, refId) {
  const { httpStatus, body } = await call("/offline-aadhaar/verify", { otp, ref_id: refId });
  const status = String(body.status || "").toUpperCase();
  const ok = httpStatus === 200 && (status === "SUCCESS" || status === "VALID");
  return { ok, httpStatus, message: body.message || "Unknown error" };
}

module.exports = { generateOtp, verifyOtp };
