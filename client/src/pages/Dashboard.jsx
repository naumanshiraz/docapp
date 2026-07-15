import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { api } from "../api.js";

function formatDate(sqliteDatetime) {
  try {
    // SQLite's datetime('now') yields "YYYY-MM-DD HH:MM:SS" (UTC, space
    // separated). Convert to a proper ISO string before parsing.
    const iso = sqliteDatetime.replace(" ", "T") + "Z";
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return sqliteDatetime;
  }
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [owned, setOwned] = useState([]);
  const [shared, setShared] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const data = await api.listDocuments();
      setOwned(data.owned);
      setShared(data.shared);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleCreate() {
    setBusy(true);
    setError("");
    try {
      const data = await api.createDocument({ title: "Untitled document" });
      navigate(`/documents/${data.document.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setBusy(true);
    setError("");
    try {
      const data = await api.uploadFile(file);
      navigate(`/documents/${data.document.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this document? This can't be undone.")) return;
    try {
      await api.deleteDocument(id);
      refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>Your documents</h1>
        <div className="dashboard-header-right">
          <span className="current-user">{user?.name}</span>
          <button className="btn-secondary" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <div className="dashboard-actions">
        <button onClick={handleCreate} disabled={busy}>
          + New document
        </button>
        <button
          className="btn-secondary"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
        >
          Upload .txt / .md
        </button>
        <input
          type="file"
          accept=".txt,.md,.markdown"
          ref={fileInputRef}
          onChange={handleUpload}
          hidden
        />
        <span className="hint">Supported uploads: .txt, .md, .markdown (max 2MB)</span>
      </div>

      {error && <div className="form-error">{error}</div>}

      {loading ? (
        <p className="page-loading">Loading…</p>
      ) : (
        <>
          <section>
            <h2>My documents</h2>
            {owned.length === 0 ? (
              <p className="empty-state">Nothing here yet — create your first document above.</p>
            ) : (
              <ul className="document-list">
                {owned.map((doc) => (
                  <li key={doc.id} className="document-row">
                    <button
                      className="document-title"
                      onClick={() => navigate(`/documents/${doc.id}`)}
                    >
                      {doc.title}
                    </button>
                    <span className="document-meta">
                      Updated {formatDate(doc.updated_at)}
                    </span>
                    <span className="badge badge-owner">Owner</span>
                    <button
                      className="btn-danger-text"
                      onClick={() => handleDelete(doc.id)}
                      title="Delete"
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2>Shared with me</h2>
            {shared.length === 0 ? (
              <p className="empty-state">No one has shared a document with you yet.</p>
            ) : (
              <ul className="document-list">
                {shared.map((doc) => (
                  <li key={doc.id} className="document-row">
                    <button
                      className="document-title"
                      onClick={() => navigate(`/documents/${doc.id}`)}
                    >
                      {doc.title}
                    </button>
                    <span className="document-meta">
                      From {doc.owner_name} · Updated {formatDate(doc.updated_at)}
                    </span>
                    <span className="badge badge-shared">
                      {doc.permission === "edit" ? "Can edit" : "View only"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
