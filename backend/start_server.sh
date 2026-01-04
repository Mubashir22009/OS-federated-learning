#!/bin/bash
# Start the CKD Backend Server

cd "$(dirname "$0")"
export PYTHONPATH="${PYTHONPATH}:$(pwd)"

echo "🚀 Starting CKD Health Assistant Backend..."
echo "📂 Working directory: $(pwd)"
echo "🐍 Python: $(which python)"
echo ""

python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
