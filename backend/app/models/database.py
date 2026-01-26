"""Database models and session management"""
from sqlalchemy import create_engine, Column, Integer, String, DateTime, Text, Float, ForeignKey
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime
from app.config import get_settings

settings = get_settings()

# Create database engine
engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False} if "sqlite" in settings.database_url else {}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# Database Models
class Patient(Base):
    """Patient information"""
    __tablename__ = "patients"

    id = Column(String, primary_key=True, index=True)  # String to support IDs like "P8492" or "1"
    name = Column(String, nullable=True)
    age = Column(Integer, nullable=True)
    gender = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    email = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    chat_sessions = relationship("ChatSession", back_populates="patient")
    reports = relationship("MedicalReport", back_populates="patient")


class ChatSession(Base):
    """Chat conversation sessions"""
    __tablename__ = "chat_sessions"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(String, ForeignKey("patients.id"), nullable=True)  # Changed to String
    session_id = Column(String, unique=True, index=True)
    started_at = Column(DateTime, default=datetime.utcnow)
    status = Column(String, default="active")  # active, completed, abandoned

    # Relationships
    patient = relationship("Patient", back_populates="chat_sessions")
    messages = relationship("ChatMessage", back_populates="session")
    recommendations = relationship("TestRecommendation", back_populates="session")


class ChatMessage(Base):
    """Individual chat messages"""
    __tablename__ = "chat_messages"
    
    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("chat_sessions.id"))
    role = Column(String)  # user, assistant, system
    content = Column(Text)
    timestamp = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    session = relationship("ChatSession", back_populates="messages")


class TestRecommendation(Base):
    """Test recommendations from chatbot"""
    __tablename__ = "test_recommendations"
    
    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("chat_sessions.id"))
    tests = Column(Text)  # JSON string of recommended tests
    risk_level = Column(String)  # low, medium, high, critical
    reasoning = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    session = relationship("ChatSession", back_populates="recommendations")


class MedicalReport(Base):
    """Uploaded medical reports"""
    __tablename__ = "medical_reports"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(String, ForeignKey("patients.id"))  # Changed to String
    report_type = Column(String)  # ultrasound, ct_scan, blood_test, urine_test, general
    file_path = Column(String)
    original_filename = Column(String)
    upload_date = Column(DateTime, default=datetime.utcnow)

    # Relationships
    patient = relationship("Patient", back_populates="reports")
    predictions = relationship("AIPrediction", back_populates="report")


class AIPrediction(Base):
    """AI model predictions on medical reports"""
    __tablename__ = "ai_predictions"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("medical_reports.id"))
    prediction = Column(String)  # Normal, Cyst, Stone, Tumor
    confidence = Column(Float)
    model_version = Column(String)
    analyzed_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    report = relationship("MedicalReport", back_populates="predictions")


class Doctor(Base):
    """Doctor information for recommendations"""
    __tablename__ = "doctors"

    id = Column(String, primary_key=True, index=True)  # Firebase UID
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    specialization = Column(String, nullable=False)  # General Physician, Nephrologist, Urologist, Surgeon, etc.
    experience_years = Column(Integer, nullable=True)
    hospital = Column(String, nullable=True)  # Hospital or clinic name
    phone = Column(String, nullable=True)
    profile_image = Column(String, nullable=True)
    bio = Column(Text, nullable=True)  # Short description about the doctor
    is_available = Column(String, default="available")  # available, busy, on_leave
    rating = Column(Float, default=0.0)
    review_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


# Specialization constants for reference
DOCTOR_SPECIALIZATIONS = [
    "General Physician",
    "Nephrologist",  # Kidney specialist
    "Urologist",  # Urinary tract specialist
    "Surgeon",  # General surgeon
    "Oncologist",  # Cancer specialist
    "Radiologist",  # Imaging specialist
    "Internal Medicine",
    "Emergency Medicine",
]


# Database initialization
def init_db():
    """Create all database tables"""
    Base.metadata.create_all(bind=engine)


def get_db():
    """Get database session"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
