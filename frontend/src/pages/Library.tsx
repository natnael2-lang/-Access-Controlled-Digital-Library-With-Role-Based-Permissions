import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api, ApiError } from "../api/client";
import type { Document } from "../types";

/**
 * Role -> allowed UI actions. This mirrors the backend's RBAC rules
 * (see backend/app/main.py) purely for UX: hiding a button here is
 * convenience, not security. The server independently enforces every
 * rule via `require_role`, so even a modified frontend can't bypass it.
 */
const CAN_UPLOAD: Record<string, boolean> = { admin: true, editor: true, viewer: false };
const CAN_DELETE: Record<string, boolean> = { admin: true, editor: false, viewer: false };

export function Library() {
  const { token, role, email, logout } = useAuth();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [uploading, setUploading] = useState(false);

  const loadDocuments = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const docs = await api.listDocuments(token);
      setDocuments(docs);
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : "Failed to load documents");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newTitle.trim()) return;
    setUploading(true);
    setActionError(null);
    try {
      await api.createDocument(token, newTitle.trim());
      setNewTitle("");
      await loadDocuments();
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    setActionError(null);
    try {
      await api.deleteDocument(token, id);
      await loadDocuments();
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : "Delete failed");
    }
  };

  const canUpload = role ? CAN_UPLOAD[role] : false;
  const canDelete = role ? CAN_DELETE[role] : false;

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Digital Library</h1>
          <span style={styles.badge}>{role?.toUpperCase()}</span>
        </div>
        <div style={styles.userBox}>
          <span>{email}</span>
          <button style={styles.logoutBtn} onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      {canUpload && (
        <form style={styles.uploadForm} onSubmit={handleUpload}>
          <input
            style={styles.uploadInput}
            placeholder="Document title..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button style={styles.uploadBtn} type="submit" disabled={uploading}>
            {uploading ? "Uploading..." : "Upload"}
          </button>
        </form>
      )}
      {!canUpload && (
        <p style={styles.readOnlyNote}>
          Your role ({role}) can view and download documents only.
        </p>
      )}

      {actionError && <div style={styles.error}>{actionError}</div>}

      {loading ? (
        <p>Loading documents...</p>
      ) : documents.length === 0 ? (
        <p>No documents available for your role yet.</p>
      ) : (
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Title</th>
              <th style={styles.th}>Uploaded by</th>
              <th style={styles.th}>Access</th>
              <th style={styles.th}>Uploaded at</th>
              <th style={styles.th}></th>
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => (
              <tr key={doc.id}>
                <td style={styles.td}>{doc.title}</td>
                <td style={styles.td}>{doc.uploaded_by}</td>
                <td style={styles.td}>{doc.role_access.join(", ")}</td>
                <td style={styles.td}>{new Date(doc.uploaded_at).toLocaleString()}</td>
                <td style={styles.td}>
                  {canDelete && (
                    <button style={styles.deleteBtn} onClick={() => handleDelete(doc.id)}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: "900px",
    margin: "0 auto",
    padding: "2rem",
    fontFamily: "system-ui, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "1.5rem",
  },
  title: { margin: 0, display: "inline-block", marginRight: "0.6rem" },
  badge: {
    background: "#e8f5e9",
    color: "#2e7d32",
    padding: "0.15rem 0.6rem",
    borderRadius: "999px",
    fontSize: "0.7rem",
    fontWeight: 700,
    verticalAlign: "middle",
  },
  userBox: { display: "flex", alignItems: "center", gap: "1rem", fontSize: "0.9rem" },
  logoutBtn: {
    padding: "0.4rem 0.8rem",
    borderRadius: "6px",
    border: "1px solid #ccc",
    background: "#fff",
    cursor: "pointer",
  },
  uploadForm: { display: "flex", gap: "0.5rem", marginBottom: "1rem" },
  uploadInput: {
    flex: 1,
    padding: "0.5rem 0.75rem",
    borderRadius: "6px",
    border: "1px solid #ddd",
  },
  uploadBtn: {
    padding: "0.5rem 1rem",
    borderRadius: "6px",
    border: "none",
    background: "#2e7d32",
    color: "#fff",
    cursor: "pointer",
  },
  readOnlyNote: { color: "#777", fontSize: "0.85rem", marginBottom: "1rem" },
  error: {
    marginBottom: "1rem",
    color: "#c62828",
    fontSize: "0.85rem",
    background: "#fdecea",
    padding: "0.5rem",
    borderRadius: "6px",
  },
  table: { width: "100%", borderCollapse: "collapse" },
  th: {
    textAlign: "left",
    borderBottom: "2px solid #eee",
    padding: "0.5rem",
    fontSize: "0.8rem",
    color: "#666",
  },
  td: { borderBottom: "1px solid #f0f0f0", padding: "0.5rem", fontSize: "0.9rem" },
  deleteBtn: {
    padding: "0.3rem 0.7rem",
    borderRadius: "6px",
    border: "1px solid #ef5350",
    background: "#fff",
    color: "#c62828",
    cursor: "pointer",
    fontSize: "0.8rem",
  },
};
