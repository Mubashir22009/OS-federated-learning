"""Test script for RAG chatbot endpoints"""
import requests
import json
from pathlib import Path

BASE_URL = "http://localhost:8000"
TEST_USER_ID = 1


def test_start_chat():
    """Test starting a RAG chat session"""
    print("\n📡 Testing: Start RAG Chat Session")
    print("-" * 50)
    
    response = requests.post(
        f"{BASE_URL}/api/rag-chat/start",
        params={"user_id": TEST_USER_ID}
    )
    
    print(f"Status Code: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
    
    if response.status_code == 200:
        print("✅ Chat session started successfully")
        return response.json()["session_id"]
    else:
        print("❌ Failed to start chat session")
        return None


def test_upload_report(pdf_path: str = None):
    """Test uploading a medical report PDF"""
    print("\n📄 Testing: Upload Medical Report")
    print("-" * 50)
    
    if pdf_path and Path(pdf_path).exists():
        with open(pdf_path, "rb") as f:
            files = {"file": (Path(pdf_path).name, f, "application/pdf")}
            response = requests.post(
                f"{BASE_URL}/api/rag-chat/upload-report",
                params={
                    "user_id": TEST_USER_ID,
                    "report_type": "lab_results"
                },
                files=files
            )
        
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        
        if response.status_code == 200:
            print("✅ Report uploaded successfully")
            return True
        else:
            print("❌ Failed to upload report")
            return False
    else:
        print("⚠️  No PDF file provided, skipping upload test")
        print("   To test upload, run: python test_rag_chatbot.py --pdf path/to/report.pdf")
        return False


def test_send_message(session_id: str, message: str):
    """Test sending a message"""
    print(f"\n💬 Testing: Send Message")
    print("-" * 50)
    print(f"User: {message}")
    
    response = requests.post(
        f"{BASE_URL}/api/rag-chat/message",
        json={
            "session_id": session_id,
            "message": message
        }
    )
    
    print(f"Status Code: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        print(f"\nAssistant: {data['assistant_response']}")
        print(f"\nDocuments Available: {data['documents_available']}")
        print("✅ Message sent successfully")
        return True
    else:
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        print("❌ Failed to send message")
        return False


def test_get_documents():
    """Test getting user's document info"""
    print("\n📚 Testing: Get User Documents")
    print("-" * 50)
    
    response = requests.get(
        f"{BASE_URL}/api/rag-chat/documents/{TEST_USER_ID}"
    )
    
    print(f"Status Code: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
    
    if response.status_code == 200:
        print("✅ Retrieved document info successfully")
        return True
    else:
        print("❌ Failed to retrieve document info")
        return False


def test_get_history(session_id: str):
    """Test getting chat history"""
    print("\n📜 Testing: Get Chat History")
    print("-" * 50)
    
    response = requests.get(
        f"{BASE_URL}/api/rag-chat/history/{session_id}"
    )
    
    print(f"Status Code: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        print(f"Session ID: {data['session_id']}")
        print(f"Total Messages: {len(data['messages'])}")
        print("\nConversation:")
        for msg in data['messages']:
            print(f"  [{msg['role']}]: {msg['content'][:100]}...")
        print("✅ Retrieved history successfully")
        return True
    else:
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        print("❌ Failed to retrieve history")
        return False


def test_clear_memory():
    """Test clearing conversation memory"""
    print("\n🧹 Testing: Clear Conversation Memory")
    print("-" * 50)
    
    response = requests.delete(
        f"{BASE_URL}/api/rag-chat/clear-memory/{TEST_USER_ID}"
    )
    
    print(f"Status Code: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
    
    if response.status_code == 200:
        print("✅ Memory cleared successfully")
        return True
    else:
        print("❌ Failed to clear memory")
        return False


def run_full_test(pdf_path: str = None):
    """Run full test suite"""
    print("\n" + "="*50)
    print("🧪 RAG CHATBOT FULL TEST SUITE")
    print("="*50)
    
    results = {}
    
    # Test 1: Start chat
    session_id = test_start_chat()
    results["start_chat"] = session_id is not None
    
    if not session_id:
        print("\n❌ Cannot continue without session ID")
        return results
    
    # Test 2: Upload report (optional)
    if pdf_path:
        results["upload_report"] = test_upload_report(pdf_path)
    
    # Test 3: Get documents
    results["get_documents"] = test_get_documents()
    
    # Test 4: Send messages
    test_messages = [
        "What are my recent test results?",
        "Is my kidney function normal?",
        "What should I do to improve my health?"
    ]
    
    message_results = []
    for msg in test_messages:
        message_results.append(test_send_message(session_id, msg))
    results["send_messages"] = all(message_results)
    
    # Test 5: Get history
    results["get_history"] = test_get_history(session_id)
    
    # Test 6: Clear memory
    results["clear_memory"] = test_clear_memory()
    
    # Summary
    print("\n" + "="*50)
    print("📊 TEST RESULTS SUMMARY")
    print("="*50)
    for test_name, passed in results.items():
        status = "✅ PASS" if passed else "❌ FAIL"
        print(f"{status}: {test_name}")
    
    total = len(results)
    passed = sum(results.values())
    print(f"\nTotal: {passed}/{total} tests passed")
    
    return results


if __name__ == "__main__":
    import sys
    
    # Check if PDF path provided
    pdf_path = None
    if len(sys.argv) > 1 and sys.argv[1] == "--pdf":
        if len(sys.argv) > 2:
            pdf_path = sys.argv[2]
    
    # Check if server is running
    try:
        response = requests.get(f"{BASE_URL}/health", timeout=2)
        if response.status_code != 200:
            print(f"⚠️  Server health check failed: {response.status_code}")
    except requests.exceptions.RequestException:
        print("❌ Cannot connect to server. Please ensure the backend is running:")
        print("   cd backend && python -m uvicorn app.main:app --reload")
        sys.exit(1)
    
    # Run tests
    run_full_test(pdf_path)
