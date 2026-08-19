# Access-Controlled Digital Library (RBAC)

A dockerized digital library where **Admin**, **Editor**, and **Viewer** roles get
different levels of access, backed by JWT authentication and a custom
role-based access control (RBAC) layer written from scratch (no third-party
RBAC library).

- Backend: FastAPI + SQLAlchemy + SQLite (swappable to PostgreSQL) + python-jose (JWT) + passlib (bcrypt)
- Frontend: React + TypeScript (Vite), JWT held only in memory
- Orchestration: Docker Compose (2 containers: `backend`, `frontend`)

---

## Quick start

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend API docs (Swagger): http://localhost:8000/docs

The backend seeds three demo accounts on first startup (see backend logs, or
just use these directly):

| Role   | Email               | Password    |
|--------|---------------------|-------------|
| Admin  | admin@example.com   | Admin123!   |
| Editor | editor@example.com  | Editor123!  |
| Viewer | viewer@example.com  | Viewer123!  |

Log in at http://localhost:3000 with any of the above to see role-specific UI.

To stop: `docker compose down` (add `-v` to also wipe the SQLite volume and
re-seed fresh users on next run).

### Running without Docker (local dev)

```bash
# backend
cd backend
pip install -r requirements.txt
DATABASE_URL="sqlite:////tmp/library.db" uvicorn app.main:app --reload

# frontend (separate terminal)
cd frontend
npm install
npm run dev   # http://localhost:5173, proxies /api -> localhost:8000
```

---

## Roles and permissions

| Endpoint                 | Admin | Editor | Viewer |
|---------------------------|:---:|:---:|:---:|
| `POST /auth/login`        | ✔ | ✔ | ✔ |
| `POST /documents` (upload)| ✔ | ✔ | ✘ |
| `GET /documents`          | ✔ | ✔ | ✔ |
| `GET /documents/{id}`     | ✔ | ✔ | ✔ |
| `DELETE /documents/{id}`  | ✔ | ✘ | ✘ |
| `GET /users`              | ✔ | ✘ | ✘ |

Documents also carry a `role_access` list, so RBAC works at two levels:
route-level (can this role call this endpoint at all) and resource-level
(can this role see this particular document).

---

## Architecture

![Architecture diagram](docs/architecture.svg)

Two containers, wired by `docker-compose.yml`:

- **frontend** — a multi-stage Docker build. Stage 1 builds the React app
  with Node; stage 2 copies only the compiled static files into an
  `nginx:alpine` image. This keeps the shipped image small (no Node runtime,
  no `node_modules`) — the "efficient" part of the brief. nginx also proxies
  `/api/*` to the backend container, so the browser only ever talks to one
  origin and CORS never comes into play in production.
- **backend** — FastAPI on Uvicorn, talking to a SQLite file on a named
  Docker volume (`library-data`) so data survives container restarts.
  Swapping to PostgreSQL is a one-line change (`DATABASE_URL` env var) —
  SQLAlchemy abstracts the rest.

## Authentication & RBAC flow

![Auth flow diagram](docs/auth-flow.svg)

1. `POST /auth/login` verifies the password against its bcrypt hash and
   issues a JWT whose payload embeds the user's `role`.
2. The frontend keeps that token **only in a React state variable**
   (`AuthContext`) — never in `localStorage`, `sessionStorage`, or a cookie.
   A hard refresh logs the user out; that's the deliberate trade-off the
   assignment asks for in exchange for the token being unreachable by
   `localStorage`-scraping XSS payloads.
3. Every subsequent request sends `Authorization: Bearer <token>`.
4. On the backend, `get_current_user` (in `app/rbac.py`) decodes and
   validates the JWT on every protected route.
5. `require_role(*roles)` wraps that check with a role allow-list. Because
   it's a dependency **factory**, each route just declares
   `Depends(require_role(Role.admin))` or `Depends(require_role(Role.admin, Role.editor))`
   right in its signature — the whole access policy is visible by reading
   `app/main.py` top to bottom, no separate policy file to cross-reference.

---

## Design choices & library selection

**FastAPI over Django REST Framework** — the API surface is small (6
endpoints) and the interesting part of the assignment is a *hand-rolled*
RBAC layer, not an ORM-heavy admin app. FastAPI's dependency-injection
system turns out to be a very natural place to implement that layer (see
below), and it gives OpenAPI docs for free at `/docs`.

**JWT via `python-jose`, not full OAuth2** — the brief allows either. Since
the frontend is a first-party SPA talking directly to this API (not a
third-party client), the OAuth2 authorization-code dance would add
complexity without adding security here. `python-jose` implements the
Bearer-token half of OAuth2 (RFC 6750) that we actually need. Passwords are
hashed with bcrypt via `passlib`.

**Custom RBAC design** — rather than a single global ASGI middleware that
inspects raw request paths against a routing table, permissions are
expressed as FastAPI dependencies attached directly to each route:

```python
@app.delete("/documents/{doc_id}", status_code=204)
def delete_document(
    doc_id: int,
    current_user: User = Depends(require_role(Role.admin)),
):
    ...
```

`require_role` is a dependency **factory** — it returns a closure that
checks `current_user.role` against whatever roles were passed in. This
keeps a route's permission requirement next to the route itself (readable,
diffable, testable) instead of in a separate rules table that can drift out
of sync with the code. `filter_by_document_access` extends the same idea to
resource-level filtering for `GET /documents`.

**SQLite by default, Postgres-ready** — SQLAlchemy's engine abstraction
means the only Postgres-specific thing needed is a `DATABASE_URL` and a
`psycopg2-binary` dependency; no model or query code changes.

**Frontend: plain React state for the token, no state library** — Redux/Zustand
would be overkill for "one token, one role, one email." `AuthContext` is the
single source of truth and every component reads it via `useAuth()`.

**Docker efficiency choices**:
- Frontend uses a multi-stage build so the final image ships only static
  files + nginx (~40MB vs. several hundred MB with Node inside).
- Backend uses `python:3.12-slim` and a single `pip install` layer cached
  independently of app code changes, so rebuilds after editing `app/*.py`
  don't re-download dependencies.
- SQLite lives on a named volume, not baked into the image, so containers
  are disposable/stateless while data persists.

---

## Project structure

```
q2-digital-library/
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py        # routes
│       ├── rbac.py         # custom RBAC dependency layer
│       ├── auth.py         # JWT + password hashing
│       ├── models.py       # SQLAlchemy models
│       ├── schemas.py      # Pydantic request/response models
│       ├── database.py     # engine/session config
│       └── seed.py         # seeds demo admin/editor/viewer users
├── frontend/
│   ├── Dockerfile           # multi-stage: node build -> nginx serve
│   ├── nginx.conf           # SPA fallback + /api proxy
│   └── src/
│       ├── context/AuthContext.tsx   # in-memory JWT store
│       ├── api/client.ts
│       ├── pages/Login.tsx
│       ├── pages/Library.tsx         # role-gated upload/delete UI
│       └── App.tsx
└── docs/
    ├── architecture.svg
    └── auth-flow.svg
```

## Notes / what I'd add next

- Refresh tokens (current JWT just expires after 60 min; no silent renewal).
- Rate limiting on `/auth/login`.
- Real file storage for uploaded documents (this implementation models the
  metadata/RBAC layer the assignment specifies; wiring in actual PDF storage
  would reuse the extraction pipeline from Question 1).
- Automated tests (the RBAC flows above were verified manually via curl
  against all three roles across every endpoint — see the table above).
