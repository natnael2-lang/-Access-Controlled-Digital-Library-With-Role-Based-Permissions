import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";

export function Login() {
  const { login, loading, error } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login(email, password);
    } catch {
      // error is surfaced via auth context state
    }
  };

  return (
    <div style={styles.page}>
      <form style={styles.card} onSubmit={handleSubmit}>
        <h1 style={styles.title}>Digital Library</h1>
        <p style={styles.subtitle}>Sign in to continue</p>

        <label style={styles.label}>Email</label>
        <input
          style={styles.input}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@example.com"
        />

        <label style={styles.label}>Password</label>
        <input
          style={styles.input}
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />

        {error && <div style={styles.error}>{error}</div>}

        <button style={styles.button} type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </button>

        <div style={styles.hint}>
          Demo accounts (seeded on backend startup):
          <br />
          admin@example.com / Admin123!
          <br />
          editor@example.com / Editor123!
          <br />
          viewer@example.com / Viewer123!
        </div>
      </form>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f4f5f7",
    fontFamily: "system-ui, sans-serif",
  },
  card: {
    background: "#fff",
    padding: "2.5rem",
    borderRadius: "12px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
    width: "340px",
    display: "flex",
    flexDirection: "column",
  },
  title: { margin: 0, fontSize: "1.5rem" },
  subtitle: { color: "#666", marginTop: "0.25rem", marginBottom: "1.5rem" },
  label: { fontSize: "0.85rem", marginTop: "0.75rem", marginBottom: "0.25rem", color: "#333" },
  input: {
    padding: "0.6rem 0.75rem",
    borderRadius: "8px",
    border: "1px solid #ddd",
    fontSize: "1rem",
  },
  button: {
    marginTop: "1.5rem",
    padding: "0.7rem",
    borderRadius: "8px",
    border: "none",
    background: "#2e7d32",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  error: {
    marginTop: "1rem",
    color: "#c62828",
    fontSize: "0.85rem",
    background: "#fdecea",
    padding: "0.5rem",
    borderRadius: "6px",
  },
  hint: {
    marginTop: "1.5rem",
    fontSize: "0.75rem",
    color: "#888",
    lineHeight: 1.5,
    borderTop: "1px solid #eee",
    paddingTop: "0.75rem",
  },
};
