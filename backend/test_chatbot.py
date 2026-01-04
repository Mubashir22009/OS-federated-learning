"""Test the chatbot service"""
import sys
from pathlib import Path

# Add backend to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.chatbot.chatbot_service import ChatbotService


def test_chatbot():
    """Test chatbot conversation flow"""
    
    print("=" * 60)
    print("CKD HEALTH ASSISTANT - CHATBOT TEST")
    print("=" * 60)
    
    chatbot = ChatbotService()
    
    # Start conversation
    print("\n1. Starting conversation...")
    start = chatbot.start_conversation()
    session_id = start["session_id"]
    print(f"Session ID: {session_id}")
    print(f"Bot: {start['message']}\n")
    
    # Test cases
    test_messages = [
        "I have blood in my urine and severe back pain for the last 5 days",
        "The pain is about 8/10 and it's constant",
        "Yes, I also have some swelling in my legs",
    ]
    
    for i, message in enumerate(test_messages, 2):
        print(f"{i}. User: {message}")
        response = chatbot.process_message(session_id, message)
        print(f"Bot: {response['message']}\n")
        
        if response.get("type") == "recommendation":
            print("📋 RECOMMENDATIONS:")
            recs = response.get("recommendations", {})
            print(f"   Risk Level: {recs.get('risk_level', 'N/A')}")
            print(f"   Tests: {', '.join(recs.get('tests', []))}")
            print(f"   Priority: {recs.get('priority', 'N/A')}\n")
    
    # Get conversation history
    print("\n" + "=" * 60)
    print("CONVERSATION SUMMARY")
    print("=" * 60)
    summary = chatbot.get_conversation_history(session_id)
    print(f"Session ID: {summary['session_id']}")
    print(f"Messages: {summary['message_count']}")
    print(f"Symptoms Detected: {', '.join(summary['symptoms_detected'])}")
    print(f"Stage: {summary['current_stage']}")
    print("=" * 60)


if __name__ == "__main__":
    test_chatbot()
