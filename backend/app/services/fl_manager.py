"""Federated Learning Training Manager - Manages FL processes"""
import subprocess
import threading
import time
import socket
import ipaddress
from typing import Dict, Optional, List
from datetime import datetime
import os
import json
from pathlib import Path
import logging


PROJECT_ROOT = Path(__file__).resolve().parents[3]
CONFIG_PATH = PROJECT_ROOT / "backend" / "config" / "deployment_config.json"


def _default_config() -> Dict:
    return {
        "deployment_mode": "local",
        "device_role": "server",
        "client_id": 0,
        "server_ip": "127.0.0.1",
        "server_port": 8080,
        "num_rounds": 5,
        "num_clients_expected": 2,
        "grace_period_seconds": 15,
        "max_training_duration_seconds": 7200,  # 2 hours — generous upper bound
        "data_path": "./backend/fl_data/CKDupdated",
    }


def load_deployment_config(config_path: Optional[str] = None) -> Dict:
    """Load network configuration for distributed FL.

    Returns a dict with the canonical fields:
      deployment_mode, device_role, client_id, server_ip, server_port,
      num_rounds, num_clients_expected, data_path.

    Missing fields are filled from defaults so callers can always trust the schema.
    """
    path = Path(config_path) if config_path else CONFIG_PATH
    cfg = _default_config()
    if path.exists():
        try:
            with open(path, "r") as f:
                cfg.update(json.load(f))
        except Exception as e:
            print(f"⚠️ Warning loading config from {path}: {e}. Using defaults.")
    return cfg


def get_local_ip() -> str:
    """Best-effort detection of this device's primary LAN IP.

    Uses the standard UDP-socket trick: open a datagram socket toward a public
    address (no packet is actually sent) and read back the local endpoint.
    """
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"
    finally:
        s.close()


def update_server_ip(new_ip: str) -> Dict:
    """Validate and persist a new server IP into deployment_config.json atomically."""
    ipaddress.ip_address(new_ip)  # raises ValueError on bad input
    cfg = load_deployment_config()
    cfg["server_ip"] = new_ip
    CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = CONFIG_PATH.with_suffix(".json.tmp")
    with open(tmp_path, "w") as f:
        json.dump(cfg, f, indent=2)
    os.replace(tmp_path, CONFIG_PATH)
    return cfg


class FLTrainingManager:
    """Manages Federated Learning server and client processes"""

    def __init__(self):
        self.active_sessions: Dict[str, Dict] = {}
        self.results_dir = Path("./fl_training_results")
        self.results_dir.mkdir(parents=True, exist_ok=True)
        self.logs_dir = self.results_dir / "logs"
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        self.session_loggers: Dict[str, logging.Logger] = {}
        # Track local subprocess per session so cancel can kill it
        self._session_processes: Dict[str, subprocess.Popen] = {}

    def _create_session_logger(self, session_id: str) -> logging.Logger:
        log_file = self.logs_dir / f"{session_id}.log"
        logger = logging.getLogger(f"fl_{session_id}")
        logger.setLevel(logging.DEBUG)
        for handler in logger.handlers[:]:
            logger.removeHandler(handler)
        file_handler = logging.FileHandler(log_file)
        file_handler.setLevel(logging.DEBUG)
        formatter = logging.Formatter(
            "%(asctime)s - %(levelname)s - %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )
        file_handler.setFormatter(formatter)
        logger.addHandler(file_handler)
        console_handler = logging.StreamHandler()
        console_handler.setLevel(logging.INFO)
        console_handler.setFormatter(formatter)
        logger.addHandler(console_handler)
        self.session_loggers[session_id] = logger
        return logger

    def get_training_logs(self, session_id: str) -> Optional[str]:
        """Return the subprocess log most relevant to this session's role.

        For a server session: the FL server's stdout (round summaries, losses).
        For a client session: this client's training stdout (per-batch progress).
        Falls back to the orchestrator log if the subprocess log isn't there
        yet (e.g. polled before spawn finished).
        """
        session = self.active_sessions.get(session_id) or {}
        role = session.get("role", "server")
        if role == "server":
            subprocess_log = self.logs_dir / f"{session_id}_server.log"
        else:
            cfg = load_deployment_config()
            client_id = cfg.get("client_id", 0)
            subprocess_log = self.logs_dir / f"{session_id}_client_{client_id}.log"

        # Prefer the subprocess log, fall back to the orchestrator log.
        for path in (subprocess_log, self.logs_dir / f"{session_id}.log"):
            if path.exists():
                try:
                    with open(path, "r") as f:
                        return f.read()
                except Exception as e:
                    return f"Error reading {path}: {e}"
        return None

    def start_training(
        self,
        num_clients: Optional[int] = None,
        num_rounds: Optional[int] = None,
    ) -> Dict:
        """Start FL training (role-aware).

        Reads device_role from deployment_config.json:
          - "server": spawns server.py on this device, waits for clients to connect
          - "client": spawns client_gpu.py on this device, connects to configured server_ip

        num_clients/num_rounds override config defaults when provided.
        """
        cfg = load_deployment_config()
        role = cfg.get("device_role", "server")
        rounds = num_rounds if num_rounds is not None else cfg.get("num_rounds", 5)
        clients = num_clients if num_clients is not None else cfg.get("num_clients_expected", 2)

        session_id = f"fl_{role}_{int(time.time())}"
        logger = self._create_session_logger(session_id)

        try:
            logger.info("=" * 60)
            logger.info(f"Starting FL Training as '{role}'")
            logger.info(f"Rounds: {rounds}, Expected clients: {clients}")
            logger.info("=" * 60)

            grace = int(cfg.get("grace_period_seconds", 15)) if role == "server" else 0
            session = {
                "session_id": session_id,
                "role": role,
                "status": "training",
                "started_at": datetime.utcnow().isoformat(),
                "started_at_ts": time.time(),
                "grace_period_seconds": grace,
                "num_rounds": rounds,
                "num_clients": clients,
                "connected_clients": 0,
                "current_round": 0,
                "metrics": [],
                "server_address": f"{cfg['server_ip']}:{cfg['server_port']}",
            }
            self.active_sessions[session_id] = session

            thread = threading.Thread(
                target=self._run_training,
                args=(session_id, cfg, rounds, clients),
                daemon=True,
            )
            thread.start()

            return {
                "success": True,
                "session_id": session_id,
                "role": role,
                "server_address": session["server_address"],
                "message": f"Started as {role} (rounds={rounds}, clients={clients})",
            }
        except Exception as e:
            logger.error(f"Error starting training: {e}")
            return {"success": False, "message": f"Error starting training: {str(e)}"}

    def _run_training(self, session_id: str, cfg: Dict, num_rounds: int, num_clients: int):
        """Spawn the appropriate process (server or client) based on device_role."""
        logger = self.session_loggers.get(session_id)
        session = self.active_sessions.get(session_id)
        if not session or not logger:
            return

        role = cfg.get("device_role", "server")
        server_ip = cfg.get("server_ip", "127.0.0.1")
        server_port = cfg.get("server_port", 8080)
        data_path = cfg.get("data_path", "./backend/fl_data/CKDupdated")
        max_duration = int(cfg.get("max_training_duration_seconds", 7200))

        import sys
        python_executable = sys.executable

        try:
            if role == "server":
                self._run_as_server(
                    session_id, session, logger, python_executable,
                    server_port, num_rounds, num_clients,
                    max_duration=max_duration,
                )
            elif role == "client":
                client_id = cfg.get("client_id", 0)
                self._run_as_client(
                    session_id, session, logger, python_executable,
                    server_ip, server_port, client_id, data_path,
                    max_duration=max_duration,
                )
            else:
                raise ValueError(f"Unknown device_role: {role!r} (expected 'server' or 'client')")

            session["status"] = "completed"
            session["completed_at"] = datetime.utcnow().isoformat()
            self._save_session_to_file(session)
            logger.info("Training completed successfully")
            logger.info("=" * 60)
        except Exception as e:
            logger.error(f"Error during training: {e}")
            session["status"] = "failed"
            session["error"] = str(e)
        finally:
            self._session_processes.pop(session_id, None)

    def _run_as_server(
        self,
        session_id: str,
        session: Dict,
        logger: logging.Logger,
        python_executable: str,
        server_port: int,
        num_rounds: int,
        num_clients: int,
        max_duration: int = 7200,
    ):
        """Spawn server.py bound to 0.0.0.0 and stream live metrics to the session."""
        server_env = os.environ.copy()
        server_env["FL_SERVER_ADDRESS"] = f"0.0.0.0:{server_port}"
        server_env["FL_SESSION_ID"] = session_id
        server_env["FL_NUM_ROUNDS"] = str(num_rounds)
        server_env["FL_NUM_CLIENTS"] = str(num_clients)
        # Disable stdout buffering so per-round logs appear in the file in
        # real-time instead of only on process exit.
        server_env["PYTHONUNBUFFERED"] = "1"
        # Grace period: server.py sleeps this long before binding gRPC, giving
        # late-clicking client devices a small window to start their subprocess.
        session = self.active_sessions.get(session_id, {})
        server_env["FL_GRACE_PERIOD"] = str(session.get("grace_period_seconds", 0))

        logger.info(f"Spawning server.py on 0.0.0.0:{server_port}")
        server_log_path = self.logs_dir / f"{session_id}_server.log"
        with open(server_log_path, "w") as server_log:
            server_process = subprocess.Popen(
                [python_executable, "server.py"],
                cwd=str(PROJECT_ROOT),
                env=server_env,
                stdout=server_log,
                stderr=subprocess.STDOUT,
            )
        self._session_processes[session_id] = server_process
        logger.info(f"Server PID {server_process.pid}")

        # Live metrics watcher: reads /tmp/fl_metrics_{session_id}.json while server runs
        watcher = threading.Thread(
            target=self._watch_metrics_file,
            args=(session_id, server_process),
            daemon=True,
        )
        watcher.start()

        try:
            server_process.wait(timeout=max_duration)
            logger.info(f"Server process exited (returncode={server_process.returncode})")
        except subprocess.TimeoutExpired:
            logger.warning(f"Server exceeded max_training_duration_seconds={max_duration} — terminating")
            server_process.terminate()
            try:
                server_process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                server_process.kill()
                server_process.wait()

        # Final metrics read after server exits
        self._load_metrics_from_file(session_id, session, logger)

        # If no rounds completed, surface this as a failure rather than a silent
        # "completed with empty metrics". This catches the common case where
        # clients never connected (e.g. firewall / wrong IP).
        if not session["metrics"]:
            raise RuntimeError(
                "Server exited without completing any training rounds — "
                "clients likely never connected"
            )

    def _run_as_client(
        self,
        session_id: str,
        session: Dict,
        logger: logging.Logger,
        python_executable: str,
        server_ip: str,
        server_port: int,
        client_id: int,
        data_path: str,
        max_duration: int = 7200,
    ):
        """Spawn client_gpu.py connecting to the configured server_ip."""
        client_env = os.environ.copy()
        client_env["FL_SERVER_ADDRESS"] = f"{server_ip}:{server_port}"
        client_env["FL_SESSION_ID"] = session_id
        client_env["FL_CLIENT_ID"] = str(client_id)
        client_env["FL_DATA_PATH"] = data_path
        # Disable stdout buffering so client training output appears live.
        client_env["PYTHONUNBUFFERED"] = "1"

        logger.info(f"Spawning client_gpu.py id={client_id} → {server_ip}:{server_port}")
        client_log_path = self.logs_dir / f"{session_id}_client_{client_id}.log"
        with open(client_log_path, "w") as client_log:
            client_process = subprocess.Popen(
                [python_executable, "client_gpu.py", str(client_id)],
                cwd=str(PROJECT_ROOT),
                env=client_env,
                stdout=client_log,
                stderr=subprocess.STDOUT,
            )
        self._session_processes[session_id] = client_process
        logger.info(f"Client PID {client_process.pid}")

        # Live metrics watcher: client_gpu.py now writes its own per-round local
        # loss to /tmp/fl_metrics_{session_id}.json (same format as server). The
        # watcher streams these into the UI chart while training is happening.
        watcher = threading.Thread(
            target=self._watch_metrics_file,
            args=(session_id, client_process),
            daemon=True,
        )
        watcher.start()

        try:
            # Clients can take a long time depending on rounds × local epochs
            client_process.wait(timeout=max_duration)
            logger.info(f"Client process exited (returncode={client_process.returncode})")
        except subprocess.TimeoutExpired:
            logger.warning(f"Client exceeded max_training_duration_seconds={max_duration} — terminating")
            client_process.terminate()
            try:
                client_process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                client_process.kill()
                client_process.wait()

        # Final metrics read FIRST so we can distinguish a real failure from
        # graceful end-of-training. Flower's deprecated start_client raises a
        # gRPC UNAVAILABLE exception when the server closes the connection at
        # the end of training, which makes client_gpu.py exit non-zero even
        # though every round actually completed. Only treat exit code as a
        # failure signal if no rounds were ever recorded.
        self._load_metrics_from_file(session_id, session, logger)
        rounds_completed = len(session.get("metrics") or [])

        if client_process.returncode not in (0, None):
            if rounds_completed == 0:
                raise RuntimeError(
                    f"Client exited with code {client_process.returncode} before "
                    f"any round completed — check {self.logs_dir / f'{session_id}_client_{client_id}.log'}"
                )
            logger.info(
                f"Client exited with code {client_process.returncode} after "
                f"completing {rounds_completed} rounds — treating as graceful "
                f"end-of-training (Flower closes the gRPC channel after the last round)"
            )

    def _watch_metrics_file(self, session_id: str, server_process: subprocess.Popen):
        """Poll the metrics file while the server runs and update session state in-place.

        Server writes /tmp/fl_metrics_{session_id}.json after each FL round. We
        re-read it every 2s so the /status API can return live progress instead
        of waiting for the whole training run to finish.
        """
        metrics_file = Path("/tmp") / f"fl_metrics_{session_id}.json"
        session = self.active_sessions.get(session_id)
        if session is None:
            return
        while server_process.poll() is None:
            try:
                if metrics_file.exists():
                    with open(metrics_file, "r") as f:
                        rounds_data = json.load(f)
                    formatted = []
                    max_clients = session.get("connected_clients", 0)
                    for r in rounds_data:
                        loss = r.get("loss", 0.0)
                        formatted.append({
                            "round": r.get("round"),
                            "loss": loss,
                            "accuracy": max(50, min(95, 100 - (loss * 50))),
                            "timestamp": r.get("timestamp", datetime.utcnow().isoformat()),
                        })
                        if "clients" in r:
                            max_clients = max(max_clients, int(r["clients"]))
                    session["metrics"] = formatted
                    session["current_round"] = len(formatted)
                    session["connected_clients"] = max_clients
            except Exception:
                pass
            time.sleep(2)

    def _load_metrics_from_file(self, session_id: str, session: Dict, logger: logging.Logger):
        """Read the final metrics file once after server exits, with a small grace period."""
        metrics_file = Path("/tmp") / f"fl_metrics_{session_id}.json"
        time.sleep(2)
        if not metrics_file.exists():
            logger.warning(f"No metrics file at {metrics_file}")
            return
        try:
            with open(metrics_file, "r") as f:
                rounds_data = json.load(f)
            session["metrics"] = [
                {
                    "round": r.get("round"),
                    "loss": r.get("loss", 0.0),
                    "accuracy": max(50, min(95, 100 - (r.get("loss", 0.0) * 50))),
                    "timestamp": r.get("timestamp", datetime.utcnow().isoformat()),
                }
                for r in rounds_data
            ]
            session["current_round"] = len(session["metrics"])
            client_counts = [int(r["clients"]) for r in rounds_data if "clients" in r]
            if client_counts:
                session["connected_clients"] = max(client_counts)
            logger.info(f"Loaded {len(session['metrics'])} rounds of metrics")
        except Exception as e:
            logger.error(f"Error reading metrics file: {e}")

    def get_status(self, session_id: str) -> Optional[Dict]:
        session = self.active_sessions.get(session_id)
        if not session:
            return None
        total_rounds = session.get("num_rounds", 1) or 1
        current_round = session.get("current_round", 0)
        if session["status"] == "completed":
            progress = 100
        else:
            progress = min(99, int((current_round / total_rounds) * 100))

        # Compute remaining grace-period seconds (only meaningful while training).
        grace_total = session.get("grace_period_seconds", 0) or 0
        started_ts = session.get("started_at_ts")
        if started_ts and grace_total > 0 and session["status"] == "training":
            grace_remaining = max(0, int(grace_total - (time.time() - started_ts)))
        else:
            grace_remaining = 0

        return {
            "session_id": session_id,
            "role": session.get("role"),
            "status": session["status"],
            "progress": progress,
            "current_round": current_round,
            "total_rounds": total_rounds,
            "connected_clients": session.get("connected_clients", 0),
            "expected_clients": session.get("num_clients", 0),
            "grace_period_remaining": grace_remaining,
            "grace_period_seconds": grace_total,
            "server_address": session.get("server_address"),
            "metrics": session["metrics"],
            "started_at": session["started_at"],
            "completed_at": session.get("completed_at"),
        }

    def get_history(self, session_id: str) -> Optional[List[Dict]]:
        session = self.active_sessions.get(session_id)
        if not session:
            return None
        return session["metrics"]

    def cancel_training(self, session_id: str) -> Dict:
        session = self.active_sessions.get(session_id)
        if not session:
            return {"success": False, "message": "Session not found"}
        if session["status"] != "training":
            return {"success": False, "message": f"Cannot cancel - status is {session['status']}"}

        proc = self._session_processes.get(session_id)
        if proc and proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()

        session["status"] = "cancelled"
        return {"success": True, "message": "Training cancelled"}

    def get_latest_session(self) -> Optional[Dict]:
        if self.active_sessions:
            latest_session = max(
                self.active_sessions.items(),
                key=lambda x: x[1].get("started_at", ""),
                default=None,
            )
            if latest_session:
                session_id, _ = latest_session
                status = self.get_status(session_id)
                if status:
                    status["source"] = "memory"
                    return status
        return self._load_latest_from_file()

    def _save_session_to_file(self, session: Dict) -> None:
        try:
            filename = self.results_dir / "latest_training.json"
            with open(filename, "w") as f:
                json.dump(session, f, indent=2)
        except Exception as e:
            print(f"Error saving session to file: {e}")

    def _load_latest_from_file(self) -> Optional[Dict]:
        try:
            latest_file = self.results_dir / "latest_training.json"
            if not latest_file.exists():
                return None
            with open(latest_file, "r") as f:
                session = json.load(f)
            if session.get("metrics"):
                for metric in session["metrics"]:
                    if "accuracy" not in metric and "loss" in metric:
                        metric["accuracy"] = max(50, min(95, 100 - (metric["loss"] * 50)))
            return {
                "session_id": session["session_id"],
                "role": session.get("role"),
                "status": session["status"],
                "progress": 100 if session["status"] == "completed" else 50,
                "current_round": session.get("current_round", len(session.get("metrics", []))),
                "total_rounds": session.get("num_rounds", 5),
                "connected_clients": session.get("connected_clients", 0),
                "expected_clients": session.get("num_clients", 0),
                "server_address": session.get("server_address"),
                "metrics": session["metrics"],
                "started_at": session["started_at"],
                "completed_at": session.get("completed_at"),
                "source": "file",
            }
        except Exception as e:
            print(f"Error loading latest session from file: {e}")
            return None


_fl_manager: Optional[FLTrainingManager] = None


def get_fl_manager() -> FLTrainingManager:
    global _fl_manager
    if _fl_manager is None:
        _fl_manager = FLTrainingManager()
    return _fl_manager
