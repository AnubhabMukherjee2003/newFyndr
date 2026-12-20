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

test('priced self-service membership cannot activate without payment', async t => {
  const prismaModule=require('../dist/lib/prisma.js');
  const {selectMembership}=require('../dist/modules/admin/membership.js');
  const tx={
    $queryRaw:async()=>[{id:'member'}],
    membershipPlan:{findUnique:async()=>({id:'premium',published:true,pricePaise:49900,interval:'month'})},
    membershipGrant:{findFirst:async()=>null,create:async()=>assert.fail('Unpaid grant created')},
    planDiscount:{findMany:async()=>[]}
  };
  const original=prismaModule.prisma;
  prismaModule.prisma={$transaction:async work=>work(tx)};
  try{await assert.rejects(()=>selectMembership('member','premium'),error=>error.statusCode===402 && error.code==='PAYMENT_REQUIRED');}
  finally{prismaModule.prisma=original;}
});

test('Razorpay capture must match the reference, link, amount and INR currency',()=>{
  const {capturedPayment}=require('../dist/modules/payments/payment.rules.js');
  const payment={payment_id:'pay_ABCD1234',plink_id:'plink_ABCD1234',amount:49900,status:'captured'};
  const link={id:payment.plink_id,reference_id:'our-order',amount:49900,amount_paid:49900,currency:'INR',status:'paid',payments:[payment]};
  assert.equal(capturedPayment(link,'our-order',49900),payment.payment_id);
  for(const changed of [{status:'created'},{reference_id:'other'},{amount:1},{amount_paid:1},{currency:'USD'},{payments:null},{payments:[{...payment,status:'authorized'}]},{payments:[{...payment,plink_id:'plink_other'}]},{payments:[payment,payment]}])
    assert.equal(capturedPayment({...link,...changed},'our-order',49900),null);
});

test('Razorpay webhook verifies original bytes and rejects bad signatures',()=>{
  const crypto=require('node:crypto');
  const {verifyWebhook}=require('../dist/modules/payments/payment.rules.js');
  const body=Buffer.from('{"event":"payment_link.paid"}');
  const secret='test-only-webhook-secret';
  const signature=crypto.createHmac('sha256',secret).update(body).digest('hex');
  assert.equal(verifyWebhook(body,signature,secret),true);
  assert.equal(verifyWebhook(Buffer.concat([body,Buffer.from(' ')]),signature,secret),false);
  assert.equal(verifyWebhook(body,signature,'other'),false);
  assert.equal(verifyWebhook(body,'bad',secret),false);
});

test('Razorpay payment detail must be captured in full and not refunded',()=>{
  const {confirmedCapture}=require('../dist/modules/payments/payment.rules.js');
  const payment={id:'pay_example',amount:49900,currency:'INR',status:'captured',captured:true,amount_refunded:0};
  assert.equal(confirmedCapture(payment,'pay_example',49900),true);
  for(const changed of [{status:'authorized'},{captured:false},{amount:1},{currency:'USD'},{amount_refunded:1},{id:'pay_other'}])
    assert.equal(confirmedCapture({...payment,...changed},'pay_example',49900),false);
});


test('FCM devices rotate and can only be removed by the current member', async () => {
  const express = require('express');
  const jwt = require('jsonwebtoken');
  const prismaModule = require('../dist/lib/prisma.js');
  const {env} = require('../dist/config/env.js');
  const router = require('../dist/modules/community/community.routes.js').default;
  const {errorHandler} = require('../dist/middleware/errorHandler.js');
  const devices = new Map();
  const pushDevice = {
    async upsert({where, create, update}) {
      const row = devices.get(where.token);
      devices.set(where.token, row ? {...row, ...update} : create);
    },
    async deleteMany({where}) {
      const row = devices.get(where.token);
      if (row?.userId === where.userId) devices.delete(where.token);
    },
  };
  const original = prismaModule.prisma;
  prismaModule.prisma = {
    user: {findUnique: async () => ({isActive: true})},
    pushDevice,
    $transaction: async work => work({pushDevice}),
  };
  const app = express();
  app.use(express.json());
  app.use('/api/community', router);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/api/community/push-devices';
  const tokenA = 'fake-fcm-registration-token-a';
  const tokenB = 'fake-fcm-registration-token-b';
  const request = (userId, method, body) => fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(userId ? {Authorization: 'Bearer ' + jwt.sign({userId, role:'USER'}, env.JWT_ACCESS_SECRET, {expiresIn:'5m'})} : {}),
    },
    body: JSON.stringify(body),
  });
  try {
    assert.equal((await request(null, 'PUT', {token: tokenA})).status, 401);
    assert.equal((await request('a', 'PUT', {token:'short'})).status, 400);
    assert.equal((await request('a', 'PUT', {token: tokenA})).status, 204);
    assert.equal((await request('a', 'PUT', {token: tokenA})).status, 204);
    assert.equal(devices.size, 1);
    assert.equal((await request('a', 'PUT', {token: tokenB, previousToken: tokenA})).status, 204);
    assert.equal(devices.has(tokenA), false);
    assert.equal(devices.get(tokenB).userId, 'a');
    assert.equal((await request('b', 'PUT', {token: tokenB})).status, 204);
    assert.equal((await request('a', 'DELETE', {token: tokenB})).status, 204);
    assert.equal(devices.get(tokenB).userId, 'b');
    assert.equal((await request('b', 'DELETE', {token: tokenB})).status, 204);
    assert.equal(devices.size, 0);
  } finally {
    prismaModule.prisma = original;
    await new Promise(resolve => server.close(resolve));
  }
});
