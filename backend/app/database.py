"""
Database configuration.

Uses SQLite by default (zero-config, matches the assignment's "SQLite/PostgreSQL"
requirement). Swapping to PostgreSQL only requires changing DATABASE_URL, e.g.:

    DATABASE_URL=postgresql://user:pass@postgres:5432/library

SQLAlchemy is engine-agnostic so no other code needs to change.
"""
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:////data/library.db")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
   
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
