"""Chat API routes"""
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime

from app.models.database import get_db, ChatSession, ChatMessage, TestRecommendation
from app.models.schemas import (
    ChatMessageRequest,
    ChatMessageResponse,
    ChatSessionResponse,
    ErrorResponse
)
from app.chatbot.chatbot_service import ChatbotService
import json

router = APIRouter(prefix="/api/chat", tags=["Chat"])

# Initialize chatbot service
chatbot = ChatbotService()


@router.post("/start")
async def start_chat(db: Session = Depends(get_db)):
    """
    Start a new chat conversation
    
    Returns a session ID and initial greeting
    """
    try:
        # Create conversation in chatbot service
        result = chatbot.start_conversation()
        
        # Save to database
        db_session = ChatSession(
            session_id=result["session_id"],
            started_at=result["timestamp"],
            status="active"
        )
        db.add(db_session)
        db.commit()
        db.refresh(db_session)
        
        # Save initial message
        db_message = ChatMessage(
            session_id=db_session.id,
            role="assistant",
            content=result["message"],
            timestamp=result["timestamp"]
        )
        db.add(db_message)
        db.commit()
        
        return {
            "session_id": result["session_id"],
            "message": result["message"],
            "timestamp": result["timestamp"]
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error starting chat: {str(e)}")


@router.post("/message")
async def send_message(
    request: ChatMessageRequest,
    db: Session = Depends(get_db)
):
    """
    Send a message and get chatbot response
    
    - **session_id**: Existing session ID (if continuing conversation)
    - **message**: User's message
    - **patient_info**: Optional patient information
    """
    try:
        session_id = request.session_id
        
        # If no session_id, create new session
        if not session_id:
            start_result = chatbot.start_conversation()
            session_id = start_result["session_id"]
            
            # Save to database
            db_session = ChatSession(
                session_id=session_id,
                started_at=start_result["timestamp"],
                status="active"
            )
            db.add(db_session)
            db.commit()
            db.refresh(db_session)
        else:
            # Get existing session from database
            db_session = db.query(ChatSession).filter(
                ChatSession.session_id == session_id
            ).first()
            
            if not db_session:
                raise HTTPException(status_code=404, detail="Session not found")
        
        # Save user message
        user_message = ChatMessage(
            session_id=db_session.id,
            role="user",
            content=request.message,
            timestamp=datetime.utcnow()
        )
        db.add(user_message)
        db.commit()
        
        # Process message with chatbot
        response = chatbot.process_message(session_id, request.message)
        
        # Save assistant response
        assistant_message = ChatMessage(
            session_id=db_session.id,
            role="assistant",
            content=response["message"],
            timestamp=datetime.utcnow()
        )
        db.add(assistant_message)
        
        # If recommendations generated, save them
        if response.get("type") == "recommendation":
            test_recommendation = TestRecommendation(
                session_id=db_session.id,
                tests=json.dumps(response["recommendations"]["tests"]),
                risk_level=response["risk_level"],
                reasoning=response["recommendations"]["reasoning"],
                created_at=datetime.utcnow()
            )
            db.add(test_recommendation)
        
        db.commit()
        
        return {
            "session_id": session_id,
            "message": response["message"],
            "type": response.get("type", "general"),
            "timestamp": datetime.utcnow(),
            **({
                "recommendations": response.get("recommendations"),
                "risk_level": response.get("risk_level")
            } if response.get("type") == "recommendation" else {})
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing message: {str(e)}")


@router.get("/history/{session_id}")
async def get_chat_history(
    session_id: str,
    db: Session = Depends(get_db)
):
    """
    Get chat history for a session
    
    - **session_id**: Session ID to retrieve
    """
    try:
        # Get session from database
        db_session = db.query(ChatSession).filter(
            ChatSession.session_id == session_id
        ).first()
        
        if not db_session:
            raise HTTPException(status_code=404, detail="Session not found")
        
        # Get all messages
        messages = db.query(ChatMessage).filter(
            ChatMessage.session_id == db_session.id
        ).order_by(ChatMessage.timestamp.asc()).all()
        
        return {
            "session_id": session_id,
            "started_at": db_session.started_at,
            "status": db_session.status,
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
async def get_recommendations(
    session_id: str,
    db: Session = Depends(get_db)
):
    """
    Get test recommendations for a session
    
    - **session_id**: Session ID
    """
    try:
        # Get session
        db_session = db.query(ChatSession).filter(
            ChatSession.session_id == session_id
        ).first()
        
        if not db_session:
            raise HTTPException(status_code=404, detail="Session not found")
        
        # Get recommendations
        recommendations = db.query(TestRecommendation).filter(
            TestRecommendation.session_id == db_session.id
        ).order_by(TestRecommendation.created_at.desc()).first()
        
        if not recommendations:
            return {"message": "No recommendations yet"}
        
        return {
            "tests": json.loads(recommendations.tests),
            "risk_level": recommendations.risk_level,
            "reasoning": recommendations.reasoning,
            "created_at": recommendations.created_at
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving recommendations: {str(e)}")


@router.get("/sessions")
async def list_sessions(
    skip: int = 0,
    limit: int = 20,
    db: Session = Depends(get_db)
):
    """
    List all chat sessions
    
    - **skip**: Number of records to skip
    - **limit**: Maximum records to return
    """
    try:
        sessions = db.query(ChatSession).order_by(
            ChatSession.started_at.desc()
        ).offset(skip).limit(limit).all()
        
        return {
            "sessions": [
                {
                    "session_id": session.session_id,
                    "started_at": session.started_at,
                    "status": session.status,
                    "message_count": len(session.messages)
                }
                for session in sessions
            ]
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error listing sessions: {str(e)}")
