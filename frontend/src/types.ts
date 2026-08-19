export type Role = "admin" | "editor" | "viewer";

export interface LoginResponse {
  access_token: string;
  token_type: string;
  role: Role;
  email: string;
}

export interface Document {
  id: number;
  title: string;
  uploaded_by: string;
  role_access: Role[];
  content_excerpt: string | null;
  uploaded_at: string;
}

export interface AppUser {
  id: number;
  email: string;
  role: Role;
  created_at: string;
}
