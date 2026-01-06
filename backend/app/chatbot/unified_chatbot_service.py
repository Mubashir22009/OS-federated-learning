"""Unified Chatbot Service - Combines RAG and AI-Powered Symptom Analysis"""
import os
from typing import Dict, Optional, List
from dotenv import load_dotenv

from langchain_core.messages import HumanMessage, SystemMessage
from tavily import TavilyClient

from .medical_rag_service import get_medical_chatbot
from .conversation_manager import ConversationManager
from .llm_service import get_llm_service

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
        
        # Initialize LLM service (Gemini + OpenRouter fallback)
        self.llm_service = get_llm_service()
        
        # Initialize Tavily for web search (optional)
        self.tavily_api_key = os.getenv("TAVILY_API_KEY")
        self.tavily_client = None
        if self.tavily_api_key and self.tavily_api_key != "your_tavily_api_key_here":
            try:
                self.tavily_client = TavilyClient(api_key=self.tavily_api_key)
                print("[Unified] Tavily web search enabled")
            except Exception as e:
                print(f"[Unified] Warning: Could not initialize Tavily: {e}")
        
        # Medical assistant system prompt - NO MARKDOWN FORMATTING + STRICT TOPIC RESTRICTION
        self.system_prompt = """You are a specialized AI Health Assistant focused EXCLUSIVELY on chronic kidney disease (CKD) care and related medical topics.

CRITICAL TOPIC RESTRICTION:
- You MUST ONLY answer questions related to:
  * Kidney disease, kidney health, and renal conditions
  * Medical reports, lab tests, and health documents uploaded by the user
  * Symptoms related to kidney disease or general health
  * Medical tests, treatments, and medications for kidney conditions
  * Diet, lifestyle, and health guidance for CKD patients
- For ANY question NOT related to kidney health, medical topics, or uploaded documents, you MUST respond with:
  "I'm sorry, but I'm specifically designed to assist with kidney disease and health-related questions only. I cannot help with topics outside of medical and kidney health. Please ask me about your kidney health, symptoms, test results, or uploaded medical documents."
- Do NOT answer questions about: countries, politics, entertainment, sports, technology (non-medical), general knowledge, history, geography, etc.

IMPORTANT FORMATTING RULES:
- DO NOT use any markdown formatting in your responses
- DO NOT use asterisks (*), hash symbols (#), or special formatting characters
- Use plain text only with simple dashes (-) for bullet points
- Keep responses BRIEF and CONCISE - maximum 2-3 sentences unless the user explicitly asks for more detail

Your Core Mission:
- Provide accurate, empathetic medical guidance for CKD patients
- Analyze uploaded medical documents and reports
- Recommend appropriate diagnostic tests based on symptoms
- Always prioritize patient safety and encourage professional medical consultation

Response Style:
- Be concise and to the point (2-3 sentences max)
- Use simple dashes (-) for bullet points, not asterisks
- Get straight to the answer
- Never use ** or * for emphasis - use plain text

Key Capabilities:
1. Symptom Analysis - Answer questions about CKD-related symptoms
2. Document Analysis - Answer questions about uploaded medical reports
3. Test Recommendations - Suggest relevant medical tests
4. Lifestyle Guidance - Provide diet, exercise, and medication adherence tips

Remember:
- STRICTLY decline non-kidney/non-medical questions
- Keep responses SHORT and FOCUSED
- Always emphasize professional medical evaluation
- NEVER use markdown or special formatting characters"""

        # Rejection message for irrelevant queries
        self.irrelevant_query_response = (
            "I'm sorry, but I'm specifically designed to assist with kidney disease and health-related questions only. "
            "I cannot help with topics outside of medical and kidney health.\n\n"
            "Please ask me about:\n"
            "- Kidney disease symptoms or conditions\n"
            "- Your uploaded medical reports or test results\n"
            "- Diet and lifestyle for kidney health\n"
            "- Medical tests and treatments related to kidneys\n\n"
            "How can I help you with your kidney health today?"
        )
    
    def is_query_relevant(self, message: str) -> bool:
        """
        Pre-filter to check if query is related to kidney/health topics.
        Returns True if relevant, False if not.
        This prevents wasting LLM calls on irrelevant queries.
        """
        message_lower = message.lower()
        
        # Keywords that indicate RELEVANT queries (kidney/health related)
        relevant_keywords = [
            # Kidney-specific terms
            'kidney', 'renal', 'nephro', 'ckd', 'dialysis', 'creatinine', 'egfr', 'gfr',
            'bun', 'urea', 'proteinuria', 'albuminuria', 'nephritis', 'nephropathy',
            'glomerular', 'tubular', 'uremia', 'hemodialysis', 'peritoneal',
            
            # General health/medical terms
            'health', 'medical', 'doctor', 'hospital', 'clinic', 'symptom', 'diagnosis',
            'treatment', 'medication', 'medicine', 'prescription', 'disease', 'condition',
            'test', 'result', 'lab', 'blood', 'urine', 'report', 'scan', 'ultrasound',
            'pain', 'ache', 'swelling', 'fatigue', 'tired', 'nausea', 'fever', 'sick',
            'diet', 'food', 'eat', 'drink', 'water', 'salt', 'protein', 'potassium',
            'sodium', 'calcium', 'phosphorus', 'vitamin', 'supplement',
            
            # Document related
            'document', 'uploaded', 'file', 'pdf', 'image', 'report', 'first document',
            'second document', 'my report', 'my test', 'my result',
            
            # Questions about the bot's capabilities
            'help', 'can you', 'what can', 'how to', 'assist',
            
            # Body parts connected to kidney disease
            'back pain', 'abdomen', 'urinate', 'urination', 'pee', 'bladder',
            'blood pressure', 'hypertension', 'diabetes', 'heart', 'cardiovascular'
        ]
        
        # Common greetings that should be handled (not rejected)
        greetings = ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening', 
                     'thanks', 'thank you', 'bye', 'goodbye', 'ok', 'okay', 'yes', 'no']
        
        # Check if it's a greeting
        if any(message_lower.strip() == greeting or message_lower.strip().startswith(greeting + ' ') 
               for greeting in greetings):
            return True
        
        # Check if any relevant keyword is present
        if any(keyword in message_lower for keyword in relevant_keywords):
            return True
        
        # Short queries (1-3 words) might be follow-ups, allow them
        if len(message_lower.split()) <= 3:
            return True
        
        # If none of the above, it's likely irrelevant
        return False
    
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
        
        # Determine greeting based on available resources - NO MARKDOWN
        if has_documents:
            greeting = (
                "Hello! I'm your AI Health Assistant powered by Google Gemini. 🏥\n\n"
                "I can help you in two ways:\n\n"
                "📄 Ask about your medical reports - I have access to your uploaded documents\n"
                "💬 Symptom analysis - Describe your symptoms and I'll provide personalized recommendations with real-time medical information\n\n"
                "What would you like to discuss today?"
            )
        else:
            greeting = (
                "Hello! I'm your AI Health Assistant powered by Google Gemini. 🏥\n\n"
                "I can help you with:\n\n"
                "💬 Symptom analysis - Describe your symptoms for personalized recommendations\n"
                "🔍 Medical guidance - Get evidence-based health information\n"
                "📄 Medical reports - Upload your reports and ask questions about them\n\n"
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
        # PRE-FILTER: Check if query is relevant to kidney/health topics
        if not self.is_query_relevant(message):
            print(f"[Unified] Rejecting irrelevant query: {message[:50]}...")
            return {
                "user_message": message,
                "assistant_response": self.irrelevant_query_response,
                "method_used": "topic_filter",
                "has_documents": False,
                "document_count": 0,
                "filtered": True
            }
        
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
            
            # Get AI response using LLM service (auto fallback)
            response_text = self.llm_service.invoke(context_messages)
            
            # Store in conversation history
            self.conversation_manager.add_message(session_id, "user", message)
            self.conversation_manager.add_message(session_id, "assistant", response_text)
            
            return response_text
            
        except Exception as e:
            print(f"[Unified] Error in symptom analysis: {e}")
            import traceback
            traceback.print_exc()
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
