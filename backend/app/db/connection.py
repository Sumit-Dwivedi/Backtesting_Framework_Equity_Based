import os
from typing import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session

from dotenv import load_dotenv

load_dotenv()  # Load environment variables from .env file
# Load DATABASE_URL from environment variable
# Assuming psycopg2 will be used as standard adapter for PostgreSQL
DATABASE_URL = os.getenv("DATABASE_URL")

# Create SQLAlchemy engine
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,      # Tests the connection before executing a query
    pool_recycle=300         # Recycles connections older than 5 minutes
)

# Create SessionLocal factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Create Base class for declarative models
Base = declarative_base()

# FastAPI dependency function
def get_db() -> Generator[Session, None, None]:
    """Dependency to provide a database session for a FastAPI request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
