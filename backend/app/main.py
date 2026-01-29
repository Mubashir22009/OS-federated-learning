"""Main FastAPI application"""
import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager

from app.config import get_settings

# API Key for basic auth
API_KEY = os.getenv("API_KEY", "ckd-local-dev-key-2024")
from app.models.database import init_db
from app.routes import reports, analysis, prediction, unified_chat, fl_training, doctors

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events"""
    # Startup
    print("🚀 Initializing CKD Health Assistant Backend...")
    init_db()
    print("✅ Database initialized")
    
    # Load FL model
    prediction.initialize_model()
    
    print(f"✅ Server running on {settings.api_host}:{settings.api_port}")
    
    yield
    
    # Shutdown
    print("👋 Shutting down...")


# Create FastAPI app
app = FastAPI(
    title=settings.api_title,
    version=settings.api_version,
    description="Backend API for CKD Health Assistant - Chatbot, Report Upload, and AI Analysis",
    lifespan=lifespan
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify frontend URLs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def verify_api_key_middleware(request: Request, call_next):
    """Check API key for all /api/* routes"""
    # Skip auth for health checks and docs
    if request.url.path in ["/", "/health", "/docs", "/redoc", "/openapi.json"]:
        return await call_next(request)

    # Skip auth for OPTIONS requests (CORS preflight)
    if request.method == "OPTIONS":
        return await call_next(request)

    # Skip auth for file viewing endpoint (allows direct browser access)
    if request.url.path.startswith("/api/reports/view/"):
        return await call_next(request)

    # Check API key for /api/* routes
    if request.url.path.startswith("/api"):
        api_key = request.headers.get("X-API-Key")
        if not api_key or api_key != API_KEY:
            # Return 401 with CORS headers to prevent CORS errors in browser
            return JSONResponse(
                status_code=401,
                content={"detail": "Invalid or missing API key"},
                headers={
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Methods": "*",
                    "Access-Control-Allow-Headers": "*",
                }
            )

    return await call_next(request)

# Include routers
app.include_router(unified_chat.router)
app.include_router(reports.router)
app.include_router(analysis.router)
app.include_router(prediction.router)
app.include_router(fl_training.router)
app.include_router(doctors.router)


@app.get("/")
async def root():
    """Root endpoint - health check"""
    return {
        "status": "healthy",
        "service": "CKD Health Assistant API",
        "version": settings.api_version,
        "endpoints": {
            "chat": "/api/chat (Unified: RAG + Symptom Analysis)",
            "reports": "/api/reports",
            "analysis": "/api/analysis",
            "prediction": "/api/prediction",
            "docs": "/docs",
            "redoc": "/redoc"
        },
        "features": {
            "rag_chatbot": "Enabled - Upload PDFs and ask questions",
            "symptom_analysis": "Enabled - Describe symptoms for recommendations",
            "ct_scan_analysis": "Enabled - Upload CT scans for diagnosis",
            "intelligent_routing": "Enabled - Auto-switches between RAG and symptom analysis"
        }
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": "2026-01-04",
        "database": "connected",
        "chatbot": "active"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.api_host,
        port=settings.api_port,
        reload=settings.debug
    )
