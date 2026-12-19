const {test} = require('node:test');
const assert = require('node:assert/strict');

process.env.DATABASE_URL ||= 'postgresql://test:test@localhost:5432/test';
process.env.DIRECT_URL ||= 'postgresql://test:test@localhost:5432/test';
process.env.JWT_ACCESS_SECRET ||= 'test-access-secret-which-is-at-least-32-characters';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh-secret-which-is-at-least-32-characters';
process.env.OTP_HMAC_SECRET = 'test-otp-hmac-secret-at-least-32-characters-long';

const {generateEmailOtp, hashEmailOtp, safeEqualHex} = require('../dist/modules/auth/otp.util.js');
const {resolveIdentityStatus,documentTypes} = require('../dist/modules/identity-verification/identityVerification.rules.js');
const {grantIsActive,alreadyOnPlan,exceedsDailyLimit,planExpiry} = require('../dist/modules/admin/membership.rules.js');

test('signup OTP is six digits and HMAC-bound to the normalized email', () => {
  const otp = generateEmailOtp();
  assert.match(otp, /^\d{6}$/);
  const a = hashEmailOtp(' TEST@Example.com ', otp);
  const b = hashEmailOtp('test@example.com', otp);
  const c = hashEmailOtp('other@example.com', otp);
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.notEqual(a, hashEmailOtp("test@example.com",otp,"LOGIN_EMAIL"));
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
  assert.deepEqual(documentTypes([{document_type:'AADHAAR',document_id:'redacted'}],true), ['AADHAAR']);
  assert.deepEqual(documentTypes([{document_type:'AADHAAR',consent:false}],true), []);
  assert.equal(resolveIdentityStatus('AUTHENTICATED',documentTypes(['AADHAAR']),documentTypes([{document_type:'AADHAAR'}],true)), 'VERIFIED');
});

test('membership grant resolves to active only when open and unexpired', () => {
  const now = new Date('2026-06-15T12:00:00.000Z');
  assert.equal(grantIsActive({endedAt:null,expiresAt:null}, now), true);
  assert.equal(grantIsActive({endedAt:null,expiresAt:new Date('2026-06-15T12:01:00.000Z')}, now), true);
  assert.equal(grantIsActive({endedAt:null,expiresAt:new Date('2026-06-15T11:59:00.000Z')}, now), false);
  assert.equal(grantIsActive({endedAt:now,expiresAt:null}, now), false);
  assert.equal(grantIsActive(undefined, now), false);
});

test('daily entitlement limits handle unlimited, disabled and finite values', () => {
  assert.equal(exceedsDailyLimit(-1, 100000), false);
  assert.equal(exceedsDailyLimit(0, 0), true);
  assert.equal(exceedsDailyLimit(5, 4), false);
  assert.equal(exceedsDailyLimit(5, 5), true);
});

test('reselecting the same active plan is idempotent', () => {
  const now = new Date('2026-06-15T12:00:00.000Z');
  const grant = {planId:'premium',endedAt:null,expiresAt:new Date('2026-07-15T12:00:00.000Z')};
  assert.equal(alreadyOnPlan(grant,'premium',now), true);
  assert.equal(alreadyOnPlan(grant,'pro',now), false);
  assert.equal(alreadyOnPlan({...grant,expiresAt:new Date('2026-06-14T12:00:00.000Z')},'premium',now), false);
});

test('plan expiry uses calendar intervals and leaves Free and one-time grants open', () => {
  const jan31 = new Date('2027-01-31T12:30:00.000Z');
  assert.equal(planExpiry('free','month',jan31), null);
  assert.equal(planExpiry('lifetime','once',jan31), null);
  assert.equal(planExpiry('premium','month',jan31).toISOString(), '2027-02-28T12:30:00.000Z');
  assert.equal(planExpiry('premium','year',new Date('2028-02-29T12:30:00.000Z')).toISOString(), '2029-02-28T12:30:00.000Z');
});

test('DigiLocker callback returns only to the fixed app link',()=>{
  const {returnToMatch}=require('../dist/modules/identity-verification/identityVerification.callback.js');
  let headers,body;
  const response={set(v){headers=v;return this;},type(){return this;},send(v){body=v;return this;}};
  returnToMatch({query:{verified:'true',redirect:'https://evil.invalid'}},response);
  assert.equal(headers['Cache-Control'],'no-store');
  assert.equal(headers['Referrer-Policy'],'no-referrer');
  assert.match(body,/href="match:\/\/identity-verification"/);
  assert.doesNotMatch(body,/evil\.invalid|verified=true/);
});
