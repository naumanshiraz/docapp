import React, { useState } from "react";
import { api } from "../api.js";

export default function ShareModal({ documentId, shares, onClose, onSharesChanged }) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState("view");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleShare(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const data = await api.shareDocument(documentId, { email, permission });
      onSharesChanged(data.shares);
      setEmail("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(userId) {
    try {
      await api.unshareDocument(documentId, userId);
      onSharesChanged(shares.filter((s) => s.id !== userId));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h2>Share document</h2>

        <form onSubmit={handleShare} className="share-form">
          <input
            type="email"
            placeholder="person@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <select value={permission} onChange={(e) => setPermission(e.target.value)}>
            <option value="view">Can view</option>
            <option value="edit">Can edit</option>
          </select>
          <button type="submit" disabled={submitting}>
            {submitting ? "Sharing…" : "Share"}
          </button>
        </form>

        {error && <div className="form-error">{error}</div>}

        <h3>People with access</h3>
        {shares.length === 0 ? (
          <p className="empty-state">Only you can see this document right now.</p>
        ) : (
          <ul className="share-list">
            {shares.map((s) => (
              <li key={s.id}>
                <div>
                  <div className="share-name">{s.name}</div>
                  <div className="share-email">{s.email}</div>
                </div>
                <span className="badge badge-shared">
                  {s.permission === "edit" ? "Can edit" : "View only"}
                </span>
                <button className="btn-danger-text" onClick={() => handleRemove(s.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <button className="btn-secondary" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
