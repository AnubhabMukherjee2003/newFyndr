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


test('reciprocal likes remain queued until both users have daily match allowance', async () => {
  const {EventEmitter}=require('node:events');
  const prismaModule=require('../dist/lib/prisma.js');
  const pushModule=require('../dist/modules/community/push.js');
  const {settlePendingMatches}=require('../dist/modules/interactions/matchAllowance.js');
  const {effectiveMatchLimit}=require('../dist/modules/admin/membership.rules.js');
  assert.equal(effectiveMatchLimit({pricePaise:100,matchLimit:0}),-1);
  assert.equal(effectiveMatchLimit({pricePaise:0,matchLimit:1}),1);
  let matchState='LIKE';
  const events=[],notices=[],pushes=[],socketEvents=[];
  const app=new EventEmitter();
  app.on('matching:changed',(id,peer)=>socketEvents.push([id,peer]));
  const oldPrisma=prismaModule.prisma,oldPush=pushModule.pushNotice;
  const pair={firstId:'a',secondId:'b',pendingAt:new Date('2026-01-01')};
  const counts={a:0,b:1};
  const tx={
    $queryRaw:async()=>[{id:'a'},{id:'b'}],
    membershipGrant:{findFirst:async()=>null},
    membershipPlan:{findUniqueOrThrow:async()=>({pricePaise:0,matchLimit:1})},
    interaction:{count:async()=>matchState==='LIKE'?2:0,updateMany:async()=>{matchState='MATCH';return{count:2};}},
    matchEvent:{count:async({where})=>counts[where.userId],createMany:async({data})=>{events.push(...data);for(const event of data)counts[event.userId]++;}},
    notice:{createMany:async({data})=>notices.push(...data)},
  };
  prismaModule.prisma={$queryRaw:async()=>matchState==='LIKE'?[pair]:[], $transaction:async fn=>fn(tx)};
  pushModule.pushNotice=(id,kind)=>pushes.push([id,kind]);
  try{
    await settlePendingMatches(app);
    assert.equal(matchState,'LIKE');
    assert.equal(events.length,0);
    assert.equal(notices.length,0);
    assert.equal(pushes.length,0);
    counts.b=0;
    await settlePendingMatches(app);
    assert.equal(matchState,'MATCH');
    assert.deepEqual(events.map(event=>event.userId),['a','b']);
    assert.equal(notices.length,2);
    assert.deepEqual(pushes,[['a','match'],['b','match']]);
    assert.deepEqual(socketEvents,[['a','b'],['b','a']]);
    await settlePendingMatches(app);
    assert.equal(events.length,2);
    assert.equal(pushes.length,2);
  }finally{prismaModule.prisma=oldPrisma;pushModule.pushNotice=oldPush;}
});


test('a capped reciprocal like is saved once and reported as pending',async()=>{
  const prismaModule=require('../dist/lib/prisma.js');
  const pushModule=require('../dist/modules/community/push.js');
  const {like}=require('../dist/modules/interactions/interactions.service.js');
  const original=prismaModule.prisma,oldPush=pushModule.pushNotice;
  const interactions=new Map(),swipes=[],notices=[];
  const key=pair=>pair.senderId+'-'+pair.receiverId;
  const tx={
    $queryRaw:async()=>[{id:'a'},{id:'b'}],
    membershipGrant:{findFirst:async()=>null},
    membershipPlan:{findUniqueOrThrow:async()=>({pricePaise:0,matchLimit:1,swipeLimit:-1,interestLimit:-1})},
    interaction:{
      findUnique:async({where})=>interactions.get(key(where.senderId_receiverId))??null,
      create:async({data})=>{interactions.set(key(data),data);return data;},
      updateMany:async()=>assert.fail('Capped pair must not be promoted'),
    },
    swipeEvent:{create:async({data})=>swipes.push(data)},
    matchEvent:{count:async({where})=>where.userId==='a'?1:0,createMany:async()=>assert.fail('Capped pair must not consume match allowance')},
    notice:{create:async({data})=>notices.push(data),createMany:async()=>assert.fail('No match notice while queued')},
  };
  prismaModule.prisma={$transaction:async fn=>fn(tx)};
  pushModule.pushNotice=()=>{};
  try{
    assert.equal((await like('a','b')).matched,false);
    const reciprocal=await like('b','a');
    assert.equal(reciprocal.matched,false);
    assert.equal(reciprocal.pendingMatch,true);
    assert.equal(reciprocal.counted,true);
    const retry=await like('b','a');
    assert.equal(retry.pendingMatch,true);
    assert.equal(retry.counted,false);
    assert.equal(interactions.size,2);
    assert.equal(swipes.length,2);
    assert.deepEqual(notices.map(row=>row.kind),['like','like']);
  }finally{prismaModule.prisma=original;pushModule.pushNotice=oldPush;}
});


test('profile video byte ranges support playback seeking and suffix requests',()=>{
  const {profileAssetRange}=require('../dist/modules/community/profileAssetRange.js');
  assert.deepEqual(profileAssetRange('bytes=0-',100),{start:0,end:99});
  assert.deepEqual(profileAssetRange('bytes=20-40',100),{start:20,end:40});
  assert.deepEqual(profileAssetRange('bytes=90-500',100),{start:90,end:99});
  assert.deepEqual(profileAssetRange('bytes=-15',100),{start:85,end:99});
  assert.deepEqual(profileAssetRange('bytes=-500',100),{start:0,end:99});
  for(const range of ['bytes=100-','bytes=50-40','bytes=-0','bytes=-','bytes=1-2,3-4','bytes=99999999999999999999-']){
    assert.equal(profileAssetRange(range,100),null);
  }
});

test('rich CMS text preserves formatting and returns legacy-readable text',()=>{
  const {encodeContent,decodeContent}=require('../dist/modules/content/richContent.js');
  const doc={type:'doc',content:[
    {type:'heading',attrs:{level:2},content:[{type:'text',text:'Privacy'}]},
    {type:'paragraph',content:[{type:'text',text:'Read '},{type:'text',text:'carefully',marks:[{type:'bold'},{type:'italic'}]}]},
    {type:'orderedList',attrs:{start:3},content:[{type:'listItem',content:[{type:'paragraph',content:[{type:'text',text:'First item'}]}]}]},
  ]};
  const stored=encodeContent('ignored',doc,20000);
  assert.deepEqual(decodeContent(stored),{plain:'Privacy\nRead carefully\n3. First item',richContent:doc});
  assert.deepEqual(decodeContent('Existing policy'),{plain:'Existing policy'});
  assert.throws(()=>encodeContent('x',doc,3),/characters/);
  assert.throws(()=>encodeContent('x',{type:'doc',content:[{type:'script'}]},300),/Invalid rich text/);
  assert.throws(()=>encodeContent('x',{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'click',marks:[{type:'link',attrs:{href:'javascript:alert(1)'}}]}]}]},300),/Invalid rich text/);
});

test('existing Past Experience role fields participate in Discover filters',()=>{
  const {experienceFilter}=require('../dist/modules/feed/experience.js');
  assert.equal(experienceFilter('3-5',undefined)({'Past Experience':4}),true);
  assert.equal(experienceFilter('6-9',undefined)({'Past Experience':4}),false);
  assert.equal(experienceFilter(undefined,undefined,5)({'Past Experience':4}),false);
  assert.equal(experienceFilter(undefined,undefined,3)({'past_experience':'4'}),true);
  assert.equal(experienceFilter('3-5',undefined)({'Years of experience':4,'Past Experience':8}),true);
});
