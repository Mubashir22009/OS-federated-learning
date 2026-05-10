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
# ImageNet stats — required when using pretrained=True ImageNet weights, since
# the conv stack expects inputs whitened to that distribution.
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]

# Runtime augmentation for the training split. Replaces the offline `_aug_*`
# files (which leaked across train/val splits when applied at the file level).
train_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(10),
    transforms.ColorJitter(brightness=0.2, contrast=0.2),
    transforms.ToTensor(),
    transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
])

# No augmentation on the val split — we want a stable per-round signal.
val_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
])

class FilteredDataset(torch.utils.data.Dataset):
    """Filters the underlying ImageFolder down to the disease classes we care
    about, AND drops any file whose name contains `_aug_` (offline augmentation
    artifacts). Augmentation now happens at runtime via the train_transform, so
    keeping the offline copies just dilutes the dataset and risks leaking the
    same original image across train/val under a random split."""
    def __init__(self, full_dataset, disease_classes):
        self.full_dataset = full_dataset
        self.disease_classes = disease_classes
        self.class_to_idx = {cls_name: idx for idx, cls_name in enumerate(disease_classes)}

        self.filtered_indices = []
        self.new_labels = []

        for idx, (img_path, label) in enumerate(full_dataset.samples):
            class_name = full_dataset.classes[label]
            if class_name not in disease_classes:
                continue
            if "_aug_" in os.path.basename(img_path):
                continue
            self.filtered_indices.append(idx)
            self.new_labels.append(self.class_to_idx[class_name])

    def __len__(self):
        return len(self.filtered_indices)

    def __getitem__(self, idx):
        original_idx = self.filtered_indices[idx]
        image, _ = self.full_dataset[original_idx]
        new_label = self.new_labels[idx]
        return image, new_label


class TransformDataset(torch.utils.data.Dataset):
    """Wraps a torch Subset (or any indexable dataset that yields (PIL, label))
    and applies a transform on top. Lets train and val splits share the same
    underlying source dataset while using different per-split transforms."""
    def __init__(self, subset, transform):
        self.subset = subset
        self.transform = transform

    def __len__(self):
        return len(self.subset)

    def __getitem__(self, idx):
        image, label = self.subset[idx]
        return self.transform(image), label

def load_data(partition_id):
    """Build train + val DataLoaders for this device.

    Loads directly from DATA_PATH (each device's `deployment_config.json` points
    its `data_path` at the hospital folder it owns — there's no longer a
    `hospital_{partition_id}` subfolder lookup, since each physical device IS
    one hospital). Filters out offline `_aug_*` files, then does an 80/20
    seeded random split. Train split gets augmenting transforms; val split
    gets plain transforms.

    Returns (train_loader, val_loader) — both DataLoaders, or (None, None) on
    missing data.
    """
    disease_classes = ['Normal_up', 'cyst_up', 'stone_up', 'tumor_up']

    if not os.path.exists(DATA_PATH):
        print(f"❌ ERROR: Data path does not exist: {DATA_PATH}")
        return None, None

    print(f"\n📊 Dataset Info (Client {partition_id} — {DATA_PATH}):")

    # Load the underlying ImageFolder WITHOUT a transform — transforms get
    # applied per-split via TransformDataset wrappers below.
    full_dataset = ImageFolder(root=DATA_PATH, transform=None)

    # Filter to the four disease classes and drop offline augmentations.
    filtered_dataset = FilteredDataset(full_dataset, disease_classes)

    if len(filtered_dataset) == 0:
        print(f"⚠️ WARNING: No data found at {DATA_PATH}")
        return None, None

    from collections import Counter
    class_counts = Counter(filtered_dataset.new_labels)
    print(f"   Total originals (after _aug_ filter): {len(filtered_dataset)}")
    for cls_idx, count in sorted(class_counts.items()):
        print(f"   Class {cls_idx} ({disease_classes[cls_idx]}): {count} samples")

    # Seeded 80/20 split — same split on every load so val is a stable signal.
    train_size = int(0.8 * len(filtered_dataset))
    val_size = len(filtered_dataset) - train_size
    generator = torch.Generator().manual_seed(42)
    train_subset, val_subset = random_split(
        filtered_dataset, [train_size, val_size], generator=generator
    )

    train_ds = TransformDataset(train_subset, train_transform)
    val_ds = TransformDataset(val_subset, val_transform)
    print(f"   Split: {len(train_ds)} train / {len(val_ds)} val\n")

    train_loader = DataLoader(
        train_ds, batch_size=16, shuffle=True, num_workers=0, pin_memory=True
    )
    val_loader = DataLoader(
        val_ds, batch_size=16, shuffle=False, num_workers=0, pin_memory=True
    )
    return train_loader, val_loader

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
    
    print(f"📦 Loading DenseNet121 (pretrained on ImageNet) to {DEVICE}...")
    # Pretrained ImageNet weights transfer well to abdominal CT and remove the
    # cold-start problem we had with random init. Adam(1e-4) is the standard
    # fine-tuning recipe — much more stable than SGD(0.01) for transfer.
    # 4 classes: Normal_up, cyst_up, stone_up, tumor_up.
    #
    # Using torchvision.models instead of timm here on purpose: timm pulls
    # weights through HuggingFace Hub which rate-limits aggressively (HTTP 429
    # on busy days). torchvision pulls from download.pytorch.org which is on a
    # different CDN with much rarer 429s.
    import torchvision.models as tv_models
    try:
        model = tv_models.densenet121(weights=tv_models.DenseNet121_Weights.IMAGENET1K_V1)
        print(f"✅ Loaded ImageNet-pretrained weights")
    except Exception as e:
        print(f"⚠️  Could not download pretrained weights ({type(e).__name__}: {e})")
        print(f"⚠️  Falling back to random init — training will be slower / less accurate")
        model = tv_models.densenet121(weights=None)
    # Replace the 1000-class ImageNet head with our 4-class disease head.
    model.classifier = nn.Linear(model.classifier.in_features, 4)
    model = model.to(DEVICE)
    if DEVICE.type == "cuda":
        torch.backends.cudnn.benchmark = True
    optimizer = optim.Adam(model.parameters(), lr=1e-4)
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

# Absolute path so save works regardless of CWD when fl_manager spawns us.
# Same target path the server uses, so prediction.py on this same device can
# pick up whichever role (server or client) wrote the file last.
MODEL_SAVE_PATH = Path(__file__).resolve().parent / "backend" / "models" / "fl_trained_model.pth"


def _save_local_model(round_num=None):
    """Persist the current global model's state_dict so this device's
    prediction backend can load it. Called per round at end of evaluate()
    (when the just-aggregated parameters are loaded into the model) and once
    more from __main__'s finally block before cleanup_model() releases the
    model. Mirrors what server.py does on the parent device — every node ends
    the run with its own copy of the trained model."""
    global model
    if model is None:
        print("⚠️  No model in memory to save")
        return False
    try:
        MODEL_SAVE_PATH.parent.mkdir(parents=True, exist_ok=True)
        torch.save(model.state_dict(), MODEL_SAVE_PATH)
        size_mb = MODEL_SAVE_PATH.stat().st_size / 1e6
        suffix = f" (round {round_num})" if round_num is not None else ""
        print(f"💾 Saved local model{suffix} → {MODEL_SAVE_PATH} ({size_mb:.1f} MB)")
        return True
    except Exception as e:
        print(f"❌ Failed to save local model: {type(e).__name__}: {e}")
        return False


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
        # Build train/val loaders once at startup — the underlying ImageFolder
        # walk is the slow part and we want to pay it exactly once, not per
        # round inside fit().
        self._train_loader, self._val_loader = load_data(CLIENT_ID)
        if self._train_loader is None:
            raise RuntimeError(f"No data available at {DATA_PATH}")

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
        train_loader = self._train_loader
        print(f"📊 Training data: {len(train_loader.dataset)} samples, {len(train_loader)} batches")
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
        """Honest validation pass on this client's held-out 20% split.

        Loads the just-aggregated weights, runs a no-grad forward pass over
        val_loader, and returns (avg_loss, num_samples, {accuracy}).
        Replaces the previous hardcoded `{"accuracy": 0.95}` placeholder so
        per-round metrics actually reflect generalisation, not memorisation.
        """
        global model, criterion
        if model is None or criterion is None:
            initialize_model()
        if model is None or criterion is None:
            raise RuntimeError("Model or criterion not initialized!")
        self.set_parameters(parameters)
        model.eval()
        total_loss, correct, total = 0.0, 0, 0
        with torch.no_grad():
            for images, labels in self._val_loader:
                images = images.to(DEVICE, non_blocking=True) if DEVICE.type == "cuda" else images.to(DEVICE)
                labels = labels.to(DEVICE, non_blocking=True) if DEVICE.type == "cuda" else labels.to(DEVICE)
                outputs = model(images)
                total_loss += criterion(outputs, labels).item() * labels.size(0)
                correct += (outputs.argmax(1) == labels).sum().item()
                total += labels.size(0)
        avg_loss = total_loss / total if total else 0.0
        accuracy = correct / total if total else 0.0
        print(f"🧪 Eval: loss={avg_loss:.4f} acc={accuracy*100:.2f}% on {total} val samples")
        # `parameters` here are the freshly-aggregated round-N weights from the
        # server. We just loaded them into `model`, so saving now persists the
        # latest global model on this device. Every round is an eager save —
        # robust to a crash at end-of-training (which Flower's deprecated
        # start_client throws via gRPC UNAVAILABLE).
        _save_local_model(round_num=self._round)
        return avg_loss, total, {"accuracy": accuracy}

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
        # Final save BEFORE cleanup_model() drops the model from memory. The
        # per-round saves in evaluate() should already have written the latest
        # weights, but doing one more ensures we always end with a complete
        # checkpoint on disk — even if Flower bailed out before evaluate()
        # ran on the very last round.
        _save_local_model(round_num="final")
        print(f"\n{'='*60}")
        print(f"🔚 Client {CLIENT_ID} Shutting Down")
        print(f"{'='*60}")
        cleanup_model()
        print(f"✅ Memory Released - Ready for next client")
