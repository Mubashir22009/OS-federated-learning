import flwr as fl
from flwr.server import ServerConfig
import torch
import torch.nn as nn
import timm
import os
import json
import time
import traceback
from collections import OrderedDict
from typing import List, Tuple, Dict, Optional
from flwr.common import Metrics, parameters_to_ndarrays
from pathlib import Path
import torchvision.models as tv_models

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

    # Save metrics to file for backend to read (live progress)
    _save_round_metrics(len(loss_history), weighted_loss, len(metrics))

    return {"avg_loss": weighted_loss}

def _save_round_metrics(round_num: int, avg_loss: float, clients_count: int):
    """Save metrics to file so backend can read them"""
    try:
        from datetime import datetime
        metrics_file = Path("/tmp") / f"fl_metrics_{SESSION_ID}.json"

        if metrics_file.exists():
            with open(metrics_file, 'r') as f:
                all_metrics = json.load(f)
        else:
            all_metrics = []

        all_metrics.append({
            "round": round_num,
            "loss": avg_loss,
            "clients": clients_count,
            "timestamp": datetime.utcnow().isoformat(),
        })

        with open(metrics_file, 'w') as f:
            json.dump(all_metrics, f, indent=2)
    except Exception as e:
        print(f"⚠️ Error saving metrics: {e}")

# Read training shape from environment (set by fl_manager.py)
NUM_ROUNDS = int(os.getenv("FL_NUM_ROUNDS", "5"))
# NUM_CLIENTS is kept around purely for display/logging — the strategy below
# stays at 1 so Flower starts each round as soon as any client is available.
# Gating min_*_clients on NUM_CLIENTS deadlocks training when the expected
# count is higher than the number actually connected (verified in practice).
NUM_CLIENTS = int(os.getenv("FL_NUM_CLIENTS", "1"))

# Absolute path so the save works regardless of CWD when fl_manager spawns us.
MODEL_SAVE_PATH = Path(__file__).resolve().parent / "backend" / "models" / "fl_trained_model.pth"


def _build_save_model() -> nn.Module:
    """Construct the same DenseNet121 architecture the clients train with.
    Used only as a vehicle for loading aggregated weights and serialising them
    to disk in standard torch state_dict format."""
    m = tv_models.densenet121(weights=None)
    m.classifier = nn.Linear(m.classifier.in_features, 4)
    return m


def _save_aggregated_parameters(parameters, round_num: int) -> bool:
    """Convert flwr Parameters → ndarrays → torch state_dict → save to disk.

    Robust to errors: catches mismatches and prints a clear diagnostic instead
    of letting them silently bubble up as "no model file appeared".
    Returns True on success.
    """
    try:
        ndarrays = parameters_to_ndarrays(parameters)
        m = _build_save_model()
        keys = list(m.state_dict().keys())
        if len(keys) != len(ndarrays):
            print(
                f"❌ Round {round_num}: parameter count mismatch — model has "
                f"{len(keys)} keys but received {len(ndarrays)} arrays. "
                f"Likely architecture skew between server.py and client_gpu.py."
            )
            return False
        state_dict = OrderedDict({k: torch.tensor(v) for k, v in zip(keys, ndarrays)})
        m.load_state_dict(state_dict, strict=True)
        MODEL_SAVE_PATH.parent.mkdir(parents=True, exist_ok=True)
        torch.save(m.state_dict(), MODEL_SAVE_PATH)
        size_mb = MODEL_SAVE_PATH.stat().st_size / 1e6
        print(f"💾 Round {round_num}: saved aggregated model → {MODEL_SAVE_PATH} ({size_mb:.1f} MB)")
        return True
    except Exception as e:
        print(f"❌ Round {round_num}: failed to save aggregated model — {type(e).__name__}: {e}")
        traceback.print_exc()
        return False


class FedAvgWithSave(fl.server.strategy.FedAvg):
    """FedAvg that captures and persists the aggregated weights every round.

    The previous code relied on `strategy._current_parameters`, a private attr
    that modern Flower's FedAvg doesn't expose — so the save block silently
    no-op'd and `fl_trained_model.pth` was never written (or was written as
    random init). This subclass tees off `aggregate_fit`'s return value and
    writes the model to disk per round, so even an interrupted run leaves a
    usable checkpoint.
    """

    latest_parameters = None

    def aggregate_fit(self, server_round, results, failures):
        out = super().aggregate_fit(server_round, results, failures)
        if out is not None and out[0] is not None:
            FedAvgWithSave.latest_parameters = out[0]
            _save_aggregated_parameters(out[0], server_round)
        return out


strategy = FedAvgWithSave(
    min_fit_clients=1,
    min_available_clients=1,
    min_evaluate_clients=1,
    fit_metrics_aggregation_fn=fit_metrics_aggregation_fn,
)

# Start the server on your local machine
if __name__ == "__main__":
    # Read server address from environment variable (for distributed mode)
    # Default to 127.0.0.1:8080 for local mode
    server_address = os.getenv("FL_SERVER_ADDRESS", "127.0.0.1:8080")

    # Optional grace period: sleep before binding the gRPC port so client
    # devices have time to start their subprocesses. They'll be in TCP retry
    # backoff during the sleep and connect on their next retry once Flower
    # actually binds the port.
    grace = int(os.getenv("FL_GRACE_PERIOD", "0"))
    if grace > 0:
        print(f"⏳ Grace period: waiting {grace}s for clients to start...")
        for remaining in range(grace, 0, -1):
            print(f"   {remaining}s remaining (clients can start now)...", flush=True)
            time.sleep(1)
        print("⏰ Grace period elapsed, starting Flower server")

    print(f"🚀 FL Server starting on {server_address}")
    print(f"   Rounds: {NUM_ROUNDS}, expecting {NUM_CLIENTS} client(s)")

    # Run federated learning
    history = fl.server.start_server(
        server_address=server_address,
        config=ServerConfig(num_rounds=NUM_ROUNDS),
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
    
    # Final save. Strategy.aggregate_fit already wrote a checkpoint after every
    # round, so by here MODEL_SAVE_PATH should already exist with the latest
    # weights. We re-save once more from `latest_parameters` purely as
    # belt-and-suspenders (and to surface a clean success/failure message).
    print("\n💾 Final model save...")
    if FedAvgWithSave.latest_parameters is not None:
        ok = _save_aggregated_parameters(
            FedAvgWithSave.latest_parameters, round_num=len(loss_history)
        )
        if ok:
            print(f"✅ Model ready at {MODEL_SAVE_PATH}")
            print(f"📦 Backend will load it on next prediction request")
            print("\n🔗 Next: Restart backend server (or hit any prediction endpoint) to use it")
        else:
            print("❌ Final save failed — see traceback above")
    else:
        print("❌ No aggregated parameters were captured during training.")
        print("   This means no rounds completed (likely no clients actually connected).")
        print(f"   Existing file at {MODEL_SAVE_PATH}: {MODEL_SAVE_PATH.exists()}")
    print("="*60)



