# Federated Learning Training Logs Guide

## Overview
The FL training system now logs all activities to files. Logs can be fetched via API and displayed on the frontend.

## Log Files Location
Logs are stored in: `./fl_training_results/logs/`

### Log Files Generated:
- `{session_id}.log` - Main training log with all orchestration
- `{session_id}_server.log` - Server output
- `{session_id}_client_{id}.log` - Individual client outputs

## Backend Endpoints

### 1. Get Training Logs
```
GET /api/fl-training/logs/{session_id}
```

**Response:**
```json
{
  "session_id": "fl_train_1703001234",
  "logs": "2024-12-19 10:20:30 - INFO - Starting Federated Learning Training\n...",
  "timestamp": "2024-12-19T10:20:30.123456"
}
```

### 2. Get Training Status
```
GET /api/fl-training/status/{session_id}
```

### 3. Get Training History (Metrics)
```
GET /api/fl-training/history/{session_id}
```

## Frontend Usage

### Example: Display Logs in Real-time

```typescript
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8000/api'
});

// Fetch logs
async function fetchTrainingLogs(sessionId: string) {
  try {
    const response = await api.get(`/fl-training/logs/${sessionId}`);
    return response.data.logs;
  } catch (error) {
    console.error('Error fetching logs:', error);
  }
}

// Auto-refresh logs every 2 seconds while training
function setupLogsListener(sessionId: string) {
  const interval = setInterval(async () => {
    const logs = await fetchTrainingLogs(sessionId);
    console.log(logs); // Update UI with logs
    
    // Stop refreshing if training is completed
    const status = await api.get(`/fl-training/status/${sessionId}`);
    if (status.data.status !== 'training') {
      clearInterval(interval);
    }
  }, 2000);
}

// Usage
const sessionId = 'fl_train_1703001234';
setupLogsListener(sessionId);
```

### Example: React Component

```tsx
import { useEffect, useState } from 'react';

export function FlTrainingLogs({ sessionId }) {
  const [logs, setLogs] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`http://localhost:8000/api/fl-training/logs/${sessionId}`);
        const data = await response.json();
        setLogs(data.logs);
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching logs:', error);
      }
    }, 2000); // Refresh every 2 seconds

    return () => clearInterval(interval);
  }, [sessionId]);

  return (
    <div className="logs-container">
      <h3>Training Logs</h3>
      {isLoading ? (
        <p>Loading logs...</p>
      ) : (
        <pre className="logs-output" style={{ height: '400px', overflow: 'auto' }}>
          {logs}
        </pre>
      )}
    </div>
  );
}
```

## Log Format

Each log entry follows this format:
```
YYYY-MM-DD HH:MM:SS - LEVEL - message
```

Example:
```
2024-12-19 10:20:30 - INFO - Starting Federated Learning Training
2024-12-19 10:20:31 - INFO - Rounds: 5, Clients: 3
2024-12-19 10:20:32 - INFO - Starting server.py...
2024-12-19 10:20:34 - INFO - Spawning client_0...
2024-12-19 10:20:34 - INFO - Client_0 process spawned with PID 12345
```

## Log Levels

- `DEBUG` - Detailed diagnostic information
- `INFO` - General informational messages
- `WARNING` - Warning messages (timeouts, recoveries)
- `ERROR` - Error messages with stack traces

## Tips

1. **Tail Logs**: Use the auto-refresh pattern shown above to tail logs like `tail -f`
2. **Parse Logs**: Add regex parsing to extract specific metrics from logs
3. **Combine with Metrics**: Use logs + metrics API together for full monitoring
4. **Persistent Storage**: Logs persist in `fl_training_results/logs/` directory

