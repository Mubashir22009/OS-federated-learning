# RAG Chatbot Quick Start Guide

## 🚀 Setup (5 minutes)

### 1. Install Dependencies
```bash
cd backend
pip install -r requirements.txt
```

This installs:
- LangChain for RAG orchestration
- Google Gemini for AI responses
- ChromaDB for vector storage
- Sentence-transformers for embeddings
- PyPDF2 for PDF processing

### 2. Get Google Gemini API Key

1. Go to https://makersuite.google.com/app/apikey
2. Click "Create API key"
3. Copy your key

### 3. Configure Environment

Create `.env` file:
```bash
cp .env.example .env
```

Add your API key:
```env
GOOGLE_API_KEY=AIzaSy...your_key_here
```

### 4. Start Server
```bash
cd backend
python -m uvicorn app.main:app --reload
```

✅ Server running at http://localhost:8000

---

## 📝 Test the System

### Option 1: Automated Testing

```bash
cd backend
python test_rag_chatbot.py
```

This runs all tests automatically.

### Option 2: Manual Testing with Sample PDF

**Step 1: Generate Sample Report**
```bash
cd backend
python generate_sample_report.py
```

This creates `sample_medical_report.pdf` with kidney function test results.

**Step 2: Run Tests with PDF**
```bash
python test_rag_chatbot.py --pdf sample_medical_report.pdf
```

**Step 3: Test via API Documentation**

Open http://localhost:8000/docs and try:

1. **Start Chat** → `/api/rag-chat/start`
   - user_id: `1`
   - Execute
   - Copy the `session_id`

2. **Upload Report** → `/api/rag-chat/upload-report`
   - user_id: `1`
   - file: Choose `sample_medical_report.pdf`
   - Execute

3. **Ask Questions** → `/api/rag-chat/message`
   ```json
   {
     "session_id": "your_session_id_here",
     "message": "What is my eGFR value?"
   }
   ```

---

## 💡 Example Questions to Ask

After uploading the sample report, try these:

1. **"What is my eGFR value?"**
   - Should return: 52 mL/min/1.73m²

2. **"What stage of CKD do I have?"**
   - Should return: Stage 3 (Moderate)

3. **"What are my creatinine levels?"**
   - Should return: 1.8 mg/dL (elevated)

4. **"Which test results are abnormal?"**
   - Should list: Creatinine, BUN, eGFR, Potassium, Phosphorus, Hemoglobin

5. **"What dietary changes should I make?"**
   - Should recommend: Low protein, limit potassium, reduce sodium

6. **"What is my hemoglobin level?"**
   - Should return: 11.2 g/dL (low)

---

## 🔧 Troubleshooting

### Error: "GOOGLE_API_KEY not found"

**Fix**: Ensure `.env` file exists and has your API key
```bash
cat backend/.env | grep GOOGLE_API_KEY
```

### Error: "Cannot connect to server"

**Fix**: Start the backend server
```bash
cd backend
python -m uvicorn app.main:app --reload
```

### Error: "User not found"

**Fix**: The system creates users automatically. If error persists, check database:
```bash
cd backend
python -c "from app.models.database import init_db; init_db()"
```

### Slow Response Times

**Normal**: First query takes 2-3 seconds while loading models
**After that**: Should be <2 seconds per query

---

## 📊 System Architecture

```
User → Frontend → Backend API
                     ↓
              RAG Chat Routes
                     ↓
         Medical RAG Service
                     ↓
      ┌──────────────┼──────────────┐
      ↓              ↓              ↓
  PDF Upload   Vector Search   LLM Response
      ↓              ↓              ↓
  PyPDF2      ChromaDB         Gemini 2.0
```

### Data Flow

1. **Upload**: PDF → Text Extraction → Chunking → Embedding → ChromaDB
2. **Query**: Question → Embedding → Similarity Search → Context + Query → Gemini
3. **Response**: Gemini Answer → Database Log → User

### Privacy Model

```
patient_vector_stores/
├── patient_1/        ← User 1's documents only
├── patient_2/        ← User 2's documents only
└── patient_3/        ← User 3's documents only
```

Each patient has a completely isolated vector store.

---

## 🎯 Next Steps

### For Development

1. **Add Authentication**
   - Implement JWT tokens
   - Verify user_id matches authenticated user

2. **Frontend Integration**
   - Build upload interface
   - Create chat UI
   - Display document count

3. **Enhance RAG**
   - Support DOCX files
   - Add image extraction from PDFs
   - Implement report summarization

### For Production

1. **Security**
   ```python
   # Add rate limiting
   from slowapi import Limiter
   limiter = Limiter(key_func=get_remote_address)
   
   @app.post("/api/rag-chat/message")
   @limiter.limit("10/minute")
   async def send_message(...):
       ...
   ```

2. **Monitoring**
   ```python
   # Add logging
   import logging
   logger = logging.getLogger(__name__)
   
   logger.info(f"User {user_id} uploaded report")
   ```

3. **Optimization**
   ```python
   # Use async processing
   from fastapi import BackgroundTasks
   
   async def process_pdf_background(file_path):
       # Process in background
       pass
   ```

---

## 📚 Resources

- [Full Documentation](./RAG_DOCUMENTATION.md)
- [API Reference](http://localhost:8000/docs)
- [LangChain Docs](https://python.langchain.com/)
- [Gemini API Docs](https://ai.google.dev/docs)
- [ChromaDB Docs](https://docs.trychroma.com/)

---

## ✅ Verification Checklist

- [ ] Dependencies installed (`pip install -r requirements.txt`)
- [ ] Google API key configured in `.env`
- [ ] Server starts without errors
- [ ] Can create sample PDF (`python generate_sample_report.py`)
- [ ] Tests pass (`python test_rag_chatbot.py`)
- [ ] Can upload PDF via API
- [ ] RAG returns relevant answers
- [ ] Documents isolated per user

---

**Need Help?**

1. Check [RAG_DOCUMENTATION.md](./RAG_DOCUMENTATION.md) for detailed info
2. Review error messages carefully
3. Verify all environment variables are set
4. Ensure server is running on port 8000

**Ready to integrate with frontend?**

See the API endpoints in the [main README](./README.md) for frontend integration examples.
