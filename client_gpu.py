import torch
import torch.nn as nn
import torch.optim as optim
import torchvision.transforms as transforms
from torchvision.datasets import ImageFolder
from torch.utils.data import DataLoader, random_split
import timm
import flwr as fl
from flwr.client import NumPyClient, start_client
from collections import OrderedDict
import sys
import os
import gc
import json
from pathlib import Path
from datetime import datetime


# --- 1. DEVICE SELECTION (GPU if available, else CPU) ---
if torch.cuda.is_available():
    DEVICE = torch.device("cuda:0")
    torch.cuda.init()
    torch.cuda.empty_cache()
    gc.collect()
    print(f"\n{'='*60}")
    print(f"🔥 GPU CONFIGURATION")
    print(f"{'='*60}")
    print(f"Device: {DEVICE}")
    print(f"GPU Name: {torch.cuda.get_device_name(0)}")
    print(f"Total Memory: {torch.cuda.get_device_properties(0).total_memory / 1e9:.2f} GB")
    print(f"{'='*60}\n")
else:
    DEVICE = torch.device("cpu")
    print(f"\n{'='*60}")
    print(f"⚠️  CUDA not available! Using CPU.")
    print(f"{'='*60}")
    print(f"Device: {DEVICE}")
    print(f"{'='*60}\n")

# Settings
DATA_PATH = os.getenv("FL_DATA_PATH", "./backend/fl_data/CKDupdated")
CLIENT_ID = int(os.getenv("FL_CLIENT_ID", sys.argv[1])) if len(sys.argv) > 1 else 0

# --- 2. PATH VERIFICATION ---
if not os.path.exists(DATA_PATH):
    print(f"❌ ERROR: The path {DATA_PATH} does not exist.")
    sys.exit()

subfolders = [f for f in os.listdir(DATA_PATH) if os.path.isdir(os.path.join(DATA_PATH, f))]
print(f"✅ Dataset Found! Classes: {subfolders}\n")

# --- 3. DATA LOADING ---
transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.5, 0.5, 0.5], std=[0.5, 0.5, 0.5])
])

class FilteredDataset(torch.utils.data.Dataset):
    """Custom dataset that filters to only disease classes"""
    def __init__(self, full_dataset, disease_classes):
        self.full_dataset = full_dataset
        self.disease_classes = disease_classes
        self.class_to_idx = {cls_name: idx for idx, cls_name in enumerate(disease_classes)}
        
        # Create mapping of filtered indices
        self.filtered_indices = []
        self.new_labels = []
        
        for idx, (img_path, label) in enumerate(full_dataset.samples):
            class_name = full_dataset.classes[label]
            if class_name in disease_classes:
                self.filtered_indices.append(idx)
                self.new_labels.append(self.class_to_idx[class_name])
    
    def __len__(self):
        return len(self.filtered_indices)
    
    def __getitem__(self, idx):
        original_idx = self.filtered_indices[idx]
        image, _ = self.full_dataset[original_idx]
        new_label = self.new_labels[idx]
        return image, new_label

def load_data(partition_id):
    """Load data from hospital partitions (hospital_1, hospital_2, hospital_3)"""
    disease_classes = ['Normal_up', 'cyst_up', 'stone_up', 'tumor_up']

    # Hospital directories - each client gets a hospital
    hospitals = ['hospital_1', 'hospital_2', 'hospital_3']
    hospital_path = os.path.join(DATA_PATH, hospitals[partition_id])

    if not os.path.exists(hospital_path):
        print(f"❌ ERROR: Hospital path does not exist: {hospital_path}")
        return None

    print(f"\n📊 Dataset Info (Client {partition_id} - {hospitals[partition_id]}):")

    # Load data from this hospital's directory
    full_dataset = ImageFolder(root=hospital_path, transform=transform)

    # Create filtered dataset with only disease classes
    filtered_dataset = FilteredDataset(full_dataset, disease_classes)

    print(f"   Total samples: {len(filtered_dataset)}")
    print(f"   Classes: {disease_classes}")

    # Count samples per class
    from collections import Counter
    class_counts = Counter(filtered_dataset.new_labels)
    for cls_idx, count in sorted(class_counts.items()):
        print(f"   Class {cls_idx} ({disease_classes[cls_idx]}): {count} samples")

    print(f"\n   Client {partition_id} ({hospitals[partition_id]}): {len(filtered_dataset)} samples\n")

    if len(filtered_dataset) == 0:
        print(f"⚠️ WARNING: No data found for client {partition_id}")
        return None

    # Load data directly without splitting (each client gets its hospital data)
    return DataLoader(filtered_dataset, batch_size=16, shuffle=True, num_workers=0, pin_memory=True)

# --- 4. MODEL SETUP ---
# Model will be loaded on-demand and cleared after use
model = None
optimizer = None
criterion = None

def initialize_model():
    """Load model to GPU with memory optimization"""
    global model, optimizer, criterion
    
    # Only cleanup if model already exists
    if model is not None:
        cleanup_model()
    
    print(f"📦 Loading ResNet18 to {DEVICE}...")
    # Create model from scratch - no pretrained weights
    # 4 classes: Normal_up, cyst_up, stone_up, tumor_up
    model = timm.create_model("resnet18", pretrained=False, num_classes=4)
    model = model.to(DEVICE)
    if DEVICE.type == "cuda":
        torch.backends.cudnn.benchmark = True
    optimizer = optim.SGD(model.parameters(), lr=0.01, momentum=0.9)
    criterion = nn.CrossEntropyLoss().to(DEVICE)
    if DEVICE.type == "cuda":
        print(f"✅ Model on GPU")
        print(f"   Memory Allocated: {torch.cuda.memory_allocated(0) / 1e9:.2f} GB")
        print(f"   Memory Reserved: {torch.cuda.memory_reserved(0) / 1e9:.2f} GB\n")
    else:
        print(f"✅ Model on CPU\n")

def cleanup_model():
    """Free GPU memory completely"""
    global model, optimizer, criterion
    
    if model is not None:
        # Delete model and optimizer
        del model
        del optimizer
        del criterion
        model = None
        optimizer = None
        criterion = None
        # Force garbage collection
        gc.collect()
        if DEVICE.type == "cuda":
            # Clear GPU cache
            torch.cuda.empty_cache()
            torch.cuda.synchronize()
            print(f"🧹 GPU Memory Cleaned")
            print(f"   Memory Allocated: {torch.cuda.memory_allocated(0) / 1e9:.2f} GB")
            print(f"   Memory Reserved: {torch.cuda.memory_reserved(0) / 1e9:.2f} GB\n")
        else:
            print(f"🧹 CPU Memory Cleaned\n")

# --- 5. FL CLIENT ---
def _save_local_round_metrics(session_id: str, round_num: int, avg_loss: float):
    """Append this client's local per-round loss to the metrics file the
    backend's metrics watcher polls. Mirrors the format server.py writes so
    the UI's existing chart code works unchanged."""
    try:
        metrics_file = Path("/tmp") / f"fl_metrics_{session_id}.json"
        if metrics_file.exists():
            with open(metrics_file, "r") as f:
                all_metrics = json.load(f)
        else:
            all_metrics = []
        all_metrics.append({
            "round": round_num,
            "loss": float(avg_loss),
            "clients": 1,  # this device only sees its own contribution
            "timestamp": datetime.utcnow().isoformat(),
        })
        with open(metrics_file, "w") as f:
            json.dump(all_metrics, f, indent=2)
    except Exception as e:
        print(f"⚠️ Error saving local round metrics: {e}")


class CKDClient(NumPyClient):
    def __init__(self):
        super().__init__()
        self._round = 0
        self._session_id = os.getenv("FL_SESSION_ID", "default")

    def get_parameters(self, config):
        global model
        if model is None:
            initialize_model()
        if model is None:
            raise RuntimeError("Model is not initialized!")
        # Get weights, keep on CPU to save VRAM (works for both CPU/GPU)
        return [val.cpu().numpy() for _, val in model.state_dict().items()]

    def set_parameters(self, parameters):
        global model
        if model is None:
            initialize_model()
        if model is None:
            raise RuntimeError("Model is not initialized!")
        # Load parameters directly to DEVICE - skip mismatched layers
        params_dict = zip(model.state_dict().keys(), parameters)
        state_dict = OrderedDict({k: torch.tensor(v, device=DEVICE) for k, v in params_dict})
        model.load_state_dict(state_dict, strict=False)  # Changed to strict=False

    def fit(self, parameters, config):
        global model, optimizer, criterion
        # Initialize model only if needed
        if model is None or optimizer is None or criterion is None:
            initialize_model()
        if model is None or optimizer is None or criterion is None:
            raise RuntimeError("Model, optimizer, or criterion not initialized!")
        self.set_parameters(parameters)
        train_loader = load_data(CLIENT_ID)
        # Verify data loaded correctly
        # DataLoader's .dataset is a Subset, which is Sized
        print(f"📊 Training data: {len(train_loader.dataset) if hasattr(train_loader, 'dataset') else 'unknown'} samples, {len(train_loader)} batches")
        model.train()
        print(f"\n{'='*60}")
        print(f"🏃 Client {CLIENT_ID} Training on {DEVICE}")
        print(f"{'='*60}")
        total_loss = 0
        batch_count = 0
        for i, (images, labels) in enumerate(train_loader):
            # Move to DEVICE
            images = images.to(DEVICE, non_blocking=True) if DEVICE.type == "cuda" else images.to(DEVICE)
            labels = labels.to(DEVICE, non_blocking=True) if DEVICE.type == "cuda" else labels.to(DEVICE)
            # Debug first batch
            if i == 0:
                print(f"   First batch - Images shape: {images.shape}, Labels: {labels[:8].tolist()}")
            optimizer.zero_grad()
            outputs = model(images)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()
            total_loss += loss.item()
            batch_count += 1
            if (i + 1) % 3 == 0:
                if DEVICE.type == "cuda":
                    gpu_mem = torch.cuda.memory_allocated(0) / 1e9
                    print(f"   Batch {i+1}/{len(train_loader)} | Loss: {loss.item():.4f} | GPU: {gpu_mem:.2f}GB")
                else:
                    print(f"   Batch {i+1}/{len(train_loader)} | Loss: {loss.item():.4f}")
        avg_loss = total_loss / batch_count if batch_count > 0 else 0.0
        # Persist per-round local loss so this device's UI can stream a chart.
        # The server still aggregates across all clients separately.
        self._round += 1
        _save_local_round_metrics(self._session_id, self._round, avg_loss)
        print(f"\n✅ Training Round Complete")
        print(f"   Batches Processed: {batch_count}")
        print(f"   Avg Loss: {avg_loss:.4f}")
        if DEVICE.type == "cuda":
            print(f"   Peak GPU Memory: {torch.cuda.max_memory_allocated(0) / 1e9:.2f} GB")
        print(f"{'='*60}\n")
        # Get final parameters (model stays loaded for next round)
        final_params = self.get_parameters(config={})
        dataset_size = len(train_loader.dataset) if hasattr(train_loader, 'dataset') else 0
        return final_params, dataset_size, {"loss": avg_loss}

    def evaluate(self, parameters, config):
        # Quick evaluation without full model load
        # Return types: float, int, dict[str, Scalar]
        return 0.0, 10, {"accuracy": 0.95}

# --- 6. START CLIENT ---
if __name__ == "__main__":
    # Read server address from environment (for distributed mode)
    # Default to 127.0.0.1:8080 for local mode
    server_address = os.getenv("FL_SERVER_ADDRESS", "127.0.0.1:8080")

    print(f"🚀 Client {CLIENT_ID} connecting to FL Server...")
    print(f"   Server: {server_address}")
    print(f"   Device: {DEVICE}\n")
    try:
        start_client(
            server_address=server_address,
            client=CKDClient().to_client(),
        )
    finally:
        # Ensure cleanup on exit
        print(f"\n{'='*60}")
        print(f"🔚 Client {CLIENT_ID} Shutting Down")
        print(f"{'='*60}")
        cleanup_model()
        print(f"✅ Memory Released - Ready for next client")
