#!/bin/bash

# ===========================================
# CKD Health Assistant - All-in-One Launcher
# Starts Backend, Frontend, and ngrok in order
# ===========================================

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Cleanup function
cleanup() {
    echo ""
    echo -e "${YELLOW}Shutting down all services...${NC}"

    # Kill background processes
    [ -n "$BACKEND_PID" ] && kill $BACKEND_PID 2>/dev/null || true
    [ -n "$FRONTEND_PID" ] && kill $FRONTEND_PID 2>/dev/null || true
    [ -n "$NGROK_PID" ] && kill $NGROK_PID 2>/dev/null || true

    # Cleanup any remaining processes
    pkill -f "uvicorn app.main:app" 2>/dev/null || true
    pkill -f "vite" 2>/dev/null || true
    pkill -f "ngrok http" 2>/dev/null || true

    # Remove PID files
    rm -f "$PROJECT_DIR/backend.pid" "$PROJECT_DIR/frontend.pid" "$PROJECT_DIR/ngrok.pid"

    echo -e "${GREEN}All services stopped.${NC}"
    exit 0
}

# Set trap for cleanup on exit
trap cleanup SIGINT SIGTERM EXIT

# Wait for a service to be ready
wait_for_service() {
    local url=$1
    local name=$2
    local max_attempts=${3:-30}
    local attempt=1

    echo -n "   Waiting for $name to be ready"
    while [ $attempt -le $max_attempts ]; do
        if curl -s "$url" > /dev/null 2>&1; then
            echo -e " ${GREEN}Ready!${NC}"
            return 0
        fi
        echo -n "."
        sleep 1
        ((attempt++))
    done
    echo -e " ${RED}Failed!${NC}"
    return 1
}

echo ""
echo -e "${BLUE}=========================================${NC}"
echo -e "${BLUE}   CKD Health Assistant Launcher${NC}"
echo -e "${BLUE}=========================================${NC}"
echo ""

# ===========================================
# Pre-flight checks
# ===========================================
echo -e "${YELLOW}[1/5] Running pre-flight checks...${NC}"

# Check virtual environment
if [ ! -d "$PROJECT_DIR/.venv" ]; then
    echo -e "${RED}   Virtual environment not found at .venv${NC}"
    echo "   Run: python -m venv .venv && source .venv/bin/activate && pip install -r backend/requirements.txt"
    exit 1
fi
echo -e "   ${GREEN}Virtual environment found${NC}"

# Check node_modules
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    echo -e "${RED}   node_modules not found${NC}"
    echo "   Run: cd frontend && npm install"
    exit 1
fi
echo -e "   ${GREEN}Node modules found${NC}"

# Check ngrok
if command -v ngrok &> /dev/null; then
    NGROK_AVAILABLE=true
    echo -e "   ${GREEN}ngrok found${NC}"
else
    NGROK_AVAILABLE=false
    echo -e "   ${YELLOW}ngrok not found - mobile access will be unavailable${NC}"
fi

# ===========================================
# Kill any existing processes
# ===========================================
echo ""
echo -e "${YELLOW}[2/5] Cleaning up existing processes...${NC}"
pkill -f "uvicorn app.main:app" 2>/dev/null && echo "   Killed existing backend" || true
pkill -f "vite" 2>/dev/null && echo "   Killed existing frontend" || true
pkill -f "ngrok http" 2>/dev/null && echo "   Killed existing ngrok" || true
sleep 2

# ===========================================
# Start Backend
# ===========================================
echo ""
echo -e "${YELLOW}[3/5] Starting Backend Server...${NC}"
cd "$BACKEND_DIR"
source "$PROJECT_DIR/.venv/bin/activate"
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 > "$PROJECT_DIR/backend.log" 2>&1 &
BACKEND_PID=$!
echo "$BACKEND_PID" > "$PROJECT_DIR/backend.pid"
echo "   Backend started (PID: $BACKEND_PID)"

# Wait for backend to be ready
if ! wait_for_service "http://localhost:8000/docs" "Backend" 30; then
    echo -e "${RED}   Backend failed to start. Check backend.log${NC}"
    exit 1
fi

# ===========================================
# Start Frontend
# ===========================================
echo ""
echo -e "${YELLOW}[4/5] Starting Frontend Server...${NC}"
cd "$FRONTEND_DIR"
npm run dev -- --host > "$PROJECT_DIR/frontend.log" 2>&1 &
FRONTEND_PID=$!
echo "$FRONTEND_PID" > "$PROJECT_DIR/frontend.pid"
echo "   Frontend started (PID: $FRONTEND_PID)"

# Wait for frontend to be ready
if ! wait_for_service "http://localhost:5173" "Frontend" 30; then
    echo -e "${RED}   Frontend failed to start. Check frontend.log${NC}"
    exit 1
fi

# ===========================================
# Start ngrok
# ===========================================
NGROK_URL=""
if [ "$NGROK_AVAILABLE" = true ]; then
    echo ""
    echo -e "${YELLOW}[5/5] Starting ngrok tunnel...${NC}"
    ngrok http 5173 > "$PROJECT_DIR/ngrok.log" 2>&1 &
    NGROK_PID=$!
    echo "$NGROK_PID" > "$PROJECT_DIR/ngrok.pid"
    echo "   ngrok started (PID: $NGROK_PID)"

    # Wait for ngrok API to be ready
    sleep 4

    # Get ngrok URL
    NGROK_URL=$(curl -s http://127.0.0.1:4040/api/tunnels 2>/dev/null | grep -o '"public_url":"https://[^"]*"' | head -1 | cut -d'"' -f4)

    if [ -z "$NGROK_URL" ]; then
        echo -e "   ${YELLOW}Could not retrieve ngrok URL${NC}"
    fi
else
    echo ""
    echo -e "${YELLOW}[5/5] Skipping ngrok (not installed)${NC}"
fi

# ===========================================
# Display Summary
# ===========================================
echo ""
echo -e "${GREEN}=========================================${NC}"
echo -e "${GREEN}   All Services Running!${NC}"
echo -e "${GREEN}=========================================${NC}"
echo ""
echo -e "${BLUE}Local Access:${NC}"
echo "   Backend API:  http://localhost:8000"
echo "   API Docs:     http://localhost:8000/docs"
echo "   Frontend:     http://localhost:5173"
echo ""

if [ -n "$NGROK_URL" ]; then
    echo -e "${BLUE}Mobile Access (ngrok):${NC}"
    echo "   $NGROK_URL"
    echo ""
    echo -e "${YELLOW}Add to Firebase authorized domains:${NC}"
    echo "   $(echo $NGROK_URL | sed 's|https://||')"
    echo ""
fi

echo -e "${BLUE}Log Files:${NC}"
echo "   Backend:  tail -f $PROJECT_DIR/backend.log"
echo "   Frontend: tail -f $PROJECT_DIR/frontend.log"
if [ "$NGROK_AVAILABLE" = true ]; then
    echo "   ngrok:    tail -f $PROJECT_DIR/ngrok.log"
fi
echo ""
echo -e "${YELLOW}Press Ctrl+C to stop all services${NC}"
echo ""

# Keep script running and wait for all background processes
wait
