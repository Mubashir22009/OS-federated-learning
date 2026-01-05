# 🏥 Federated Learning Hospital Silos - Quick Start Guide

## What Changed?

### Before (Random Splitting)
```
All 2000 samples → Random split into 3 parts
└─ Each client gets ~33% random samples
   Problem: No hospital isolation, unrealistic
```

### After (Hospital Silos)
```
2000 samples → Organized into 3 hospitals
├─ Hospital 1: Client 0 (668 samples)
├─ Hospital 2: Client 1 (668 samples)
└─ Hospital 3: Client 2 (664 samples)
   Benefit: Privacy-preserving, realistic scenario
```

---

## 📂 New Data Structure

```
CKDupdated/
├── hospital_1/           ← Client 0 trains on this
│   ├── cyst_up/          (167 images)
│   ├── Normal_up/        (167 images)
│   ├── stone_up/         (167 images)
│   └── tumor_up/         (167 images)
│
├── hospital_2/           ← Client 1 trains on this
│   └── [4 categories, 167 each]
│
└── hospital_3/           ← Client 2 trains on this
    └── [4 categories, 166 each]
```

---

## 🚀 Quick Start

### Method 1: Automatic (Recommended)
```bash
cd /home/ahmad/Desktop/haseeb_friend_project/CKD_FYP
./run_federated_learning.sh
```

### Method 2: Manual Control
```bash
# Terminal 1: Start Server
python server.py

# Terminal 2: Start Client 0 (Hospital 1)
python client_gpu.py 0

# Terminal 3: Start Client 1 (Hospital 2)
python client_gpu.py 1

# Terminal 4: Start Client 2 (Hospital 3)
python client_gpu.py 2
```

---

## 📊 Expected Output

### Server
```
📊 Round 1 Summary:
   Clients participated: 3
   Average loss: 0.8234
   Client 0: 0.7843 (Hospital_1)
   Client 1: 0.8456 (Hospital_2)
   Client 2: 0.8413 (Hospital_3)
```

### Each Client
```
🏥 Client 0 assigned to: hospital_1
📊 Dataset Info for Hospital 1:
   Total samples: 668
   Category cyst_up: 167
   Category Normal_up: 167
   Category stone_up: 167
   Category tumor_up: 167
   Training samples: 534 (80%)
```

---

## ✅ Verification Steps

```bash
# Check total samples per hospital
find CKDupdated/hospital_1 -type f | wc -l  # Should be 668
find CKDupdated/hospital_2 -type f | wc -l  # Should be 668
find CKDupdated/hospital_3 -type f | wc -l  # Should be 664

# Check individual categories
find CKDupdated/hospital_1/cyst_up -type f | wc -l  # Should be 167
```

---

## 🔄 How It Works

### Training Round Flow
```
1. Server initializes model
   ↓
2. Server sends model to all 3 clients
   ↓
3. Parallel Training:
   • Client 0: Trains on Hospital_1 (534 samples)
   • Client 1: Trains on Hospital_2 (534 samples)
   • Client 2: Trains on Hospital_3 (531 samples)
   ↓
4. Clients send updated weights back to server
   ↓
5. Server aggregates weights (FedAvg)
   ↓
6. Repeat for 5 rounds (configurable)
```

---

## 🎯 Key Features

✅ **Privacy**: No raw images leave the hospital  
✅ **Realistic**: Each client trains on its own institutional data  
✅ **Scalable**: Can add more hospitals easily  
✅ **Efficient**: Model weights only (no full dataset transfer)  
✅ **Fault-tolerant**: Works if 1 client goes offline (min_available_clients=1)  

---

## 💡 What Each Client Gets

| Aspect | Value |
|--------|-------|
| **Data Path** | hospital_N folder |
| **Total Samples** | 668 (H1, H2) or 664 (H3) |
| **Training Samples** | 534 (H1, H2) or 531 (H3) (80%) |
| **Categories** | 4 (Cyst, Normal, Stone, Tumor) |
| **Batch Size** | 16 |
| **Epochs per Round** | 1 (processes all training data) |

---

## 📈 Training Parameters

- **Model**: ResNet18 (4-class classification)
- **Optimizer**: SGD (lr=0.01, momentum=0.9)
- **Loss Function**: CrossEntropyLoss
- **Rounds**: 5
- **Aggregation**: FedAvg (averaging weights)
- **Hardware**: GPU required (CUDA)

---

## ⚠️ Troubleshooting

### Port 8080 Already in Use
```bash
# Kill existing process
lsof -Pi :8080 -sTCP:LISTEN -t | xargs kill -9
```

### Hospital Folders Not Found
```bash
# Verify structure
ls CKDupdated/hospital_*

# If missing, data redistribution is incomplete
# Run redistribution script (one-time setup)
```

### GPU Out of Memory
```bash
# Reduce batch size in client_gpu.py
batch_size=8  # Instead of 16
```

### Clients Can't Connect to Server
```bash
# Check server is running
netstat -tlnp | grep 8080

# Check firewall
sudo ufw allow 8080
```

---

## 📚 Documentation Files

- **FEDERATED_LEARNING_SETUP.md**: Complete technical documentation
- **This file**: Quick start guide
- **README.md**: Project overview
- **BACKEND_COMPLETE.md**: Backend architecture

---

## 🎓 Learning Concepts

### Why Hospital Silos?
- **Privacy**: Patient data stays local (HIPAA/GDPR compliant)
- **Autonomy**: Each hospital maintains control
- **Heterogeneity**: Models learn from diverse data distributions
- **Realism**: Mirrors actual federated learning deployments

### Non-IID Data
- Hospital 1 might have different disease prevalence
- Hospital 2 might use different imaging equipment
- Hospital 3 might have different patient demographics
- This variation improves model robustness

### Federated Averaging (FedAvg)
- Simple algorithm for averaging model weights
- Each client contributes equally (or weighted by sample count)
- Server computes: w_new = average(w_client_1, w_client_2, w_client_3)
- Secure aggregation optional (no model weights visible to other clients)

---

## 🚀 Next Steps

1. **Run Training**: `./run_federated_learning.sh`
2. **Monitor Output**: Check loss improvements across 5 rounds
3. **Save Model**: Extract final model from server
4. **Test on New Data**: Evaluate on validation set
5. **Deploy**: Use global model for inference across hospitals

---

## 📞 Support

For issues or questions:
1. Check FEDERATED_LEARNING_SETUP.md for detailed docs
2. Review console output for error messages
3. Verify data structure with verification steps
4. Check GPU availability: `nvidia-smi`

---

**Setup Complete!** 🎉
Ready for federated learning with hospital data silos.
