import os
from pathlib import Path
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

# Locate the database file predictably inside the backend directory
BASE_DIR = Path(__file__).resolve().parent.parent
DB_PATH = BASE_DIR / "progress_tracker.db"
SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH}"

# SQLite requires 'check_same_thread: False' to allow multi-threaded requests in FastAPI
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, 
    connect_args={"check_same_thread": False}
)

# Each instance of SessionLocal will be an independent database session
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class for our SQLAlchemy ORM models
Base = declarative_base()


def ensure_schema_migrations():
    """Safely add new columns to existing SQLite tables if upgrading in-place."""
    with engine.begin() as conn:
        cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(course_assignments)")).fetchall()
        }
        if cols:
            if "warning_level" not in cols:
                conn.execute(text("ALTER TABLE course_assignments ADD COLUMN warning_level INTEGER NOT NULL DEFAULT 0"))
            if "warning_started_at" not in cols:
                conn.execute(text("ALTER TABLE course_assignments ADD COLUMN warning_started_at DATETIME"))
            if "last_escalated_at" not in cols:
                conn.execute(text("ALTER TABLE course_assignments ADD COLUMN last_escalated_at DATETIME"))

            # Backfill warning_level for pre-existing On Risk rows
            conn.execute(
                text(
                    "UPDATE course_assignments SET warning_level = 4 "
                    "WHERE admin_status = 'On Risk' AND warning_level = 0"
                )
            )


# FastAPI Dependency: Provides a clean database session per request and closes it after
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

