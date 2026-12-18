// Run against a fresh, migrated local database only. Creates disposable members.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const db = new URL(process.env.DATABASE_URL);
assert.ok(['127.0.0.1','localhost'].includes(db.hostname) && db.pathname === '/match_attachment_test');
const {app} = require('../dist/app');
const {prisma} = require('../dist/lib/prisma');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

async function main() {
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/api';
  const password = randomUUID();
  async function call(member, path, method = 'GET', body) {
    const form = body instanceof FormData;
    const headers = {Authorization: 'Bearer ' + member.token};
    if (body && !form) headers['Content-Type'] = 'application/json';
    return fetch(url + path, {method, headers, body: form ? body : JSON.stringify(body)});
  }
  async function member() {
    const person = await prisma.user.create({data: {name:'Test', email:randomUUID()+'@test.invalid', passwordHash:await bcrypt.hash(password, 4)}});
    return {...person, token:jwt.sign({userId:person.id,role:'USER'},process.env.JWT_ACCESS_SECRET,{expiresIn:'5m'})};
  }
  const pdf = Buffer.from('%PDF-1.4\nTest attachment\n%%EOF');
  function form(bytes = pdf, key = 'test-file-key', filename = 'sample.pdf') {
    const f = new FormData();
    f.append('clientKey',key); f.append('body','For review');
    f.append('file',new Blob([bytes],{type:'application/pdf'}),filename);
    return f;
  }
  try {
    const [a,b,c] = await Promise.all([member(), member(), member()]);
    const thread = peer => '/community/conversations/' + peer.id + '/messages';
    for (const [sender,recipient] of [[a,b],[b,a],[c,b],[b,c]])
      await prisma.interaction.create({data:{senderId:sender.id,receiverId:recipient.id,type:'MATCH'}});
    assert.equal((await call(c,thread(a),'POST',form())).status,403);
    assert.equal((await call(a,thread(b),'POST',form(Buffer.from('not a PDF')))).status,400);
    assert.equal((await call(a,thread(b),'POST',form(Buffer.alloc(8*1024*1024+1)))).status,413);
    const send = () => call(a,thread(b),'POST',form());
    const responses = await Promise.all([send(),send()]);
    assert.deepEqual(responses.map(r=>r.status),[201,201]);
    const [one,two] = await Promise.all(responses.map(r=>r.json()));
    assert.equal(one.id,two.id); assert.equal(one.attachment.filename,'sample.pdf');
    assert.equal((await call(a,thread(b),'POST',form(Buffer.from('%PDF-1.4\nother')))).status,409);
    const history = await (await call(b,thread(a))).json();
    assert.equal(history.items.length,1); assert.equal(history.items[0].body,'For review');
    assert.deepEqual(Object.keys(history.items[0].attachment).sort(),['filename','mime','size']);
    const suffix = '/' + one.id + '/attachment';
    assert.equal((await call(c,thread(b)+suffix)).status,404);
    for (const [sender,recipient] of [[a,b],[b,a]]) {
      const res = await call(sender,thread(recipient)+suffix);
      assert.equal(res.status,200); assert.deepEqual(Buffer.from(await res.arrayBuffer()),pdf);
    }
    const plain = await call(b,thread(a),'POST',{body:'Hello',clientKey:'text-message'});
    assert.equal(plain.status,201); assert.equal((await plain.json()).attachment,null);
    await prisma.swipeEvent.create({data:{userId:b.id,targetId:a.id}});
    await prisma.profileAsset.create({data:{ownerId:a.id,slot:'document1',filename:'old.pdf',mime:'application/pdf',content:pdf}});
    assert.equal((await call(a,'/community/me','DELETE',{password:'wrong'})).status,403);
    assert.equal((await call(a,'/community/me','DELETE',{password})).status,200);
    assert.equal((await call(a,'/users/me')).status,401);
    assert.equal((await call(b,thread(a)+suffix)).status,403);
    assert.equal(await prisma.user.count({where:{id:a.id}}),0);
    assert.equal(await prisma.chatMessage.count({where:{OR:[{senderId:a.id},{recipientId:a.id}]}}),0);
    assert.equal(await prisma.chatAttachment.count({where:{messageId:one.id}}),0);
    assert.equal(await prisma.notice.count({where:{actorId:a.id}}),0);
    assert.equal(await prisma.swipeEvent.count({where:{targetId:a.id}}),0);
    assert.equal(await prisma.profileAsset.count({where:{ownerId:a.id}}),0);
    assert.equal(await prisma.interaction.count({where:{senderId:b.id,receiverId:c.id}}),1);
    console.log('Passed private attachment delivery, retries, access checks, limits, text compatibility and permanent deletion.');
  } finally {
    await new Promise(resolve => server.close(resolve));
    await prisma.$disconnect();
  }
}
main().catch(e => {console.error(e.message); process.exitCode=1;});
