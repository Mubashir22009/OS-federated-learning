"""Pydantic schemas for request/response validation"""
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


class ChatMessageRequest(BaseModel):
    """Request schema for chat messages"""
    session_id: Optional[str] = None
    message: str = Field(..., min_length=1, max_length=1000)
    patient_info: Optional[dict] = None


class ChatMessageResponse(BaseModel):
    """Response schema for chat messages"""
    session_id: str
    role: str
    content: str
    timestamp: datetime
    
    class Config:
        from_attributes = True


class ChatSessionResponse(BaseModel):
    """Response schema for chat session"""
    session_id: str
    started_at: datetime
    status: str
    message_count: int
    
    class Config:
        from_attributes = True


class TestRecommendationSchema(BaseModel):
    """Schema for test recommendations"""
    tests: List[str]
    risk_level: str
    reasoning: str
    priority: str
    estimated_cost: Optional[str] = None


class ReportUploadResponse(BaseModel):
    """Response schema for report upload"""
    report_id: int
    filename: str
    report_type: str
    upload_date: datetime
    message: str


class PredictionResponse(BaseModel):
    """Response schema for AI predictions"""
    report_id: int
    prediction: str
    confidence: float
    severity: str
    recommendations: List[str]
    analyzed_at: datetime
    
    class Config:
        from_attributes = True


class ErrorResponse(BaseModel):
    """Error response schema"""
    error: str
    detail: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)
