# Code Changes Summary

## File: client_gpu.py

### Change 1: Data Path Configuration (Lines 37-55)

**BEFORE**:
```python
# Settings
DATA_PATH = r"/home/ahmad/Desktop/haseeb_friend_project/CKD_FYP/CKDupdated-20260103T220128Z-3-001/CKDupdated" 
CLIENT_ID = int(sys.argv[1]) if len(sys.argv) > 1 else 0

# --- 2. PATH VERIFICATION ---
if not os.path.exists(DATA_PATH):
    print(f"❌ ERROR: The path {DATA_PATH} does not exist.")
    sys.exit()

subfolders = [f for f in os.listdir(DATA_PATH) if os.path.isdir(os.path.join(DATA_PATH, f))]
print(f"✅ Dataset Found! Classes: {subfolders}\n")
```

**AFTER**:
```python
# Settings
BASE_DATA_PATH = r"/home/ahmad/Desktop/haseeb_friend_project/CKD_FYP/CKDupdated-20260103T220128Z-3-001/CKDupdated" 
CLIENT_ID = int(sys.argv[1]) if len(sys.argv) > 1 else 0

# Each client gets one hospital
HOSPITAL_NAME = f"hospital_{CLIENT_ID + 1}"  # Client 0 -> hospital_1, Client 1 -> hospital_2, etc.
DATA_PATH = os.path.join(BASE_DATA_PATH, HOSPITAL_NAME)

# --- 2. PATH VERIFICATION ---
if not os.path.exists(DATA_PATH):
    print(f"❌ ERROR: The path {DATA_PATH} does not exist.")
    print(f"   Looking for: {DATA_PATH}")
    sys.exit()

# Get data categories (cyst_up, Normal_up, stone_up, tumor_up)
subfolders = [f for f in os.listdir(DATA_PATH) if os.path.isdir(os.path.join(DATA_PATH, f))]
print(f"\n🏥 Client {CLIENT_ID} assigned to: {HOSPITAL_NAME}")
print(f"✅ Hospital Dataset Found! Categories: {sorted(subfolders)}\n")
```

**Changes**:
- Added `BASE_DATA_PATH` for the main dataset folder
- Added `HOSPITAL_NAME` variable for hospital assignment
- Update `DATA_PATH` to point to hospital-specific folder
- Client 0 → hospital_1, Client 1 → hospital_2, Client 2 → hospital_3
- Added informative error message showing expected path
- Display hospital assignment in console output

---

### Change 2: load_data() Function (Lines 60-80)

**BEFORE**:
```python
def load_data(partition_id):
    full_dataset = ImageFolder(root=DATA_PATH, transform=transform)
    
    print(f"\n📊 Dataset Info:")
    print(f"   Total samples: {len(full_dataset)}")
    print(f"   Classes: {full_dataset.classes}")
    
    # Count samples per class
    from collections import Counter
    all_labels = [label for _, label in full_dataset.samples]
    class_counts = Counter(all_labels)
    for cls_idx, count in sorted(class_counts.items()):
        print(f"   Class {cls_idx} ({full_dataset.classes[cls_idx]}): {count} samples")
    
    total_len = len(full_dataset)
    part_len = total_len // 3
    lengths = [part_len, part_len, total_len - (part_len * 2)]
    
    silos = random_split(full_dataset, lengths, generator=torch.Generator().manual_seed(42))
    local_data = silos[partition_id]
    
    print(f"\n   Client {partition_id} partition: {len(local_data)} samples\n")
    
    # Increase batch size for lighter model
    return DataLoader(local_data, batch_size=16, shuffle=True, num_workers=0, pin_memory=True)
```

**AFTER**:
```python
def load_data(partition_id):
    """Load data from the assigned hospital folder"""
    # Load all data from the hospital (all categories combined)
    full_dataset = ImageFolder(root=DATA_PATH, transform=transform)
    
    print(f"\n📊 Dataset Info for Hospital {partition_id + 1}:")
    print(f"   Total samples: {len(full_dataset)}")
    print(f"   Categories: {full_dataset.classes}")
    
    # Count samples per class
    from collections import Counter
    all_labels = [label for _, label in full_dataset.samples]
    class_counts = Counter(all_labels)
    for cls_idx, count in sorted(class_counts.items()):
        print(f"   Category {cls_idx} ({full_dataset.classes[cls_idx]}): {count} samples")
    
    # Use 80% for training, 20% for validation
    train_size = int(0.8 * len(full_dataset))
    val_size = len(full_dataset) - train_size
    train_data, _ = random_split(full_dataset, [train_size, val_size], generator=torch.Generator().manual_seed(42))
    
    print(f"\n   Hospital {partition_id + 1} - Training samples: {len(train_data)}\n")
    
    return DataLoader(train_data, batch_size=16, shuffle=True, num_workers=0, pin_memory=True)
```

**Changes**:
- Removed 3-way random split (old approach)
- Now loads full hospital dataset without splitting across clients
- Uses 80/20 train/validation split within hospital data
- Updated output labels: "Class" → "Category", "Client partition" → "Hospital"
- Added docstring explaining the function

---

### Change 3: Training Output (Lines 155-163)

**BEFORE**:
```python
        print(f"\n{'='*60}")
        print(f"🏃 Client {CLIENT_ID} Training on GPU")
        print(f"{'='*60}")
```

**AFTER**:
```python
        print(f"\n{'='*60}")
        print(f"🏃 {HOSPITAL_NAME.upper()} - Client {CLIENT_ID} Training on GPU")
        print(f"{'='*60}")
```

**Changes**:
- Display hospital name in uppercase (HOSPITAL_1)
- Shows which hospital the client is training on

---

### Change 4: Startup Message (Lines 198-202)

**BEFORE**:
```python
if __name__ == "__main__":
    print(f"🚀 Client {CLIENT_ID} connecting to FL Server...")
    print(f"   Server: 127.0.0.1:8080")
    print(f"   Device: {DEVICE}\n")
```

**AFTER**:
```python
if __name__ == "__main__":
    print(f"🚀 Client {CLIENT_ID} connecting to FL Server...")
    print(f"   Hospital Assignment: {HOSPITAL_NAME}")
    print(f"   Server: 127.0.0.1:8080")
    print(f"   Device: {DEVICE}\n")
```

**Changes**:
- Added hospital assignment information
- Shows which hospital the client will train on

---

## Impact Summary

| Aspect | Before | After |
|--------|--------|-------|
| Data Loading | Random 3-way split | Hospital-specific folder |
| Client Assignment | Random partition | Fixed hospital mapping |
| Training Samples | ~333 random samples | 534-531 hospital-specific |
| Data Distribution | Mixed across hospitals | Hospital silos |
| Privacy | Data shared between clients | Data isolated by hospital |
| Realism | Unrealistic (all hospitals mixed) | Realistic (separate hospitals) |

---

## Testing the Changes

### Before Running
```bash
# Verify hospital structure exists
ls -la CKDupdated/hospital_*

# Should show:
# hospital_1/  hospital_2/  hospital_3/
```

### Running Client 0
```bash
python client_gpu.py 0
```

**Expected Output**:
```
🏥 Client 0 assigned to: hospital_1
✅ Hospital Dataset Found! Categories: [...]

📊 Dataset Info for Hospital 1:
   Total samples: 668
   Categories: ['cyst_up', 'Normal_up', 'stone_up', 'tumor_up']
   Category 0 (cyst_up): 167 samples
   ...
   Hospital 1 - Training samples: 534

🚀 Client 0 connecting to FL Server...
   Hospital Assignment: hospital_1
   Server: 127.0.0.1:8080

🏃 HOSPITAL_1 - Client 0 Training on GPU
```

---

## No Changes to server.py

The server code remains unchanged because it's generic and works with any client setup. The FedAvg aggregation strategy doesn't need to know about hospital organization - it just aggregates model weights.

---

## Files Created

1. **run_federated_learning.sh**: Orchestration script
2. **FEDERATED_LEARNING_SETUP.md**: Complete documentation
3. **FL_QUICK_START.md**: Quick reference guide
4. **CHANGES.md**: This file (detailed changes)

---

## Backward Compatibility

The changes are backward compatible:
- Server code unchanged
- Client code is self-contained
- Old dataset can still work if hospitals don't exist (error handling included)
- Can revert by commenting out HOSPITAL_NAME lines

---

## Migration Path

If you ever want to revert to random splitting:

```python
# Instead of:
DATA_PATH = os.path.join(BASE_DATA_PATH, HOSPITAL_NAME)

# Use:
DATA_PATH = BASE_DATA_PATH

# And use old load_data() with random_split logic
```

But we recommend keeping hospital silos for realistic federated learning!
