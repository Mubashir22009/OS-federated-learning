# Training Data Flow - Backend → Frontend

## Backend (server.py + client_gpu.py)
Actual FL training generates real metrics per round:
```
Round 1: Accuracy=74%, Loss=0.75
Round 2: Accuracy=78%, Loss=0.60
Round 3: Accuracy=82%, Loss=0.45
Round 4: Accuracy=86%, Loss=0.30
Round 5: Accuracy=90%, Loss=0.15
```

## Backend API Response
`GET /api/fl-training/history/{session_id}`

Returns:
```json
{
  "session_id": "fl_train_1767700459",
  "metrics": [
    {
      "round": 1,
      "accuracy": 74.0,
      "loss": 0.75,
      "timestamp": "2026-01-07T10:00:00Z"
    },
    {
      "round": 2,
      "accuracy": 78.0,
      "loss": 0.60,
      "timestamp": "2026-01-07T10:05:00Z"
    },
    ...
  ],
  "total_records": 5
}
```

## Frontend Processing
ModelDashboard.tsx receives response and maps it:

```typescript
const metricsData = response.metrics || [];
const formattedHistory: TrainingHistory[] = metricsData.map((metric: any) => ({
  epoch: metric.round,           // "round" → "epoch" for display
  accuracy: metric.accuracy,
  loss: metric.loss,
  timestamp: metric.timestamp
}));
```

## Frontend Display
TrainingHistory type:
```typescript
interface TrainingHistory {
  epoch: number;
  accuracy: number;
  loss: number;
  timestamp: string;
}
```

Displays on:
- 📊 Accuracy & Loss cards (latest values)
- 📈 Charts (all rounds)
- 📋 Training table (all metrics)

## Data Completeness ✅
- ✅ All 5 rounds shown
- ✅ Accuracy displayed in cards and chart
- ✅ Loss displayed in cards and chart
- ✅ Timestamps tracked
- ✅ Progress shows 100% on completion
