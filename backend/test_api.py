#!/usr/bin/env python3
"""Test the backend API endpoints"""
import requests
import json

BASE_URL = "http://localhost:8000"

def test_health():
    """Test health check endpoint"""
    print("\n" + "="*60)
    print("1. TESTING HEALTH CHECK")
    print("="*60)
    response = requests.get(f"{BASE_URL}/health")
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
    return response.status_code == 200

def test_start_chat():
    """Test starting a chat"""
    print("\n" + "="*60)
    print("2. TESTING CHAT START")
    print("="*60)
    response = requests.post(f"{BASE_URL}/api/chat/start")
    print(f"Status: {response.status_code}")
    data = response.json()
    print(f"Session ID: {data.get('session_id')}")
    print(f"Message: {data.get('message')[:100]}...")
    return data.get('session_id')

def test_send_message(session_id, message):
    """Test sending a message"""
    print(f"\n📤 Sending: {message}")
    response = requests.post(
        f"{BASE_URL}/api/chat/message",
        json={
            "session_id": session_id,
            "message": message
        }
    )
    print(f"Status: {response.status_code}")
    data = response.json()
    print(f"\n💬 Bot Response:")
    print(data.get('message')[:300] + "..." if len(data.get('message', '')) > 300 else data.get('message'))
    
    if data.get('type') == 'recommendation':
        print(f"\n🎯 Type: Recommendation")
        print(f"   Risk Level: {data.get('risk_level')}")
        recs = data.get('recommendations', {})
        print(f"   Tests: {', '.join(recs.get('tests', []))}")
    
    return response.status_code == 200

def test_chat_history(session_id):
    """Test getting chat history"""
    print("\n" + "="*60)
    print("6. TESTING CHAT HISTORY")
    print("="*60)
    response = requests.get(f"{BASE_URL}/api/chat/history/{session_id}")
    print(f"Status: {response.status_code}")
    data = response.json()
    print(f"Messages: {len(data.get('messages', []))}")
    return response.status_code == 200

def main():
    print("=" * 60)
    print("CKD BACKEND API TEST")
    print("=" * 60)
    
    try:
        # Test health
        if not test_health():
            print("❌ Health check failed!")
            return
        
        # Start chat
        session_id = test_start_chat()
        if not session_id:
            print("❌ Failed to start chat!")
            return
        
        # Send messages
        print("\n" + "="*60)
        print("3-5. TESTING CHAT CONVERSATION")
        print("="*60)
        
        messages = [
            "I have blood in my urine and severe back pain",
            "The pain is about 8/10 and started 5 days ago",
            "Yes, I also have swelling in my legs"
        ]
        
        for msg in messages:
            if not test_send_message(session_id, msg):
                print("❌ Message send failed!")
                return
        
        # Get history
        test_chat_history(session_id)
        
        print("\n" + "="*60)
        print("✅ ALL TESTS PASSED!")
        print("="*60)
        print(f"\n🌐 API Documentation: {BASE_URL}/docs")
        print(f"📚 ReDoc: {BASE_URL}/redoc")
        
    except requests.exceptions.ConnectionError:
        print("\n❌ Cannot connect to server!")
        print("Make sure the server is running on http://localhost:8000")
    except Exception as e:
        print(f"\n❌ Error: {e}")

if __name__ == "__main__":
    main()
