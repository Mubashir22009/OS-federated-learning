"""Medical knowledge base for CKD symptoms and test recommendations"""

# Symptom to test mapping
SYMPTOM_TEST_MAPPING = {
    # Urinary symptoms
    "blood in urine": ["urine_test", "ultrasound", "ct_scan"],
    "frequent urination": ["urine_test", "blood_test"],
    "painful urination": ["urine_test", "ultrasound"],
    "decreased urine output": ["blood_test", "urine_test", "ultrasound"],
    "foamy urine": ["urine_test", "blood_test"],
    "dark urine": ["urine_test", "blood_test"],
    
    # Pain symptoms
    "flank pain": ["ultrasound", "ct_scan", "urine_test"],
    "back pain": ["ultrasound", "ct_scan"],
    "abdominal pain": ["ultrasound", "ct_scan", "blood_test"],
    "kidney pain": ["ultrasound", "ct_scan", "blood_test"],
    
    # Swelling symptoms
    "swelling": ["blood_test", "urine_test", "ultrasound"],
    "leg swelling": ["blood_test", "urine_test"],
    "facial swelling": ["blood_test", "urine_test"],
    "ankle swelling": ["blood_test", "urine_test"],
    
    # General symptoms
    "fatigue": ["blood_test", "urine_test"],
    "nausea": ["blood_test", "urine_test"],
    "vomiting": ["blood_test", "urine_test"],
    "fever": ["blood_test", "urine_test", "ultrasound"],
    "weight loss": ["blood_test", "ct_scan"],
    "high blood pressure": ["blood_test", "urine_test"],
    "shortness of breath": ["blood_test", "chest_xray"],
}

# Test descriptions
TEST_DESCRIPTIONS = {
    "blood_test": {
        "name": "Blood Test (Serum Creatinine & BUN)",
        "purpose": "Measures kidney function by checking waste products in blood",
        "estimated_time": "1-2 days for results",
        "preparation": "Fasting may be required",
    },
    "urine_test": {
        "name": "Urinalysis & Urine Culture",
        "purpose": "Checks for protein, blood, bacteria, and other abnormalities",
        "estimated_time": "Same day to 3 days",
        "preparation": "Clean catch urine sample required",
    },
    "ultrasound": {
        "name": "Kidney Ultrasound",
        "purpose": "Non-invasive imaging to check kidney size, shape, and detect stones/cysts",
        "estimated_time": "Results available immediately",
        "preparation": "Drink water before exam",
    },
    "ct_scan": {
        "name": "CT Scan (Computed Tomography)",
        "purpose": "Detailed imaging to detect tumors, stones, or structural abnormalities",
        "estimated_time": "Same day results",
        "preparation": "May require contrast dye injection",
    },
    "chest_xray": {
        "name": "Chest X-Ray",
        "purpose": "Check for fluid buildup in lungs due to kidney failure",
        "estimated_time": "Same day results",
        "preparation": "No special preparation needed",
    },
}

# Risk level criteria
RISK_CRITERIA = {
    "critical": ["blood in urine", "severe pain", "no urine output", "fever with pain"],
    "high": ["persistent pain", "swelling", "high blood pressure", "decreased urine"],
    "medium": ["frequent urination", "mild pain", "fatigue", "nausea"],
    "low": ["occasional discomfort", "slight changes in urine color"],
}

# Initial greeting prompts
INITIAL_PROMPTS = [
    "Hello! I'm your CKD Health Assistant. I'll help you understand your kidney health concerns.",
    "To provide the best recommendations, I'll ask you a few questions about your symptoms.",
    "Please describe your symptoms in detail. When did they start? How severe are they?",
]

# Follow-up questions
FOLLOW_UP_QUESTIONS = {
    "pain": [
        "Where exactly is the pain located?",
        "On a scale of 1-10, how severe is the pain?",
        "When did the pain start?",
        "Is the pain constant or does it come and go?",
    ],
    "urination": [
        "How often do you urinate per day?",
        "Have you noticed any blood in your urine?",
        "Is urination painful?",
        "Has the color of your urine changed?",
    ],
    "swelling": [
        "Where is the swelling located?",
        "When did you first notice the swelling?",
        "Does the swelling get worse at certain times?",
        "Is the swelling accompanied by pain?",
    ],
    "general": [
        "Do you have any chronic conditions (diabetes, hypertension)?",
        "Are you currently taking any medications?",
        "Do you have a family history of kidney disease?",
        "How long have you had these symptoms?",
    ],
}

# CKD disease information
DISEASE_INFO = {
    "Normal": {
        "description": "No significant abnormalities detected",
        "recommendations": ["Maintain healthy lifestyle", "Regular check-ups", "Stay hydrated"],
    },
    "Cyst": {
        "description": "Fluid-filled sacs in or on the kidneys",
        "recommendations": ["Monitor with regular ultrasounds", "Control blood pressure", "Consult nephrologist"],
    },
    "Stone": {
        "description": "Hard mineral deposits in the kidneys",
        "recommendations": ["Increase water intake", "Dietary modifications", "Pain management", "Consider lithotripsy"],
    },
    "Tumor": {
        "description": "Abnormal growth in kidney tissue",
        "recommendations": ["Immediate specialist consultation", "Further imaging tests", "Biopsy may be needed", "Treatment planning"],
    },
}
