import { Router } from "express";
import bcrypt from "bcryptjs";
import db from "../db.js";
import { issueToken, clearToken, requireAuth } from "../middleware/auth.js";

const router = Router();

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post("/register", (req, res) => {
  const { email, password, name } = req.body || {};

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "A valid email is required" });
  }
  if (!password || password.length < 6) {
    return res
      .status(400)
      .json({ error: "Password must be at least 6 characters" });
  }
  if (!name || !name.trim()) {
    return res.status(400).json({ error: "Name is required" });
  }

  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(email.toLowerCase());
  if (existing) {
    return res.status(409).json({ error: "An account with that email already exists" });
  }

  const password_hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare(
      "INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)"
    )
    .run(email.toLowerCase(), name.trim(), password_hash);

  const user = { id: info.lastInsertRowid, email: email.toLowerCase(), name: name.trim() };
  issueToken(res, user);
  return res.status(201).json({ user });
});

router.post("/login", (req, res) => {
  const { email, password } = req.body || {};

  if (!isValidEmail(email) || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const row = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email.toLowerCase());

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const user = { id: row.id, email: row.email, name: row.name };
  issueToken(res, user);
  return res.json({ user });
});

router.post("/logout", (req, res) => {
  clearToken(res);
  return res.json({ ok: true });
});

router.get("/me", requireAuth, (req, res) => {
  const row = db
    .prepare("SELECT id, email, name FROM users WHERE id = ?")
    .get(req.user.id);
  if (!row) return res.status(401).json({ error: "Not authenticated" });
  return res.json({ user: row });
});

// Lets the "share with" UI suggest existing accounts without exposing passwords.
router.get("/users", requireAuth, (req, res) => {
  const rows = db
    .prepare("SELECT id, email, name FROM users WHERE id != ? ORDER BY name")
    .all(req.user.id);
  return res.json({ users: rows });
});

export default router;
