import { Router } from "express";
import multer from "multer";
import path from "path";
import db from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { markdownToHtml, plainTextToHtml } from "../utils/markdown.js";
import { sanitizeDocumentHtml } from "../utils/sanitize.js";

const router = Router();
router.use(requireAuth);

const ALLOWED_EXT = new Set([".txt", ".md", ".markdown"]);
const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2MB, plenty for plain text/markdown notes

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE_BYTES },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXT.has(ext)) {
      return cb(new Error("UNSUPPORTED_TYPE"));
    }
    cb(null, true);
  },
});

router.post("/", (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      if (err.message === "UNSUPPORTED_TYPE") {
        return res.status(400).json({
          error: "Only .txt, .md, and .markdown files are supported",
        });
      }
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ error: "File must be under 2MB" });
      }
      return res.status(400).json({ error: "Upload failed" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "No file was provided" });
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    const text = req.file.buffer.toString("utf-8");
    const html = ext === ".txt" ? plainTextToHtml(text) : markdownToHtml(text);
    const content = sanitizeDocumentHtml(html);
    const title = path.basename(req.file.originalname, ext) || "Imported document";

    const info = db
      .prepare("INSERT INTO documents (owner_id, title, content) VALUES (?, ?, ?)")
      .run(req.user.id, title, content);

    const doc = db.prepare("SELECT * FROM documents WHERE id = ?").get(info.lastInsertRowid);
    res.status(201).json({ document: doc });
  });
});

export default router;
