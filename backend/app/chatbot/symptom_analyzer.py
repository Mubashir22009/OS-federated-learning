"""Symptom analyzer to extract and classify symptoms from user messages"""
import re
from typing import List, Dict, Set
from app.chatbot.knowledge_base import SYMPTOM_TEST_MAPPING, RISK_CRITERIA


class SymptomAnalyzer:
    """Analyzes user messages to extract symptoms and assess risk"""
    
    def __init__(self):
        self.known_symptoms = set(SYMPTOM_TEST_MAPPING.keys())
        
    def extract_symptoms(self, message: str) -> List[str]:
        """Extract symptoms from user message"""
        message_lower = message.lower()
        detected_symptoms = []
        
        # Check for each known symptom
        for symptom in self.known_symptoms:
            if symptom in message_lower:
                detected_symptoms.append(symptom)
        
        # Check for common variations
        symptom_variations = {
            "blood": ["blood in urine", "bloody urine", "hematuria"],
            "pain": ["flank pain", "back pain", "kidney pain", "abdominal pain"],
            "swelling": ["swelling", "edema", "puffy"],
            "urination": ["frequent urination", "painful urination"],
        }
        
        for key, variations in symptom_variations.items():
            if key in message_lower:
                # Add the most specific matching symptom
                for var in variations:
                    if var in message_lower and var not in detected_symptoms:
                        detected_symptoms.append(var)
                        break
        
        return detected_symptoms
    
    def assess_risk_level(self, symptoms: List[str]) -> str:
        """Assess risk level based on symptoms"""
        if not symptoms:
            return "low"
        
        # Check critical symptoms
        for symptom in symptoms:
            if any(critical in symptom for critical in RISK_CRITERIA["critical"]):
                return "critical"
        
        # Check high risk symptoms
        for symptom in symptoms:
            if any(high in symptom for high in RISK_CRITERIA["high"]):
                return "high"
        
        # Check medium risk
        for symptom in symptoms:
            if any(medium in symptom for medium in RISK_CRITERIA["medium"]):
                return "medium"
        
        return "low"
    
    def get_symptom_category(self, symptoms: List[str]) -> str:
        """Categorize symptoms for follow-up questions"""
        symptom_text = " ".join(symptoms).lower()
        
        if any(word in symptom_text for word in ["pain", "ache"]):
            return "pain"
        elif any(word in symptom_text for word in ["urine", "urination"]):
            return "urination"
        elif any(word in symptom_text for word in ["swelling", "edema", "puffy"]):
            return "swelling"
        else:
            return "general"
    
    def extract_duration(self, message: str) -> str:
        """Extract symptom duration from message"""
        duration_patterns = [
            r"(\d+)\s*(day|days|week|weeks|month|months|year|years)",
            r"(since|from|started)\s+(\w+)",
            r"(yesterday|today|last week|last month)",
        ]
        
        message_lower = message.lower()
        for pattern in duration_patterns:
            match = re.search(pattern, message_lower)
            if match:
                return match.group(0)
        
        return "unknown"
    
    def extract_severity(self, message: str) -> str:
        """Extract severity level from message"""
        message_lower = message.lower()
        
        if any(word in message_lower for word in ["severe", "intense", "unbearable", "10/10", "extreme"]):
            return "severe"
        elif any(word in message_lower for word in ["moderate", "medium", "5/10", "6/10", "7/10"]):
            return "moderate"
        elif any(word in message_lower for word in ["mild", "slight", "little", "2/10", "3/10", "4/10"]):
            return "mild"
        
        return "unknown"
