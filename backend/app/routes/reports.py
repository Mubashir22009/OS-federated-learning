"""Report upload and management routes"""
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session
from pathlib import Path
import shutil
from datetime import datetime
from typing import List

from app.models.database import get_db, MedicalReport, Patient
from app.models.schemas import ReportUploadResponse
from app.config import get_settings

router = APIRouter(prefix="/api/reports", tags=["Reports"])
settings = get_settings()

# Ensure upload directory exists
Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)


@router.post("/upload", response_model=ReportUploadResponse)
async def upload_report(
    file: UploadFile = File(...),
    patient_id: int = None,
    report_type: str = "ultrasound",
    db: Session = Depends(get_db)
):
    """
    Upload a medical report image
    
    - **file**: Image file (JPEG, PNG, PDF)
    - **patient_id**: Patient ID (optional)
    - **report_type**: Type of report (ultrasound, ct_scan, blood_test, urine_test)
    """
    try:
        # Validate file extension
        file_ext = Path(file.filename).suffix.lower()
        if file_ext not in settings.allowed_extensions:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid file type. Allowed: {', '.join(settings.allowed_extensions)}"
            )
        
        # Validate file size
        file.file.seek(0, 2)  # Seek to end
        file_size = file.file.tell()
        file.file.seek(0)  # Reset to beginning
        
        if file_size > settings.max_upload_size:
            raise HTTPException(
                status_code=400,
                detail=f"File too large. Max size: {settings.max_upload_size / 1024 / 1024}MB"
            )
        
        # Generate unique filename
        timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
        safe_filename = f"{timestamp}_{file.filename}"
        file_path = Path(settings.upload_dir) / safe_filename
        
        # Save file
        with file_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Create database entry
        db_report = MedicalReport(
            patient_id=patient_id,
            report_type=report_type,
            file_path=str(file_path),
            original_filename=file.filename,
            upload_date=datetime.utcnow()
        )
        db.add(db_report)
        db.commit()
        db.refresh(db_report)
        
        return ReportUploadResponse(
            report_id=db_report.id,
            filename=file.filename,
            report_type=report_type,
            upload_date=db_report.upload_date,
            message="Report uploaded successfully"
        )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error uploading report: {str(e)}")


@router.get("/patient/{patient_id}")
async def get_patient_reports(
    patient_id: int,
    db: Session = Depends(get_db)
):
    """
    Get all reports for a patient
    
    - **patient_id**: Patient ID
    """
    try:
        reports = db.query(MedicalReport).filter(
            MedicalReport.patient_id == patient_id
        ).order_by(MedicalReport.upload_date.desc()).all()
        
        return {
            "patient_id": patient_id,
            "report_count": len(reports),
            "reports": [
                {
                    "report_id": report.id,
                    "report_type": report.report_type,
                    "filename": report.original_filename,
                    "upload_date": report.upload_date,
                    "has_prediction": len(report.predictions) > 0
                }
                for report in reports
            ]
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving reports: {str(e)}")


@router.get("/{report_id}")
async def get_report_details(
    report_id: int,
    db: Session = Depends(get_db)
):
    """
    Get details of a specific report
    
    - **report_id**: Report ID
    """
    try:
        report = db.query(MedicalReport).filter(
            MedicalReport.id == report_id
        ).first()
        
        if not report:
            raise HTTPException(status_code=404, detail="Report not found")
        
        return {
            "report_id": report.id,
            "patient_id": report.patient_id,
            "report_type": report.report_type,
            "filename": report.original_filename,
            "upload_date": report.upload_date,
            "file_path": report.file_path,
            "predictions": [
                {
                    "prediction": pred.prediction,
                    "confidence": pred.confidence,
                    "model_version": pred.model_version,
                    "analyzed_at": pred.analyzed_at
                }
                for pred in report.predictions
            ]
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving report: {str(e)}")


@router.delete("/{report_id}")
async def delete_report(
    report_id: int,
    db: Session = Depends(get_db)
):
    """
    Delete a report
    
    - **report_id**: Report ID
    """
    try:
        report = db.query(MedicalReport).filter(
            MedicalReport.id == report_id
        ).first()
        
        if not report:
            raise HTTPException(status_code=404, detail="Report not found")
        
        # Delete file
        file_path = Path(report.file_path)
        if file_path.exists():
            file_path.unlink()
        
        # Delete from database
        db.delete(report)
        db.commit()
        
        return {"message": "Report deleted successfully"}
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error deleting report: {str(e)}")
