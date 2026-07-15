import { Router } from "express";
import db from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { sanitizeDocumentHtml } from "../utils/sanitize.js";

const router = Router();
router.use(requireAuth);

function getAccess(documentId, userId) {
  const doc = db
    .prepare("SELECT * FROM documents WHERE id = ?")
    .get(documentId);
  if (!doc) return { doc: null, role: null };

  if (doc.owner_id === userId) return { doc, role: "owner" };

  const share = db
    .prepare(
      "SELECT permission FROM document_shares WHERE document_id = ? AND user_id = ?"
    )
    .get(documentId, userId);

  if (!share) return { doc, role: null };
  return { doc, role: share.permission }; // 'view' | 'edit'
}

// List documents owned by, and shared with, the current user.
router.get("/", (req, res) => {
  const owned = db
    .prepare(
      "SELECT * FROM documents WHERE owner_id = ? ORDER BY updated_at DESC"
    )
    .all(req.user.id);

  const shared = db
    .prepare(
      `SELECT d.*, ds.permission, u.name as owner_name, u.email as owner_email
       FROM document_shares ds
       JOIN documents d ON d.id = ds.document_id
       JOIN users u ON u.id = d.owner_id
       WHERE ds.user_id = ?
       ORDER BY d.updated_at DESC`
    )
    .all(req.user.id);

  res.json({ owned, shared });
});

router.post("/", (req, res) => {
  const title = (req.body?.title || "Untitled document").trim() || "Untitled document";
  const content = sanitizeDocumentHtml(req.body?.content || "<p></p>");

  const info = db
    .prepare(
      "INSERT INTO documents (owner_id, title, content) VALUES (?, ?, ?)"
    )
    .run(req.user.id, title, content);

  const doc = db.prepare("SELECT * FROM documents WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json({ document: doc });
});

router.get("/:id", (req, res) => {
  const { doc, role } = getAccess(req.params.id, req.user.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  if (!role) return res.status(403).json({ error: "You don't have access to this document" });

  const shares = role === "owner"
    ? db.prepare(
        `SELECT u.id, u.name, u.email, ds.permission
         FROM document_shares ds JOIN users u ON u.id = ds.user_id
         WHERE ds.document_id = ?`
      ).all(doc.id)
    : [];

  res.json({ document: doc, role, shares });
});

router.patch("/:id", (req, res) => {
  const { doc, role } = getAccess(req.params.id, req.user.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  if (role !== "owner" && role !== "edit") {
    return res.status(403).json({ error: "You don't have permission to edit this document" });
  }

  const title = req.body?.title !== undefined
    ? (req.body.title.trim() || "Untitled document")
    : doc.title;
  const content = req.body?.content !== undefined
    ? sanitizeDocumentHtml(req.body.content)
    : doc.content;

  db.prepare(
    "UPDATE documents SET title = ?, content = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(title, content, doc.id);

  const updated = db.prepare("SELECT * FROM documents WHERE id = ?").get(doc.id);
  res.json({ document: updated });
});

router.delete("/:id", (req, res) => {
  const { doc, role } = getAccess(req.params.id, req.user.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  if (role !== "owner") {
    return res.status(403).json({ error: "Only the owner can delete this document" });
  }
  db.prepare("DELETE FROM documents WHERE id = ?").run(doc.id);
  res.json({ ok: true });
});

// Sharing
router.post("/:id/share", (req, res) => {
  const { doc, role } = getAccess(req.params.id, req.user.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  if (role !== "owner") {
    return res.status(403).json({ error: "Only the owner can share this document" });
  }

  const { email, permission } = req.body || {};
  if (!email) return res.status(400).json({ error: "Recipient email is required" });
  const perm = permission === "edit" ? "edit" : "view";

  const target = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase());
  if (!target) return res.status(404).json({ error: "No user found with that email" });
  if (target.id === req.user.id) {
    return res.status(400).json({ error: "You already own this document" });
  }

  db.prepare(
    `INSERT INTO document_shares (document_id, user_id, permission)
     VALUES (?, ?, ?)
     ON CONFLICT(document_id, user_id) DO UPDATE SET permission = excluded.permission`
  ).run(doc.id, target.id, perm);

  const shares = db.prepare(
    `SELECT u.id, u.name, u.email, ds.permission
     FROM document_shares ds JOIN users u ON u.id = ds.user_id
     WHERE ds.document_id = ?`
  ).all(doc.id);

  res.status(201).json({ shares });
});

router.delete("/:id/share/:userId", (req, res) => {
  const { doc, role } = getAccess(req.params.id, req.user.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  if (role !== "owner") {
    return res.status(403).json({ error: "Only the owner can modify sharing" });
  }
  db.prepare(
    "DELETE FROM document_shares WHERE document_id = ? AND user_id = ?"
  ).run(doc.id, req.params.userId);
  res.json({ ok: true });
});

export default router;
