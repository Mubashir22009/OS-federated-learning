"""Unified Chat API - Combines RAG and Rule-Based Chatbot"""
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Body
from sqlalchemy.orm import Session
from datetime import datetime
import shutil
from pathlib import Path
from pydantic import BaseModel

from app.models.database import get_db, ChatSession, ChatMessage
from app.chatbot.unified_chatbot_service import get_unified_chatbot

router = APIRouter(prefix="/api/chat", tags=["Unified Chat"])


class StartChatRequest(BaseModel):
    user_id: str


class SendMessageRequest(BaseModel):
    session_id: str
    message: str

# Initialize unified chatbot
unified_chatbot = get_unified_chatbot()

# Directory for temporary file uploads
UPLOAD_DIR = Path("./temp_uploads")
UPLOAD_DIR.mkdir(exist_ok=True)


@router.post("/start")
async def start_chat(
    request: StartChatRequest,
    db: Session = Depends(get_db)
):
    """
    Start a new unified chat session
    
    Automatically detects:
    - If user has uploaded documents → Enables RAG
    - If no documents → Uses symptom analysis
    """
    try:
        # Start session using unified chatbot
        result = unified_chatbot.start_session(request.user_id)
        
        # Note: Skipping database session creation since ChatSession model uses 
        # patient_id (Integer) but we have Firebase string UIDs.
        # The session is managed in-memory by the unified chatbot.
        
        return {
            "session_id": result["session_id"],
            "message": result["message"],
            "has_documents": result["has_documents"],
            "document_count": result["document_count"],
            "capabilities": result["capabilities"],
            "timestamp": datetime.utcnow()
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error starting chat: {str(e)}")


@router.post("/message")
async def send_message(
    request: SendMessageRequest,
    db: Session = Depends(get_db)
):
    """
    Send a message - automatically routed to RAG or AI symptom analysis
    
    The system intelligently determines:
    - Questions about reports → RAG chatbot
    - Symptom descriptions → AI symptom analysis
    """
    try:
        # Extract user_id from session_id (format: unified_{user_id}_{timestamp})
        session_parts = request.session_id.split("_")
        if len(session_parts) >= 2:
            user_id = session_parts[1]
        else:
            user_id = request.session_id  # Fallback
        
        # Process with unified chatbot (manages sessions in-memory)
        result = unified_chatbot.process_message(user_id, request.session_id, request.message)
        
        return {
            "session_id": request.session_id,
            "user_message": request.message,
            "assistant_response": result["assistant_response"],
            "method_used": result["method_used"],  # "rag" or "ai_symptom_analysis"
            "has_documents": result["has_documents"],
            "document_count": result["document_count"],
            "timestamp": datetime.utcnow()
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing message: {str(e)}")


@router.post("/upload-document")
async def upload_document(
    user_id: str,
    file: UploadFile = File(...),
    report_type: str = "medical_report",
    db: Session = Depends(get_db)
):
    """
    Upload a medical document (PDF or image) - enables RAG chatbot
    
    Validates: File type (PDF, JPG, PNG) and size (max 10MB)
    After uploading, the chatbot can answer questions about the document.
    """
    try:
        # Validate filename
        if not file.filename:
            raise HTTPException(status_code=400, detail="No filename provided")
        
        # Validate file type - ONLY PDF, JPG, PNG
        allowed_extensions = ['.pdf', '.jpg', '.jpeg', '.png']
        file_ext = Path(file.filename).suffix.lower()
        
        if file_ext not in allowed_extensions:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type '{file_ext}'. Only PDF, JPG, and PNG files are allowed."
            )
        
        # Read file content for size validation
        file_content = await file.read()
        file_size = len(file_content)
        
        # Validate file size (10MB max)
        max_size = 10 * 1024 * 1024  # 10MB in bytes
        if file_size > max_size:
            raise HTTPException(
                status_code=400,
                detail=f"File size ({file_size / 1024 / 1024:.2f}MB) exceeds maximum allowed size (10MB)"
            )
        
        # Save file temporarily
        file_path = UPLOAD_DIR / f"user_{user_id}_{file.filename}"
        with open(file_path, "wb") as buffer:
            buffer.write(file_content)
        
        # Process with unified chatbot
        result = unified_chatbot.upload_document(
            user_id=user_id,
            file_path=str(file_path),
            report_type=report_type
        )
        
        # Clean up
        file_path.unlink()
        
        if result["success"]:
            return {
                "success": True,
                "message": f"Successfully processed {file.filename}",
                "file_type": result.get("file_type", "unknown"),
                "extraction_method": result.get("extraction_method", "unknown"),
                "chunks_added": result.get("chunks_added", 0),
                "rag_enabled": True
            }
        else:
            raise HTTPException(status_code=500, detail=result["message"])
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error uploading document: {str(e)}")


@router.get("/info/{user_id}")
async def get_user_info(user_id: str):
    """
    Get user's chatbot capabilities and data
    
    Returns:
    - Document count
    - Available features (RAG, symptom analysis, etc.)
    """
    try:
        info = unified_chatbot.get_patient_info(user_id)
        return info
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting user info: {str(e)}")


@router.get("/history/{session_id}")
async def get_chat_history(
    session_id: str,
    db: Session = Depends(get_db)
):
    """Get complete chat history for a session"""
    try:
        db_session = db.query(ChatSession).filter(
            ChatSession.session_id == session_id
        ).first()
        
        if not db_session:
            raise HTTPException(status_code=404, detail="Session not found")
        
        messages = db.query(ChatMessage).filter(
            ChatMessage.session_id == db_session.id
        ).order_by(ChatMessage.timestamp).all()
        
        return {
            "session_id": session_id,
            "user_id": db_session.user_id,
            "started_at": db_session.started_at,
            "messages": [
                {
                    "role": msg.role,
                    "content": msg.content,
                    "timestamp": msg.timestamp
                }
                for msg in messages
            ]
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving history: {str(e)}")


@router.get("/recommendations/{session_id}")
async def get_recommendations(session_id: str):
    """
    Get test recommendations based on symptoms discussed
    
    (Uses rule-based system)
    """
    try:
        result = unified_chatbot.get_recommendations(session_id)
        
        if not result["success"]:
            raise HTTPException(status_code=404, detail=result["message"])
        
        return result
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting recommendations: {str(e)}")


@router.delete("/clear-memory/{user_id}")
async def clear_memory(
    user_id: str,
    clear_documents: bool = False
):
    """
    Clear conversation memory
    
    - clear_documents=False: Only clears chat history (keeps uploaded documents)
    - clear_documents=True: Deletes everything including documents
    """
    try:
        unified_chatbot.clear_memory(user_id, clear_documents)
        
        return {
            "success": True,
            "message": "Memory cleared" if not clear_documents else "All data deleted",
            "documents_deleted": clear_documents
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error clearing memory: {str(e)}")
