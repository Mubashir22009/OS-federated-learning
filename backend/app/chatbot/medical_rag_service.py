"""Medical RAG Chatbot - Patient-specific document retrieval and conversation"""
import os
import time
from typing import Dict, List, Optional
from pathlib import Path
from dotenv import load_dotenv

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_community.vectorstores import FAISS
from langchain_community.embeddings import HuggingFaceEmbeddings

from .llm_service import get_llm_service
from .document_parser import get_document_parser

load_dotenv()

class MedicalRAGChatbot:
    """RAG-based medical chatbot with patient-specific document isolation"""
    
    def __init__(self):
        # Initialize LLM service (Gemini + OpenRouter fallback)
        self.llm_service = get_llm_service()
        
        # Initialize document parser (PDF + Image support)
        self.document_parser = get_document_parser()
        
        # Initialize local embedding model (free, fast, private)
        self.embeddings_model = HuggingFaceEmbeddings(
            model_name="all-MiniLM-L6-v2",
            model_kwargs={"device": "cpu"}
        )
        
        # Base directory for vector stores
        self.vector_store_base_dir = Path("./patient_vector_stores")
        self.vector_store_base_dir.mkdir(exist_ok=True)
        
        # Store active vector stores and conversation histories per patient
        self.patient_vector_stores: Dict[str, FAISS] = {}
        self.patient_conversation_history: Dict[str, List[Dict]] = {}
        
        # Track the most recently uploaded document per patient
        self.patient_latest_document: Dict[str, Dict] = {}
        
        # Document registry - tracks ALL documents per patient in upload order
        # Format: {patient_id: [{filename, upload_timestamp, index, text_preview}, ...]}
        self.patient_document_registry: Dict[str, List[Dict]] = {}
    
    def _get_patient_vector_store(self, patient_id: str) -> Optional[FAISS]:
        """Get or create patient-specific vector store"""
        if patient_id not in self.patient_vector_stores:
            patient_dir = self.vector_store_base_dir / f"patient_{patient_id}"
            patient_dir.mkdir(exist_ok=True)

            index_file = patient_dir / "index.faiss"
            if index_file.exists():
                # Load existing FAISS index
                self.patient_vector_stores[patient_id] = FAISS.load_local(
                    str(patient_dir),
                    self.embeddings_model,
                    allow_dangerous_deserialization=True
                )
            else:
                # Will be created when first document is added
                return None

        return self.patient_vector_stores.get(patient_id)
    
    def _get_patient_conversation_history(self, patient_id: str) -> List[Dict]:
        """Get or create patient-specific conversation history"""
        if patient_id not in self.patient_conversation_history:
            self.patient_conversation_history[patient_id] = []
        
        return self.patient_conversation_history[patient_id]
    
    def extract_document_text(self, file_path: str) -> Dict:
        """Extract text from PDF or image file using document parser"""
        return self.document_parser.parse_document(file_path)
    
    def check_document_relevance(self, text_content: str) -> Dict:
        """
        Check if document content is relevant to kidney disease / medical topics.
        Returns dict with 'is_relevant' boolean and 'message' explaining the result.
        """
        text_lower = text_content.lower()
        
        # Keywords indicating kidney/medical relevance
        kidney_keywords = [
            'kidney', 'renal', 'nephro', 'creatinine', 'egfr', 'gfr', 'bun',
            'urea', 'dialysis', 'transplant', 'proteinuria', 'albuminuria',
            'ckd', 'aki', 'chronic kidney', 'acute kidney', 'nephritis',
            'nephropathy', 'glomerular', 'tubular', 'uremia', 'uremic',
            'hemodialysis', 'peritoneal', 'nephrology', 'nephrologist'
        ]
        
        medical_keywords = [
            'patient', 'diagnosis', 'treatment', 'medication', 'prescription',
            'blood', 'urine', 'test', 'result', 'lab', 'laboratory',
            'doctor', 'physician', 'hospital', 'clinic', 'medical',
            'health', 'disease', 'condition', 'symptoms', 'hemoglobin',
            'glucose', 'diabetes', 'hypertension', 'blood pressure',
            'cholesterol', 'ultrasound', 'ct scan', 'mri', 'x-ray',
            'biopsy', 'pathology', 'radiology', 'imaging', 'report',
            'sodium', 'potassium', 'calcium', 'phosphorus', 'electrolyte'
        ]
        
        # Count keyword matches
        kidney_matches = sum(1 for kw in kidney_keywords if kw in text_lower)
        medical_matches = sum(1 for kw in medical_keywords if kw in text_lower)
        
        # Calculate relevance score
        total_words = len(text_lower.split())
        
        # Document is relevant if:
        # 1. Has at least 2 kidney-related keywords, OR
        # 2. Has at least 5 medical-related keywords
        is_kidney_related = kidney_matches >= 2
        is_medical_related = medical_matches >= 5
        
        if is_kidney_related:
            return {
                "is_relevant": True,
                "relevance_type": "kidney",
                "message": "Document appears to be kidney-related medical content.",
                "kidney_score": kidney_matches,
                "medical_score": medical_matches
            }
        elif is_medical_related:
            return {
                "is_relevant": True,
                "relevance_type": "medical",
                "message": "Document appears to be medical content.",
                "kidney_score": kidney_matches,
                "medical_score": medical_matches
            }
        else:
            return {
                "is_relevant": False,
                "relevance_type": "none",
                "message": "This document does not appear to be related to kidney disease or medical topics. Please upload medical reports, lab results, or kidney-related documents for me to assist you better.",
                "kidney_score": kidney_matches,
                "medical_score": medical_matches
            }
    def process_and_store_report(
        self, 
        patient_id: str, 
        file_path: str, 
        report_type: str = "medical_report"
    ) -> Dict:
        """
        Process uploaded document (PDF or image) and store in patient-specific vector store
        
        Args:
            patient_id: Unique patient identifier
            file_path: Path to uploaded PDF or image file
            report_type: Type of report (lab_results, imaging, prescription, etc.)
        
        Returns:
            Dict with success status and message
        """
        try:
            # Extract text from document (PDF or image)
            print(f"[RAG] Processing document for patient {patient_id}...")
            parse_result = self.extract_document_text(file_path)
            
            if not parse_result["success"]:
                return {
                    "success": False,
                    "message": parse_result.get("error", "Could not extract text from document")
                }
            
            text_content = parse_result["text"]
            file_type = parse_result["file_type"]
            method = parse_result.get("method", "unknown")
            
            print(f"[RAG] Extracted {len(text_content)} chars using {method}")
            
            if not text_content or len(text_content.strip()) < 10:
                return {
                    "success": False,
                    "message": "No meaningful text found in document"
                }
            
            # Check if document is relevant to kidney disease / medical topics
            relevance_check = self.check_document_relevance(text_content)
            if not relevance_check["is_relevant"]:
                print(f"[RAG] Document rejected - not relevant to kidney/medical topics")
                return {
                    "success": False,
                    "message": relevance_check["message"],
                    "relevance_type": relevance_check["relevance_type"]
                }
            
            # Get patient's vector store
            vector_store = self._get_patient_vector_store(patient_id)
            
            # Split text into chunks for better retrieval
            chunk_size = 1000
            chunks = [
                text_content[i:i+chunk_size] 
                for i in range(0, len(text_content), chunk_size)
            ]
            
            # Create metadata for each chunk with timestamp
            filename = Path(file_path).name
            upload_timestamp = int(time.time())
            metadatas = [
                {
                    "source": filename,
                    "report_type": report_type,
                    "file_type": file_type,
                    "extraction_method": method,
                    "patient_id": patient_id,
                    "chunk_id": i,
                    "upload_timestamp": upload_timestamp
                }
                for i in range(len(chunks))
            ]
            
            # Initialize registry for this patient if not exists
            if patient_id not in self.patient_document_registry:
                self.patient_document_registry[patient_id] = []
            
            # Get document index (1-based for user-friendly reference)
            doc_index = len(self.patient_document_registry[patient_id]) + 1
            
            # Add to document registry
            doc_entry = {
                "filename": filename,
                "upload_timestamp": upload_timestamp,
                "index": doc_index,
                "text_preview": text_content[:1000]  # Store larger preview for better context
            }
            self.patient_document_registry[patient_id].append(doc_entry)
            
            # Track this as the most recently uploaded document
            self.patient_latest_document[patient_id] = doc_entry
            
            print(f"[RAG] Registered document #{doc_index}: {filename} for patient {patient_id}")

            # Get patient directory for FAISS
            patient_dir = self.vector_store_base_dir / f"patient_{patient_id}"
            patient_dir.mkdir(exist_ok=True)

            # Add to vector store (create or update)
            vector_store = self._get_patient_vector_store(patient_id)
            if vector_store is None:
                # Create new FAISS index
                vector_store = FAISS.from_texts(
                    texts=chunks,
                    embedding=self.embeddings_model,
                    metadatas=metadatas
                )
                self.patient_vector_stores[patient_id] = vector_store
            else:
                # Add to existing FAISS index
                vector_store.add_texts(texts=chunks, metadatas=metadatas)

            # Save FAISS index to disk
            vector_store.save_local(str(patient_dir))

            print(f"[RAG] Added {len(chunks)} chunks from {filename} ({file_type}) to patient {patient_id}'s store")
            
            return {
                "success": True,
                "message": f"Successfully processed {filename}",
                "file_type": file_type,
                "extraction_method": method,
                "chunks_added": len(chunks)
            }
            
        except Exception as e:
            print(f"[RAG] Error processing report: {e}")
            import traceback
            traceback.print_exc()
            return {
                "success": False,
                "message": f"Error processing report: {str(e)}"
            }
    
    def search_patient_documents(self, patient_id: str, query: str, k: int = 3) -> str:
        """
        Search patient-specific documents for relevant information.
        - Always prioritizes the most recently uploaded document by default
        - Can reference specific documents by number (first, second) or by name

        Args:
            patient_id: Patient identifier
            query: Search query
            k: Number of relevant chunks to retrieve

        Returns:
            Concatenated relevant text from patient's documents
        """
        vector_store = self._get_patient_vector_store(patient_id)
        if vector_store is None:
            return "No documents have been uploaded yet. Please upload a medical report first."

        query_lower = query.lower()
        
        # Get patient's document registry
        registry = self.patient_document_registry.get(patient_id, [])
        
        # Determine which document to search
        target_doc = None
        search_reason = ""
        
        # Check if user refers to a specific document by number
        if 'first' in query_lower or 'document 1' in query_lower or 'report 1' in query_lower or 'pdf 1' in query_lower:
            if len(registry) >= 1:
                target_doc = registry[0]  # First document (index 0)
                search_reason = "first document"
        elif 'second' in query_lower or 'document 2' in query_lower or 'report 2' in query_lower or 'pdf 2' in query_lower:
            if len(registry) >= 2:
                target_doc = registry[1]  # Second document (index 1)
                search_reason = "second document"
        elif 'third' in query_lower or 'document 3' in query_lower or 'report 3' in query_lower or 'pdf 3' in query_lower:
            if len(registry) >= 3:
                target_doc = registry[2]  # Third document (index 2)
                search_reason = "third document"
        elif 'previous' in query_lower or 'last one' in query_lower or 'before this' in query_lower:
            if len(registry) >= 2:
                target_doc = registry[-2]  # Previous to latest
                search_reason = "previous document"
        
        # Check if user refers to document by filename
        if not target_doc:
            for doc in registry:
                doc_name_lower = doc['filename'].lower()
                # Check if filename or part of it is mentioned
                if doc_name_lower.replace('.pdf', '').replace('_', ' ') in query_lower:
                    target_doc = doc
                    search_reason = f"document by name: {doc['filename']}"
                    break
        
        # Default: Always use the LATEST document for general queries about "the report", "my document", etc.
        if not target_doc and patient_id in self.patient_latest_document:
            target_doc = self.patient_latest_document[patient_id]
            search_reason = "latest (most recent) document"
        
        # Search with specific document if identified
        if target_doc:
            print(f"[RAG] Searching {search_reason}: {target_doc['filename']}")
            try:
                # FAISS doesn't support filter, so we search more and filter manually
                relevant_docs = vector_store.similarity_search(query, k=k * 3)
                # Filter to only the target document
                filtered_docs = [
                    doc for doc in relevant_docs
                    if doc.metadata.get('source') == target_doc['filename']
                ][:k]

                if filtered_docs:
                    context = f"[Document: {target_doc['filename']} - {search_reason}]\n\n"
                    context += "\n\n---\n\n".join([
                        f"{doc.page_content}" for doc in filtered_docs
                    ])
                    return context
            except Exception as e:
                print(f"[RAG] Filter search failed, falling back to regular search: {e}")
        
        # Regular search for relevant documents
        relevant_docs = vector_store.similarity_search(query, k=k)
        
        if not relevant_docs:
            return "No relevant information found in your uploaded reports."
        
        # Combine relevant chunks, noting the source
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
            
            # Create medical assistant prompt - NO MARKDOWN FORMATTING
            system_prompt = f"""You are a knowledgeable and empathetic medical assistant specializing in Chronic Kidney Disease (CKD) and related conditions.

IMPORTANT FORMATTING RULES:
- DO NOT use any markdown formatting in your responses
- DO NOT use asterisks (*), hash symbols (#), or special formatting characters
- Use plain text only with simple dashes (-) for bullet points

YOUR ROLE:
- Help patients understand their medical reports and test results
- Explain medical terminology in simple, clear language
- Provide general health guidance based on uploaded reports
- Recommend when to consult healthcare professionals
- Never diagnose or prescribe - always advise professional consultation for serious concerns

PATIENT'S MEDICAL DOCUMENTS:
{retrieved_context}

CONVERSATION HISTORY:
{history_text}

GUIDELINES:
1. Use information from the patient's uploaded reports when answering
2. Be compassionate and reassuring while being factual
3. Explain medical terms in simple language
4. If asked about specific values, reference them from the reports
5. Always recommend consulting a doctor for medical decisions
6. If information is not in the reports, clearly state that
7. Keep your response concise and to the point, typically under 100 words
8. NEVER use markdown or special formatting characters like ** or *

PATIENT'S QUESTION:
{user_message}

YOUR RESPONSE:"""
            
            # Get AI response using LLM service (with automatic fallback)
            response_text = self.llm_service.invoke([
                SystemMessage(content=system_prompt),
                HumanMessage(content=user_message)
            ])
            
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
            if vector_store is None:
                return 0
            # FAISS uses index.ntotal for count
            return vector_store.index.ntotal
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
