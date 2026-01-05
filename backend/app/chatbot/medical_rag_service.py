"""Medical RAG Chatbot - Patient-specific document retrieval and conversation"""
import os
from typing import Dict, List, Optional
from pathlib import Path
import PyPDF2
from dotenv import load_dotenv

from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.tools import tool
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings

load_dotenv()

class MedicalRAGChatbot:
    """RAG-based medical chatbot with patient-specific document isolation"""
    
    def __init__(self):
        # Initialize Google Gemini model
        self.api_key = os.getenv("GOOGLE_API_KEY")
        if not self.api_key:
            raise ValueError("GOOGLE_API_KEY not found in environment variables")
        
        self.model = ChatGoogleGenerativeAI(
            model="gemini-2.5-flash",
            google_api_key=self.api_key,
            temperature=0.7
        )
        
        # Initialize local embedding model (free, fast, private)
        self.embeddings_model = HuggingFaceEmbeddings(
            model_name="all-MiniLM-L6-v2",
            model_kwargs={"device": "cpu"}
        )
        
        # Base directory for vector stores
        self.vector_store_base_dir = Path("./patient_vector_stores")
        self.vector_store_base_dir.mkdir(exist_ok=True)
        
        # Store active vector stores and conversation histories per patient
        self.patient_vector_stores: Dict[str, Chroma] = {}
        self.patient_conversation_history: Dict[str, List[Dict]] = {}
    
    def _get_patient_vector_store(self, patient_id: str) -> Chroma:
        """Get or create patient-specific vector store"""
        if patient_id not in self.patient_vector_stores:
            patient_dir = self.vector_store_base_dir / f"patient_{patient_id}"
            patient_dir.mkdir(exist_ok=True)
            
            self.patient_vector_stores[patient_id] = Chroma(
                persist_directory=str(patient_dir),
                embedding_function=self.embeddings_model,
                collection_name=f"patient_{patient_id}_docs"
            )
        
        return self.patient_vector_stores[patient_id]
    
    def _get_patient_conversation_history(self, patient_id: str) -> List[Dict]:
        """Get or create patient-specific conversation history"""
        if patient_id not in self.patient_conversation_history:
            self.patient_conversation_history[patient_id] = []
        
        return self.patient_conversation_history[patient_id]
    
    def extract_text_from_pdf(self, pdf_path: str) -> str:
        """Extract text from PDF file"""
        try:
            text = ""
            with open(pdf_path, 'rb') as file:
                pdf_reader = PyPDF2.PdfReader(file)
                for page_num in range(len(pdf_reader.pages)):
                    page = pdf_reader.pages[page_num]
                    text += page.extract_text() + "\n\n"
            
            return text.strip()
        except Exception as e:
            print(f"Error extracting PDF text: {e}")
            return ""
    
    def process_and_store_report(
        self, 
        patient_id: str, 
        file_path: str, 
        report_type: str = "medical_report"
    ) -> Dict:
        """
        Process uploaded PDF report and store in patient-specific vector store
        
        Args:
            patient_id: Unique patient identifier
            file_path: Path to uploaded PDF file
            report_type: Type of report (lab_results, imaging, prescription, etc.)
        
        Returns:
            Dict with success status and message
        """
        try:
            # Extract text from PDF
            print(f"[RAG] Processing report for patient {patient_id}...")
            text_content = self.extract_text_from_pdf(file_path)
            
            if not text_content:
                return {
                    "success": False,
                    "message": "Could not extract text from PDF"
                }
            
            # Get patient's vector store
            vector_store = self._get_patient_vector_store(patient_id)
            
            # Split text into chunks for better retrieval
            chunk_size = 1000
            chunks = [
                text_content[i:i+chunk_size] 
                for i in range(0, len(text_content), chunk_size)
            ]
            
            # Create metadata for each chunk
            filename = Path(file_path).name
            metadatas = [
                {
                    "source": filename,
                    "report_type": report_type,
                    "patient_id": patient_id,
                    "chunk_id": i
                }
                for i in range(len(chunks))
            ]
            
            # Add to vector store
            vector_store.add_texts(texts=chunks, metadatas=metadatas)
            
            print(f"[RAG] Added {len(chunks)} chunks from {filename} to patient {patient_id}'s store")
            
            return {
                "success": True,
                "message": f"Successfully processed {filename}",
                "chunks_added": len(chunks)
            }
            
        except Exception as e:
            print(f"[RAG] Error processing report: {e}")
            return {
                "success": False,
                "message": f"Error processing report: {str(e)}"
            }
    
    def search_patient_documents(self, patient_id: str, query: str, k: int = 3) -> str:
        """
        Search patient-specific documents for relevant information
        
        Args:
            patient_id: Patient identifier
            query: Search query
            k: Number of relevant chunks to retrieve
        
        Returns:
            Concatenated relevant text from patient's documents
        """
        vector_store = self._get_patient_vector_store(patient_id)
        
        # Search for relevant documents
        relevant_docs = vector_store.similarity_search(query, k=k)
        
        if not relevant_docs:
            return "No relevant information found in your uploaded reports."
        
        # Combine relevant chunks
        context = "\n\n---\n\n".join([
            f"[From {doc.metadata.get('source', 'Unknown')}]\n{doc.page_content}"
            for doc in relevant_docs
        ])
        
        return context
    
    def chat(self, patient_id: str, user_message: str) -> str:
        """
        Main chat function with RAG retrieval from patient's documents
        
        Args:
            patient_id: Patient identifier
            user_message: User's question or message
        
        Returns:
            AI assistant's response
        """
        try:
            # Get patient's conversation history
            chat_history = self._get_patient_conversation_history(patient_id)
            
            # Format chat history
            if chat_history:
                history_text = "\n".join([
                    f"{msg['role']}: {msg['content']}" for msg in chat_history[-6:]  # Last 6 messages
                ])
            else:
                history_text = "No previous conversation."
            
            # Search patient's documents for relevant context
            print(f"[RAG] Searching patient {patient_id}'s documents for: {user_message}")
            retrieved_context = self.search_patient_documents(patient_id, user_message, k=3)
            
            # Create medical assistant prompt
            system_prompt = f"""You are a knowledgeable and empathetic medical assistant specializing in Chronic Kidney Disease (CKD) and related conditions. 

**YOUR ROLE:**
- Help patients understand their medical reports and test results
- Explain medical terminology in simple, clear language
- Provide general health guidance based on uploaded reports
- Recommend when to consult healthcare professionals
- Never diagnose or prescribe - always advise professional consultation for serious concerns

**PATIENT'S MEDICAL DOCUMENTS:**
{retrieved_context}

**CONVERSATION HISTORY:**
{history_text}

**GUIDELINES:**
1. Use information from the patient's uploaded reports when answering
2. Be compassionate and reassuring while being factual
3. Explain medical terms in simple language
4. If asked about specific values, reference them from the reports
5. Always recommend consulting a doctor for medical decisions
6. If information is not in the reports, clearly state that

**PATIENT'S QUESTION:**
{user_message}

**YOUR RESPONSE:**"""
            
            # Get AI response
            response = self.model.invoke([
                SystemMessage(content=system_prompt),
                HumanMessage(content=user_message)
            ])
            
            # Extract content (handle both string and list types)
            response_text = response.content if isinstance(response.content, str) else str(response.content)
            
            # Save to conversation history
            chat_history.append({"role": "user", "content": user_message})
            chat_history.append({"role": "assistant", "content": response_text})
            
            print(f"[RAG] Response generated for patient {patient_id}")
            
            return response_text
            
        except Exception as e:
            print(f"[RAG] Error in chat: {e}")
            import traceback
            traceback.print_exc()
            return f"I apologize, but I encountered an error processing your request. Please try again or contact support."
    
    def get_patient_document_count(self, patient_id: str) -> int:
        """Get number of document chunks stored for patient"""
        try:
            vector_store = self._get_patient_vector_store(patient_id)
            collection = vector_store._collection
            return collection.count()
        except:
            return 0
    
    def clear_patient_memory(self, patient_id: str):
        """Clear conversation memory for patient (keeps documents)"""
        if patient_id in self.patient_conversation_history:
            self.patient_conversation_history[patient_id] = []
            print(f"[RAG] Cleared conversation memory for patient {patient_id}")
    
    def delete_patient_data(self, patient_id: str):
        """Delete all data for patient (documents and memory)"""
        # Clear conversation history
        if patient_id in self.patient_conversation_history:
            del self.patient_conversation_history[patient_id]
        
        # Clear vector store
        if patient_id in self.patient_vector_stores:
            del self.patient_vector_stores[patient_id]
        
        # Delete directory
        patient_dir = self.vector_store_base_dir / f"patient_{patient_id}"
        if patient_dir.exists():
            import shutil
            shutil.rmtree(patient_dir)
        
        print(f"[RAG] Deleted all data for patient {patient_id}")


# Singleton instance
_chatbot_instance = None

def get_medical_chatbot() -> MedicalRAGChatbot:
    """Get singleton instance of medical chatbot"""
    global _chatbot_instance
    if _chatbot_instance is None:
        _chatbot_instance = MedicalRAGChatbot()
    return _chatbot_instance
