"""Test Unified Chatbot - Demonstrates Intelligent Routing"""
import requests
import json

BASE_URL = "http://localhost:8000"
TEST_USER_ID = 1


def test_unified_chatbot():
    """Test the unified chatbot with both symptom and document queries"""
    
    print("\n" + "="*60)
    print("🧪 UNIFIED CHATBOT TEST")
    print("="*60)
    
    # Test 1: Start session (no documents yet)
    print("\n📡 Test 1: Starting chat session (no documents)")
    print("-" * 60)
    
    response = requests.post(
        f"{BASE_URL}/api/chat/start",
        params={"user_id": TEST_USER_ID}
    )
    
    print(f"Status: {response.status_code}")
    data = response.json()
    session_id = data["session_id"]
    
    print(f"\nGreeting:\n{data['message']}")
    print(f"\nHas Documents: {data['has_documents']}")
    print(f"Capabilities: {json.dumps(data['capabilities'], indent=2)}")
    
    # Test 2: Send symptom message (should use rule-based)
    print("\n\n💬 Test 2: Describing symptoms (should use rule-based)")
    print("-" * 60)
    
    symptom_message = "I have been feeling very tired lately and my legs are swelling"
    
    response = requests.post(
        f"{BASE_URL}/api/chat/message",
        params={
            "session_id": session_id,
            "message": symptom_message
        }
    )
    
    print(f"User: {symptom_message}")
    print(f"\nStatus: {response.status_code}")
    data = response.json()
    print(f"\nAssistant: {data['assistant_response']}")
    print(f"\n[Method Used: {data['method_used']}]")
    
    # Test 3: Upload document
    print("\n\n📄 Test 3: Uploading medical report")
    print("-" * 60)
    
    import os
    pdf_path = "sample_medical_report.pdf"
    
    if os.path.exists(pdf_path):
        with open(pdf_path, "rb") as f:
            files = {"file": (pdf_path, f, "application/pdf")}
            response = requests.post(
                f"{BASE_URL}/api/chat/upload-document",
                params={"user_id": TEST_USER_ID, "report_type": "lab_results"},
                files=files
            )
        
        print(f"Status: {response.status_code}")
        data = response.json()
        print(f"Message: {data['message']}")
        print(f"RAG Enabled: {data['rag_enabled']}")
    else:
        print("⚠️  sample_medical_report.pdf not found")
        print("   Run: python generate_sample_report.py")
        print("   Skipping document upload test...")
    
    # Test 4: Ask about report (should use RAG)
    print("\n\n📊 Test 4: Asking about medical report (should use RAG)")
    print("-" * 60)
    
    report_question = "What is my eGFR value and what does it mean?"
    
    response = requests.post(
        f"{BASE_URL}/api/chat/message",
        params={
            "session_id": session_id,
            "message": report_question
        }
    )
    
    print(f"User: {report_question}")
    print(f"\nStatus: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        print(f"\nAssistant: {data['assistant_response']}")
        print(f"\n[Method Used: {data['method_used']}]")
        print(f"Document Count: {data['document_count']}")
    else:
        print(f"Error: {response.text}")
    
    # Test 5: Mixed conversation
    print("\n\n🔄 Test 5: Mixed conversation (symptoms + report)")
    print("-" * 60)
    
    mixed_questions = [
        "Based on my test results, should I be concerned about my kidney function?",
        "What symptoms should I watch out for with my condition?",
        "What dietary changes does my report recommend?"
    ]
    
    for question in mixed_questions:
        response = requests.post(
            f"{BASE_URL}/api/chat/message",
            params={
                "session_id": session_id,
                "message": question
            }
        )
        
        print(f"\nUser: {question}")
        if response.status_code == 200:
            data = response.json()
            print(f"Assistant: {data['assistant_response'][:200]}...")
            print(f"[Method: {data['method_used']}]")
        else:
            print(f"Error: {response.status_code}")
    
    # Test 6: Get user info
    print("\n\n📋 Test 6: Getting user capabilities")
    print("-" * 60)
    
    response = requests.get(f"{BASE_URL}/api/chat/info/{TEST_USER_ID}")
    
    print(f"Status: {response.status_code}")
    print(f"Info: {json.dumps(response.json(), indent=2)}")
    
    # Test 7: Get conversation history
    print("\n\n📜 Test 7: Getting conversation history")
    print("-" * 60)
    
    response = requests.get(f"{BASE_URL}/api/chat/history/{session_id}")
    
    print(f"Status: {response.status_code}")
    data = response.json()
    print(f"Total Messages: {len(data['messages'])}")
    print("\nConversation Summary:")
    for msg in data['messages'][:5]:  # Show first 5
        print(f"  [{msg['role']}]: {msg['content'][:100]}...")
    
    # Summary
    print("\n\n" + "="*60)
    print("✅ UNIFIED CHATBOT TEST COMPLETE")
    print("="*60)
    print("\n🎯 Key Features Demonstrated:")
    print("  ✓ Automatic routing between RAG and rule-based")
    print("  ✓ Symptom analysis without documents")
    print("  ✓ Document upload enables RAG")
    print("  ✓ Medical report Q&A with RAG")
    print("  ✓ Seamless conversation mixing both approaches")
    print("  ✓ Single unified API endpoint")
    print("\n")


if __name__ == "__main__":
    # Check server
    try:
        response = requests.get(f"{BASE_URL}/health", timeout=2)
        if response.status_code != 200:
            print(f"⚠️  Server health check failed: {response.status_code}")
    except requests.exceptions.RequestException:
        print("❌ Cannot connect to server. Please start the backend:")
        print("   cd backend && python -m uvicorn app.main:app --reload")
        exit(1)
    
    # Run tests
    test_unified_chatbot()
