"""
LLM Service with Gemini Primary and OpenRouter Fallback

Provides a unified interface for LLM calls with automatic failover:
1. Primary: Google Gemini 2.5 Flash
2. Fallback: OpenRouter with 4-model cascade
"""
import os
import time
from typing import Optional, List, Dict
from dotenv import load_dotenv

from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage, SystemMessage, BaseMessage
from openai import OpenAI

load_dotenv()


class LLMService:
    """
    Intelligent LLM service with automatic fallback and retry logic.
    
    Strategy:
    1. Try Gemini 2.5 Flash (primary)
    2. On failure, cascade through OpenRouter models:
       - openai/gpt-oss-20b:free
       - meta-llama/llama-3.2-3b-instruct:free
       - nex-agi/deepseek-v3.1-nex-n1:free
       - google/gemma-3n-e2b-it:free
    """
    
    def __init__(self):
        self.google_api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        self.openrouter_api_key = os.getenv("OPEN_ROUTER_API_KEY") or os.getenv("OPENROUTER_API_KEY")
        
        # Initialize Gemini (primary)
        self.gemini_model = None
        if self.google_api_key:
            try:
                self.gemini_model = ChatGoogleGenerativeAI(
                    model="gemini-2.5-flash",
                    google_api_key=self.google_api_key,
                    temperature=0.7
                )
                print("[LLM] Gemini initialized successfully")
            except Exception as e:
                print(f"[LLM] Warning: Could not initialize Gemini: {e}")
        
        # Initialize OpenRouter (fallback)
        self.openrouter_client = None
        if self.openrouter_api_key:
            try:
                self.openrouter_client = OpenAI(
                    base_url="https://openrouter.ai/api/v1",
                    api_key=self.openrouter_api_key
                )
                print("[LLM] OpenRouter initialized successfully")
            except Exception as e:
                print(f"[LLM] Warning: Could not initialize OpenRouter: {e}")
        
        # OpenRouter free models in priority order
        self.openrouter_models = [
            "openai/gpt-oss-20b:free",
            "meta-llama/llama-3.2-3b-instruct:free",
            "nex-agi/deepseek-v3.1-nex-n1:free",
            "google/gemma-3n-e2b-it:free"
        ]
    
    def invoke(
        self,
        messages: List[BaseMessage],
        max_retries: int = 3,
        retry_delay: float = 1.0
    ) -> str:
        """
        Invoke LLM with automatic fallback and retry logic.
        
        Args:
            messages: List of messages (SystemMessage, HumanMessage, etc.)
            max_retries: Number of retries per model
            retry_delay: Delay between retries in seconds
        
        Returns:
            Generated response text
        
        Raises:
            Exception: If all LLMs fail
        """
        # Try Gemini first
        if self.gemini_model:
            try:
                response = self._invoke_gemini(messages, max_retries, retry_delay)
                print("[LLM] ✓ Gemini responded successfully")
                return response
            except Exception as e:
                print(f"[LLM] ✗ Gemini failed: {e}")
        
        # Fallback to OpenRouter
        if self.openrouter_client:
            for model_name in self.openrouter_models:
                try:
                    response = self._invoke_openrouter(
                        messages, model_name, max_retries, retry_delay
                    )
                    print(f"[LLM] ✓ OpenRouter ({model_name}) responded successfully")
                    return response
                except Exception as e:
                    print(f"[LLM] ✗ OpenRouter ({model_name}) failed: {e}")
                    continue
        
        # All models failed
        raise Exception(
            "All LLM services failed. Please check your API keys and try again."
        )
    
    def _invoke_gemini(
        self,
        messages: List[BaseMessage],
        max_retries: int,
        retry_delay: float
    ) -> str:
        """Invoke Gemini with retry logic"""
        last_error = None
        
        for attempt in range(max_retries):
            try:
                response = self.gemini_model.invoke(messages)
                
                # Extract content
                if isinstance(response.content, str):
                    return response.content
                else:
                    return str(response.content)
            
            except Exception as e:
                last_error = e
                if attempt < max_retries - 1:
                    time.sleep(retry_delay * (2 ** attempt))  # Exponential backoff
                    continue
                else:
                    raise last_error
    
    def _invoke_openrouter(
        self,
        messages: List[BaseMessage],
        model_name: str,
        max_retries: int,
        retry_delay: float
    ) -> str:
        """Invoke OpenRouter model with retry logic"""
        last_error = None
        
        # Convert LangChain messages to OpenAI format
        openai_messages = []
        for msg in messages:
            if isinstance(msg, SystemMessage):
                openai_messages.append({"role": "system", "content": msg.content})
            elif isinstance(msg, HumanMessage):
                openai_messages.append({"role": "user", "content": msg.content})
        
        for attempt in range(max_retries):
            try:
                response = self.openrouter_client.chat.completions.create(
                    model=model_name,
                    messages=openai_messages,
                    temperature=0.7,
                    max_tokens=2000
                )
                
                return response.choices[0].message.content
            
            except Exception as e:
                last_error = e
                if attempt < max_retries - 1:
                    time.sleep(retry_delay * (2 ** attempt))  # Exponential backoff
                    continue
                else:
                    raise last_error
    
    def get_available_services(self) -> Dict[str, bool]:
        """Get status of available LLM services"""
        return {
            "gemini": self.gemini_model is not None,
            "openrouter": self.openrouter_client is not None,
            "openrouter_models": self.openrouter_models if self.openrouter_client else []
        }


# Singleton instance
_llm_service_instance = None


def get_llm_service() -> LLMService:
    """Get singleton instance of LLM service"""
    global _llm_service_instance
    if _llm_service_instance is None:
        _llm_service_instance = LLMService()
    return _llm_service_instance
