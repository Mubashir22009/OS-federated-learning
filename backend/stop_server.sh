#!/bin/bash
# Stop the CKD Backend Server

echo "🛑 Stopping CKD Health Assistant Backend..."

# Find and kill the uvicorn process
pkill -f "uvicorn app.main:app"

if [ $? -eq 0 ]; then
    echo "✅ Server stopped successfully"
else
    echo "⚠️  No running server found"
fi
