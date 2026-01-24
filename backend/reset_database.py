#!/usr/bin/env python3
"""
Database Reset Script
Resets the database with updated schema (Patient.id changed from Integer to String)
"""
import os
from pathlib import Path

# Get database file path
db_file = Path(__file__).parent / "ckd_health.db"

if db_file.exists():
    print(f"Found existing database: {db_file}")
    confirm = input("This will DELETE all existing data. Continue? (yes/no): ")

    if confirm.lower() == 'yes':
        os.remove(db_file)
        print("✅ Database deleted successfully")
        print("\nNext steps:")
        print("1. Run the backend server to recreate the database with new schema:")
        print("   python -m uvicorn app.main:app --reload")
        print("\n2. Or use the start script:")
        print("   ./run_all.sh")
    else:
        print("❌ Operation cancelled")
else:
    print(f"No database found at {db_file}")
    print("Database will be created automatically when you start the backend server")
