#!/bin/bash

echo "=============================================="
echo "  CKD Health Assistant - RAG Setup Script"
echo "=============================================="
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if in backend directory
if [ ! -f "requirements.txt" ]; then
    echo -e "${RED}❌ Error: Please run this script from the backend directory${NC}"
    echo "   cd backend && bash setup_rag.sh"
    exit 1
fi

echo "📦 Step 1: Installing Python dependencies..."
echo "   This may take 2-3 minutes..."
echo ""

pip install -r requirements.txt --quiet

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Dependencies installed successfully${NC}"
else
    echo -e "${RED}❌ Failed to install dependencies${NC}"
    exit 1
fi

echo ""
echo "🔑 Step 2: Checking Google API key configuration..."
echo ""

if [ ! -f ".env" ]; then
    echo "   Creating .env file from template..."
    cp .env.example .env
    echo -e "${YELLOW}⚠️  Please add your Google API key to .env file:${NC}"
    echo ""
    echo "   1. Get API key from: https://makersuite.google.com/app/apikey"
    echo "   2. Edit backend/.env file"
    echo "   3. Add: GOOGLE_API_KEY=your_key_here"
    echo ""
    echo -e "${YELLOW}   Press Enter after adding your API key...${NC}"
    read
else
    echo "   .env file exists"
fi

# Check if API key is configured
if grep -q "GOOGLE_API_KEY=your_google_api_key_here" .env || grep -q "GOOGLE_API_KEY=$" .env; then
    echo -e "${YELLOW}⚠️  Google API key not configured in .env${NC}"
    echo "   The server will start but RAG chatbot won't work without it."
    echo ""
else
    echo -e "${GREEN}✅ Google API key configured${NC}"
fi

echo ""
echo "📄 Step 3: Generating sample medical report..."
echo ""

python generate_sample_report.py

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Sample report created: sample_medical_report.pdf${NC}"
else
    echo -e "${YELLOW}⚠️  Could not generate sample report (optional)${NC}"
fi

echo ""
echo "📁 Step 4: Creating necessary directories..."
echo ""

mkdir -p patient_vector_stores
mkdir -p temp_uploads
mkdir -p models
mkdir -p uploads

echo -e "${GREEN}✅ Directories created${NC}"

echo ""
echo "🗄️  Step 5: Initializing database..."
echo ""

python -c "from app.models.database import init_db; init_db(); print('✅ Database initialized')"

if [ $? -ne 0 ]; then
    echo -e "${YELLOW}⚠️  Database initialization failed (may need manual setup)${NC}"
fi

echo ""
echo "=============================================="
echo "  ✅ Setup Complete!"
echo "=============================================="
echo ""
echo "🚀 Next Steps:"
echo ""
echo "1. Start the server:"
echo "   python -m uvicorn app.main:app --reload"
echo ""
echo "2. Test the RAG system:"
echo "   python test_rag_chatbot.py --pdf sample_medical_report.pdf"
echo ""
echo "3. View API documentation:"
echo "   http://localhost:8000/docs"
echo ""
echo "📚 Documentation:"
echo "   • Quick Start: RAG_QUICKSTART.md"
echo "   • Full Docs: RAG_DOCUMENTATION.md"
echo "   • Summary: RAG_IMPLEMENTATION_SUMMARY.md"
echo ""

# Check if server should start
echo -n "Would you like to start the server now? (y/n): "
read answer

if [ "$answer" == "y" ] || [ "$answer" == "Y" ]; then
    echo ""
    echo "🚀 Starting server..."
    echo ""
    python -m uvicorn app.main:app --reload
else
    echo ""
    echo "👋 Setup complete! Start server manually with:"
    echo "   python -m uvicorn app.main:app --reload"
    echo ""
fi
