// Integration check for the isolated phone-test API. Uses only local test accounts.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const origin = "http://127.0.0.1:4092";
const run = randomUUID().slice(0, 8);

async function request(route, token, method = "GET", body, status) {
  const headers = token ? { Authorization: "Bearer " + token } : {};
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const res = await fetch(origin + "/api" + route, {
    method,
    body,
    headers,
    redirect: "error",
  });
  const result = await res.json();
  assert.ok(
    status ? res.status === status : res.ok,
    method +
      " " +
      route +
      " returned " +
      res.status +
      ": " +
      (result.error?.message || result.error || "unexpected result")
  );
  return result;
}

function testPdf() {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << >> >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((value, i) => {
    const start = pdf.length;
    pdf += i + 1 + " 0 obj\n" + value + "\nendobj\n";
    return start;
  });
  const start = pdf.length;
  pdf +=
    "xref\n0 4\n0000000000 65535 f \n" +
    offsets.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("");
  return Buffer.from(
    pdf +
      "trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF\n"
  );
}

async function main() {
  assert.equal((await request("/health")).features.community, true);
  const { accessToken: admin } = await request("/auth/login", null, "POST", {
    email: process.env.SEED_ADMIN_MAIL,
    password: process.env.SEED_ADMIN_PASSWORD,
  });
  const roles = await request("/roles");
  async function role(roleName) {
    return (
      roles.find((r) => r.roleName === roleName) ||
      request("/admin/roles", admin, "POST", {
        roleName,
        profileTemplate: { city: "TEXT", industry: "TEXT" },
      })
    );
  }
  const founder = await role("USB Test Founder"),
    investor = await role("USB Test Investor");
  for (const [source, target] of [
    [founder, investor],
    [investor, founder],
  ]) {
    await request(
      "/admin/roles/" + source.id + "/assigned-roles",
      admin,
      "PUT",
      { targetRoleIds: [target.id] }
    );
  }
  async function member(name, schema) {
    const email =
      name.toLowerCase().replaceAll(" ", ".") + "." + run + "@match.local.test";
    const password = randomUUID().replaceAll("-", "");
    const { id } = await request(
      "/admin/operations/members", admin, "POST",
      { name, email, password, roleSchemaId: schema.id }, 201
    );
    const { accessToken: token } = await request(
      "/auth/login", null, "POST", { email, password }, 200
    );
    await request("/admin/operations/members/"+id+"/membership", admin, "PUT", {planId:"premium",expiresAt:new Date(Date.now()+86400000).toISOString()});
    await request("/users/me", token, "PATCH", {
      profileData: { city: "Kolkata", industry: "Technology" },
    });
    return { token, id, email, password };
  }
  const me = await member("Alex Founder", founder),
    peer = await member("Sam Investor", investor);
  const incoming = await member("Riya Investor", investor),
    inactive = await member("Test Deactivation", investor);
  const photo = fs.readFileSync(
    path.join(__dirname, "../../client/src/assets/images/MATCH - LOGO.png")
  );
  await request("/users/me/profile-photo", incoming.token, "POST", {
    profilePhotoUrl: "data:image/png;base64," + photo.toString("base64"),
  });
  const feed = await request("/feed?limit=100", me.token);
  const link = feed.items.find((i) => i.candidate.id === incoming.id).candidate
    .profilePhotoUrl;
  assert.ok(link.startsWith("/api/media/photo/"));
  const photoResponse = await fetch(origin + link);
  assert.match(photoResponse.headers.get("cache-control"), /private/);
  assert.deepEqual(Buffer.from(await photoResponse.arrayBuffer()), photo);
  console.log(
    "Discover photo: " +
      photo.length +
      " image bytes served separately, " +
      link.length +
      " characters in feed."
  );
  await request(
    "/community/conversations/" + peer.id + "/messages",
    me.token,
    "GET",
    undefined,
    403
  );
  await request("/interactions/pass/" + peer.id, me.token, "POST");
  await request("/interactions/rewind", me.token, "POST");
  await request("/interactions/like/" + me.id, peer.token, "POST");
  assert.ok(
    (await request("/interactions/like/" + peer.id, me.token, "POST")).matched
  );
  await request("/interactions/super-like/" + me.id, incoming.token, "POST");
  const likes = await request("/community/likes", me.token);
  assert.equal(likes.count, 1);
  assert.ok(likes.items[0].superLike);
  const thread = "/community/conversations/" + me.id;
  const outgoing = {
    body: "Hello Alex, I would like to hear about your startup.",
    clientKey: randomUUID(),
  };
  const msg = await request(thread + "/messages", peer.token, "POST", outgoing);
  assert.equal(
    (await request(thread + "/messages", peer.token, "POST", outgoing)).id,
    msg.id
  );
  const inbox = () => request("/community/conversations", me.token);
  assert.equal((await inbox())[0].unread, 1);
  const history = await request(
    "/community/conversations/" + peer.id + "/messages",
    me.token
  );
  assert.equal(history.items.length, 1);
  await request(
    "/community/conversations/" + peer.id + "/read",
    me.token,
    "POST",
    { ids: [msg.id] }
  );
  assert.equal((await inbox())[0].unread, 0);
  await request(thread + "/messages", peer.token, "POST", {
    body: "Which investment stage are you targeting?",
    clientKey: randomUUID(),
  });
  const notices = await request("/community/notices", me.token);
  assert.ok(
    ["match", "super_like", "message"].every((kind) =>
      notices.items.some((n) => n.kind === kind)
    )
  );
  assert.equal(
    (
      await request("/community/notices/read", me.token, "POST", {
        ids: [notices.items[0].id],
      })
    ).count,
    1
  );
  await request("/media/me", peer.token, "PATCH", {
    linkedinUrl: null,
    commitment: "Available for a meeting this week.",
  });
  const uploads = [
    [
      "pitch",
      "application/pdf",
      process.env.MATCH_TEST_PDF
        ? fs.readFileSync(process.env.MATCH_TEST_PDF)
        : testPdf(),
    ],
  ];
  if (process.env.MATCH_TEST_VIDEO)
    uploads.push([
      "intro",
      "video/mp4",
      fs.readFileSync(process.env.MATCH_TEST_VIDEO),
    ]);
  for (const [slot, type, data] of uploads) {
    const form = new FormData();
    form.append(
      "file",
      new Blob([data], { type }),
      slot + (slot === "intro" ? ".mp4" : ".pdf")
    );
    await request("/media/me/" + slot, peer.token, "PUT", form);
    const trust = await request("/media/profile/" + peer.id, me.token);
    const file = trust.assets.find((a) => a.slot === slot);
    const range = await fetch(origin + file.path, {
      headers: { Range: "bytes=0-7" },
    });
    assert.equal(range.status, 206);
    assert.deepEqual(
      Buffer.from(await range.arrayBuffer()),
      data.subarray(0, 8)
    );
  }
  await request("/community/me/deactivate", inactive.token, "POST");
  await request("/users/me", inactive.token, "GET", undefined, 401);
  assert.ok(
    !(await request("/feed?limit=100", me.token)).items.some(
      (i) => i.candidate.id === inactive.id
    )
  );
  if (process.env.MATCH_QA_LOGIN) {
    fs.writeFileSync(
      process.env.MATCH_QA_LOGIN,
      JSON.stringify({ email: me.email, password: me.password }, null, 2),
      { mode: 0o600 }
    );
  } else {
    for (const member of [me, peer, incoming]) {
      await request("/community/me/deactivate", member.token, "POST");
    }
  }
  console.log(
    "Passed local role assignment, photo delivery, likes, rewind, mutual chat, retry, unread counts, notices, trust files and deactivation."
  );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
