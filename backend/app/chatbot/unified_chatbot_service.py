"""Unified Chatbot Service - Combines RAG and AI-Powered Symptom Analysis"""
import os
from typing import Dict, Optional, List
from dotenv import load_dotenv

from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage, SystemMessage
from tavily import TavilyClient

from .medical_rag_service import get_medical_chatbot
from .conversation_manager import ConversationManager

load_dotenv()


class UnifiedChatbot:
    """
    Intelligent chatbot that combines RAG and AI-powered symptom analysis.
    
    Strategy:
    1. If patient has uploaded documents → Use RAG for medical report Q&A
    2. If no documents or symptom questions → Use AI with web search for symptom analysis
    3. Both methods use Google Gemini AI for intelligent responses
    """
    
    def __init__(self):
        self.rag_chatbot = get_medical_chatbot()
        self.conversation_manager = ConversationManager()
        
        # Initialize Gemini for symptom analysis
        self.google_api_key = os.getenv("GOOGLE_API_KEY")
        self.tavily_api_key = os.getenv("TAVILY_API_KEY")
        
        if not self.google_api_key:
            raise ValueError("GOOGLE_API_KEY not found in environment variables")
        
        self.gemini_model = ChatGoogleGenerativeAI(
            model="gemini-2.5-flash",
            google_api_key=self.google_api_key,
            temperature=0.7
        )
        
        # Initialize Tavily for web search (optional)
        self.tavily_client = None
        if self.tavily_api_key and self.tavily_api_key != "your_tavily_api_key_here":
            try:
                self.tavily_client = TavilyClient(api_key=self.tavily_api_key)
            except Exception as e:
                print(f"Warning: Could not initialize Tavily: {e}")
        
        # Medical assistant system prompt
        self.system_prompt = """You are an expert AI Medical Assistant specializing in Chronic Kidney Disease (CKD) and general health consultation.

**Your Role:**
- Provide empathetic, evidence-based medical guidance
- Help patients understand their symptoms and health concerns
- Recommend appropriate medical tests when necessary
- Explain CKD stages, risk factors, and preventive measures
- NEVER provide definitive diagnoses - always recommend consulting healthcare professionals

**Guidelines:**
1. **Listen Actively**: Ask follow-up questions about symptoms (duration, severity, frequency)
2. **Assess Risk**: Consider factors like age, medical history, family history
3. **Recommend Tests**: Suggest appropriate tests (blood tests, urine tests, imaging) based on symptoms
4. **Educate**: Explain medical terms in simple language
5. **Prioritize Safety**: For critical symptoms, urgently recommend immediate medical attention
6. **Be Empathetic**: Show understanding and support

**Critical Symptoms Requiring Immediate Care:**
- Severe chest pain or difficulty breathing
- Sudden severe abdominal pain
- Blood in urine (hematuria) with pain
- Severe swelling or sudden weight gain
- Confusion or altered consciousness

**Common CKD Tests:**
- Serum Creatinine & eGFR (kidney function)
- Blood Urea Nitrogen (BUN)
- Urinalysis (protein, blood in urine)
- Ultrasound/CT scan of kidneys
- Electrolyte panel

**Remember:** Always emphasize the importance of professional medical evaluation and never replace a doctor's diagnosis."""
    
    def start_session(self, user_id: int, session_type: str = "auto") -> Dict:
        """
        Start a new chat session
        
        Args:
            user_id: Patient ID
            session_type: "auto" (default), "rag", or "ai"
        """
        session_id = f"unified_{user_id}_{int(__import__('time').time())}"
        
        # Check if user has documents
        doc_count = self.rag_chatbot.get_patient_document_count(str(user_id))
        has_documents = doc_count > 0
        
        # Determine greeting based on available resources
        if has_documents:
            greeting = (
                "Hello! I'm your AI Health Assistant powered by Google Gemini. 🏥\n\n"
                "I can help you in two ways:\n\n"
                "📄 **Ask about your medical reports** - I have access to your uploaded documents\n"
                "💬 **Symptom analysis** - Describe your symptoms and I'll provide personalized recommendations with real-time medical information\n\n"
                "What would you like to discuss today?"
            )
        else:
            greeting = (
                "Hello! I'm your AI Health Assistant powered by Google Gemini. 🏥\n\n"
                "I can help you with:\n\n"
                "💬 **Symptom analysis** - Describe your symptoms for personalized recommendations\n"
                "🔍 **Medical guidance** - Get evidence-based health information\n"
                "📄 **Medical reports** - Upload your reports and ask questions about them\n\n"
                "To upload reports, use the upload endpoint first, then ask questions!\n\n"
                "How can I assist you today?"
            )
        
        return {
            "session_id": session_id,
            "user_id": user_id,
            "message": greeting,
            "has_documents": has_documents,
            "document_count": doc_count,
            "capabilities": {
                "rag_available": has_documents,
                "ai_symptom_analysis": True,
                "web_search": self.tavily_client is not None
            }
        }
    
    def process_message(self, user_id: int, session_id: str, message: str) -> Dict:
        """
        Process user message intelligently
        
        Determines whether to use RAG or AI-powered symptom analysis based on:
        1. Available documents
        2. Message content (questions about reports vs symptoms)
        """
        # Check for documents
        doc_count = self.rag_chatbot.get_patient_document_count(str(user_id))
        has_documents = doc_count > 0
        
        # Analyze message intent
        message_lower = message.lower()
        
        # Keywords indicating medical report questions
        rag_keywords = [
            'report', 'test result', 'lab result', 'egfr', 'creatinine',
            'bun', 'hemoglobin', 'my result', 'my test', 'what does',
            'according to', 'my level', 'my value', 'diagnosis',
            'kidney function', 'blood test', 'urine test', 'my document',
            'uploaded', 'scan', 'imaging'
        ]
        
        # Keywords indicating symptom discussion
        symptom_keywords = [
            'symptom', 'feel', 'pain', 'ache', 'hurts', 'swelling',
            'fatigue', 'tired', 'nausea', 'vomiting', 'fever',
            'dizzy', 'shortness of breath', 'experiencing', 'having',
            'worried', 'concerned', 'should i', 'what test'
        ]
        
        is_rag_query = any(keyword in message_lower for keyword in rag_keywords)
        is_symptom_query = any(keyword in message_lower for keyword in symptom_keywords)
        
        # Decision logic
        if has_documents and is_rag_query:
            # Use RAG for report-related questions
            response = self._handle_rag_query(user_id, message)
            method_used = "rag"
        
        elif is_symptom_query or not has_documents:
            # Use AI with web search for symptoms or when no documents
            response = self._handle_symptom_query_ai(user_id, session_id, message)
            method_used = "ai_symptom_analysis"
        
        elif has_documents:
            # Has documents but query unclear - try RAG first
            response = self._handle_rag_query(user_id, message)
            method_used = "rag"
        
        else:
            # No documents and unclear query - use AI
            response = self._handle_symptom_query_ai(user_id, session_id, message)
            method_used = "ai_symptom_analysis"
        
        return {
            "user_message": message,
            "assistant_response": response,
            "method_used": method_used,
            "has_documents": has_documents,
            "document_count": doc_count
        }
    
    def _handle_rag_query(self, user_id: int, message: str) -> str:
        """Handle medical report questions using RAG"""
        try:
            response = self.rag_chatbot.chat(
                patient_id=str(user_id),
                user_message=message
            )
            return response
        except Exception as e:
            return f"I encountered an error accessing your medical reports: {str(e)}. Please try rephrasing your question or contact support."
    
    def _handle_symptom_query_ai(self, user_id: int, session_id: str, message: str) -> str:
        """Handle symptom analysis using AI with optional web search"""
        try:
            # Get conversation history
            conversation_history = self.conversation_manager.get_conversation(session_id)
            history_messages = conversation_history.get("messages", [])[-5:] if conversation_history else []
            
            # Perform web search for medical context (if Tavily is available)
            web_context = ""
            if self.tavily_client:
                try:
                    # Search for relevant medical information
                    search_query = f"medical information chronic kidney disease CKD symptoms {message}"
                    search_results = self.tavily_client.search(
                        query=search_query,
                        search_depth="basic",
                        max_results=3
                    )
                    
                    if search_results and 'results' in search_results:
                        web_context = "\n\n**Recent Medical Information:**\n"
                        for result in search_results['results'][:3]:
                            web_context += f"- {result.get('title', '')}: {result.get('content', '')[:200]}...\n"
                except Exception as e:
                    print(f"Web search error: {e}")
            
            # Build conversation context
            context_messages = [SystemMessage(content=self.system_prompt)]
            
            # Add conversation history
            for msg in history_messages:
                if msg["role"] == "user":
                    context_messages.append(HumanMessage(content=msg["content"]))
                # Note: We don't add assistant messages for simplicity
            
            # Add current message with web context
            current_message = message
            if web_context:
                current_message += f"\n\n{web_context}"
            
            context_messages.append(HumanMessage(content=current_message))
            
            # Get AI response
            response = self.gemini_model.invoke(context_messages)
            
            # Extract content (handle both string and list types)
            response_text = response.content if isinstance(response.content, str) else str(response.content)
            
            # Store in conversation history
            self.conversation_manager.add_message(session_id, "user", message)
            self.conversation_manager.add_message(session_id, "assistant", response_text)
            
            return response_text
            
        except Exception as e:
            return f"I encountered an error analyzing your symptoms: {str(e)}. Please try again or describe your symptoms differently."
    
    def upload_document(self, user_id: int, file_path: str, report_type: str = "medical_report") -> Dict:
        """
        Upload and process a medical document
        
        Args:
            user_id: Patient ID
            file_path: Path to PDF file
            report_type: Type of report
        """
        result = self.rag_chatbot.process_and_store_report(
            patient_id=str(user_id),
            file_path=file_path,
            report_type=report_type
        )
        
        return result
    
    def get_patient_info(self, user_id: int) -> Dict:
        """Get information about patient's data and capabilities"""
        doc_count = self.rag_chatbot.get_patient_document_count(str(user_id))
        
        return {
            "user_id": user_id,
            "document_count": doc_count,
            "has_documents": doc_count > 0,
            "rag_available": doc_count > 0,
            "ai_symptom_analysis_available": True,
            "web_search_enabled": self.tavily_client is not None,
            "features": {
                "medical_report_qa": doc_count > 0,
                "ai_symptom_analysis": True,
                "web_search": self.tavily_client is not None,
                "conversation_memory": True,
                "gemini_powered": True
            }
        }
    
    def clear_memory(self, user_id: int, clear_documents: bool = False):
        """
        Clear conversation memory
        
        Args:
            user_id: Patient ID
            clear_documents: If True, also delete uploaded documents
        """
        # Clear RAG memory
        self.rag_chatbot.clear_patient_memory(str(user_id))
        
        # Clear documents if requested
        if clear_documents:
            self.rag_chatbot.delete_patient_data(str(user_id))


# Singleton instance
_unified_chatbot_instance = None


def get_unified_chatbot() -> UnifiedChatbot:
    """Get singleton instance of unified chatbot"""
    global _unified_chatbot_instance
    if _unified_chatbot_instance is None:
        _unified_chatbot_instance = UnifiedChatbot()
    return _unified_chatbot_instance
