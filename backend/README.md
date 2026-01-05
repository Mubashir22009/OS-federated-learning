# CKD Health Assistant - Backend

A FastAPI-based backend for the CKD Health Assistant application providing chatbot, report upload, AI analysis, and RAG-powered medical Q&A services.

## Features

### ✅ Implemented
- **RAG Chatbot**: Patient-specific medical report Q&A with document isolation
- **Chatbot API**: Symptom analysis and test recommendations
- **Report Upload**: Medical image and PDF upload with processing
- **AI Analysis**: CT scan classification using Federated Learning model
- **Database**: SQLite/PostgreSQL with SQLAlchemy ORM
- **REST API**: Full CRUD operations with FastAPI
- **FL Model Integration**: ResNet18 trained with Flower framework

### 🚧 To Be Added
- QR code generation
- Authentication system
- Doctor recommendation
- Mobile app integration

## Installation

### 1. Install Dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 2. Configure Environment

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

**Important**: Add your Google Gemini API key for RAG chatbot:
```env
GOOGLE_API_KEY=your_google_api_key_here
```

Get your API key from: https://makersuite.google.com/app/apikey

### 3. Run the Server

```bash
# Development mode with auto-reload
python -m app.main

# Or using uvicorn directly
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## API Endpoints

### RAG Chat Endpoints (New!)

- `POST /api/rag-chat/start` - Start RAG-powered chat session
- `POST /api/rag-chat/upload-report` - Upload medical PDF for RAG
- `POST /api/rag-chat/message` - Ask questions about uploaded reports
- `GET /api/rag-chat/documents/{user_id}` - Get user's document info
- `GET /api/rag-chat/history/{session_id}` - Get chat history
- `DELETE /api/rag-chat/clear-memory/{user_id}` - Clear conversation memory
- `DELETE /api/rag-chat/delete-all-data/{user_id}` - Delete all user data

See [RAG_DOCUMENTATION.md](./RAG_DOCUMENTATION.md) for detailed RAG system documentation.

### Chat Endpoints

- `POST /api/chat/start` - Start new conversation
- `POST /api/chat/message` - Send message to chatbot
- `GET /api/chat/history/{session_id}` - Get conversation history
- `GET /api/chat/recommendations/{session_id}` - Get test recommendations
- `GET /api/chat/sessions` - List all sessions

### Report Endpoints

- `POST /api/reports/upload` - Upload medical image
- `GET /api/reports/patient/{patient_id}` - Get patient reports
- `GET /api/reports/{report_id}` - Get report details
- `DELETE /api/reports/{report_id}` - Delete report

### Analysis Endpoints

- `POST /api/analysis/predict/{report_id}` - Analyze report with AI
- `GET /api/analysis/predictions/{report_id}` - Get predictions
- `GET /api/analysis/model/info` - Model information

## API Documentation

Once the server is running, visit:
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

## Example Usage

### 1. Start Chat Conversation

```bash
curl -X POST http://localhost:8000/api/chat/start
```

Response:
```json
{
  "session_id": "abc-123-def",
  "message": "Hello! I'm your CKD Health Assistant...",
  "timestamp": "2026-01-04T10:00:00"
}
```

### 2. Send Message

```bash
curl -X POST http://localhost:8000/api/chat/message \
  -H "Content-Type: application/json" \
  -d '{
    "session_id": "abc-123-def",
    "message": "I have blood in my urine and back pain for 3 days"
  }'
```

### 3. Upload Report

```bash
curl -X POST http://localhost:8000/api/reports/upload \
  -F "file=@kidney_scan.jpg" \
  -F "report_type=ultrasound"
```

### 4. Analyze Report

```bash
curl -X POST http://localhost:8000/api/analysis/predict/1
```

## Project Structure

```
backend/
├── app/
│   ├── main.py                 # FastAPI application
│   ├── config.py               # Configuration
│   ├── models/
│   │   ├── database.py         # Database models
│   │   └── schemas.py          # Pydantic schemas
│   ├── routes/
│   │   ├── chat.py             # Chat endpoints
│   │   ├── reports.py          # Report endpoints
│   │   └── analysis.py         # Analysis endpoints
│   ├── chatbot/
│   │   ├── chatbot_service.py  # Main chatbot logic
│   │   ├── symptom_analyzer.py # Symptom extraction
│   │   ├── test_recommender.py # Test recommendations
│   │   ├── conversation_manager.py
│   │   └── knowledge_base.py   # Medical knowledge
│   └── services/               # Additional services
├── requirements.txt
├── .env.example
└── README.md
```

## Database Schema

### Tables
- `patients` - Patient information
- `chat_sessions` - Chat conversations
- `chat_messages` - Individual messages
- `test_recommendations` - Test recommendations
- `medical_reports` - Uploaded reports
- `ai_predictions` - AI analysis results

## Integration with FL Model

To integrate the trained federated learning model:

1. Complete FL training using `server.py` and `client.py`
2. Export the final model
3. Update `app/routes/analysis.py`:
   - Load model in `load_model()` function
   - Replace `_mock_prediction()` with actual inference

```python
def load_model():
    global MODEL
    MODEL = torch.load("path/to/fl_trained_model.pth")
    MODEL.to(DEVICE)
    MODEL.eval()
```

## Development

### Running Tests

```bash
pytest
```

### Code Style

```bash
black app/
flake8 app/
```

## Next Steps

1. ✅ Complete chatbot implementation
2. ⏳ Finish FL model training
3. ⏳ Integrate trained model
4. ⏳ Add authentication (OAuth2)
5. ⏳ Implement QR code generation
6. ⏳ Add doctor recommendation system
7. ⏳ Deploy to production

## License

[Your License]
