#!/bin/bash

# Start ngrok tunnels for mobile access
# Run this AFTER starting both backend and frontend

echo "🌐 Starting ngrok tunnels for mobile access..."
echo ""

# Check if ngrok is installed
if ! command -v ngrok &> /dev/null; then
    echo "❌ ngrok not found. Please install it:"
    echo "   https://ngrok.com/download"
    exit 1
fi

# Kill any existing ngrok processes
pkill -f ngrok 2>/dev/null || true
sleep 2

# Start ngrok for backend (port 8000) in the background
echo "📡 Starting backend tunnel (port 8000)..."
ngrok http 8000 --log=stdout > /tmp/ngrok_backend.log &
BACKEND_NGROK_PID=$!
sleep 3

# Start ngrok for frontend (port 5173) in the background
echo "📡 Starting frontend tunnel (port 5173)..."
ngrok http 5173 --log=stdout > /tmp/ngrok_frontend.log &
FRONTEND_NGROK_PID=$!
sleep 3

# Get ngrok URLs from API
BACKEND_URL=$(curl -s http://127.0.0.1:4040/api/tunnels 2>/dev/null | grep -o '"public_url":"https://[^"]*"' | head -1 | cut -d'"' -f4)
FRONTEND_URL=$(curl -s http://127.0.0.1:4040/api/tunnels 2>/dev/null | grep -o '"public_url":"https://[^"]*"' | tail -1 | cut -d'"' -f4)

if [ -n "$BACKEND_URL" ] && [ -n "$FRONTEND_URL" ]; then
    echo ""
    echo "========================================="
    echo "✅ ngrok tunnels are running!"
    echo "========================================="
    echo ""
    echo "📱 MOBILE ACCESS URLS:"
    echo ""
    echo "   Frontend: $FRONTEND_URL"
    echo "   Backend:  $BACKEND_URL"
    echo ""
    echo "========================================="
    echo "⚠️  IMPORTANT SETUP STEPS:"
    echo "========================================="
    echo ""
    echo "1️⃣  UPDATE FRONTEND .ENV:"
    echo "   Edit: frontend/.env"
    echo "   Change: VITE_API_BASE_URL=$BACKEND_URL/api"
    echo ""
    echo "2️⃣  RESTART FRONTEND:"
    echo "   Press Ctrl+C in the frontend terminal"
    echo "   Run: ./start_frontend.sh"
    echo ""
    echo "3️⃣  ADD DOMAIN TO FIREBASE:"
    echo "   Go to: https://console.firebase.google.com/project/nephronication/authentication/settings"
    echo "   Click 'Authorized domains'"
    echo "   Add: $(echo $FRONTEND_URL | sed 's|https://||')"
    echo ""
    echo "4️⃣  ACCESS FROM MOBILE:"
    echo "   Open: $FRONTEND_URL"
    echo ""
    echo "========================================="
    echo ""
    echo "📊 View ngrok dashboard: http://127.0.0.1:4040"
    echo ""
    echo "Press Ctrl+C to stop all ngrok tunnels"
    echo ""

    # Function to cleanup on exit
    cleanup() {
        echo ""
        echo "🛑 Stopping ngrok tunnels..."
        kill $BACKEND_NGROK_PID $FRONTEND_NGROK_PID 2>/dev/null
        pkill -f ngrok
        echo "✅ Tunnels stopped"
        exit 0
    }

    trap cleanup SIGINT SIGTERM

    # Wait for both processes
    wait
else
    echo "❌ Failed to get ngrok URLs."
    echo "   Make sure both backend (port 8000) and frontend (port 5173) are running."
    echo ""
    echo "   Check logs:"
    echo "   - Backend:  tail -f /tmp/ngrok_backend.log"
    echo "   - Frontend: tail -f /tmp/ngrok_frontend.log"
    kill $BACKEND_NGROK_PID $FRONTEND_NGROK_PID 2>/dev/null
    exit 1
fi
