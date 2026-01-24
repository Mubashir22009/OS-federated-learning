#!/bin/bash

# Start Frontend Server for CKD Health Assistant

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 Starting Frontend Server..."
cd "$PROJECT_DIR/frontend"
npm run dev -- --host
