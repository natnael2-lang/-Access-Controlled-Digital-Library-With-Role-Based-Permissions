import type { AppUser, Document, LoginResponse, Role } from "../types";

// Vite proxies /api -> backend in dev (see vite config) and nginx does the
// same in the Docker image, so the frontend never needs to know the
// backend's hostname.
const BASE_URL = "/api";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  token: string | null,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(res.status, data.detail || `Request failed (${res.status})`);
  }

  return data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<LoginResponse>("/auth/login", null, {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  listDocuments: (token: string) => request<Document[]>("/documents", token),

  getDocument: (token: string, id: number) =>
    request<Document>(`/documents/${id}`, token),

  createDocument: (token: string, title: string, roleAccess?: Role[]) =>
    request<Document>("/documents", token, {
      method: "POST",
      body: JSON.stringify({ title, role_access: roleAccess }),
    }),

  deleteDocument: (token: string, id: number) =>
    request<void>(`/documents/${id}`, token, { method: "DELETE" }),

  listUsers: (token: string) => request<AppUser[]>("/users", token),
};
