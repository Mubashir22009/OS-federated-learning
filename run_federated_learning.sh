#!/bin/bash

echo "╔═══════════════════════════════════════════════════════════╗"
echo "║     FEDERATED LEARNING WITH HOSPITAL DATA SILOS          ║"
echo "╚═══════════════════════════════════════════════════════════╝"
echo ""
echo "📊 Data Distribution:"
echo "   🏥 Hospital 1: 167 Cyst + 167 Normal + 167 Stone + 167 Tumor"
echo "   🏥 Hospital 2: 167 Cyst + 167 Normal + 167 Stone + 167 Tumor"
echo "   🏥 Hospital 3: 166 Cyst + 166 Normal + 166 Stone + 166 Tumor"
echo ""
echo "🔄 Training Architecture:"
echo "   ├─ Server: Aggregates models using FedAvg (5 rounds)"
echo "   ├─ Client 0: Trains on Hospital_1 data"
echo "   ├─ Client 1: Trains on Hospital_2 data"
echo "   └─ Client 2: Trains on Hospital_3 data"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if server is already running
if lsof -Pi :8080 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "⚠️  Port 8080 already in use. Killing existing process..."
    lsof -Pi :8080 -sTCP:LISTEN -t | xargs kill -9 2>/dev/null
    sleep 2
fi

# Change to project directory
cd /home/ahmad/Desktop/haseeb_friend_project/CKD_FYP

echo "1️⃣  Starting FL Server..."
python server.py &
SERVER_PID=$!
sleep 3

echo ""
echo "2️⃣  Starting 3 Clients (each with one hospital's data)..."
echo ""

# Start 3 clients
for i in 0 1 2; do
    echo "   🏥 Starting Client $i (Hospital_$((i+1)))..."
    python client_gpu.py $i &
done

# Wait for all processes
wait

echo ""
echo "╔═══════════════════════════════════════════════════════════╗"
echo "║          ✅ FEDERATED LEARNING COMPLETE!                 ║"
echo "╚═══════════════════════════════════════════════════════════╝"
