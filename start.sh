#!/bin/bash

# Start script for Chronic Kidney Disease App
# Starts backend, frontend, and ngrok for mobile access

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"

echo "========================================="
echo "Starting CKD Health Assistant"
echo "========================================="
echo ""

# Check if virtual environment exists for backend
if [ ! -d "$PROJECT_DIR/.venv" ]; then
    echo "❌ Virtual environment not found at .venv"
    exit 1
fi

# Check if ngrok is installed
if ! command -v ngrok &> /dev/null; then
    echo "⚠️  ngrok not found. Mobile access will not be available."
    echo "   Install ngrok: https://ngrok.com/download"
    NGROK_AVAILABLE=false
else
    NGROK_AVAILABLE=true
fi

# Start backend
echo "🚀 Starting Backend Server..."
cd "$BACKEND_DIR"
source "$PROJECT_DIR/.venv/bin/activate"
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 > "$PROJECT_DIR/backend.log" 2>&1 &
BACKEND_PID=$!
echo "✓ Backend started (PID: $BACKEND_PID)"
echo "$BACKEND_PID" > "$PROJECT_DIR/backend.pid"

# Wait for backend to initialize
echo "⏳ Waiting for backend to initialize..."
sleep 3

# Start frontend
echo "🚀 Starting Frontend Server..."
cd "$FRONTEND_DIR"
npm run dev -- --host > "$PROJECT_DIR/frontend.log" 2>&1 &
FRONTEND_PID=$!
echo "✓ Frontend started (PID: $FRONTEND_PID)"
echo "$FRONTEND_PID" > "$PROJECT_DIR/frontend.pid"

# Wait for frontend to initialize
sleep 3

# Start ngrok if available
if [ "$NGROK_AVAILABLE" = true ]; then
    echo "🌐 Starting ngrok tunnel for mobile access..."

    # Kill any existing ngrok processes
    pkill -f ngrok 2>/dev/null || true
    sleep 1

    # Start ngrok for frontend (port 5173)
    ngrok http 5173 > "$PROJECT_DIR/ngrok.log" 2>&1 &
    NGROK_PID=$!
    echo "$NGROK_PID" > "$PROJECT_DIR/ngrok.pid"

    # Wait for ngrok to start
    sleep 3

    # Get ngrok URL
    NGROK_URL=$(curl -s http://127.0.0.1:4040/api/tunnels 2>/dev/null | grep -o '"public_url":"https://[^"]*"' | head -1 | cut -d'"' -f4)

    if [ -n "$NGROK_URL" ]; then
        echo "✓ ngrok started (PID: $NGROK_PID)"
        echo ""
        echo "========================================="
        echo "✅ All services are running!"
        echo "========================================="
        echo ""
        echo "Local Access:"
        echo "  Backend:  http://localhost:8000"
        echo "  Frontend: http://localhost:5173"
        echo "  API Docs: http://localhost:8000/docs"
        echo ""
        echo "📱 Mobile Access (via ngrok):"
        echo "  $NGROK_URL"
        echo ""
        echo "⚠️  Remember to add this domain to Firebase authorized domains:"
        echo "  $(echo $NGROK_URL | sed 's|https://||')"
        echo ""
    else
        echo "⚠️  ngrok started but couldn't get URL. Check ngrok.log"
    fi
else
    echo ""
    echo "========================================="
    echo "✅ Backend & Frontend are running!"
    echo "========================================="
    echo ""
    echo "Backend:  http://localhost:8000"
    echo "Frontend: http://localhost:5173"
    echo "API Docs: http://localhost:8000/docs"
    echo ""
fi

echo "Logs:"
echo "  Backend:  tail -f $PROJECT_DIR/backend.log"
echo "  Frontend: tail -f $PROJECT_DIR/frontend.log"
if [ "$NGROK_AVAILABLE" = true ]; then
    echo "  ngrok:    tail -f $PROJECT_DIR/ngrok.log"
fi
echo ""
echo "To stop: ./stop.sh"
echo ""
