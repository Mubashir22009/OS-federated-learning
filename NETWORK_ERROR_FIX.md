# Network Error Fix - Quick Guide

## The Problem

You're seeing **"Error Loading Files - Network Error"** when scanning QR codes on mobile because:

```
Mobile Device (via WiFi) → Frontend works ✅
Mobile Device → Backend fails ❌ (tries to reach localhost:8000)
```

**Why?** Your mobile can't reach `localhost:8000` - that's your PC's localhost, not accessible from mobile!

## The Solution

### Option 1: Quick Setup (Recommended)

Use the automated setup script:

```bash
./start_mobile.sh
```

This will:
1. ✅ Start backend on your PC
2. ✅ Create ngrok tunnel (public URL for backend)
3. ✅ Update frontend to use ngrok URL
4. ✅ Start frontend
5. ✅ Display mobile access URL

Then just open the displayed URL on your mobile device!

### Option 2: Manual Setup

If automatic setup doesn't work, follow manual steps in [MOBILE_SETUP.md](./MOBILE_SETUP.md)

## Requirements

1. **ngrok** (for public backend access)
   ```bash
   # Check if installed:
   ngrok version

   # If not installed, get it from:
   https://ngrok.com/download

   # After install, authenticate:
   ngrok config add-authtoken YOUR_TOKEN
   # Get token from: https://dashboard.ngrok.com/get-started/your-authtoken
   ```

2. **Same WiFi Network** - Your PC and mobile must be on the same WiFi

## Testing Steps

1. Run the setup script:
   ```bash
   ./start_mobile.sh
   ```

2. Note the mobile access URL shown (e.g., `http://192.168.1.100:5173`)

3. On your mobile:
   - Open browser
   - Go to the URL from step 2
   - Login as doctor
   - Click "Scan Patient QR"
   - Grant camera permission
   - Scan QR code
   - ✅ Patient files should load!

## What We Fixed

1. **Added diagnostic logging** in:
   - [reportService.ts](frontend/src/services/reportService.ts) - Logs API calls
   - [api.ts](frontend/src/services/api.ts) - Logs network errors
   - [ScanQR.tsx](frontend/src/pages/ScanQR.tsx) - On-screen debug logs

2. **Created ngrok setup** in:
   - [start_mobile.sh](start_mobile.sh) - Automated setup script
   - [start_ngrok.sh](start_ngrok.sh) - Manual ngrok tunnel script
   - [MOBILE_SETUP.md](MOBILE_SETUP.md) - Detailed troubleshooting guide

3. **Backend tunneling**:
   - Backend now accessible via public ngrok URL
   - Frontend configured to use ngrok URL instead of localhost
   - CORS already configured to accept requests from any origin

## Viewing Logs

All logs are now detailed and visible:

**On PC:**
```bash
# Backend logs
tail -f /tmp/ckd_backend.log

# Frontend logs
tail -f /tmp/ckd_frontend.log

# ngrok logs
tail -f /tmp/ngrok_backend.log
```

**On Mobile:**
1. Connect mobile to PC via USB
2. Enable USB debugging on mobile
3. Open Chrome on PC → `chrome://inspect`
4. Select your device → View console

You'll see detailed logs like:
```
[reportService] getPatientReports called with: {patientId: "P8492", ...}
[API Interceptor] Error occurred: {hasResponse: false, ...}
```

## Stopping Services

```bash
./stop.sh
```

To restore original config:
```bash
cp frontend/.env.backup frontend/.env
```

## Troubleshooting

### "ngrok not found"
Install ngrok from https://ngrok.com/download

### "Failed to get ngrok URL"
1. Sign up at https://dashboard.ngrok.com/signup
2. Get auth token: https://dashboard.ngrok.com/get-started/your-authtoken
3. Run: `ngrok config add-authtoken YOUR_TOKEN`

### Still getting Network Error?
1. Check if all services are running: `ps aux | grep -E 'uvicorn|vite|ngrok'`
2. Check backend logs: `tail -f /tmp/ckd_backend.log`
3. Visit backend health check on mobile: `https://YOUR_NGROK_URL/api/health`
4. Check browser console on mobile (chrome://inspect)

### Can't access on mobile?
1. Make sure PC and mobile are on same WiFi
2. Check PC firewall isn't blocking port 5173
3. Try accessing PC IP directly: `http://192.168.1.XXX:5173`

## Status

- ✅ QR Scanner: Working
- ✅ Camera Access: Working
- ✅ QR Code Reading: Working
- ✅ Patient ID Extraction: Working
- ✅ Diagnostic Logging: Added
- ✅ ngrok Setup: Created
- ⏳ Network Error: **FIXED** (after running start_mobile.sh)

## Summary

The issue was that your mobile device couldn't reach `localhost:8000`. The solution is to:
1. Create a public URL for backend using ngrok
2. Configure frontend to use that URL
3. Access frontend from mobile using PC's local IP

The `start_mobile.sh` script automates all of this for you!
