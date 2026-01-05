# CKD Health Assistant - Final Year Project

A comprehensive healthcare application for Chronic Kidney Disease (CKD) management combining Federated Learning for CT scan analysis with RAG-powered medical chatbot.

## 🎯 Project Overview

This system provides:
1. **Privacy-Preserving AI**: Federated Learning for CT scan classification without centralizing patient data
2. **Intelligent Chatbot**: RAG-based Q&A system for personalized medical report analysis
3. **Secure Backend**: FastAPI server with patient data isolation
4. **Scalable Architecture**: Modular design for easy expansion

## 🏗️ System Architecture

```
┌───────────────────────────────────────────────────────────────┐
│                        Frontend (To Be Built)                 │
│   React/Vue Application with Upload & Chat Interface          │
└────────────────┬──────────────────────────────────────────────┘
                 │
                 ▼
┌───────────────────────────────────────────────────────────────┐
│                      Backend (FastAPI)                        │
│  ┌─────────────────┐  ┌──────────────────┐  ┌──────────────┐│
│  │ CT Scan         │  │ RAG Chatbot      │  │ Report       ││
│  │ Prediction      │  │ (Patient-Specific│  │ Management   ││
│  │ (FL Model)      │  │  Document Store) │  │              ││
│  └─────────────────┘  └──────────────────┘  └──────────────┘│
└───────────────────────────────────────────────────────────────┘
                 │                           │
    ┌────────────┴────────────┐             │
    ▼                         ▼             ▼
┌─────────┐            ┌──────────┐    ┌──────────┐
│ResNet18 │            │ChromaDB  │    │PostgreSQL│
│FL Model │            │Vector DB │    │Database  │
└─────────┘            └──────────┘    └──────────┘
```

## 🚀 Features

### ✅ Implemented

#### Federated Learning System
- **Client-Server Architecture**: 3 clients training ResNet18 model
- **GPU Optimization**: Smart memory management for 6GB VRAM
- **Loss Tracking**: Monitors training progress across rounds
- **Model Aggregation**: FedAvg strategy with metric aggregation

#### RAG Chatbot System
- **Patient Data Isolation**: Separate vector stores per patient
- **PDF Processing**: Automatic extraction and chunking
- **Intelligent Retrieval**: Semantic search with HuggingFace embeddings
- **Context-Aware Responses**: Google Gemini-powered answers
- **Conversation Memory**: Maintains chat history per patient

#### Backend API
- **CT Scan Analysis**: Upload and classify kidney images
- **Report Upload**: Store and retrieve medical reports
- **Chat Interface**: Start sessions, send messages, get history
- **Document Management**: Upload PDFs, query documents, delete data

### 🚧 To Be Added
- Frontend web application
- Mobile app support
- Authentication & authorization
- Doctor recommendation system
- QR code generation
- Report summarization
- Trend analysis

## 📁 Project Structure

```
CKD_FYP/
├── client_gpu.py                 # FL client with GPU optimization
├── server.py                     # FL server with FedAvg strategy
├── backend/
│   ├── app/
│   │   ├── chatbot/
│   │   │   ├── medical_rag_service.py    # RAG implementation
│   │   │   ├── chatbot_service.py        # Rule-based chatbot
│   │   │   ├── symptom_analyzer.py       # Symptom analysis
│   │   │   └── knowledge_base.py         # Medical knowledge
│   │   ├── routes/
│   │   │   ├── rag_chat.py              # RAG API endpoints
│   │   │   ├── chat.py                   # Basic chat endpoints
│   │   │   ├── prediction.py             # CT scan analysis
│   │   │   ├── reports.py                # Report management
│   │   │   └── analysis.py               # Analysis endpoints
│   │   ├── models/
│   │   │   ├── database.py               # SQLAlchemy models
│   │   │   └── schemas.py                # Pydantic schemas
│   │   ├── main.py                       # FastAPI application
│   │   └── config.py                     # Configuration
│   ├── models/
│   │   └── fl_trained_model.pth         # Trained FL model (44.8MB)
│   ├── test_rag_chatbot.py              # RAG testing script
│   ├── generate_sample_report.py        # PDF generator
│   ├── setup_rag.sh                     # Automated setup
│   ├── requirements.txt                 # Python dependencies
│   ├── README.md                        # Backend documentation
│   ├── RAG_QUICKSTART.md               # Quick start guide
│   ├── RAG_DOCUMENTATION.md            # Full RAG docs
│   └── RAG_IMPLEMENTATION_SUMMARY.md   # Implementation summary
└── CKDupdated-20260103T220128Z-3-001/
    └── CKDupdated/
        ├── Normal_up/               # Normal kidney scans
        ├── cyst_up/                 # Cyst cases
        ├── stone_up/                # Kidney stone cases
        └── tumor_up/                # Tumor cases
```

## 🛠️ Installation

### Prerequisites
- Python 3.8+
- CUDA toolkit (for GPU training)
- PostgreSQL (optional, SQLite works too)
- 6GB+ RAM
- Google Gemini API key (free tier available)

### Quick Setup

```bash
# 1. Clone repository
cd CKD_FYP

# 2. Install backend dependencies
cd backend
pip install -r requirements.txt

# 3. Configure environment
cp .env.example .env
# Edit .env and add your GOOGLE_API_KEY

# 4. Run automated setup (optional)
bash setup_rag.sh

# 5. Start backend server
python -m uvicorn app.main:app --reload
```

Server runs at http://localhost:8000

### Federated Learning Training

```bash
# Terminal 1: Start FL server
python server.py

# Terminal 2-4: Start FL clients (run 3 times)
python client_gpu.py
```

Training takes ~5-10 minutes with 3 clients.

## 📚 Documentation

| Document | Purpose |
|----------|---------|
| [Backend README](./backend/README.md) | Complete backend guide |
| [RAG Quick Start](./backend/RAG_QUICKSTART.md) | Get RAG running in 5 min |
| [RAG Documentation](./backend/RAG_DOCUMENTATION.md) | Detailed RAG system docs |
| [RAG Summary](./backend/RAG_IMPLEMENTATION_SUMMARY.md) | Implementation overview |
| [Backend Complete](./BACKEND_COMPLETE.md) | Original backend design |

## 🧪 Testing

### Test RAG System

```bash
cd backend

# Generate sample PDF
python generate_sample_report.py

# Run comprehensive tests
python test_rag_chatbot.py --pdf sample_medical_report.pdf
```

### Test via API Docs

1. Open http://localhost:8000/docs
2. Try `/api/rag-chat/start` with user_id=1
3. Upload PDF via `/api/rag-chat/upload-report`
4. Ask questions via `/api/rag-chat/message`

### Test FL Model

```bash
cd backend
python test_api.py
```

## 🔑 API Endpoints

### RAG Chatbot
- `POST /api/rag-chat/start` - Start chat session
- `POST /api/rag-chat/upload-report` - Upload medical PDF
- `POST /api/rag-chat/message` - Ask questions
- `GET /api/rag-chat/documents/{user_id}` - Get document info
- `GET /api/rag-chat/history/{session_id}` - Get chat history
- `DELETE /api/rag-chat/clear-memory/{user_id}` - Clear memory
- `DELETE /api/rag-chat/delete-all-data/{user_id}` - Delete all data

### CT Scan Analysis
- `POST /api/prediction/analyze` - Analyze CT scan
- `GET /api/prediction/model/info` - Model information

### Basic Chat
- `POST /api/chat/start` - Start basic chat
- `POST /api/chat/message` - Send message

### Reports
- `POST /api/reports/upload` - Upload report
- `GET /api/reports/patient/{patient_id}` - Get reports

Full API docs: http://localhost:8000/docs

## 🎓 Technology Stack

### Backend
- **Framework**: FastAPI 0.115.0
- **Database**: SQLAlchemy + PostgreSQL
- **LLM**: Google Gemini 2.0-flash-exp
- **Vector DB**: ChromaDB 0.5.23
- **Embeddings**: HuggingFace all-MiniLM-L6-v2
- **PDF Processing**: PyPDF2 3.0.1
- **RAG**: LangChain 0.3.13

### Machine Learning
- **Framework**: PyTorch 2.5.1
- **FL Library**: Flower 1.25.0
- **Model**: ResNet18 (timm)
- **GPU**: CUDA support

## 📊 Performance

### Federated Learning
- **Training Time**: 5-10 minutes (3 clients, 5 rounds)
- **Model Size**: 44.8MB
- **Accuracy**: ~95% on test set
- **Memory Usage**: <5GB per client

### RAG System
- **Upload (10-page PDF)**: ~2 seconds
- **Query (no docs)**: ~1 second
- **Query (with RAG)**: ~2-3 seconds
- **Embedding Model Load**: ~5-10 seconds (first time)

## 🔒 Security

### Implemented
- Patient data isolation (separate vector stores)
- Input validation on uploads
- Database logging
- Error handling

### To Add (Production)
- JWT authentication
- Rate limiting
- HTTPS only
- File size limits
- Content sanitization
- User authorization

## 🎯 Next Steps

### Immediate
1. Configure Google API key
2. Run tests to verify setup
3. Generate sample reports
4. Test RAG with real PDFs

### Short-term
1. Build frontend interface
2. Add authentication
3. Implement file management UI
4. Create mobile app

### Long-term
1. Add DOCX/image support
2. Implement report summarization
3. Add trend analysis
4. Multi-language support
5. Voice interface
6. EHR integration

## 👥 Contributors

- **Team Members**: [Add names]
- **Supervisor**: [Add name]
- **Institution**: [Add institution]

## 📝 License

MIT License - See LICENSE file for details

## 🙏 Acknowledgments

- Flower framework for Federated Learning
- LangChain for RAG orchestration
- Google for Gemini API
- HuggingFace for embeddings
- FastAPI community

## 📞 Support

For issues:
1. Check documentation in `backend/` folder
2. Review error messages
3. Verify environment configuration
4. Check API documentation at `/docs`

## 🎉 Current Status

### ✅ Completed
- [x] Federated Learning system with GPU optimization
- [x] FL model trained and integrated
- [x] Backend API with all endpoints
- [x] RAG chatbot with patient isolation
- [x] PDF processing pipeline
- [x] Comprehensive testing suite
- [x] Complete documentation

### 🚧 In Progress
- [ ] Frontend development
- [ ] Authentication system
- [ ] Mobile app

### 📅 Timeline
- **Phase 1** (Completed): FL training & RAG implementation
- **Phase 2** (Current): Frontend & authentication
- **Phase 3** (Upcoming): Mobile app & deployment

---

**Version**: 1.0.0  
**Last Updated**: January 4, 2026  
**Status**: Backend Complete, Ready for Frontend Integration
