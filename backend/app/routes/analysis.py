"""AI analysis placeholder routes"""
from fastapi import APIRouter

router = APIRouter(prefix="/api/analysis", tags=["Analysis"])


@router.get("/health")
async def analysis_health():
    """Health check for analysis service"""
    return {
        "status": "healthy",
        "message": "Analysis service is running. Use /api/prediction for CT scan analysis."
    }
