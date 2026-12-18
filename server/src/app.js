const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { db, today, slots } = require("./db");
const app = express();
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw Error("Configure JWT_SECRET");
const cookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.COOKIE_SECURE === "true",
  path: "/",
};
function fail(message, status = 400) {
  throw Object.assign(new Error(message), { publicStatus: status });
}
app.use(
  require("helmet")(),
  require("cookie-parser")(),
  express.json({ limit: "8kb" }),
);
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.method !== "GET" && req.get("X-Sweety") !== "1")
    fail("Invalid request origin.", 403);
  next();
});
app.get("/api/health", async (req, res) => {
  await db.query("SELECT 1");
  res.json({ ok: true });
});
const limit = require("express-rate-limit").rateLimit({
  windowMs: 900000,
  limit: 30,
  message: { error: "Too many attempts. Try again later." },
});
app.post(["/api/auth/register", "/api/auth/login"], limit, async (req, res) => {
  const register = req.path.endsWith("/register");
  let { email, password, name } = req.body || {};
  email = typeof email === "string" ? email.trim().toLowerCase() : "";
  name = typeof name === "string" ? name.trim() : "";
  if (register && (!name || name.length > 80))
    fail("Enter a name up to 80 characters.");
  if (email.length > 254 || !/^([^\s@]+)@[^\s@]+\.[^\s@]+$/.test(email))
    fail("Enter a valid email.");
  if (
    typeof password !== "string" ||
    password.trim().length < 8 ||
    Buffer.byteLength(password) > 72
  )
    fail("Use at least 8 characters and at most 72 bytes.");
  let user;
  if (register) {
    const result = await db.query(
      "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id,name,email",
      [name, email, await bcrypt.hash(password, 12)],
    );
    user = result.rows[0];
    if (!user) fail("Email already registered.", 409);
  } else {
    user = (await db.query("SELECT * FROM users WHERE email=$1", [email]))
      .rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash)))
      fail("Incorrect email or password.", 401);
  }
  res.cookie(
    "session",
    jwt.sign({ sub: String(user.id) }, secret, { expiresIn: "8h" }),
    { ...cookie, maxAge: 28800000 },
  );
  res
    .status(register ? 201 : 200)
    .json({ id: user.id, name: user.name, email });
});
app.post("/api/auth/logout", (req, res) =>
  res.clearCookie("session", cookie).sendStatus(204),
);
app.use(async (req, res, next) => {
  let id;
  try {
    id = jwt.verify(req.cookies.session, secret, { algorithms: ["HS256"] }).sub;
  } catch {
    fail("Please sign in.", 401);
  }
  req.user = (
    await db.query("SELECT id,name,email FROM users WHERE id=$1", [id])
  ).rows[0];
  if (!req.user) fail("Please sign in.", 401);
  next();
});
app.get("/api/auth/me", (req, res) =>
  res.json({ ...req.user, today: today(), slots }),
);
// Routes
require("./reports")(app, fail);
require("./readings").routes(app, fail);
app.use(() => fail("Not found.", 404));
app.use((err, req, res, next) => {
  if (err.publicStatus)
    return res.status(err.publicStatus).json({ error: err.message });
  if (err.status === 400 || err.status === 413)
    return res.status(err.status).json({ error: "Invalid request body." });
  res.status(500).json({ error: "Could not complete request." });
});
module.exports = app;
