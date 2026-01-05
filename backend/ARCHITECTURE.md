# CKD Health Assistant - System Architecture

## Complete System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         User Interface Layer                        │
│                                                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐│
│  │   Patient    │  │   Doctor     │  │   Admin Dashboard       ││
│  │   Portal     │  │   Portal     │  │                         ││
│  │              │  │              │  │                         ││
│  │ • Upload CT  │  │ • View       │  │ • System Stats          ││
│  │ • Upload PDF │  │   Reports    │  │ • User Management       ││
│  │ • Chat       │  │ • Approve    │  │ • Model Monitoring      ││
│  │ • View       │  │   Treatment  │  │                         ││
│  │   Results    │  │              │  │                         ││
│  └──────┬───────┘  └──────┬───────┘  └──────────┬──────────────┘│
│         │                 │                     │                 │
└─────────┼─────────────────┼─────────────────────┼─────────────────┘
          │                 │                     │
          ▼                 ▼                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      API Gateway / Load Balancer                    │
└─────────────────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     Backend Services (FastAPI)                      │
│                                                                     │
│  ┌──────────────────────┐  ┌───────────────────┐  ┌─────────────┐│
│  │  CT Scan Analysis    │  │  RAG Chatbot      │  │  Report     ││
│  │  Service             │  │  Service          │  │  Management ││
│  │                      │  │                   │  │             ││
│  │  POST /analyze       │  │  POST /start      │  │  GET /list  ││
│  │  • Upload image      │  │  POST /upload     │  │  POST /add  ││
│  │  • Preprocess        │  │  POST /message    │  │  DELETE     ││
│  │  • Predict class     │  │  GET /history     │  │             ││
│  │  • Generate report   │  │  • Extract PDF    │  │             ││
│  │                      │  │  • Embed chunks   │  │             ││
│  │  Uses FL Model:      │  │  • Search docs    │  │             ││
│  │  ResNet18            │  │  • Generate       │  │             ││
│  │  (44.8MB)            │  │    response       │  │             ││
│  └──────────┬───────────┘  └─────────┬─────────┘  └──────┬──────┘│
│             │                        │                    │        │
└─────────────┼────────────────────────┼────────────────────┼────────┘
              │                        │                    │
              ▼                        ▼                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        AI/ML Infrastructure                         │
│                                                                     │
│  ┌─────────────────┐  ┌──────────────────┐  ┌──────────────────┐ │
│  │ Federated       │  │ Google Gemini    │  │ HuggingFace      │ │
│  │ Learning System │  │ LLM (2.0-flash)  │  │ Embeddings       │ │
│  │                 │  │                  │  │ (MiniLM-L6-v2)   │ │
│  │ ┌─────────────┐ │  │ • Temperature:   │  │                  │ │
│  │ │  Client 1   │ │  │   0.7            │  │ • 384 dims       │ │
│  │ │  (Hospital  │ │  │ • Context: 32K   │  │ • Local          │ │
│  │ │   A Data)   │ │  │ • Streaming      │  │ • CPU/GPU        │ │
│  │ └─────────────┘ │  │   support        │  │ • Free           │ │
│  │                 │  │                  │  │                  │ │
│  │ ┌─────────────┐ │  └──────────────────┘  └──────────────────┘ │
│  │ │  Client 2   │ │                                              │
│  │ │  (Hospital  │ │                                              │
│  │ │   B Data)   │ │                                              │
│  │ └─────────────┘ │                                              │
│  │                 │                                              │
│  │ ┌─────────────┐ │                                              │
│  │ │  Client 3   │ │                                              │
│  │ │  (Hospital  │ │                                              │
│  │ │   C Data)   │ │                                              │
│  │ └─────────────┘ │                                              │
│  │        ↓        │                                              │
│  │ ┌─────────────┐ │                                              │
│  │ │ FL Server   │ │                                              │
│  │ │ (FedAvg)    │ │                                              │
│  │ └─────────────┘ │                                              │
│  └─────────────────┘                                              │
└─────────────────────────────────────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         Data Storage Layer                          │
│                                                                     │
│  ┌────────────────┐  ┌─────────────────┐  ┌───────────────────┐  │
│  │  PostgreSQL    │  │  ChromaDB       │  │  File Storage     │  │
│  │  Database      │  │  Vector Store   │  │                   │  │
│  │                │  │                 │  │  uploads/         │  │
│  │  • Users       │  │  patient_1/     │  │  ├── images/      │  │
│  │  • Sessions    │  │  ├── chroma.db  │  │  ├── pdfs/        │  │
│  │  • Messages    │  │  │              │  │  └── models/      │  │
│  │  • Reports     │  │  patient_2/     │  │                   │  │
│  │  • Predictions │  │  ├── chroma.db  │  │  models/          │  │
│  │                │  │  │              │  │  └── fl_trained_  │  │
│  │                │  │  patient_3/     │  │      model.pth    │  │
│  │                │  │  └── chroma.db  │  │      (44.8MB)     │  │
│  └────────────────┘  └─────────────────┘  └───────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Data Flow Diagrams

### 1. CT Scan Analysis Flow

```
Patient uploads CT scan image
          ↓
[API Gateway] Receives POST /api/prediction/analyze
          ↓
[Validation] Check file type, size, format
          ↓
[Preprocessing]
  • Resize to 224x224
  • Normalize pixel values
  • Convert to tensor
          ↓
[FL Model Inference]
  • Load ResNet18 model
  • Forward pass
  • Get predictions
          ↓
[Post-processing]
  • Get class probabilities
  • Apply threshold
  • Generate diagnosis text
          ↓
[Database] Save prediction + confidence
          ↓
[Response] Return results to patient
```

### 2. RAG Chatbot Flow

#### A. Document Upload Flow
```
Patient uploads PDF report
          ↓
[API] POST /api/rag-chat/upload-report
          ↓
[PDF Processing]
  • Extract text (PyPDF2)
  • Clean and normalize
          ↓
[Chunking]
  • Split into 1000-char chunks
  • Overlap: 200 chars
          ↓
[Embedding]
  • Convert to vectors
  • Model: all-MiniLM-L6-v2
  • Dimensions: 384
          ↓
[Vector Store]
  • Save to ChromaDB
  • Patient-specific collection
  • Path: ./patient_vector_stores/patient_{id}/
          ↓
[Response] Confirm upload success
```

#### B. Question-Answer Flow
```
Patient asks question
          ↓
[API] POST /api/rag-chat/message
          ↓
[Embedding]
  • Convert question to vector
  • Same model as documents
          ↓
[Retrieval]
  • Similarity search in ChromaDB
  • Get top-3 relevant chunks
  • Patient-specific only
          ↓
[Context Assembly]
  • Combine retrieved chunks
  • Add conversation history
  • Format for LLM
          ↓
[LLM Generation]
  • Send to Google Gemini
  • Temperature: 0.7
  • System prompt: Medical assistant
          ↓
[Response Processing]
  • Parse LLM output
  • Save to conversation memory
  • Log to database
          ↓
[Return] Answer to patient
```

---

## Federated Learning Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                      FL Training Process                     │
└──────────────────────────────────────────────────────────────┘

Round 1:
┌─────────────────┐
│   FL Server     │  Sends initial model weights
│   (Port 8080)   │────────────────────────┐
└─────────────────┘                        │
                                          ▼
        ┌──────────────────────────────────────────────────┐
        │                                                  │
  ┌─────▼─────┐     ┌──────────────┐     ┌──────────────┐│
  │ Client 1  │     │  Client 2    │     │  Client 3    ││
  │           │     │              │     │              ││
  │ • Load    │     │  • Load      │     │  • Load      ││
  │   weights │     │    weights   │     │    weights   ││
  │ • Train   │     │  • Train     │     │  • Train     ││
  │   local   │     │    local     │     │    local     ││
  │ • 5 epochs│     │  • 5 epochs  │     │  • 5 epochs  ││
  └─────┬─────┘     └──────┬───────┘     └──────┬───────┘│
        │                  │                     │        │
        └──────────────────┴─────────────────────┘        │
                           │                              │
                           ▼                              │
                 ┌─────────────────┐                     │
                 │   FL Server     │                     │
                 │   Aggregation   │                     │
                 │                 │                     │
                 │  • Receive all  │                     │
                 │    weights      │                     │
                 │  • FedAvg       │                     │
                 │  • Compute loss │                     │
                 │  • Update model │                     │
                 └─────────────────┘                     │
                           │                              │
                           └──────────────────────────────┘

Repeat for 5 rounds total

Final:
┌─────────────────┐
│   FL Server     │  Saves trained model
│                 │  → backend/models/fl_trained_model.pth
└─────────────────┘
```

---

## Security Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Security Layers                        │
└─────────────────────────────────────────────────────────────┘

Layer 1: Authentication
  ┌──────────────────┐
  │ JWT Token Auth   │ ← To be implemented
  │ • Login          │
  │ • Register       │
  │ • Verify token   │
  └──────────────────┘

Layer 2: Authorization
  ┌──────────────────┐
  │ Role-Based       │
  │ Access Control   │
  │                  │
  │ • Patient        │ Can only see own data
  │ • Doctor         │ Can see assigned patients
  │ • Admin          │ Full access
  └──────────────────┘

Layer 3: Data Isolation
  ┌──────────────────┐
  │ Patient Vector   │
  │ Store Isolation  │
  │                  │
  │ patient_1/ ←──── │ Only accessible by patient_1
  │ patient_2/ ←──── │ Only accessible by patient_2
  │ patient_3/ ←──── │ Only accessible by patient_3
  └──────────────────┘

Layer 4: Input Validation
  ┌──────────────────┐
  │ File Validation  │
  │ • Type check     │
  │ • Size limit     │
  │ • Content scan   │
  │ • Sanitization   │
  └──────────────────┘

Layer 5: API Security
  ┌──────────────────┐
  │ Rate Limiting    │ ← To be implemented
  │ • 10 req/min     │
  │ • Per user       │
  │ • Burst protect  │
  └──────────────────┘

Layer 6: HTTPS/TLS
  ┌──────────────────┐
  │ SSL Certificate  │ ← For production
  │ • Encrypt data   │
  │ • Secure comms   │
  └──────────────────┘
```

---

## Deployment Architecture (Future)

```
┌────────────────────────────────────────────────────────────┐
│                      Production Setup                      │
└────────────────────────────────────────────────────────────┘

                    Internet
                       │
                       ▼
              ┌────────────────┐
              │   Cloudflare   │
              │   CDN + DDoS   │
              └────────┬───────┘
                       │
                       ▼
              ┌────────────────┐
              │   Nginx        │
              │   Load Balance │
              └────────┬───────┘
                       │
        ┌──────────────┼──────────────┐
        │              │              │
        ▼              ▼              ▼
   ┌────────┐    ┌────────┐    ┌────────┐
   │FastAPI │    │FastAPI │    │FastAPI │
   │ Node 1 │    │ Node 2 │    │ Node 3 │
   └────┬───┘    └────┬───┘    └────┬───┘
        │             │             │
        └─────────────┼─────────────┘
                      │
        ┌─────────────┼─────────────┐
        │             │             │
        ▼             ▼             ▼
   ┌────────┐   ┌─────────┐   ┌────────┐
   │ Redis  │   │Postgres │   │ S3     │
   │ Cache  │   │ Primary │   │ Storage│
   └────────┘   └────┬────┘   └────────┘
                     │
                     ▼
                ┌─────────┐
                │Postgres │
                │ Replica │
                └─────────┘
```

---

## Technology Stack Visual

```
┌───────────────────────────────────────────────────────────┐
│                    Technology Stack                       │
└───────────────────────────────────────────────────────────┘

Frontend (To Be Built)
  ┌──────────────────────────────────────┐
  │ React/Vue.js + TailwindCSS           │
  │ • Vite build tool                    │
  │ • Axios for API calls                │
  │ • React Router                       │
  │ • State management (Redux/Zustand)   │
  └──────────────────────────────────────┘

Backend (Current)
  ┌──────────────────────────────────────┐
  │ FastAPI 0.115.0                      │
  │ • Python 3.8+                        │
  │ • Uvicorn ASGI server                │
  │ • Pydantic validation                │
  │ • SQLAlchemy ORM                     │
  └──────────────────────────────────────┘

AI/ML Stack
  ┌──────────────────────────────────────┐
  │ PyTorch 2.5.1 + CUDA                │
  │ Flower 1.25.0 (FL)                  │
  │ timm (ResNet18)                     │
  │ LangChain 0.3.13                    │
  │ Google Gemini 2.0                   │
  │ HuggingFace Transformers            │
  └──────────────────────────────────────┘

Data Storage
  ┌──────────────────────────────────────┐
  │ PostgreSQL 14+                       │
  │ ChromaDB 0.5.23                     │
  │ File System (local/S3)              │
  └──────────────────────────────────────┘

DevOps (To Be Added)
  ┌──────────────────────────────────────┐
  │ Docker + Docker Compose              │
  │ Kubernetes (optional)                │
  │ GitHub Actions CI/CD                 │
  │ Prometheus + Grafana                 │
  └──────────────────────────────────────┘
```

---

## API Endpoint Map

```
┌────────────────────────────────────────────────────────────┐
│                   API Routes Structure                     │
└────────────────────────────────────────────────────────────┘

/api/
├── rag-chat/                    [NEW]
│   ├── POST   /start            Start RAG chat session
│   ├── POST   /upload-report    Upload medical PDF
│   ├── POST   /message          Send message/question
│   ├── GET    /documents/{id}   Get document count
│   ├── GET    /history/{id}     Get chat history
│   ├── DELETE /clear-memory/{id} Clear conversation
│   └── DELETE /delete-all/{id}  Delete all user data
│
├── chat/                        [Basic Chatbot]
│   ├── POST   /start            Start basic chat
│   ├── POST   /message          Send message
│   ├── GET    /history/{id}     Get history
│   └── GET    /recommendations  Get test recommendations
│
├── prediction/                  [CT Scan Analysis]
│   ├── POST   /analyze          Analyze CT scan
│   └── GET    /model/info       Model information
│
├── reports/                     [Report Management]
│   ├── POST   /upload           Upload report
│   ├── GET    /patient/{id}     Get patient reports
│   ├── GET    /{id}             Get specific report
│   └── DELETE /{id}             Delete report
│
└── analysis/                    [Additional Analysis]
    ├── POST   /predict/{id}     Analyze report
    └── GET    /predictions/{id} Get predictions

Root Endpoints:
├── GET  /                       Health check
├── GET  /health                 Detailed health
├── GET  /docs                   Swagger UI
└── GET  /redoc                  ReDoc documentation
```

---

## Database Schema

```
┌────────────────────────────────────────────────────────────┐
│                   Database Structure                       │
└────────────────────────────────────────────────────────────┘

users
├── id (PK)
├── username
├── email
├── password_hash
├── role (patient/doctor/admin)
├── created_at
└── updated_at

chat_sessions
├── id (PK)
├── session_id (unique)
├── user_id (FK → users)
├── started_at
├── ended_at
└── status

chat_messages
├── id (PK)
├── session_id (FK → chat_sessions)
├── role (user/assistant)
├── content (text)
├── timestamp
└── metadata (JSON)

medical_reports
├── id (PK)
├── user_id (FK → users)
├── report_type
├── file_path
├── upload_date
└── metadata (JSON)

predictions
├── id (PK)
├── user_id (FK → users)
├── report_id (FK → medical_reports)
├── model_version
├── predicted_class
├── confidence
├── timestamp
└── metadata (JSON)

recommendations
├── id (PK)
├── session_id (FK → chat_sessions)
├── symptoms (JSON)
├── tests (JSON)
├── created_at
└── severity
```

---

## Monitoring Dashboard (Future)

```
┌────────────────────────────────────────────────────────────┐
│                System Health Dashboard                     │
└────────────────────────────────────────────────────────────┘

API Metrics:
  • Requests/sec: 125
  • Avg response time: 250ms
  • Error rate: 0.1%
  • Uptime: 99.9%

RAG System:
  • Total documents: 1,247
  • Active patients: 342
  • Avg query time: 2.1s
  • Cache hit rate: 87%

FL Model:
  • Model version: v1.0
  • Accuracy: 95.2%
  • Last training: 2 days ago
  • Predictions today: 156

Resources:
  • CPU: 45%
  • Memory: 12GB / 32GB
  • Disk: 125GB / 500GB
  • GPU: 60% (RTX 3050)

Alerts:
  ⚠️  High memory usage (>80%)
  ✅  All systems operational
```

---

**Document Version**: 1.0  
**Last Updated**: January 4, 2026  
**Status**: Production-Ready Architecture
