#!/bin/bash

# Start script for Chronic Kidney Disease App
# Starts both backend and frontend servers

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"

echo "========================================="
echo "Starting CKD Health Assistant"
echo "========================================="
echo ""

# Check if virtual environment exists for backend
if [ ! -d "$PROJECT_DIR/venv" ]; then
    echo "❌ Virtual environment not found. Please run: python3 -m venv venv"
    exit 1
fi

# Start backend
echo "🚀 Starting Backend Server..."
cd "$BACKEND_DIR"
source "../venv/bin/activate"
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 > ../backend.log 2>&1 &
BACKEND_PID=$!
echo "✓ Backend started (PID: $BACKEND_PID) - Logs: backend.log"
echo "$BACKEND_PID" > ../backend.pid

# Wait for backend to initialize
echo "⏳ Waiting for backend to initialize..."
sleep 3

# Start frontend
echo "🚀 Starting Frontend Server..."
cd "$FRONTEND_DIR"
npm run dev > ../frontend.log 2>&1 &
FRONTEND_PID=$!
echo "✓ Frontend started (PID: $FRONTEND_PID) - Logs: frontend.log"
echo "$FRONTEND_PID" > ../frontend.pid

echo ""
echo "========================================="
echo "✅ Both servers are running!"
echo "========================================="
echo ""
echo "Backend:  http://localhost:8000"
echo "Frontend: http://localhost:5173"
echo "API Docs: http://localhost:8000/docs"
echo ""
echo "Logs:"
echo "  Backend:  tail -f backend.log"
echo "  Frontend: tail -f frontend.log"
echo ""
echo "To stop: ./stop.sh"
echo ""
