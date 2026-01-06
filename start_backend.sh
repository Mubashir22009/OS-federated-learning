#!/bin/bash
cd /home/ahmad/Desktop/haseeb_friend_project/CKD_FYP/backend
/home/ahmad/Desktop/haseeb_friend_project/CKD_FYP/.venv/bin/python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
