const path = require("path");
const express = require("express");
const helmet = require("helmet");
const session = require("express-session");
const rateLimit = require("express-rate-limit");
const config = require("./src/config");
const db = require("./src/db");
const SqliteStore = require("./src/sessionStore");
const kyc = require("./src/kyc");

const app = express();
if (config.trustProxy) app.set("trust proxy", 1);

app.use(helmet());
app.use(express.json({ limit: "10kb" }));

app.use(session({
  name: "sid",
  secret: config.sessionSecret,
  store: new SqliteStore(),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "strict",
    secure: config.isProd, // requires HTTPS (set TRUST_PROXY=true behind a proxy)
    maxAge: 24 * 3600 * 1000,
  },
}));

// CSRF guard: JSON-only bodies + same-origin check on state-changing requests
app.use("/api", (req, res, next) => {
  if (req.method === "POST") {
    if (!req.is("application/json")) return res.status(415).json({ error: "JSON only." });
    const origin = req.get("origin");
    if (origin && new URL(origin).host !== req.get("host")) return res.status(403).json({ error: "Bad origin." });
  }
  next();
});

app.use(express.static(path.join(__dirname, "public")));

// --- Demo auth: email only. Replace with your real login. ---
app.post("/api/auth/login", rateLimit({ windowMs: 60000, limit: 20 }), (req, res) => {
  const email = String((req.body || {}).email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email." });
  db.prepare("INSERT OR IGNORE INTO users (email, created_at) VALUES (?, ?)").run(email, Date.now());
  const user = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: "Login failed." });
    req.session.userId = user.id;
    res.json({ ok: true });
  });
});

app.post("/api/auth/logout", (req, res) => req.session.destroy(() => res.json({ ok: true })));

app.get("/api/me", (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: "Not logged in." });
  const u = db.prepare("SELECT email, aadhaar_verified, aadhaar_verified_at FROM users WHERE id = ?").get(req.session.userId);
  res.json({ email: u.email, aadhaarVerified: !!u.aadhaar_verified, verifiedAt: u.aadhaar_verified_at, cashfreeEnv: config.cashfree.env });
});

app.use("/api/kyc", kyc);

app.get("/healthz", (_req, res) => res.json({ ok: true }));

// Never leak internals
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong." });
});

const server = app.listen(config.port, () =>
  console.log(`Listening on :${config.port} (Cashfree ${config.cashfree.env})`));

for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => server.close(() => process.exit(0)));
