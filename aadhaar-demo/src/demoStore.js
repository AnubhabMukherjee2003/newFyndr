// Volatile storage for this API-integration demo. Nothing here survives a restart.
const users = new Map();
const userIdByEmail = new Map();
const userIdByAadhaarHmac = new Map();
const kycSessions = new Map();
const events = [];
let nextUserId = 1;

function createOrGetUser(email) {
  let id = userIdByEmail.get(email);
  if (!id) {
    id = nextUserId++;
    users.set(id, { id, email, aadhaar_verified: 0, aadhaar_hmac: null, aadhaar_verified_at: null, created_at: Date.now() });
    userIdByEmail.set(email, id);
  }
  return users.get(id);
}

function logEvent(userId, event, { detail = null, refId = null, ip = null } = {}) {
  events.push({ user_id: userId, event, detail, ref_id: refId, ip, created_at: Date.now() });
  // Keep only the most recent day's small event log in memory.
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  while (events.length && events[0].created_at < cutoff) events.shift();
}

module.exports = {
  users,
  kycSessions,
  createOrGetUser,
  logEvent,
  countEventsSince(userId, event, since) {
    return events.filter((row) => row.user_id === userId && row.event === event && row.created_at > since).length;
  },
  findUserByAadhaarHmac(hash, exceptUserId) {
    const id = userIdByAadhaarHmac.get(hash);
    return id && id !== exceptUserId ? users.get(id) : null;
  },
  assignAadhaarHmac(userId, hash) {
    const owner = userIdByAadhaarHmac.get(hash);
    if (owner && owner !== userId) return false;
    const user = users.get(userId);
    if (user.aadhaar_hmac) userIdByAadhaarHmac.delete(user.aadhaar_hmac);
    user.aadhaar_hmac = hash;
    userIdByAadhaarHmac.set(hash, userId);
    return true;
  },
};
