#!/bin/bash

# Stop script for Chronic Kidney Disease App
# Stops backend, frontend, and ngrok servers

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
        kill $BACKEND_PID 2>/dev/null || true
        echo "✓ Backend stopped"
    else
        echo "⚠️  Backend not running"
    fi
    rm -f "$PROJECT_DIR/backend.pid"
else
    echo "⚠️  Backend PID file not found"
fi

# Stop frontend
if [ -f "$PROJECT_DIR/frontend.pid" ]; then
    FRONTEND_PID=$(cat "$PROJECT_DIR/frontend.pid")
    if ps -p $FRONTEND_PID > /dev/null 2>&1; then
        echo "🛑 Stopping Frontend (PID: $FRONTEND_PID)..."
        kill $FRONTEND_PID 2>/dev/null || true
        echo "✓ Frontend stopped"
    else
        echo "⚠️  Frontend not running"
    fi
    rm -f "$PROJECT_DIR/frontend.pid"
else
    echo "⚠️  Frontend PID file not found"
fi

# Stop ngrok
if [ -f "$PROJECT_DIR/ngrok.pid" ]; then
    NGROK_PID=$(cat "$PROJECT_DIR/ngrok.pid")
    if ps -p $NGROK_PID > /dev/null 2>&1; then
        echo "🛑 Stopping ngrok (PID: $NGROK_PID)..."
        kill $NGROK_PID 2>/dev/null || true
        echo "✓ ngrok stopped"
    else
        echo "⚠️  ngrok not running"
    fi
    rm -f "$PROJECT_DIR/ngrok.pid"
else
    echo "⚠️  ngrok PID file not found"
fi

# Clean up any remaining processes
echo ""
echo "🧹 Cleaning up remaining processes..."
pkill -f "uvicorn app.main:app" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true
pkill -f "ngrok" 2>/dev/null || true

# Clean up log files (optional - comment out to keep logs)
# rm -f "$PROJECT_DIR/backend.log"
# rm -f "$PROJECT_DIR/frontend.log"
# rm -f "$PROJECT_DIR/ngrok.log"

echo ""
echo "========================================="
echo "✅ All servers stopped"
echo "========================================="
echo ""
