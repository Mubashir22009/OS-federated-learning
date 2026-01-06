"""Federated Learning Training API Routes"""
from fastapi import APIRouter, HTTPException
from datetime import datetime
from app.services.fl_manager import get_fl_manager

router = APIRouter(prefix="/api/fl-training", tags=["FL Training"])

fl_manager = get_fl_manager()


@router.post("/start")
async def start_fl_training(
    num_rounds: int = 5,
    num_clients: int = 3
):
    """
    Start Federated Learning training
    
    Args:
        num_rounds: Number of FL rounds (default: 5)
        num_clients: Number of clients (default: 3)
    """
    try:
        result = fl_manager.start_training(num_clients=num_clients, num_rounds=num_rounds)
        
        if result["success"]:
            return {
                "success": True,
                "session_id": result["session_id"],
                "message": result["message"],
                "status": "training",
                "num_rounds": num_rounds,
                "num_clients": num_clients,
                "started_at": datetime.utcnow().isoformat()
            }
        else:
            raise HTTPException(status_code=500, detail=result["message"])
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error starting training: {str(e)}")


@router.get("/status/{session_id}")
async def get_training_status(session_id: str):
    """
    Get real-time training status
    
    Returns:
    - session_id: Training session ID
    - status: "training" | "completed" | "failed" | "cancelled"
    - progress: 0-100%
    - current_round: Current FL round
    - total_rounds: Total FL rounds
    - num_clients: Number of participating clients
    - metrics: Recent training metrics
    """
    try:
        status = fl_manager.get_status(session_id)
        
        if not status:
            raise HTTPException(status_code=404, detail="Session not found")
        
        return status
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting status: {str(e)}")


@router.get("/history/{session_id}")
async def get_training_history(session_id: str):
    """
    Get complete training history for a session
    
    Returns:
    - List of metrics for each epoch/round
    - Includes accuracy, loss, timestamps
    """
    try:
        history = fl_manager.get_history(session_id)
        
        if history is None:
            raise HTTPException(status_code=404, detail="Session not found")
        
        return {
            "session_id": session_id,
            "metrics": history,
            "total_records": len(history)
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting history: {str(e)}")


@router.post("/cancel/{session_id}")
async def cancel_training(session_id: str):
    """
    Cancel active training
    """
    try:
        result = fl_manager.cancel_training(session_id)
        
        if result["success"]:
            return result
        else:
            raise HTTPException(status_code=404, detail=result["message"])
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error cancelling training: {str(e)}")


@router.get("/info")
async def get_fl_info():
    """
    Get general FL system information
    """
    return {
        "system": "Federated Learning Training",
        "framework": "Flower",
        "model": "ResNet18",
        "num_classes": 4,
        "classes": ["Normal", "Cyst", "Stone", "Tumor"],
        "privacy_features": [
            "No data centralization",
            "Only weights shared",
            "HIPAA Compliant"
        ],
        "api_version": "1.0.0",
        "endpoints": {
            "start": "POST /api/fl-training/start",
            "status": "GET /api/fl-training/status/{session_id}",
            "history": "GET /api/fl-training/history/{session_id}",
            "cancel": "POST /api/fl-training/cancel/{session_id}",
            "latest": "GET /api/fl-training/latest",
            "info": "GET /api/fl-training/info"
        }
    }


@router.get("/latest")
async def get_latest_training():
    """
    Get the latest training session (for loading previous results)
    
    Returns:
    - session_id: Latest session ID
    - status: Session status
    - progress: Training progress
    - metrics: Training metrics
    - started_at: Session start time
    - completed_at: Session completion time (if completed)
    """
    try:
        latest = fl_manager.get_latest_session()
        
        if not latest:
            return {"error": "No training sessions found", "data": None}
        
        return {"error": None, "data": latest}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting latest session: {str(e)}")
