import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export interface ChatSession {
    session_id: string;
    message: string;
    has_documents: boolean;
    document_count: number;
    capabilities: {
        rag_available: boolean;
        ai_symptom_analysis: boolean;
        web_search: boolean;
    };
    timestamp: string;
}

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
}

export interface ChatResponse {
    session_id: string;
    user_message: string;
    assistant_response: string;
    method_used: 'rag' | 'ai_symptom_analysis';
    has_documents: boolean;
    document_count: number;
    timestamp: string;
}

export interface UploadResult {
    success: boolean;
    message: string;
    file_type?: string;
    extraction_method?: string;
    chunks_added?: number;
    rag_enabled?: boolean;
}

export interface ChatHistory {
    session_id: string;
    user_id: number;
    started_at: string;
    messages: ChatMessage[];
}

export const chatService = {
    /**
     * Start a new chat session
     */
    startSession: async (userId: string): Promise<ChatSession> => {
        const response = await axios.post(`${API_BASE_URL}/chat/start`, {
            user_id: userId
        });
        return response.data;
    },

    /**
     * Send a message in the chat
     */
    sendMessage: async (sessionId: string, message: string): Promise<ChatResponse> => {
        const response = await axios.post(`${API_BASE_URL}/chat/message`, {
            session_id: sessionId,
            message
        });
        return response.data;
    },

    /**
     * Upload a document (PDF or image) for RAG
     */
    uploadDocument: async (
        userId: string,
        file: File,
        reportType: string = 'medical_report'
    ): Promise<UploadResult> => {
        const formData = new FormData();
        formData.append('file', file);

        const response = await axios.post(
            `${API_BASE_URL}/chat/upload-document?user_id=${userId}&report_type=${reportType}`,
            formData,
            {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            }
        );
        return response.data;
    },

    /**
     * Get chat history for a session
     */
    getHistory: async (sessionId: string): Promise<ChatHistory> => {
        const response = await axios.get(`${API_BASE_URL}/chat/history/${sessionId}`);
        return response.data;
    },

    /**
     * Get user info and capabilities
     */
    getUserInfo: async (userId: string) => {
        const response = await axios.get(`${API_BASE_URL}/chat/info/${userId}`);
        return response.data;
    },

    /**
     * Clear conversation memory
     */
    clearMemory: async (userId: string, clearDocuments: boolean = false): Promise<void> => {
        await axios.delete(
            `${API_BASE_URL}/chat/clear-memory/${userId}?clear_documents=${clearDocuments}`
        );
    }
};

