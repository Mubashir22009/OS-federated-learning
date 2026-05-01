# Federated Learning: Physical Device Distribution

## Overview

This guide describes how to transition your Federated Learning system from a **simulated multi-device setup** (3 subprocesses on 1 machine) to an **actual distributed architecture** across 3 physical laptops on a LAN.

**Current State:** 3 folders on same machine simulate 3 hospitals
**Target State:** 1 parent (aggregator) + 2 children (training workers) on separate Linux laptops
**Network:** Devices connected via router on same LAN subnet
**Framework:** Keep existing Flower (flwr) FL implementation; only change network addresses

### Key Design Decision

Keep Flower framework unchanged. Only modify network addresses from `localhost:8080` to `<parent_LAN_IP>:8080`. This minimizes code changes and avoids reimplementing FL logic.

---

---

## Prerequisites

### Hardware Requirements
- **3 Linux Laptops** (any distribution) on same LAN via router
- **1 with 6GB GPU** (optional, for faster training)
- **2 with CPU + sufficient RAM** (for local training)

### Software Requirements
- Python 3.8+
- PyTorch 2.0.0 (CUDA-compatible on GPU device)
- Flower (flwr) 1.5.0
- Git

---

## Architecture

```
┌─────────────────────────────────┐
│  Parent Device (Aggregator)     │
│  IP: 192.168.x.100              │
│  - Runs: server.py              │
│  - Listens: 0.0.0.0:8080        │
│  - Role: Weight aggregation     │
└──────────────┬──────────────────┘
               │
        ┌──────┴──────┐
        │             │
┌───────▼──────┐  ┌──▼────────────┐
│  Child 1     │  │   Child 2     │
│  IP: x.101   │  │   IP: x.102   │
│  - client_gpu.py 0  │  - client_gpu.py 1  │
│  - Connects to parent   │  - Connects to parent   │
│  - Data: hospital_1 │  - Data: hospital_2 │
└──────────────┘  └─────────────┘
```

---

## Implementation Phases

### Phase 1: Network Setup & Configuration

**Step 1.1: Assign Static IPs**

Assign consistent IPs to each device (via router DHCP reservation or manual static config):
- Parent (aggregator): `192.168.x.100`
- Child 1: `192.168.x.101`
- Child 2: `192.168.x.102`

Replace `x` with your actual subnet (usually 1 or 0 for `192.168.x.0/24`).

**Step 1.2: Create Network Configuration File**

Create `backend/config/deployment_config.json`:

```json
{
  "deployment_mode": "distributed",
  "server_settings": {
    "host": "0.0.0.0",
    "port": 8080,
    "advertise_address": "192.168.x.100"
  },
  "clients": [
    {
      "id": 0,
      "name": "child_1",
      "server_address": "192.168.x.100:8080",
      "data_partition": "hospital_1",
      "device_type": "cpu" or "gpu"
    },
    {
      "id": 1,
      "name": "child_2",
      "server_address": "192.168.x.100:8080",
      "data_partition": "hospital_2",
      "device_type": "cpu" or "gpu"
    }z
  ]
}
```

**Step 1.3: Test Connectivity**

From each device, verify network access:

```bash
# From Child 1
ping -c 3 192.168.x.100
ssh user@192.168.x.100 "echo connected"

# From Child 2
ping -c 3 192.168.x.100
ssh user@192.168.x.100 "echo connected"

# From Parent
ping -c 3 192.168.x.101
ping -c 3 192.168.x.102

# Test port access from child to parent
nc -zv 192.168.x.100 8080
```

---

### Phase 2: Code Modifications

Minimal changes are needed. All modifications enable network communication while preserving FL logic.

#### File 1: `backend/app/routes/server.py`

**Change:** Enable server to listen on all network interfaces

**Current code (line ~100-110):**
```python
fl.server.start_server(
    server_address="127.0.0.1:8080",
    config=fl.server.ServerConfig(num_rounds=num_rounds, min_clients=min_clients),
    strategy=strategy,
)
```

**New code:**
```python
# Read from environment variable (allows flexibility)
server_address = os.getenv("FL_SERVER_ADDRESS", "0.0.0.0:8080")

fl.server.start_server(
    server_address=server_address,
    config=fl.server.ServerConfig(num_rounds=num_rounds, min_clients=3),
    strategy=strategy,
)
```

**Rationale:**
- `0.0.0.0:8080` binds to all network interfaces, making server reachable from other devices
- Environment variable allows local testing (default to 127.0.0.1) or distributed mode (set to 0.0.0.0)

---

#### File 2: `client_gpu.py`

**Change:** Enable client to connect to parent's network address

**Current code (line ~252-267):**
```python
if __name__ == "__main__":
    client_id = int(sys.argv[1])
    ...
    fl.client.start_numpy_client(
        server_address="127.0.0.1:8080",
        client=CKDClient(...),
    )
```

**New code:**
```python
if __name__ == "__main__":
    client_id = int(sys.argv[1])

    # Read parent IP from environment (set by fl_manager.py or manually)
    server_address = os.getenv("FL_SERVER_ADDRESS", "127.0.0.1:8080")

    fl.client.start_numpy_client(
        server_address=server_address,
        client=CKDClient(...),
    )
```

**Rationale:**
- Allows dynamic parent IP configuration
- Defaults to localhost for backward compatibility with local testing

---

#### File 3: `backend/app/services/fl_manager.py`

**Change 1: Add config loading function (after imports, ~line 10)**

```python
import json

def load_deployment_config(config_path="backend/config/deployment_config.json"):
    """Load network configuration for distributed FL."""
    if os.path.exists(config_path):
        with open(config_path, 'r') as f:
            return json.load(f)
    return {
        "deployment_mode": "local",
        "server_settings": {"host": "127.0.0.1", "port": 8080}
    }
```

**Change 2: Modify `_run_training()` to use config and set env vars (~line 122)**

**Before spawning server process:**
```python
# Load deployment configuration
config = load_deployment_config()
server_env = os.environ.copy()
server_env["FL_SERVER_ADDRESS"] = f"{config['server_settings']['host']}:{config['server_settings']['port']}"
server_env["FL_SESSION_ID"] = session_id

server_process = subprocess.Popen(
    ["python", "server.py"],
    cwd=BACKEND_DIR,
    env=server_env,
    ...
)

# Distributed mode needs longer initialization time
sleep_time = 3 if config['deployment_mode'] == 'distributed' else 2
time.sleep(sleep_time)
```

**Before spawning client processes (~line 150-161):**
```python
config = load_deployment_config()
client_env = os.environ.copy()

# In distributed mode, set server to parent's advertised address
if config['deployment_mode'] == 'distributed':
    advertise_addr = config['server_settings'].get('advertise_address', f"127.0.0.1:{config['server_settings']['port']}")
    client_env["FL_SERVER_ADDRESS"] = advertise_addr
else:
    client_env["FL_SERVER_ADDRESS"] = f"127.0.0.1:{config['server_settings']['port']}"

client_env["FL_SESSION_ID"] = session_id

for i in range(num_clients):
    process = subprocess.Popen(
        ["python", "client_gpu.py", str(i)],
        cwd=CLI_DIR,
        env=client_env,
        ...
    )
```

**Rationale:**
- Enables flexible configuration management
- Allows graceful switching between local and distributed modes
- Passes configuration to subprocesses via environment variables

---

#### File 4: `client_gpu.py` - Data Path (Optional but Recommended)

**Change:** Make data path configurable to support distributed setup

**Current code (line ~38-39):**
```python
DATA_PATH = "./backend/fl_data/CKDupdated"
CLIENT_ID = 0
```

**New code:**
```python
DATA_PATH = os.getenv("FL_DATA_PATH", "./backend/fl_data/CKDupdated")
CLIENT_ID = int(os.getenv("FL_CLIENT_ID", sys.argv[1]))
```

**Rationale:**
- On distributed nodes, data is in a different location (e.g., `/home/user/CKDupdated`)
- Environment variable allows flexible path configuration per device

---

### Phase 3: Dependency Management

**Step 3.1: Create pinned requirements file**

Create `requirements_distributed.txt` with exact versions to ensure compatibility across devices:

```
torch==2.0.0
torchvision==0.15.0
flwr==1.5.0
numpy==1.24.0
Pillow==9.5.0
```

**Step 3.2: Install on each device**

```bash
# On each device (parent, child 1, child 2)
python3 -m venv fl_env
source fl_env/bin/activate
pip install -r requirements_distributed.txt
```

**Step 3.3: GPU device setup (for device with 6GB GPU)**

Install CUDA-compatible PyTorch:

```bash
source fl_env/bin/activate
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu118
```

**Step 3.4: Verify on each device**

```bash
source fl_env/bin/activate
python3 -c "import torch; print('GPU Available:', torch.cuda.is_available()); import flwr; print('Flower Version:', flwr.__version__)"
```

---

### Phase 4: Data Pre-staging

**Step 4.1: Copy data to child devices**

On parent device:

```bash
# Copy hospital_1 data to Child 1
scp -r backend/fl_data/CKDupdated/hospital_1 user@192.168.x.101:~/CKDupdated/

# Copy hospital_2 data to Child 2
scp -r backend/fl_data/CKDupdated/hospital_2 user@192.168.x.102:~/CKDupdated/
```

**Step 4.2: Verify data on each device**

```bash
# On Child 1
ssh user@192.168.x.101 "ls ~/CKDupdated/hospital_1/ | head"

# On Child 2
ssh user@192.168.x.102 "ls ~/CKDupdated/hospital_2/ | head"
```

**Step 4.3: Update data path for distributed mode (Option A: Environment Variable)**

When starting client in distributed mode:

```bash
export FL_DATA_PATH="/home/user/CKDupdated"
export FL_SERVER_ADDRESS="192.168.x.100:8080"
python client_gpu.py 0
```

Alternatively (Option B: Modify client_gpu.py default):

```python
# On Child 1's client_gpu.py
DATA_PATH = "/home/user/CKDupdated"

# On Child 2's client_gpu.py
DATA_PATH = "/home/user/CKDupdated"
```

---

### Phase 5: Graceful Failure Handling

**Change:** Modify server to accept 2 out of 3 clients if one fails

**In `server.py` (~line 69-74):**

```python
# Accept 2 clients instead of requiring all 3 (enables graceful degradation)
min_clients = max(2, min(num_clients - 1, 3))  # At least 2, max 3

strategy = fl.server.strategy.FedAvg()
fl.server.start_server(
    server_address=server_address,
    config=fl.server.ServerConfig(
        num_rounds=num_rounds,
        min_clients=min_clients,
    ),
    strategy=strategy,
)
```

**In `fl_manager.py` (~line 155):**

```python
# Handle client startup failures gracefully
client_processes = []
failed_clients = []

for i in range(num_clients):
    try:
        process = subprocess.Popen(
            ["python", "client_gpu.py", str(i)],
            cwd=CLI_DIR,
            env=client_env,
            stdout=log_file,
            stderr=subprocess.STDOUT,
        )
        client_processes.append((i, process))
    except Exception as e:
        logger.warning(f"Failed to start client {i}: {e}")
        failed_clients.append(i)

# Wait for processes to stabilize
time.sleep(5)

# Check how many clients actually connected
active_clients = sum(1 for _, p in client_processes if p.poll() is None)
logger.info(f"Active clients: {active_clients}/{num_clients} (failed: {failed_clients})")

if active_clients == 0:
    raise RuntimeError("No clients could connect to server")
```

**Result:** Training continues with however many clients connected (2 or 3). If all 3 offline, it fails safely.

---

## Testing Strategy

### Test 1: Local Simulation (Single Machine)

Verify code changes work on one machine before distributed deployment.

```bash
# Terminal 1: Start server
export FL_SERVER_ADDRESS="127.0.0.1:8080"
cd backend
python server.py

# Terminal 2: Start child 1
export FL_SERVER_ADDRESS="127.0.0.1:8080"
python client_gpu.py 0

# Terminal 3: Start child 2
export FL_SERVER_ADDRESS="127.0.0.1:8080"
python client_gpu.py 1

# Via API (Terminal 4)
curl -X POST http://localhost:8000/api/fl-training/start -H "Content-Type: application/json" -d '{"num_rounds":2,"num_clients":2}'
```

**Success Criteria:**
- All 3 processes start without errors
- Training completes
- Metrics collected correctly
- Model saved to `backend/models/fl_trained_model.pth`

---

### Test 2: Two-Device Test

Move one client to a second laptop.

**On Parent:**
```bash
export FL_SERVER_ADDRESS="0.0.0.0:8080"
python backend/server.py
```

**On Child 1 (same machine as parent):**
```bash
export FL_SERVER_ADDRESS="127.0.0.1:8080"
python client_gpu.py 0
```

**On Child 2 (different machine):**
```bash
export FL_SERVER_ADDRESS="192.168.x.100:8080"
export FL_DATA_PATH="/home/user/CKDupdated"
python client_gpu.py 1
```

**Success Criteria:**
- Child 2 connects to parent over network
- Training proceeds normally
- Check parent logs for "Client connected" messages

---

### Test 3: Full Distributed (Three Devices)

Deploy across all 3 physical machines.

**On Parent (192.168.x.100):**
```bash
export FL_SERVER_ADDRESS="0.0.0.0:8080"
python backend/server.py
```

**On Child 1 (192.168.x.101):**
```bash
export FL_SERVER_ADDRESS="192.168.x.100:8080"
export FL_DATA_PATH="/home/user/CKDupdated"
python client_gpu.py 0
```

**On Child 2 (192.168.x.102):**
```bash
export FL_SERVER_ADDRESS="192.168.x.100:8080"
export FL_DATA_PATH="/home/user/CKDupdated"
python client_gpu.py 1
```

**Success Criteria:**
- All 3 connect successfully
- Training completes across 3 machines
- Model converges
- No network timeouts

---

### Test 4: Failure Scenario

Verify graceful degradation when one child fails.

1. Start all 3 processes (parent + 2 children)
2. Let training begin (1-2 rounds)
3. Kill one child process (Ctrl+C or `kill PID`)
4. Observe parent continues training with 2 clients

**Success Criteria:**
- Parent doesn't crash when child disconnects
- Training continues with 2 nodes
- Final model is still valid

---

## Deployment Checklist

### Pre-Deployment (One-time Setup)

- [ ] All 3 devices have static IPs assigned (or DHCP reserved)
- [ ] Network connectivity tested (pings successful)
- [ ] SSH access verified between all devices
- [ ] Python 3.8+ installed on all devices
- [ ] Virtual environments created on all devices
- [ ] Dependencies installed from `requirements_distributed.txt`
- [ ] GPU device has CUDA-compatible PyTorch installed
- [ ] Data copied to child devices `/home/user/CKDupdated/`
- [ ] `backend/config/deployment_config.json` created with actual IPs
- [ ] All code changes applied (server.py, client_gpu.py, fl_manager.py)
- [ ] Local single-machine test passed
- [ ] Two-device test passed

### Per-Training Session

**Option A: Using Frontend API (Recommended)**

```bash
# On parent device (with frontend running)
curl -X POST http://localhost:8000/api/fl-training/start \
  -H "Content-Type: application/json" \
  -d '{"num_rounds":5,"num_clients":3}'

# FL Manager will:
# 1. Load deployment_config.json
# 2. Set FL_SERVER_ADDRESS in environment
# 3. Start server.py on parent
# 4. SSH/subprocess into children to start client_gpu.py
# 5. Orchestrate training rounds
```

**Option B: Manual SSH-based Startup**

**Terminal 1 (Parent):**
```bash
ssh user@192.168.x.100
export FL_SERVER_ADDRESS="0.0.0.0:8080"
cd Chronic-Kidney-Disease-App_1/backend
python server.py
```

**Terminal 2 (Child 1):**
```bash
ssh user@192.168.x.101
export FL_SERVER_ADDRESS="192.168.x.100:8080"
export FL_DATA_PATH="/home/user/CKDupdated"
cd Chronic-Kidney-Disease-App_1
python client_gpu.py 0
```

**Terminal 3 (Child 2):**
```bash
ssh user@192.168.x.102
export FL_SERVER_ADDRESS="192.168.x.100:8080"
export FL_DATA_PATH="/home/user/CKDupdated"
cd Chronic-Kidney-Disease-App_1
python client_gpu.py 1
```

---

## File Modifications Summary

| File | Changes | Priority | Complexity |
|------|---------|----------|------------|
| `backend/app/routes/server.py` | Read `FL_SERVER_ADDRESS` env var, bind to `0.0.0.0` | HIGH | Low |
| `client_gpu.py` | Read `FL_SERVER_ADDRESS` for parent connection | HIGH | Low |
| `backend/app/services/fl_manager.py` | Add config loading, pass env vars to subprocesses | HIGH | Medium |
| `backend/config/deployment_config.json` | **New:** Network configuration | HIGH | N/A (config) |
| `requirements_distributed.txt` | **New:** Pinned dependency versions | HIGH | N/A (deps) |
| `client_gpu.py` (optional) | Support `FL_DATA_PATH` env var for distributed data paths | MEDIUM | Low |

---

## Configuration Reference

### Environment Variables

Set these on each device when running in distributed mode:

```bash
# On Parent
export FL_SERVER_ADDRESS="0.0.0.0:8080"

# On Children
export FL_SERVER_ADDRESS="192.168.x.100:8080"     # Parent IP
export FL_DATA_PATH="/path/to/local/data"         # Local data directory
export FL_CLIENT_ID="0" or "1"                    # Client partition
```

### Config File: `backend/config/deployment_config.json`

```json
{
  "deployment_mode": "distributed",
  "server_settings": {
    "host": "0.0.0.0",
    "port": 8080,
    "advertise_address": "192.168.x.100"
  },
  "clients": [
    {
      "id": 0,
      "name": "child_1",
      "server_address": "192.168.x.100:8080",
      "data_partition": "hospital_1",
      "device_type": "cpu"
    },
    {
      "id": 1,
      "name": "child_2",
      "server_address": "192.168.x.100:8080",
      "data_partition": "hospital_2",
      "device_type": "cpu"
    }
  ]
}
```

---

## Troubleshooting

### Issue: "Connection refused" when child tries to connect to parent

**Diagnosis:**
```bash
# On parent device
netstat -tuln | grep 8080
ss -tuln | grep LISTEN

# On child device
nc -zv 192.168.x.100 8080
```

**Solutions:**
1. Verify parent has `FL_SERVER_ADDRESS="0.0.0.0:8080"`
2. Check firewall: `sudo ufw allow 8080` or `sudo firewall-cmd --add-port=8080/tcp`
3. Verify static IP is correct: `ip addr | grep 192.168`
4. Ping parent from child: `ping 192.168.x.100`

### Issue: Client starts but doesn't receive model from server

**Diagnosis:**
- Check server logs for "Client connected" messages
- Verify all 3 clients report the same IP

**Solution:**
- Ensure `FL_SERVER_ADDRESS` on all clients matches parent's advertise IP exactly
- Check for typos in IPs

### Issue: One child device goes offline during training

**Expected Behavior:**
- Server continues with remaining 2 clients (if min_clients=2 set)
- Training completes, but with fewer samples per round
- Final model is still valid

**Manual Recovery:**
- Can restart the offline child on next training round
- No need to restart parent or other children

### Issue: Model not converging or loss stays high

**Possible Causes:**
- Data imbalance between hospitals (normal for federated learning)
- Network latency causing communication delays
- Different number of local training epochs per child

**Solutions:**
- Increase `num_rounds` in training config
- Ensure each child has sufficient local data
- Monitor per-device loss in metrics file

---

## Performance Considerations

### Network Bandwidth
- Model size: ~44.8 MB (ResNet18)
- Communication per round: ~90 MB (1 send + 1 receive per client)
- Typical LAN speed: 1 Gbps → ~0.7 seconds per model transfer
- Training time dominates: ~2-5 seconds per epoch per device

### Bottleneck Analysis
- Local training time: **Most expensive** (GPU: 1-2 sec/epoch, CPU: 5-10 sec/epoch)
- Network transfer: ~0.1-0.2 seconds per round (negligible on LAN)
- Model aggregation: ~0.01 seconds (fast)

**Result:** Total time per round ≈ slowest device's training time + network latency

### Optimization Tips
1. **More powerful GPU on parent** (optional): Parent doesn't train, only aggregates
2. **Async training**: Children train in parallel (already built into Flower)
3. **Compression** (future): Reduce model size before transfer if needed
4. **Scheduling**: Distribute local epochs based on device capability

---

## Architecture Benefits

### Privacy
- Raw data never leaves each device
- Only aggregated model weights shared

### Fault Tolerance
- Can train with 2 out of 3 clients offline
- Graceful degradation without system crash

### Extensibility
- Easy to add 4th, 5th device later
- Just update config and repeat deployment steps

### Debugging
- Can inspect individual client logs
- Can monitor network traffic with `tcpdump`
- Can replay failed rounds (save checkpoints)

---

## Future Enhancements

1. **Automated orchestration:** Use Ansible or Docker Swarm to deploy across devices
2. **Monitoring dashboard:** Real-time metrics from all 3 devices on central UI
3. **Model checkpointing:** Save intermediate models between rounds
4. **Bandwidth optimization:** Compress weights before transfer (e.g., low-rank approximation)
5. **Device heterogeneity:** Assign different local epochs based on device type
6. **Differential privacy:** Add noise to weights for extra privacy guarantee

---

## Summary

This plan transitions your FL system from simulated (3 folders) to distributed (3 physical devices) by:

1. **Network setup:** Static IPs on LAN
2. **Minimal code changes:** Environment variables enable network addressing
3. **Data distribution:** Pre-stage data on each device
4. **Dependency pinning:** Identical Python/PyTorch versions
5. **Graceful degradation:** Train with 2 clients if 1 fails
6. **Incremental testing:** Local → 2-device → 3-device gradually

**Critical Success Factors:**
- ✅ All devices on same LAN with stable IPs
- ✅ SSH access between all devices
- ✅ Identical Python/PyTorch versions
- ✅ Data pre-copied to each device
- ✅ Code changes applied and tested locally first

No changes to Flower FL logic required. Only network addresses and configuration change.

---

### Phase 2: Code Modifications (Minimal Changes)

**File 1: `server.py` - Network Binding**

**Current (lines ~100-110):**
```python
fl.server.start_server(
    server_address="127.0.0.1:8080",
    config=fl.server.ServerConfig(num_rounds=num_rounds, min_clients=min_clients),
    strategy=strategy,
)
```

**Change to:**
```python
# Read from config or environment variable
server_address = os.getenv("FL_SERVER_ADDRESS", "0.0.0.0:8080")
fl.server.start_server(
    server_address=server_address,
    config=fl.server.ServerConfig(num_rounds=num_rounds, min_clients=3),
    strategy=strategy,
)
```

**Rationale:**
- `0.0.0.0:8080` binds to all network interfaces, making the server reachable from other devices
- Min clients set to 3 (or handle gracefully if 2 are available based on user's "continue with remaining" preference)

---

**File 2: `client_gpu.py` - Client Connection**

**Current (lines ~252-267):**
```python
if __name__ == "__main__":
    client_id = int(sys.argv[1])
    ...
    fl.client.start_numpy_client(
        server_address="127.0.0.1:8080",
        client=CKDClient(...),
    )
```

**Change to:**
```python
if __name__ == "__main__":
    client_id = int(sys.argv[1])
    # Read parent IP from environment or config
    server_address = os.getenv("FL_SERVER_ADDRESS", "127.0.0.1:8080")

    fl.client.start_numpy_client(
        server_address=server_address,
        client=CKDClient(...),
    )
```

**Rationale:**
- Allows dynamic parent IP via environment variable
- Defaults to localhost for backward compatibility with local testing

---

**File 3: `fl_manager.py` - Process Spawning & Configuration**

**Additions (after imports, ~line 10):**
```python
import json

# Add network configuration handling
def load_deployment_config(config_path="backend/config/deployment_config.json"):
    if os.path.exists(config_path):
        with open(config_path, 'r') as f:
            return json.load(f)
    return {
        "deployment_mode": "local",
        "server_settings": {"host": "127.0.0.1", "port": 8080}
    }
```

**Modify `_run_training()` method (~line 122):**

**Current:**
```python
server_process = subprocess.Popen(
    ["python", "server.py"],
    cwd=BACKEND_DIR,
    ...
)
```

**Change to:**
```python
# Determine server address based on deployment config
config = load_deployment_config()
server_address = f"{config['server_settings']['host']}:{config['server_settings']['port']}"
advertise_address = config['server_settings'].get('advertise_address', server_address)

server_env = os.environ.copy()
server_env["FL_SERVER_ADDRESS"] = f"{config['server_settings']['host']}:{config['server_settings']['port']}"
server_env["FL_SESSION_ID"] = session_id

server_process = subprocess.Popen(
    ["python", "server.py"],
    cwd=BACKEND_DIR,
    env=server_env,
    ...
)

# For distributed mode, sleep longer to allow network stabilization
if config['deployment_mode'] == 'distributed':
    time.sleep(3)  # Increased from 2 to 3 seconds
else:
    time.sleep(2)
```

**Client spawning change (~line 150-161):**

**Current:**
```python
for i in range(num_clients):
    process = subprocess.Popen(
        ["python", "client_gpu.py", str(i)],
        cwd=CLI_DIR,
        ...
    )
```

**Change to:**
```python
config = load_deployment_config()
client_env = os.environ.copy()

# In distributed mode, set server address to parent's IP
if config['deployment_mode'] == 'distributed':
    server_addr = config['server_settings'].get('advertise_address', f"127.0.0.1:{config['server_settings']['port']}")
    client_env["FL_SERVER_ADDRESS"] = server_addr
else:
    client_env["FL_SERVER_ADDRESS"] = f"127.0.0.1:{config['server_settings']['port']}"

client_env["FL_SESSION_ID"] = session_id

for i in range(num_clients):
    process = subprocess.Popen(
        ["python", "client_gpu.py", str(i)],
        cwd=CLI_DIR,
        env=client_env,
        ...
    )
```

---

**File 4: Create `start_distributed_training.sh` - Helper Script for SSH-based Deployment**

**New file: `scripts/start_distributed_training.sh`**

```bash
#!/bin/bash

# Distributed FL Training Startup Script
# Usage: ./start_distributed_training.sh <parent_ip> <num_rounds> <num_clients>

PARENT_IP=${1:-"192.168.x.100"}
NUM_ROUNDS=${2:-5}
NUM_CLIENTS=${3:-3}
BACKEND_DIR="$(dirname "$0")/../backend"
PARENT_HOST=$(hostname)
CHILD_HOSTS=($(hostname))  # Will be set via SSH

echo "Starting Federated Learning on distributed setup"
echo "Parent IP: $PARENT_IP"
echo "Rounds: $NUM_ROUNDS"
echo "Clients: $NUM_CLIENTS"

# On parent machine:
if [ "$(hostname -I | grep -o $PARENT_IP)" ]; then
    echo "Starting server.py on parent ($PARENT_IP:8080)..."
    cd $BACKEND_DIR
    export FL_SERVER_ADDRESS="0.0.0.0:8080"
    python server.py &
    SERVER_PID=$!
    sleep 3
    echo "Server started with PID $SERVER_PID"
fi

# On child machines (via SSH):
# Child 1
ssh user@192.168.x.101 "cd $(pwd)/client_gpu && export FL_SERVER_ADDRESS=$PARENT_IP:8080 && python client_gpu.py 0" &

# Child 2
ssh user@192.168.x.102 "cd $(pwd)/client_gpu && export FL_SERVER_ADDRESS=$PARENT_IP:8080 && python client_gpu.py 1" &

echo "All processes started. Wait for training to complete..."
wait

echo "Training completed."
```

---

### Phase 3: Data Pre-staging (One-time Setup)

**Goal:** Ensure each device has its training data locally before training starts

**Steps:**
1. **Copy data to each device:**
   ```bash
   # On parent machine
   scp -r backend/fl_data/CKDupdated/hospital_1 user@192.168.x.101:~/CKDupdated/
   scp -r backend/fl_data/CKDupdated/hospital_2 user@192.168.x.102:~/CKDupdated/
   ```

2. **Update data path on each device's `client_gpu.py`:**
   - On Child 1: `DATA_PATH = "/home/user/CKDupdated"`
   - On Child 2: `DATA_PATH = "/home/user/CKDupdated"`
   - OR use environment variable: `DATA_PATH = os.getenv("FL_DATA_PATH", "./backend/fl_data/CKDupdated")`

3. **Verify data accessibility:**
   ```bash
   ssh user@192.168.x.101 "ls ~/CKDupdated/hospital_1/"
   ssh user@192.168.x.102 "ls ~/CKDupdated/hospital_2/"
   ```

---

### Phase 4: Python Environment & Dependencies Alignment

**Goal:** Ensure all devices have compatible Python versions and PyTorch builds

**Steps:**
1. **Create `requirements_distributed.txt`:**
   ```
   torch==2.0.0
   torchvision==0.15.0
   flwr==1.5.0
   numpy==1.24.0
   Pillow==9.5.0
   ```
   (Match exact versions to avoid binary incompatibility)

2. **On each device:**
   ```bash
   python3 -m venv fl_env
   source fl_env/bin/activate
   pip install -r requirements_distributed.txt
   ```

3. **GPU device (Child with 6GB GPU):**
   - Install CUDA-compatible PyTorch: `pip install torch --index-url https://download.pytorch.org/whl/cu118`

4. **Test import on each device:**
   ```bash
   python3 -c "import torch; print(torch.cuda.is_available()); import flwr; print(flwr.__version__)"
   ```

---

### Phase 5: Graceful Failure Handling

**Goal:** Continue training if one child goes offline (per user's preference)

**Modifications to `fl_manager.py`:**

**Add timeout-aware client spawning (~line 155):**
```python
client_processes = []
for i in range(num_clients):
    try:
        process = subprocess.Popen(...)
        client_processes.append((i, process))
    except Exception as e:
        logger.warning(f"Failed to start client {i}: {e}")
        # Continue with remaining clients

# Optional: Wait with timeout, continue if not all start
time.sleep(5)
active_clients = sum(1 for _, p in client_processes if p.poll() is None)
logger.info(f"Active clients: {active_clients}/{num_clients}")

if active_clients == 0:
    raise RuntimeError("No clients could connect")
```

**Modify `server.py` to accept fewer clients:**
```python
min_clients = min(num_clients, 2)  # If 3 requested, accept 2; if 2 requested, accept 2
num_clients_to_wait = min(num_clients, len(client_processes))

fl.server.start_server(
    server_address=server_address,
    config=fl.server.ServerConfig(
        num_rounds=num_rounds,
        min_clients=min_clients,  # Allow starting with 2 out of 3
    ),
    strategy=strategy,
)
```

---

### Phase 6: Testing & Verification

**Verification Checklist:**

1. **Network Connectivity Test (Before Training):**
   ```bash
   # From parent
   ping -c 3 192.168.x.101
   ping -c 3 192.168.x.102

   # From child 1
   ping -c 3 192.168.x.100

   # Test port access
   nc -zv 192.168.x.100 8080
   ```

2. **Single-Machine Simulation (Phase 1):**
   - Set `deployment_mode: "local"` in config
   - Run parent & 2 children on single machine
   - Verify metrics collected correctly

3. **Two-Device Test (Phase 2):**
   - Move one client to second laptop
   - Run server on main device, client on second device
   - Monitor logs for connection success

4. **Full Three-Device Test (Phase 3):**
   - Deploy all 3 components across physical devices
   - Verify round completion
   - Check model convergence
   - Log network latency (add timing to Flower message handlers if needed)

5. **Failure Scenario Test:**
   - Start training with 3 clients
   - Kill one client mid-round
   - Verify training continues with 2 clients

---

## File Change Summary

| File | Changes | Priority | Complexity |
|------|---------|----------|------------|
| `server.py` | Read FL_SERVER_ADDRESS env var, use 0.0.0.0 binding | HIGH | Low |
| `client_gpu.py` | Read FL_SERVER_ADDRESS to connect to parent IP | HIGH | Low |
| `fl_manager.py` | Add config loading, pass env vars to subprocesses, handle graceful degradation | HIGH | Medium |
| `backend/config/deployment_config.json` | New file for network configuration | HIGH | N/A |
| `scripts/start_distributed_training.sh` | New SSH-based startup helper | MEDIUM | Low |
| `requirements_distributed.txt` | Pin exact versions for consistency | HIGH | N/A |
| `client_gpu.py` (data path) | Update DATA_PATH to use env var or new location | MEDIUM | Low |

---

## Deployment Workflow

### First Time (Setup):
1. Configure static IPs on all 3 devices
2. Copy data to each device
3. Create virtualenvs + install dependencies on each device
4. Push config file to all devices
5. Test connectivity with pings and netcat

### Every Training Session:
1. On parent: `export FL_SERVER_ADDRESS=0.0.0.0:8080 && python server.py`
2. On child 1: `export FL_SERVER_ADDRESS=192.168.x.100:8080 && python client_gpu.py 0`
3. On child 2: `export FL_SERVER_ADDRESS=192.168.x.100:8080 && python client_gpu.py 1`
4. Or use frontend API (`POST /api/fl-training/start`), which will handle env vars automatically via updated `fl_manager.py`

---

## Key Architectural Insights

**Why This Approach Works:**
- Flower's NumPyClient & gRPC already support network communication—we just enable it
- No need to rewrite FL logic; only networking addresses change
- SSH-based deployment is simple and familiar on Linux laptops
- Minimal code changes reduce risk of introducing bugs

**Graceful Degradation:**
- If child 2 goes offline → Flower waits for min_clients timeout → aggregates with child 1 only
- Lost samples reduce per-round training, but model still improves
- Training completes slower but doesn't fail completely

**Performance Considerations:**
- Model serialization (44.8 MB) → Network transfer → ~360MB/s LAN (0.12s per round)
- Latency dominated by training time, not network transfer
- GPU child (~6GB) faster than CPU children; aggregation time = slowest child

---

## Critical Implementation Order

1. ✅ **Network Setup** (assign IPs, test connectivity)
2. ✅ **Code Changes** (server.py + client_gpu.py + fl_manager.py)
3. ✅ **Dependency Alignment** (match Python/PyTorch versions)
4. ✅ **Data Distribution** (copy hospital folders to each device)
5. ✅ **Single-Machine Validation** (test with deployement_mode: local)
6. ✅ **Incremental Testing** (1-device → 2-device → 3-device)
7. ✅ **Failure Testing** (verify graceful degradation works)

---

## Rollback Plan

If issues arise:
- Revert code changes (keep git commit history)
- Switch deployment_mode back to "local"
- Revert to localhost addresses
- All existing code will work as-is

---

## Open Questions / Future Enhancements

1. **Monitoring Dashboard:** Add real-time metrics collection from all devices to central dashboard
2. **Model Versioning:** Add git-style versioning to trained models across rounds
3. **Async Data Loading:** Pre-cache data during training to reduce I/O contention
4. **Bandwidth Optimization:** Compress model weights before network transfer if bandwidth-limited
5. **Automatic Health Checks:** Parent pings children periodically to detect offline devices early

