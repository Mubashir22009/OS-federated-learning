# Firebase Authentication Fix for Mobile Testing

## The Problem

When accessing the app from mobile using your PC's IP address (e.g., `http://192.168.2.117:5173`), Firebase authentication fails with an error like:

```
auth/unauthorized-domain
This domain (192.168.2.117) is not authorized to run this operation.
```

**Why?** Firebase only allows authentication from authorized domains. By default, only `localhost` is authorized.

## The Solution

You need to add your PC's IP address to Firebase's authorized domains list.

### Step 1: Get Your PC's IP Address

Your current IP is: **192.168.2.117**

(If this changes, run the mobile script again to see the new IP)

### Step 2: Add IP to Firebase Console

1. Go to Firebase Console:
   ```
   https://console.firebase.google.com/project/nephronication/authentication/settings
   ```

2. Click on the **"Settings"** tab in Authentication

3. Scroll down to **"Authorized domains"**

4. Click **"Add domain"**

5. Enter your IP address (without http:// and without port):
   ```
   192.168.2.117
   ```

6. Click **"Add"**

### Step 3: Test Authentication

1. On your mobile device, refresh the page: `http://192.168.2.117:5173`
2. Try to login
3. Authentication should now work!

## Important Notes

### Your IP Address May Change

If you restart your router or reconnect to WiFi, your PC's IP address might change. If Firebase authentication suddenly stops working:

1. Check your new IP address:
   ```bash
   ip addr show | grep 'inet ' | grep -v '127.0.0.1' | awk '{print $2}' | cut -d/ -f1 | head -1
   ```

2. Add the new IP to Firebase authorized domains

### Wildcard Patterns Don't Work for IPs

Firebase doesn't support wildcard patterns for IP addresses (like `192.168.*.*`), so you need to add each specific IP.

### For Testing on Multiple Devices

If you're testing on multiple devices on different networks, you have two options:

1. **Use ngrok** (public URL that doesn't change):
   - Free ngrok allows 1 tunnel
   - Would need paid plan for 2 tunnels (backend + frontend)
   - Or deploy frontend to Vercel/Netlify (free) and only tunnel backend

2. **Add multiple IPs** to Firebase:
   - Home network IP: `192.168.X.X`
   - Work network IP: `10.0.X.X`
   - etc.

## Alternative: Use ngrok for Frontend Too

If your IP keeps changing or you need to test from outside your WiFi network, you can use ngrok for the frontend:

```bash
# This requires ngrok paid plan (allows 2+ tunnels)
./start_ngrok.sh
```

Then add the ngrok domain to Firebase:
```
your-unique-url.ngrok-free.app
```

The advantage is that ngrok URLs are stable and work from anywhere, not just your WiFi network.

## Quick Reference

**Current Setup:**
- Frontend: http://192.168.2.117:5173 (local network)
- Backend: https://headstrong-unmended-dot.ngrok-free.dev/api (ngrok tunnel)

**Firebase Console:**
https://console.firebase.google.com/project/nephronication/authentication/settings

**Domains to Add:**
1. `192.168.2.117` (your PC IP)
2. `headstrong-unmended-dot.ngrok-free.dev` (ngrok backend - already should be added)

## Troubleshooting

### "This domain is not authorized"
- Add your IP to Firebase authorized domains (see Step 2 above)

### "Network error" or "Failed to fetch"
- Backend connection issue (different from Firebase auth)
- Check that ngrok tunnel is running
- Check that backend is accessible: visit https://headstrong-unmended-dot.ngrok-free.dev/api/health on mobile

### Authentication works on PC but not mobile
- PC uses `localhost` (automatically authorized)
- Mobile uses IP address (needs to be manually authorized)
- Solution: Add IP to Firebase as described above

### After adding IP, still getting error
- Clear mobile browser cache
- Refresh the page completely (hard refresh)
- Wait 1-2 minutes for Firebase to propagate the change
- Make sure you added the IP without `http://` or `:5173`
