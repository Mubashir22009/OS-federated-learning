"""Conversation manager for handling chat flow and context"""
import uuid
from datetime import datetime
from typing import List, Dict, Optional
from app.chatbot.knowledge_base import INITIAL_PROMPTS, FOLLOW_UP_QUESTIONS


class ConversationManager:
    """Manages conversation state and flow"""
    
    def __init__(self):
        self.conversations: Dict[str, Dict] = {}
    
    def create_session(self) -> str:
        """Create a new chat session"""
        session_id = str(uuid.uuid4())
        self.conversations[session_id] = {
            "session_id": session_id,
            "started_at": datetime.utcnow(),
            "messages": [],
            "symptoms": [],
            "context": {
                "stage": "greeting",  # greeting, symptom_collection, follow_up, recommendation
                "questions_asked": [],
                "patient_info": {}
            }
        }
        return session_id
    
    def add_message(self, session_id: str, role: str, content: str):
        """Add a message to conversation history"""
        if session_id not in self.conversations:
            self.conversations[session_id] = {
                "session_id": session_id,
                "started_at": datetime.utcnow(),
                "messages": [],
                "symptoms": [],
                "context": {"stage": "greeting", "questions_asked": [], "patient_info": {}}
            }
        
        self.conversations[session_id]["messages"].append({
            "role": role,
            "content": content,
            "timestamp": datetime.utcnow()
        })
    
    def get_conversation(self, session_id: str) -> Optional[Dict]:
        """Get conversation by session ID"""
        return self.conversations.get(session_id)
    
    def update_symptoms(self, session_id: str, symptoms: List[str]):
        """Update symptoms for a session"""
        if session_id in self.conversations:
            self.conversations[session_id]["symptoms"] = symptoms
    
    def update_stage(self, session_id: str, stage: str):
        """Update conversation stage"""
        if session_id in self.conversations:
            self.conversations[session_id]["context"]["stage"] = stage
    
    def get_stage(self, session_id: str) -> str:
        """Get current conversation stage"""
        conv = self.conversations.get(session_id)
        if conv:
            return conv["context"]["stage"]
        return "greeting"
    
    def should_ask_follow_up(self, session_id: str, category: str) -> bool:
        """Check if follow-up questions should be asked"""
        conv = self.conversations.get(session_id)
        if not conv:
            return False
        
        questions_asked = conv["context"]["questions_asked"]
        # Limit follow-up questions to avoid overwhelming user
        return len(questions_asked) < 3 and category not in questions_asked
    
    def mark_question_asked(self, session_id: str, category: str):
        """Mark a follow-up question category as asked"""
        if session_id in self.conversations:
            self.conversations[session_id]["context"]["questions_asked"].append(category)
    
    def get_conversation_summary(self, session_id: str) -> Dict:
        """Get a summary of the conversation"""
        conv = self.conversations.get(session_id)
        if not conv:
            return {}
        
        return {
            "session_id": session_id,
            "message_count": len(conv["messages"]),
            "symptoms_detected": conv["symptoms"],
            "current_stage": conv["context"]["stage"],
            "started_at": conv["started_at"]
        }
    
    def format_conversation_history(self, session_id: str, last_n: int = 10) -> str:
        """Format conversation history for context"""
        conv = self.conversations.get(session_id)
        if not conv:
            return ""
        
        messages = conv["messages"][-last_n:]
        formatted = []
        
        for msg in messages:
            role = msg["role"].upper()
            content = msg["content"]
            formatted.append(f"{role}: {content}")
        
        return "\n".join(formatted)
