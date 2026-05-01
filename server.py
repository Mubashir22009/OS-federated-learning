import flwr as fl
from flwr.server import ServerConfig
import torch
import timm
import os
import json
from typing import List, Tuple, Dict, Optional
from flwr.common import Metrics
from pathlib import Path

# Track loss history across rounds
loss_history = []
SESSION_ID = os.getenv("FL_SESSION_ID", "default")

def fit_metrics_aggregation_fn(metrics: List[Tuple[int, Metrics]]) -> Metrics:
    """Aggregate fit metrics from all clients"""
    losses = [m["loss"] for _, m in metrics]
    num_samples = [n for n, _ in metrics]
    
    # Calculate weighted average loss
    total_samples = sum(num_samples)
    weighted_loss = sum(loss * n for loss, n in zip(losses, num_samples)) / total_samples
    
    # Store for display later
    loss_history.append({
        'round': len(loss_history) + 1,
        'clients': len(metrics),
        'avg_loss': weighted_loss,
        'client_losses': losses
    })
    
    print(f"\n📊 Round {len(loss_history)} Summary:")
    print(f"   Clients participated: {len(metrics)}")
    print(f"   Average loss: {weighted_loss:.4f}")
    for i, loss in enumerate(losses):
        print(f"   Client {i}: {loss:.4f}")
    
    # Save metrics to file for backend to read
    _save_round_metrics(len(loss_history), weighted_loss)
    
    return {"avg_loss": weighted_loss}

def _save_round_metrics(round_num: int, avg_loss: float):
    """Save metrics to file so backend can read them"""
    try:
        metrics_file = Path("/tmp") / f"fl_metrics_{SESSION_ID}.json"
        
        # Load existing metrics or create new
        if metrics_file.exists():
            with open(metrics_file, 'r') as f:
                all_metrics = json.load(f)
        else:
            all_metrics = []
        
        # Add new round metrics
        all_metrics.append({
            "round": round_num,
            "loss": avg_loss,
            "timestamp": str(fl.common.get_system_timestamp())
        })
        
        # Save back
        with open(metrics_file, 'w') as f:
            json.dump(all_metrics, f, indent=2)
    except Exception as e:
        print(f"⚠️ Error saving metrics: {e}")

# Define the strategy
strategy = fl.server.strategy.FedAvg(
    min_fit_clients=1,  # Start training with just 1 client
    min_available_clients=1,  # Wait for just 1 client
    min_evaluate_clients=1,  # Evaluate with just 1 client
    fit_metrics_aggregation_fn=fit_metrics_aggregation_fn,
)

# Start the server on your local machine
if __name__ == "__main__":
    # Read server address from environment variable (for distributed mode)
    # Default to 127.0.0.1:8080 for local mode
    server_address = os.getenv("FL_SERVER_ADDRESS", "127.0.0.1:8080")

    print(f"🚀 FL Server starting on {server_address}")

    # Run federated learning
    history = fl.server.start_server(
        server_address=server_address,
        config=ServerConfig(num_rounds=5),  # 5 rounds to see improvement
        strategy=strategy,
    )
    
    print("\n" + "="*60)
    print("✅ Federated Learning Training Complete!")
    print("="*60)
    
    # Display loss improvement table
    if loss_history:
        print("\n📊 TRAINING SUMMARY - Loss Across All Rounds")
        print("="*60)
        print(f"{'Round':<8} {'Avg Loss':<12} {'Improvement':<15} {'Clients':<8}")
        print("-"*60)
        
        for i, record in enumerate(loss_history):
            if i == 0:
                improvement = "-"
            else:
                diff = loss_history[i-1]['avg_loss'] - record['avg_loss']
                pct = (diff / loss_history[i-1]['avg_loss']) * 100
                improvement = f"↓ {diff:.4f} ({pct:+.1f}%)"
            
            print(f"{record['round']:<8} {record['avg_loss']:<12.4f} {improvement:<15} {record['clients']:<8}")
        
        # Summary stats
        if len(loss_history) > 1:
            total_improvement = loss_history[0]['avg_loss'] - loss_history[-1]['avg_loss']
            total_pct = (total_improvement / loss_history[0]['avg_loss']) * 100
            print("-"*60)
            print(f"Total Improvement: {total_improvement:.4f} ({total_pct:.1f}% reduction)")
            print(f"Initial Loss: {loss_history[0]['avg_loss']:.4f}")
            print(f"Final Loss:   {loss_history[-1]['avg_loss']:.4f}")
        print("="*60)
    
    # Create model and save for backend integrations
    print("\n💾 Saving trained model for backend integration...")
    
    # Create the same model architecture (ResNet18)
    # 4 classes: Normal_up, cyst_up, stone_up, tumor_up
    model = timm.create_model("resnet18", pretrained=False, num_classes=4)
    
    # Get final aggregated parameters from strategy
    if hasattr(strategy, '_current_parameters') and strategy._current_parameters:
        parameters = strategy._current_parameters
        params_dict = zip(model.state_dict().keys(), parameters)
        state_dict = {k: torch.tensor(v) for k, v in params_dict}
        model.load_state_dict(state_dict, strict=True)
    
    # Create models directory if it doesn't exist
    os.makedirs("backend/models", exist_ok=True)
    
    # Save the model
    model_path = "backend/models/fl_trained_model.pth"
    torch.save(model.state_dict(), model_path)
    
    print(f"✅ Model saved to: {model_path}")
    print(f"📦 Model ready for FastAPI integration!")
    print("\n🔗 Next: Restart backend server to use trained model")
    print("="*60)



