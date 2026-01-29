"""Seed database with dummy doctors for testing"""
import sys
sys.path.insert(0, '.')

from app.models.database import SessionLocal, Doctor, init_db
from datetime import datetime

# Dummy doctors data - realistic for kidney health application
DUMMY_DOCTORS = [
    {
        "id": "doc_001",
        "name": "Sarah Ahmed",
        "email": "sarah.ahmed@hospital.pk",
        "specialization": "Nephrologist",
        "experience_years": 12,
        "hospital": "Shifa International Hospital, Islamabad",
        "phone": "+92-321-1234567",
        "bio": "Specialized in chronic kidney disease management and dialysis. Fellowship trained from Johns Hopkins University.",
        "rating": 4.8,
        "review_count": 156,
        "is_available": "available"
    },
    {
        "id": "doc_002",
        "name": "Muhammad Hassan",
        "email": "m.hassan@kidney.pk",
        "specialization": "Urologist",
        "experience_years": 15,
        "hospital": "Aga Khan University Hospital, Karachi",
        "phone": "+92-333-9876543",
        "bio": "Expert in kidney stone treatment, minimally invasive surgery, and urological cancers. Over 2000 successful surgeries.",
        "rating": 4.9,
        "review_count": 234,
        "is_available": "available"
    },
    {
        "id": "doc_003",
        "name": "Fatima Khan",
        "email": "fatima.khan@medical.pk",
        "specialization": "General Physician",
        "experience_years": 8,
        "hospital": "Combined Military Hospital, Lahore",
        "phone": "+92-300-5551234",
        "bio": "Primary care physician with special interest in preventive nephrology and early CKD detection.",
        "rating": 4.6,
        "review_count": 89,
        "is_available": "available"
    },
    {
        "id": "doc_004",
        "name": "Ali Raza",
        "email": "ali.raza@oncology.pk",
        "specialization": "Oncologist",
        "experience_years": 18,
        "hospital": "Shaukat Khanum Memorial Cancer Hospital",
        "phone": "+92-42-35905000",
        "bio": "Specialized in renal cell carcinoma and kidney tumors. Pioneer in targeted therapy for kidney cancer in Pakistan.",
        "rating": 4.9,
        "review_count": 312,
        "is_available": "available"
    },
    {
        "id": "doc_005",
        "name": "Ayesha Malik",
        "email": "ayesha.malik@surgery.pk",
        "specialization": "Surgeon",
        "experience_years": 14,
        "hospital": "Pakistan Kidney & Liver Institute, Lahore",
        "phone": "+92-321-8887766",
        "bio": "Transplant surgeon specializing in kidney transplants. Over 500 successful transplant surgeries performed.",
        "rating": 4.7,
        "review_count": 198,
        "is_available": "available"
    },
    {
        "id": "doc_006",
        "name": "Usman Tariq",
        "email": "usman.tariq@radiology.pk",
        "specialization": "Radiologist",
        "experience_years": 10,
        "hospital": "Doctors Hospital, Lahore",
        "phone": "+92-300-1112233",
        "bio": "Diagnostic radiologist expert in CT scans, ultrasound, and MRI for kidney and urological conditions.",
        "rating": 4.5,
        "review_count": 67,
        "is_available": "available"
    },
    {
        "id": "doc_007",
        "name": "Zainab Hussain",
        "email": "zainab.hussain@nephro.pk",
        "specialization": "Nephrologist",
        "experience_years": 9,
        "hospital": "National Institute of Kidney Diseases, Karachi",
        "phone": "+92-311-4445566",
        "bio": "Pediatric nephrologist with expertise in childhood kidney diseases and congenital abnormalities.",
        "rating": 4.8,
        "review_count": 145,
        "is_available": "available"
    },
    {
        "id": "doc_008",
        "name": "Imran Qureshi",
        "email": "imran.qureshi@uro.pk",
        "specialization": "Urologist",
        "experience_years": 20,
        "hospital": "Jinnah Hospital, Lahore",
        "phone": "+92-322-7778899",
        "bio": "Senior urologist specializing in complex kidney stone cases and laparoscopic surgery. Department head with 25+ years experience.",
        "rating": 4.9,
        "review_count": 421,
        "is_available": "available"
    },
    {
        "id": "doc_009",
        "name": "Nadia Aziz",
        "email": "nadia.aziz@internal.pk",
        "specialization": "Internal Medicine",
        "experience_years": 11,
        "hospital": "Services Hospital, Lahore",
        "phone": "+92-333-2223344",
        "bio": "Internal medicine specialist focusing on diabetes-related kidney complications and hypertensive nephropathy.",
        "rating": 4.6,
        "review_count": 112,
        "is_available": "available"
    },
    {
        "id": "doc_010",
        "name": "Bilal Ahmad",
        "email": "bilal.ahmad@emergency.pk",
        "specialization": "Emergency Medicine",
        "experience_years": 7,
        "hospital": "Mayo Hospital, Lahore",
        "phone": "+92-300-9998877",
        "bio": "Emergency physician trained in acute kidney injury management and critical care nephrology.",
        "rating": 4.4,
        "review_count": 56,
        "is_available": "available"
    },
    {
        "id": "doc_011",
        "name": "Hira Shahid",
        "email": "hira.shahid@general.pk",
        "specialization": "General Physician",
        "experience_years": 5,
        "hospital": "Hameed Latif Hospital, Lahore",
        "phone": "+92-321-5556677",
        "bio": "Young and dedicated physician with focus on preventive care and early kidney disease screening.",
        "rating": 4.5,
        "review_count": 43,
        "is_available": "available"
    },
    {
        "id": "doc_012",
        "name": "Kashif Mehmood",
        "email": "kashif.mehmood@surgeon.pk",
        "specialization": "Surgeon",
        "experience_years": 16,
        "hospital": "Doctors Hospital & Medical Centre, Karachi",
        "phone": "+92-312-6667788",
        "bio": "General surgeon with sub-specialization in retroperitoneal surgery and kidney tumor removal.",
        "rating": 4.7,
        "review_count": 189,
        "is_available": "busy"
    },
]


def seed_doctors():
    """Add dummy doctors to database"""
    init_db()
    db = SessionLocal()

    try:
        added = 0
        updated = 0

        for doc_data in DUMMY_DOCTORS:
            # Check if doctor already exists
            existing = db.query(Doctor).filter(Doctor.id == doc_data["id"]).first()

            if existing:
                # Update existing doctor
                for key, value in doc_data.items():
                    setattr(existing, key, value)
                existing.updated_at = datetime.utcnow()
                updated += 1
            else:
                # Create new doctor
                doctor = Doctor(**doc_data)
                db.add(doctor)
                added += 1

        db.commit()
        print(f"Successfully seeded doctors: {added} added, {updated} updated")
        print(f"Total doctors in database: {db.query(Doctor).count()}")

        # Print summary
        print("\nDoctors by specialization:")
        specializations = db.query(Doctor.specialization).distinct().all()
        for (spec,) in specializations:
            count = db.query(Doctor).filter(Doctor.specialization == spec).count()
            print(f"  - {spec}: {count}")

    except Exception as e:
        db.rollback()
        print(f"Error seeding doctors: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_doctors()
