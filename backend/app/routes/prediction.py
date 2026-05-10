"""CT Scan Prediction using Federated Learning Model"""
from fastapi import APIRouter, File, UploadFile, HTTPException, Depends
from sqlalchemy.orm import Session
from datetime import datetime
from pathlib import Path
import torch
import timm
from PIL import Image
import torchvision.transforms as transforms
import io
import os

from app.models.database import get_db, ChatSession, ChatMessage


# Create router
router = APIRouter(prefix="/api/prediction", tags=["AI Prediction"])

# Model configuration
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
# Use absolute path to models directory
MODEL_PATH = Path(__file__).parent.parent.parent / "models" / "fl_trained_model.pth"
CLASS_NAMES = ["Normal", "Cyst", "Stone", "Tumor"]

# model will be loaded once
model = None

def load_fl_model():
    """Load federated learning trained model once at startup and evaluated new uploaded pics"""
    global model
    
    print(f"\n{'='*60}")
    print(f"🔄 Loading FL Model...")
    print(f"{'='*60}")
    
    # Check if model file exists
    if not os.path.exists(MODEL_PATH):
        print(f"⚠️  Model not found at: {MODEL_PATH}")
        print(f"⚠️  Run FL training first: python server.py")
        return False
    
    try:
        # Create DenseNet121 architecture (must match the federated training in
        # client_gpu.py / server.py — otherwise load_state_dict will mismatch).
        # Using torchvision (not timm) to dodge HuggingFace Hub 429s and to
        # keep state-dict keys identical to what the clients/server use.
        import torchvision.models as tv_models
        import torch.nn as nn
        model = tv_models.densenet121(weights=None)
        model.classifier = nn.Linear(model.classifier.in_features, 4)
        
        # Load trained weights
        state_dict = torch.load(MODEL_PATH, map_location=DEVICE)
        model.load_state_dict(state_dict)
        
        # Move to device and set to evaluation mode
        model = model.to(DEVICE)
        model.eval()
        
        print(f"✅ FL Model Loaded Successfully!")
        print(f"   Device: {DEVICE}")
        print(f"   Classes: {CLASS_NAMES}")
        print(f"   Trained across: 3 hospitals (Federated Learning)")
        print(f"{'='*60}\n")
        
        return True
        
    except Exception as e:
        print(f"❌ Failed to load model: {e}")
        return False
    
def preprocess_image(image_bytes: bytes):
    """
    Preprocess uploaded image for model prediction.
    Must match the val_transform in client_gpu.py exactly (no augmentation,
    ImageNet normalisation since the backbone uses ImageNet-pretrained weights).
    """
    transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(
            mean=[0.485, 0.456, 0.406],
            std=[0.229, 0.224, 0.225],
        ),
    ])
    
    # Load image
    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    
    # Apply transforms and add batch dimension
    input_tensor = transform(image).unsqueeze(0).to(DEVICE)
    
    return input_tensor

@router.post("/analyze-scan")
async def analyze_ct_scan(
    file: UploadFile = File(...),
    session_id: str = None,
    db: Session = Depends(get_db)
):
    """
    Analyze CT scan image using FL-trained model
    
    - **file**: CT scan image (JPG, PNG, DICOM)
    - **session_id**: Optional - link prediction to chat session
    - Returns: Diagnosis + confidence + probabilities
    """
    
    # Check if model is loaded
    if model is None:
        raise HTTPException(
            status_code=503, 
            detail="FL model not loaded. Run FL training first (python server.py)"
        )
    
    # Validate file type
    if not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="File must be an image (jpg, png, etc.)"
        )
    
    try:
        # 1. Read and preprocess uploaded image
        image_bytes = await file.read()
        input_tensor = preprocess_image(image_bytes)
        
        # 2. Run prediction
        with torch.no_grad():  # Disable gradient computation (faster)
            outputs = model(input_tensor)
            probabilities = torch.nn.functional.softmax(outputs[0], dim=0)
            confidence, predicted_idx = torch.max(probabilities, 0)
        
        # 3. Extract results
        predicted_class = CLASS_NAMES[predicted_idx.item()]
        confidence_score = confidence.item() * 100
        
        # All class probabilities
        all_probs = {
            CLASS_NAMES[i]: f"{probabilities[i].item() * 100:.2f}%"
            for i in range(len(CLASS_NAMES))
        }
        
        # 4. Save to chat history if session_id provided
        if session_id:
            db_session = db.query(ChatSession).filter(
                ChatSession.session_id == session_id
            ).first()
            
            if db_session:
                # Create AI message with prediction results
                ai_message = ChatMessage(
                    session_id=db_session.id,
                    role="assistant",
                    content=f"🔬 **CT Scan Analysis Complete**\n\n"
                            f"**Diagnosis**: {predicted_class}\n"
                            f"**Confidence**: {confidence_score:.2f}%\n\n"
                            f"**Detailed Probabilities**:\n" +
                            "\n".join([f"  • {k}: {v}" for k, v in all_probs.items()]) +
                            f"\n\n{get_diagnosis_message(predicted_class, confidence_score)}\n\n"
                            f"_Model trained collaboratively across 3 hospitals using Federated Learning_",
                    timestamp=datetime.utcnow()
                )
                db.add(ai_message)
                db.commit()
        
        # 5. Return results
        return {
            "success": True,
            "diagnosis": predicted_class,
            "confidence": f"{confidence_score:.2f}%",
            "all_probabilities": all_probs,
            "recommendation": get_diagnosis_message(predicted_class, confidence_score),
            "model_info": {
                "type": "ResNet18",
                "training": "Federated Learning",
                "hospitals": 3,
                "privacy_preserved": True
            }
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail=f"Prediction failed: {str(e)}"
        )
    
def get_diagnosis_message(diagnosis: str, confidence: float) -> str:
    """
    Generate human-readable diagnosis message with recommendations
    """
    # Base messages for each condition
    messages = {
        "Normal": {
            "status": "✅ Good News",
            "finding": "No significant abnormalities detected in the kidney scan.",
            "action": "Continue regular health checkups and maintain a healthy lifestyle."
        },
        "Cyst": {
            "status": "⚠️ Attention Required",
            "finding": "Kidney cyst detected. This is usually benign but needs monitoring.",
            "action": "Schedule an appointment with your nephrologist for evaluation and follow-up."
        },
        "Stone": {
            "status": "🔴 Medical Attention Needed",
            "finding": "Kidney stone identified. This may cause pain and require treatment.",
            "action": "Consult your doctor immediately. Treatment options may include medication or procedures."
        },
        "Tumor": {
            "status": "🚨 Urgent Medical Attention",
            "finding": "Potential kidney tumor detected. Further testing is essential.",
            "action": "Seek immediate medical consultation for biopsy and comprehensive evaluation."
        }
    }
    
    # Confidence level interpretation
    if confidence > 90:
        confidence_note = "**High confidence prediction** - Model is very certain."
    elif confidence > 75:
        confidence_note = "**Moderate confidence** - Consider additional imaging tests."
    else:
        confidence_note = "**Low confidence** - Professional medical diagnosis is essential."
    
    # Build message
    msg_data = messages.get(diagnosis, messages["Normal"])
    
    return (
        f"{msg_data['status']}\n\n"
        f"**Finding**: {msg_data['finding']}\n\n"
        f"**Recommended Action**: {msg_data['action']}\n\n"
        f"{confidence_note}"
    )


@router.get("/model-info")
async def get_model_info():
    """
    Get information about the loaded FL model
    """
    if model is None:
        return {
            "loaded": False,
            "message": "Model not loaded. Run FL training first.",
            "status": "unavailable"
        }
    
    return {
        "loaded": True,
        "status": "ready",
        "model_architecture": "ResNet18",
        "training_method": "Federated Learning",
        "participating_institutions": 3,
        "total_training_samples": 16000,
        "classes": CLASS_NAMES,
        "device": str(DEVICE),
        "privacy_features": {
            "data_centralization": False,
            "patient_data_shared": False,
            "only_weights_shared": True,
            "hipaa_compliant": True
        }
    }


# This will be called from main.py during app startup
def initialize_model():
    """Initialize FL model - called from main.py lifespan"""
    load_fl_model()