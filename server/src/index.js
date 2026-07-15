import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

import bcrypt from "bcryptjs";
import db from "./db.js";
import authRoutes from "./routes/auth.js";
import documentsRoutes from "./routes/documents.js";
import uploadRoutes from "./routes/upload.js";

dotenv.config();

// Seed two demo accounts so reviewers can log in and test the sharing flow
// immediately without registering fresh accounts first. Safe to run every
// startup - it's a no-op once the accounts exist.
function seedDemoUsers() {
  const demoUsers = [
    { email: "alice@example.com", name: "Alice", password: "password123" },
    { email: "bob@example.com", name: "Bob", password: "password123" },
  ];
  const insert = db.prepare(
    "INSERT OR IGNORE INTO users (email, name, password_hash) VALUES (?, ?, ?)"
  );
  for (const u of demoUsers) {
    insert.run(u.email, u.name, bcrypt.hashSync(u.password, 10));
  }
}
if (process.env.NODE_ENV !== "test") seedDemoUsers();


const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(cookieParser());
app.use(express.json({ limit: "5mb" }));

// In production we serve the built frontend from the same origin, so CORS
// isn't needed there; in dev the Vite server runs on a different port.
if (process.env.NODE_ENV !== "production") {
  app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
}

app.use("/api/auth", authRoutes);
app.use("/api/documents", documentsRoutes);
app.use("/api/upload", uploadRoutes);

app.get("/api/health", (req, res) => res.json({ ok: true }));

// Serve the built React app if it exists (production / single-URL deploys).
const clientDist = path.join(__dirname, "..", "..", "client", "dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// Centralized error handler so unexpected errors return JSON, not HTML.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server" });
});

if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

export default app;
