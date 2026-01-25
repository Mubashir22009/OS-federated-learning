"""Report upload and management routes"""
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends, Form
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from pathlib import Path
import shutil
from datetime import datetime
from typing import List
import mimetypes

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
    patient_id: str = Form(...),
    report_type: str = Form("general"),
    db: Session = Depends(get_db)
):
    """
    Upload a medical report (image or PDF)

    - **file**: Medical report file (JPEG, PNG, PDF)
    - **patient_id**: Patient ID (can be string like 'P8492' or numeric ID)
    - **report_type**: Type of report (ultrasound, ct_scan, blood_test, urine_test, general)
    """
    try:
        # Debug logging
        print(f"[UPLOAD] Received upload request - patient_id: '{patient_id}', file: '{file.filename}', report_type: '{report_type}'")

        # Validate patient_id is provided
        if not patient_id:
            raise HTTPException(
                status_code=400,
                detail="patient_id is required"
            )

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

        # Get or create patient record
        patient = db.query(Patient).filter(Patient.id == patient_id).first()
        if not patient:
            # Create new patient record if doesn't exist
            patient = Patient(id=patient_id)
            db.add(patient)
            db.commit()
            db.refresh(patient)

        # Create patient-specific directory
        patient_dir = Path(settings.upload_dir) / f"patient_{patient_id}"
        patient_dir.mkdir(parents=True, exist_ok=True)

        # Generate unique filename with timestamp
        timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
        safe_filename = f"{timestamp}_{file.filename}"
        file_path = patient_dir / safe_filename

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

        print(f"[UPLOAD] Successfully saved report id={db_report.id} for patient_id='{patient_id}'")

        return ReportUploadResponse(
            report_id=db_report.id,
            filename=file.filename,
            report_type=report_type,
            upload_date=db_report.upload_date,
            message=f"Report uploaded successfully for patient {patient_id}"
        )

    except HTTPException:
        raise
    except Exception as e:
        # Clean up file if database operation failed
        if 'file_path' in locals() and Path(file_path).exists():
            Path(file_path).unlink()
        raise HTTPException(status_code=500, detail=f"Error uploading report: {str(e)}")


@router.get("/patient/{patient_id}")
async def get_patient_reports(
    patient_id: str,
    db: Session = Depends(get_db)
):
    """
    Get all reports for a patient

    - **patient_id**: Patient ID (string, e.g., 'P2723')
    """
    try:
        # Debug logging
        print(f"[GET_REPORTS] Fetching reports for patient_id: '{patient_id}'")

        reports = db.query(MedicalReport).filter(
            MedicalReport.patient_id == patient_id
        ).order_by(MedicalReport.upload_date.desc()).all()

        print(f"[GET_REPORTS] Found {len(reports)} reports for patient_id: '{patient_id}'")

        # Also check what patient_ids exist in the database for debugging
        all_reports = db.query(MedicalReport).all()
        existing_patient_ids = set([r.patient_id for r in all_reports])
        print(f"[GET_REPORTS] All patient_ids in database: {existing_patient_ids}")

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


@router.get("/debug/all")
async def debug_get_all_reports(db: Session = Depends(get_db)):
    """
    DEBUG: Get all reports in database with their patient_ids
    """
    try:
        reports = db.query(MedicalReport).all()
        return {
            "total_reports": len(reports),
            "reports": [
                {
                    "report_id": r.id,
                    "patient_id": r.patient_id,
                    "filename": r.original_filename,
                    "upload_date": str(r.upload_date)
                }
                for r in reports
            ]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")


@router.get("/view/{report_id}")
async def view_report(
    report_id: int,
    download: bool = False,
    db: Session = Depends(get_db)
):
    """
    View/Download a report file

    - **report_id**: Report ID
    - **download**: If true, triggers download. If false, displays inline in browser
    """
    try:
        report = db.query(MedicalReport).filter(
            MedicalReport.id == report_id
        ).first()

        if not report:
            raise HTTPException(status_code=404, detail="Report not found")

        file_path = Path(report.file_path)
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="Report file not found on server")

        # Determine media type
        media_type, _ = mimetypes.guess_type(str(file_path))
        if not media_type:
            media_type = "application/octet-stream"

        # Return file
        # When download=True, set filename to trigger download
        # When download=False, don't set filename to display inline
        if download:
            return FileResponse(
                path=str(file_path),
                media_type=media_type,
                filename=report.original_filename
            )
        else:
            return FileResponse(
                path=str(file_path),
                media_type=media_type
            )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving report: {str(e)}")
