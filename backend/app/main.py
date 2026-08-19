import os
from datetime import timedelta
from typing import List

from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from . import models, schemas
from .auth import verify_password, create_access_token, ACCESS_TOKEN_EXPIRE_MINUTES
from .database import engine, get_db, Base
from .models import Role, User, Document
from .rbac import require_role, get_current_user, filter_by_document_access
from .seed import seed_users

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Access-Controlled Digital Library",
    description="RBAC-protected document library (Admin / Editor / Viewer).",
    version="1.0.0",
)

origins = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    db = next(get_db())
    seed_users(db)


@app.get("/health")
def health():
    return {"status": "ok"}



@app.post("/auth/login", response_model=schemas.TokenResponse)
def login(payload: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    token = create_access_token(
        data={"sub": str(user.id), "role": user.role.value},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return schemas.TokenResponse(access_token=token, role=user.role, email=user.email)


@app.get("/auth/me", response_model=schemas.UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user



@app.post("/documents", response_model=schemas.DocumentOut, status_code=201)
def create_document(
    payload: schemas.DocumentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(Role.admin, Role.editor)),
):
    doc = Document(
        title=payload.title,
        uploaded_by=current_user.email,
        role_access=payload.role_access or ["admin", "editor", "viewer"],
        content_excerpt=None,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


@app.get("/documents", response_model=List[schemas.DocumentOut])
def list_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    docs = db.query(Document).order_by(Document.uploaded_at.desc()).all()
    return filter_by_document_access(docs, current_user)


@app.get("/documents/{doc_id}", response_model=schemas.DocumentOut)
def get_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if current_user.role.value not in (doc.role_access or []):
        raise HTTPException(status_code=403, detail="Not permitted to view this document")
    return doc


@app.delete("/documents/{doc_id}", status_code=204)
def delete_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(Role.admin)),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    db.delete(doc)
    db.commit()
    return None



@app.get("/users", response_model=List[schemas.UserOut])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(Role.admin)),
):
    return db.query(User).all()
