"""Doctor management and recommendation routes"""
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel

from app.models.database import get_db, Doctor, DOCTOR_SPECIALIZATIONS

router = APIRouter(prefix="/api/doctors", tags=["Doctors"])


# Pydantic models for request/response
class DoctorCreate(BaseModel):
    id: str  # Firebase UID
    name: str
    email: str
    specialization: str
    experience_years: Optional[int] = None
    hospital: Optional[str] = None
    phone: Optional[str] = None
    profile_image: Optional[str] = None
    bio: Optional[str] = None


class DoctorUpdate(BaseModel):
    name: Optional[str] = None
    specialization: Optional[str] = None
    experience_years: Optional[int] = None
    hospital: Optional[str] = None
    phone: Optional[str] = None
    profile_image: Optional[str] = None
    bio: Optional[str] = None
    is_available: Optional[str] = None


class DoctorResponse(BaseModel):
    id: str
    name: str
    email: str
    specialization: str
    experience_years: Optional[int]
    hospital: Optional[str]
    phone: Optional[str]
    profile_image: Optional[str]
    bio: Optional[str]
    is_available: str
    rating: float
    review_count: int

    class Config:
        from_attributes = True


# Mapping of predictions to recommended specializations
PREDICTION_TO_SPECIALIZATIONS = {
    "Normal": ["General Physician"],
    "Cyst": ["Nephrologist", "Urologist", "General Physician"],
    "Stone": ["Urologist", "Nephrologist", "Surgeon"],
    "Tumor": ["Oncologist", "Nephrologist", "Surgeon", "Urologist"],
}

# Severity levels for each prediction
PREDICTION_SEVERITY = {
    "Normal": "low",
    "Cyst": "medium",
    "Stone": "medium",
    "Tumor": "high",
}


@router.get("/specializations")
async def get_specializations():
    """Get list of available doctor specializations"""
    return {
        "specializations": DOCTOR_SPECIALIZATIONS
    }


@router.post("/register")
async def register_doctor(
    doctor_data: DoctorCreate,
    db: Session = Depends(get_db)
):
    """
    Register a new doctor or update existing doctor profile
    """
    try:
        # Check if doctor already exists
        existing_doctor = db.query(Doctor).filter(Doctor.id == doctor_data.id).first()

        if existing_doctor:
            # Update existing doctor
            for field, value in doctor_data.model_dump(exclude_unset=True).items():
                if value is not None:
                    setattr(existing_doctor, field, value)
            existing_doctor.updated_at = datetime.utcnow()
            db.commit()
            db.refresh(existing_doctor)
            return {
                "message": "Doctor profile updated successfully",
                "doctor": existing_doctor
            }

        # Create new doctor
        new_doctor = Doctor(**doctor_data.model_dump())
        db.add(new_doctor)
        db.commit()
        db.refresh(new_doctor)

        return {
            "message": "Doctor registered successfully",
            "doctor": new_doctor
        }

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error registering doctor: {str(e)}")


@router.get("/profile/{doctor_id}")
async def get_doctor_profile(
    doctor_id: str,
    db: Session = Depends(get_db)
):
    """Get a specific doctor's profile"""
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    return {
        "id": doctor.id,
        "name": doctor.name,
        "email": doctor.email,
        "specialization": doctor.specialization,
        "experience_years": doctor.experience_years,
        "hospital": doctor.hospital,
        "phone": doctor.phone,
        "profile_image": doctor.profile_image,
        "bio": doctor.bio,
        "is_available": doctor.is_available,
        "rating": doctor.rating,
        "review_count": doctor.review_count,
    }


@router.put("/profile/{doctor_id}")
async def update_doctor_profile(
    doctor_id: str,
    updates: DoctorUpdate,
    db: Session = Depends(get_db)
):
    """Update a doctor's profile"""
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    for field, value in updates.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(doctor, field, value)

    doctor.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(doctor)

    return {
        "message": "Profile updated successfully",
        "doctor": doctor
    }


@router.get("/all")
async def get_all_doctors(
    specialization: Optional[str] = None,
    is_available: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    Get all doctors, optionally filtered by specialization or availability
    """
    query = db.query(Doctor)

    if specialization:
        query = query.filter(Doctor.specialization == specialization)

    if is_available:
        query = query.filter(Doctor.is_available == is_available)

    doctors = query.order_by(Doctor.rating.desc()).all()

    return {
        "count": len(doctors),
        "doctors": [
            {
                "id": d.id,
                "name": d.name,
                "email": d.email,
                "specialization": d.specialization,
                "experience_years": d.experience_years,
                "hospital": d.hospital,
                "profile_image": d.profile_image,
                "is_available": d.is_available,
                "rating": d.rating,
                "review_count": d.review_count,
            }
            for d in doctors
        ]
    }


@router.get("/recommend/{prediction}")
async def recommend_doctors(
    prediction: str,
    limit: int = 3,
    db: Session = Depends(get_db)
):
    """
    Recommend doctors based on AI prediction result

    - **prediction**: The AI prediction (Normal, Cyst, Stone, Tumor)
    - **limit**: Maximum number of doctors to return (default: 3)
    """
    # Normalize prediction
    prediction = prediction.capitalize()

    if prediction not in PREDICTION_TO_SPECIALIZATIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid prediction. Must be one of: {list(PREDICTION_TO_SPECIALIZATIONS.keys())}"
        )

    # Get recommended specializations for this prediction
    recommended_specs = PREDICTION_TO_SPECIALIZATIONS[prediction]
    severity = PREDICTION_SEVERITY[prediction]

    # Get recommendation reason
    recommendation_reasons = {
        "Normal": "Your scan appears normal. A general physician can review the results and provide routine care advice.",
        "Cyst": "A kidney cyst has been detected. A nephrologist or urologist specializes in kidney conditions and can evaluate if treatment is needed.",
        "Stone": "A kidney stone has been detected. A urologist specializes in treating kidney stones and can recommend the best treatment option (medication, lithotripsy, or surgery).",
        "Tumor": "An abnormal growth has been detected. It's important to consult with specialists including an oncologist for proper evaluation and treatment planning.",
    }

    # Query doctors with matching specializations, prioritized by order
    recommended_doctors = []

    for spec in recommended_specs:
        if len(recommended_doctors) >= limit:
            break

        doctors = db.query(Doctor).filter(
            Doctor.specialization == spec,
            Doctor.is_available == "available"
        ).order_by(Doctor.rating.desc()).limit(limit - len(recommended_doctors)).all()

        for doc in doctors:
            if doc.id not in [d["id"] for d in recommended_doctors]:
                recommended_doctors.append({
                    "id": doc.id,
                    "name": doc.name,
                    "specialization": doc.specialization,
                    "experience_years": doc.experience_years,
                    "hospital": doc.hospital,
                    "profile_image": doc.profile_image,
                    "rating": doc.rating,
                    "review_count": doc.review_count,
                    "why_recommended": f"Specializes in {doc.specialization.lower()} - recommended for {prediction.lower()} conditions"
                })

    return {
        "prediction": prediction,
        "severity": severity,
        "reason": recommendation_reasons[prediction],
        "recommended_specializations": recommended_specs,
        "recommended_doctors": recommended_doctors,
        "total_found": len(recommended_doctors),
    }


@router.get("/by-specialization/{specialization}")
async def get_doctors_by_specialization(
    specialization: str,
    db: Session = Depends(get_db)
):
    """Get all doctors with a specific specialization"""
    doctors = db.query(Doctor).filter(
        Doctor.specialization == specialization
    ).order_by(Doctor.rating.desc()).all()

    return {
        "specialization": specialization,
        "count": len(doctors),
        "doctors": [
            {
                "id": d.id,
                "name": d.name,
                "email": d.email,
                "specialization": d.specialization,
                "experience_years": d.experience_years,
                "hospital": d.hospital,
                "profile_image": d.profile_image,
                "is_available": d.is_available,
                "rating": d.rating,
                "review_count": d.review_count,
            }
            for d in doctors
        ]
    }
