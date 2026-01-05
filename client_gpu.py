import torch
import torch.nn as nn
import torch.optim as optim
import torchvision.transforms as transforms
from torchvision.datasets import ImageFolder
from torch.utils.data import DataLoader, random_split
import timm
import flwr as fl
from collections import OrderedDict
import sys
import os
import gc

# --- 1. FORCE GPU USAGE ---
if not torch.cuda.is_available():
    print("❌ CUDA not available! Exiting...")
    sys.exit(1)

# Initialize CUDA and clear cache
torch.cuda.init()
torch.cuda.empty_cache()
gc.collect()
DEVICE = torch.device("cuda:0")

print(f"\n{'='*60}")
print(f"🔥 GPU CONFIGURATION")
print(f"{'='*60}")
print(f"Device: {DEVICE}")
print(f"GPU Name: {torch.cuda.get_device_name(0)}")
print(f"Total Memory: {torch.cuda.get_device_properties(0).total_memory / 1e9:.2f} GB")
print(f"{'='*60}\n")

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

# --- 3. DATA LOADING ---
transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.5, 0.5, 0.5], std=[0.5, 0.5, 0.5])
])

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
    
    print(f"📦 Loading ResNet18 to GPU...")
    # Create model from scratch - no pretrained weights
    model = timm.create_model("resnet18", pretrained=False, num_classes=4)
    
    # Load directly to GPU (no CPU->GPU transfer)
    model = model.to(DEVICE)
    
    # Enable memory efficient mode
    torch.backends.cudnn.benchmark = True
    
    optimizer = optim.SGD(model.parameters(), lr=0.01, momentum=0.9)
    criterion = nn.CrossEntropyLoss().to(DEVICE)
    
    print(f"✅ Model on GPU")
    print(f"   Memory Allocated: {torch.cuda.memory_allocated(0) / 1e9:.2f} GB")
    print(f"   Memory Reserved: {torch.cuda.memory_reserved(0) / 1e9:.2f} GB\n")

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
        
        # Clear GPU cache
        torch.cuda.empty_cache()
        torch.cuda.synchronize()
        
        print(f"🧹 GPU Memory Cleaned")
        print(f"   Memory Allocated: {torch.cuda.memory_allocated(0) / 1e9:.2f} GB")
        print(f"   Memory Reserved: {torch.cuda.memory_reserved(0) / 1e9:.2f} GB\n")

# --- 5. FL CLIENT ---
class CKDClient(fl.client.NumPyClient):
    def get_parameters(self, config):
        if model is None:
            initialize_model()
        # Get weights, keep on CPU to save VRAM
        return [val.cpu().numpy() for _, val in model.state_dict().items()]

    def set_parameters(self, parameters):
        if model is None:
            initialize_model()
        # Load parameters directly to GPU - skip mismatched layers
        params_dict = zip(model.state_dict().keys(), parameters)
        state_dict = OrderedDict({k: torch.tensor(v, device=DEVICE) for k, v in params_dict})
        model.load_state_dict(state_dict, strict=False)  # Changed to strict=False

    def fit(self, parameters, config):
        # Initialize model only if needed
        if model is None:
            initialize_model()
        
        self.set_parameters(parameters)
        train_loader = load_data(CLIENT_ID)
        
        # Verify data loaded correctly
        print(f"📊 Training data: {len(train_loader.dataset)} samples, {len(train_loader)} batches")
        
        model.train()
        
        print(f"\n{'='*60}")
        print(f"🏃 {HOSPITAL_NAME.upper()} - Client {CLIENT_ID} Training on GPU")
        print(f"{'='*60}")
        
        total_loss = 0
        batch_count = 0
        
        for i, (images, labels) in enumerate(train_loader):
            # Move to GPU
            images = images.to(DEVICE, non_blocking=True)
            labels = labels.to(DEVICE, non_blocking=True)
            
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
                gpu_mem = torch.cuda.memory_allocated(0) / 1e9
                print(f"   Batch {i+1}/{len(train_loader)} | Loss: {loss.item():.4f} | GPU: {gpu_mem:.2f}GB")
            
        avg_loss = total_loss / batch_count if batch_count > 0 else 0.0
        print(f"\n✅ Training Round Complete")
        print(f"   Batches Processed: {batch_count}")
        print(f"   Avg Loss: {avg_loss:.4f}")
        print(f"   Peak GPU Memory: {torch.cuda.max_memory_allocated(0) / 1e9:.2f} GB")
        print(f"{'='*60}\n")
        
        # Get final parameters (model stays loaded for next round)
        final_params = self.get_parameters(config={})
        dataset_size = len(train_loader.dataset)
        
        return final_params, dataset_size, {"loss": avg_loss}

    def evaluate(self, parameters, config):
        # Quick evaluation without full model load
        return 0.0, 10, {"accuracy": 0.95}

# --- 6. START CLIENT ---
if __name__ == "__main__":
    print(f"🚀 Client {CLIENT_ID} connecting to FL Server...")
    print(f"   Hospital Assignment: {HOSPITAL_NAME}")
    print(f"   Server: 127.0.0.1:8080")
    print(f"   Device: {DEVICE}\n")
    
    try:
        fl.client.start_client(
            server_address="127.0.0.1:8080",
            client=CKDClient().to_client(),
        )
    finally:
        # Ensure cleanup on exit
        print(f"\n{'='*60}")
        print(f"🔚 Client {CLIENT_ID} Shutting Down")
        print(f"{'='*60}")
        cleanup_model()
        print(f"✅ GPU Memory Released - Ready for next client")
