# Mobile Testing Setup Guide

This guide explains how to test the CKD Health Assistant application on your mobile device.

## Problem: Network Error on Mobile

When you scan a QR code on mobile, you see "Error Loading Files - Network Error" because:
- The frontend is running on `localhost:5173` (only accessible from PC)
- The backend is running on `localhost:8000` (only accessible from PC)
- Your mobile device can't reach "localhost" - it needs a public URL

## Solution: Use ngrok to Create Public URLs

### Step 1: Install ngrok (if not already installed)

```bash
# Download from https://ngrok.com/download
# Or on Linux:
curl -s https://ngrok-agent.s3.amazonaws.com/ngrok.asc | sudo tee /etc/apt/trusted.gpg.d/ngrok.asc >/dev/null
echo "deb https://ngrok-agent.s3.amazonaws.com buster main" | sudo tee /etc/apt/sources.list.d/ngrok.list
sudo apt update && sudo apt install ngrok
```

### Step 2: Sign up for ngrok (Free Account)

1. Go to https://dashboard.ngrok.com/signup
2. Sign up for a free account
3. Get your auth token from https://dashboard.ngrok.com/get-started/your-authtoken
4. Run: `ngrok config add-authtoken YOUR_TOKEN_HERE`

**Important:** Free ngrok accounts only allow 1 tunnel at a time. We'll create a tunnel for the backend.

### Step 3: Start Services

```bash
# Terminal 1: Start Backend
./start_backend.sh

# Terminal 2: Start Frontend
./start_frontend.sh

# Terminal 3: Start ngrok for backend ONLY
ngrok http 8000
```

### Step 4: Configure Frontend

When ngrok starts, you'll see output like:
```
Forwarding  https://abc123.ngrok-free.app -> http://localhost:8000
```

Copy the `https://abc123.ngrok-free.app` URL and update your frontend config:

1. Edit `frontend/.env`:
   ```bash
   VITE_API_BASE_URL=https://abc123.ngrok-free.app/api
   ```

2. Restart the frontend:
   ```bash
   # Press Ctrl+C in Terminal 2, then:
   ./start_frontend.sh
   ```

### Step 5: Access from Mobile

#### Option A: Same WiFi Network (Recommended for Development)
1. Find your PC's IP address:
   ```bash
   # On Linux:
   hostname -I | awk '{print $1}'
   # Example output: 192.168.1.100
   ```

2. On your mobile device, open browser and go to:
   ```
   http://YOUR_PC_IP:5173
   # Example: http://192.168.1.100:5173
   ```

#### Option B: Public Access via ngrok (if you need access outside WiFi)
You'll need ngrok paid plan for 2+ tunnels, or:

1. Deploy frontend to Vercel/Netlify (free)
2. Keep backend tunneled via ngrok
3. Update deployed frontend to use ngrok backend URL

### Step 6: Test QR Scanner

1. Open the app on mobile
2. Login as doctor
3. Click "Scan Patient QR"
4. Grant camera permission
5. Scan a patient QR code
6. Files should now load successfully!

## Troubleshooting

### "Network Error" still appearing

**Check 1: Verify backend is accessible**
```bash
# On your mobile browser, visit:
https://YOUR_NGROK_URL/api/health

# Should see: {"status": "healthy"}
```

**Check 2: Check browser console logs**
- Open mobile browser (Chrome)
- Go to `chrome://inspect` on your PC
- Select your mobile device
- Check console for detailed error messages

**Check 3: Verify .env is updated**
```bash
# Run on PC:
cat frontend/.env | grep VITE_API_BASE_URL

# Should show your ngrok URL, not localhost
```

**Check 4: Clear browser cache**
- Settings → Apps → Chrome → Storage → Clear Cache
- Refresh the page

### "Mixed Content" Error

If you see warnings about "mixed content":
- Make sure both URLs use HTTPS (ngrok provides HTTPS by default)
- Your backend ngrok URL should be `https://`, not `http://`

### Camera Not Working

- Make sure you granted camera permission
- Some browsers block camera on HTTP (ngrok HTTPS solves this)
- Try Chrome if default browser doesn't work

### "Invalid or Missing API Key"

The frontend should automatically include the API key. Check:
```bash
# Verify API key in .env
cat frontend/.env | grep VITE_API_KEY

# If missing, add:
VITE_API_KEY=ckd-local-dev-key-2024
```

### ngrok "Tunnel not found"

- Free ngrok accounts need authentication
- Run: `ngrok config add-authtoken YOUR_TOKEN`
- Get token from: https://dashboard.ngrok.com/get-started/your-authtoken

## Alternative: Local Network Testing Only

If you don't want to use ngrok:

1. Make sure backend is running with `--host 0.0.0.0` (already configured)
2. Find your PC's local IP: `hostname -I`
3. Update `frontend/.env`:
   ```bash
   VITE_API_BASE_URL=http://YOUR_PC_IP:8000/api
   ```
4. Restart frontend
5. Access from mobile: `http://YOUR_PC_IP:5173`

**Note:** This only works when mobile and PC are on the same WiFi network.

## Current Setup Status

Based on the diagnostic logging added:
- ✅ QR Scanner: Working, camera access granted
- ✅ QR Code Reading: Successfully extracts patient ID
- ❌ API Calls: Failing with "Network Error"
- **Cause:** Mobile can't reach `localhost:8000`
- **Fix:** Follow steps above to use ngrok or local network IP

## Viewing Debug Logs

All detailed logs are now visible in the browser console:
```
[reportService] - API call logs
[API Interceptor] - Network error details
[Scanner Debug] - QR scanner status
```

To view on mobile:
1. Connect mobile to PC via USB
2. Enable USB debugging on mobile
3. On PC, open Chrome and go to `chrome://inspect`
4. Select your mobile device
5. View console logs in real-time

## Quick Reference

```bash
# Start everything for mobile testing:

# Terminal 1 - Backend
./start_backend.sh

# Terminal 2 - Frontend
./start_frontend.sh

# Terminal 3 - ngrok tunnel
ngrok http 8000

# Then update frontend/.env with ngrok URL and restart frontend
```
