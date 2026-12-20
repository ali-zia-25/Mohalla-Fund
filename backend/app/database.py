"""Database connection setup.

Uses SQLite for local development — zero setup, just a file (mohalla.db
next to this app). Moving to PostgreSQL later is a one-line change to
SQLALCHEMY_DATABASE_URL (e.g. "postgresql://user:pass@host/dbname") plus
installing psycopg2 — none of the model or router code needs to change.
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

SQLALCHEMY_DATABASE_URL = "sqlite:///./mohalla.db"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},  # needed only for SQLite
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
