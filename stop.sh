#!/bin/bash

# Stop script for Chronic Kidney Disease App
# Stops both backend and frontend servers

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "========================================="
echo "Stopping CKD Health Assistant"
echo "========================================="
echo ""

# Stop backend
if [ -f "$PROJECT_DIR/backend.pid" ]; then
    BACKEND_PID=$(cat "$PROJECT_DIR/backend.pid")
    if ps -p $BACKEND_PID > /dev/null 2>&1; then
        echo "🛑 Stopping Backend (PID: $BACKEND_PID)..."
        kill $BACKEND_PID
        rm "$PROJECT_DIR/backend.pid"
        echo "✓ Backend stopped"
    else
        echo "⚠️  Backend not running"
        rm "$PROJECT_DIR/backend.pid"
    fi
else
    echo "⚠️  Backend PID file not found"
fi

# Stop frontend
if [ -f "$PROJECT_DIR/frontend.pid" ]; then
    FRONTEND_PID=$(cat "$PROJECT_DIR/frontend.pid")
    if ps -p $FRONTEND_PID > /dev/null 2>&1; then
        echo "🛑 Stopping Frontend (PID: $FRONTEND_PID)..."
        kill $FRONTEND_PID
        rm "$PROJECT_DIR/frontend.pid"
        echo "✓ Frontend stopped"
    else
        echo "⚠️  Frontend not running"
        rm "$PROJECT_DIR/frontend.pid"
    fi
else
    echo "⚠️  Frontend PID file not found"
fi

# Clean up any remaining processes
echo ""
echo "🧹 Cleaning up remaining processes..."
pkill -f "uvicorn app.main:app" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true

echo ""
echo "========================================="
echo "✅ All servers stopped"
echo "========================================="
echo ""
