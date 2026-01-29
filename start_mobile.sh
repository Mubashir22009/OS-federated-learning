#!/bin/bash

# Automated Mobile Testing Setup Script
# This script starts backend, creates ngrok tunnel, updates frontend config, and starts frontend

set -e  # Exit on error

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_ENV="$PROJECT_DIR/frontend/.env"
VENV_PATH="$PROJECT_DIR/.venv"

echo "========================================="
echo "🚀 CKD Mobile Testing Setup"
echo "========================================="
echo ""

# Check if ngrok is installed
if ! command -v ngrok &> /dev/null; then
    echo "❌ ngrok not found!"
    echo ""
    echo "Please install ngrok:"
    echo "1. Go to: https://ngrok.com/download"
    echo "2. Download and install for your system"
    echo "3. Sign up at: https://dashboard.ngrok.com/signup"
    echo "4. Get auth token: https://dashboard.ngrok.com/get-started/your-authtoken"
    echo "5. Run: ngrok config add-authtoken YOUR_TOKEN"
    echo ""
    exit 1
fi

# Kill any existing processes
echo "🧹 Cleaning up existing processes..."
pkill -f "uvicorn app.main:app" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true
pkill -f ngrok 2>/dev/null || true
sleep 2

# Start Backend
echo ""
echo "📡 Starting Backend Server..."
cd "$PROJECT_DIR/backend"
source "$VENV_PATH/bin/activate"
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 > /tmp/ckd_backend.log 2>&1 &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"
sleep 3

# Check if backend started
if ! ps -p $BACKEND_PID > /dev/null; then
    echo "❌ Backend failed to start!"
    echo "Check logs: tail -f /tmp/ckd_backend.log"
    exit 1
fi
echo "   ✅ Backend running on http://0.0.0.0:8000"

# Start ngrok tunnel for backend
echo ""
echo "🌐 Starting ngrok tunnel for backend..."
ngrok http 8000 --log=stdout > /tmp/ngrok_backend.log 2>&1 &
NGROK_PID=$!
echo "   ngrok PID: $NGROK_PID"
sleep 4

# Get ngrok URL
BACKEND_URL=$(curl -s http://127.0.0.1:4040/api/tunnels 2>/dev/null | grep -o '"public_url":"https://[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$BACKEND_URL" ]; then
    echo "❌ Failed to get ngrok URL!"
    echo ""
    echo "Possible issues:"
    echo "1. ngrok not authenticated - run: ngrok config add-authtoken YOUR_TOKEN"
    echo "2. Backend not running - check: tail -f /tmp/ckd_backend.log"
    echo "3. ngrok tunnel limit reached (free accounts: 1 tunnel)"
    echo ""
    echo "Check ngrok logs: tail -f /tmp/ngrok_backend.log"
    kill $BACKEND_PID $NGROK_PID 2>/dev/null
    exit 1
fi

echo "   ✅ Backend tunnel: $BACKEND_URL"

# Backup original .env
if [ ! -f "$FRONTEND_ENV.backup" ]; then
    cp "$FRONTEND_ENV" "$FRONTEND_ENV.backup"
    echo ""
    echo "💾 Created backup: frontend/.env.backup"
fi

# Update frontend .env with ngrok URL
echo ""
echo "📝 Updating frontend configuration..."
if [ -f "$FRONTEND_ENV" ]; then
    # Update or add VITE_API_BASE_URL
    if grep -q "VITE_API_BASE_URL=" "$FRONTEND_ENV"; then
        # Using @ as delimiter to avoid issues with / in URL
        sed -i "s@VITE_API_BASE_URL=.*@VITE_API_BASE_URL=$BACKEND_URL/api@" "$FRONTEND_ENV"
    else
        echo "VITE_API_BASE_URL=$BACKEND_URL/api" >> "$FRONTEND_ENV"
    fi

    # Ensure API key is set
    if ! grep -q "VITE_API_KEY=" "$FRONTEND_ENV"; then
        echo "VITE_API_KEY=ckd-local-dev-key-2024" >> "$FRONTEND_ENV"
    fi

    echo "   ✅ Updated frontend/.env"
    echo "   VITE_API_BASE_URL=$BACKEND_URL/api"
else
    echo "❌ frontend/.env not found!"
    kill $BACKEND_PID $NGROK_PID 2>/dev/null
    exit 1
fi

# Start Frontend
echo ""
echo "🎨 Starting Frontend Server..."
cd "$PROJECT_DIR/frontend"
npm run dev > /tmp/ckd_frontend.log 2>&1 &
FRONTEND_PID=$!
echo "   Frontend PID: $FRONTEND_PID"
sleep 5

# Check if frontend started
if ! ps -p $FRONTEND_PID > /dev/null; then
    echo "❌ Frontend failed to start!"
    echo "Check logs: tail -f /tmp/ckd_frontend.log"
    kill $BACKEND_PID $NGROK_PID 2>/dev/null
    exit 1
fi

# Get local IP
LOCAL_IP=$(ip addr show | grep 'inet ' | grep -v '127.0.0.1' | awk '{print $2}' | cut -d/ -f1 | head -1)

# Extract ngrok domain for Firebase
NGROK_DOMAIN=$(echo $BACKEND_URL | sed 's|https://||' | sed 's|http://||')

echo ""
echo "========================================="
echo "✅ All services are running!"
echo "========================================="
echo ""
echo "📱 MOBILE ACCESS (Same WiFi Network):"
echo "   http://$LOCAL_IP:5173"
echo ""
echo "🌍 PUBLIC ACCESS (Any Network):"
echo "   Note: ngrok free allows only 1 tunnel"
echo "   Backend: $BACKEND_URL"
echo "   Frontend: http://$LOCAL_IP:5173 (local only)"
echo ""
echo "========================================="
echo "🔥 FIREBASE SETUP (IMPORTANT!):"
echo "========================================="
echo ""
echo "⚠️  You MUST add these domains to Firebase:"
echo ""
echo "1. Go to Firebase Console:"
echo "   https://console.firebase.google.com/project/nephronication/authentication/settings"
echo ""
echo "2. Scroll to 'Authorized domains'"
echo ""
echo "3. Click 'Add domain' and add:"
echo "   → $LOCAL_IP"
echo "   → $NGROK_DOMAIN"
echo ""
echo "Without this, Firebase authentication will fail!"
echo "See FIREBASE_MOBILE_FIX.md for detailed instructions."
echo ""
echo "========================================="
echo "📊 Service Status:"
echo "========================================="
echo "   Backend:  http://localhost:8000 (PID: $BACKEND_PID)"
echo "   Frontend: http://localhost:5173 (PID: $FRONTEND_PID)"
echo "   ngrok:    $BACKEND_URL (PID: $NGROK_PID)"
echo ""
echo "========================================="
echo "📋 Logs:"
echo "========================================="
echo "   Backend:  tail -f /tmp/ckd_backend.log"
echo "   Frontend: tail -f /tmp/ckd_frontend.log"
echo "   ngrok:    tail -f /tmp/ngrok_backend.log"
echo ""
echo "   Browser Console: chrome://inspect (for mobile)"
echo ""
echo "========================================="
echo "🔧 Management:"
echo "========================================="
echo "   Stop all: ./stop.sh"
echo "   Restore original .env: cp frontend/.env.backup frontend/.env"
echo ""
echo "========================================="
echo ""
echo "✨ Ready to test on mobile!"
echo ""
echo "On your mobile device:"
echo "1. Connect to same WiFi as PC"
echo "2. Add domains to Firebase (see above)"
echo "3. Open browser and go to: http://$LOCAL_IP:5173"
echo "4. Login and test QR scanner"
echo ""
echo "Press Ctrl+C to stop all services..."
echo ""

# Cleanup function
cleanup() {
    echo ""
    echo "🛑 Stopping all services..."
    kill $BACKEND_PID $FRONTEND_PID $NGROK_PID 2>/dev/null || true
    pkill -f "uvicorn app.main:app" 2>/dev/null || true
    pkill -f "vite" 2>/dev/null || true
    pkill -f ngrok 2>/dev/null || true

    echo ""
    echo "📝 Restore original config?"
    echo "   To restore: cp frontend/.env.backup frontend/.env"
    echo ""
    echo "✅ All services stopped"
    exit 0
}

trap cleanup SIGINT SIGTERM

# Keep script running
wait
