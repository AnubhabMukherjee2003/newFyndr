const session = require("express-session");
const db = require("./db");

class SqliteStore extends session.Store {
  constructor() {
    super();
    this._get = db.prepare("SELECT data, expires FROM sessions WHERE sid = ?");
    this._set = db.prepare("INSERT INTO sessions (sid, data, expires) VALUES (?, ?, ?) ON CONFLICT(sid) DO UPDATE SET data = excluded.data, expires = excluded.expires");
    this._del = db.prepare("DELETE FROM sessions WHERE sid = ?");
    setInterval(() => db.prepare("DELETE FROM sessions WHERE expires < ?").run(Date.now()), 10 * 60 * 1000).unref();
  }
  get(sid, cb) {
    try {
      const row = this._get.get(sid);
      if (!row || row.expires < Date.now()) return cb(null, null);
      cb(null, JSON.parse(row.data));
    } catch (e) { cb(e); }
  }
  set(sid, sess, cb) {
    try {
      const expires = sess.cookie && sess.cookie.expires ? new Date(sess.cookie.expires).getTime() : Date.now() + 86400000;
      this._set.run(sid, JSON.stringify(sess), expires);
      cb && cb(null);
    } catch (e) { cb && cb(e); }
  }
  destroy(sid, cb) {
    try { this._del.run(sid); cb && cb(null); } catch (e) { cb && cb(e); }
  }
}

module.exports = SqliteStore;
