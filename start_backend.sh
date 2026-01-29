#!/bin/bash

# Start Backend Server for CKD Health Assistant

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 Starting Backend Server..."
cd "$PROJECT_DIR/backend"
source "$PROJECT_DIR/.venv/bin/activate"
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
