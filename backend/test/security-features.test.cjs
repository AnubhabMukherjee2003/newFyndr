const {test} = require('node:test');
const assert = require('node:assert/strict');

process.env.DATABASE_URL ||= 'postgresql://test:test@localhost:5432/test';
process.env.DIRECT_URL ||= 'postgresql://test:test@localhost:5432/test';
process.env.JWT_ACCESS_SECRET ||= 'test-access-secret-which-is-at-least-32-characters';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh-secret-which-is-at-least-32-characters';
process.env.OTP_HMAC_SECRET = 'test-otp-hmac-secret-at-least-32-characters-long';

const {generateEmailOtp, hashEmailOtp, safeEqualHex} = require('../dist/modules/auth/otp.util.js');
const {resolveIdentityStatus} = require('../dist/modules/identity-verification/identityVerification.rules.js');

test('signup OTP is six digits and HMAC-bound to the normalized email', () => {
  const otp = generateEmailOtp();
  assert.match(otp, /^\d{6}$/);
  const a = hashEmailOtp(' TEST@Example.com ', otp);
  const b = hashEmailOtp('test@example.com', otp);
  const c = hashEmailOtp('other@example.com', otp);
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.equal(safeEqualHex(a, b), true);
  assert.equal(safeEqualHex(a, c), false);
  assert.equal(safeEqualHex(a, 'invalid'), false);
});

test('DigiLocker requires authenticated status plus Aadhaar request and consent', () => {
  assert.equal(resolveIdentityStatus('AUTHENTICATED', ['AADHAAR'], ['AADHAAR']), 'VERIFIED');
  assert.equal(resolveIdentityStatus('AUTHENTICATED', ['AADHAAR'], []), 'PENDING');
  assert.equal(resolveIdentityStatus('AUTHENTICATED', [], ['AADHAAR']), 'PENDING');
  assert.equal(resolveIdentityStatus('PENDING', ['AADHAAR'], ['AADHAAR']), 'PENDING');
  assert.equal(resolveIdentityStatus('EXPIRED', [], []), 'EXPIRED');
  assert.equal(resolveIdentityStatus('CONSENT_DENIED', [], []), 'FAILED');
});
