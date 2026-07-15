import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import RichTextEditor from "../components/RichTextEditor.jsx";
import ShareModal from "../components/ShareModal.jsx";

const SAVE_DEBOUNCE_MS = 800;

export default function Editor() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [doc, setDoc] = useState(null);
  const [role, setRole] = useState(null);
  const [shares, setShares] = useState([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("idle"); // idle | saving | saved | error
  const [error, setError] = useState("");
  const [shareOpen, setShareOpen] = useState(false);

  const saveTimer = useRef(null);
  const latest = useRef({ title: "", content: "" });

  useEffect(() => {
    let cancelled = false;
    api
      .getDocument(id)
      .then((data) => {
        if (cancelled) return;
        setDoc(data.document);
        setRole(data.role);
        setShares(data.shares || []);
        setTitle(data.document.title);
        setContent(data.document.content);
        latest.current = { title: data.document.title, content: data.document.content };
      })
      .catch((err) => setError(err.message));
    return () => {
      cancelled = true;
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [id]);

  const readOnly = role === "view";

  const scheduleSave = useCallback(() => {
    if (readOnly) return;
    setStatus("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await api.updateDocument(id, latest.current);
        setStatus("saved");
      } catch (err) {
        setStatus("error");
        setError(err.message);
      }
    }, SAVE_DEBOUNCE_MS);
  }, [id, readOnly]);

  function handleTitleChange(e) {
    const next = e.target.value;
    setTitle(next);
    latest.current.title = next;
    scheduleSave();
  }

  function handleContentChange(html) {
    setContent(html);
    latest.current.content = html;
    scheduleSave();
  }

  if (error && !doc) {
    return (
      <div className="editor-page">
        <p className="form-error">{error}</p>
        <button onClick={() => navigate("/")}>Back to documents</button>
      </div>
    );
  }

  if (!doc) return <div className="page-loading">Loading…</div>;

  return (
    <div className="editor-page">
      <header className="editor-header">
        <button className="btn-secondary" onClick={() => navigate("/")}>
          ← Back
        </button>

        <input
          className="title-input"
          value={title}
          onChange={handleTitleChange}
          disabled={readOnly}
          placeholder="Untitled document"
        />

        <div className="editor-header-right">
          {readOnly && <span className="badge badge-shared">View only</span>}
          {!readOnly && (
            <span className={`save-status save-status-${status}`}>
              {status === "saving" && "Saving…"}
              {status === "saved" && "Saved"}
              {status === "error" && "Couldn't save"}
              {status === "idle" && "\u00A0"}
            </span>
          )}
          {role === "owner" && (
            <button onClick={() => setShareOpen(true)}>Share</button>
          )}
        </div>
      </header>

      {error && <div className="form-error">{error}</div>}

      <RichTextEditor value={content} onChange={handleContentChange} readOnly={readOnly} />

      {shareOpen && (
        <ShareModal
          documentId={id}
          shares={shares}
          onClose={() => setShareOpen(false)}
          onSharesChanged={setShares}
        />
      )}
    </div>
  );
}
