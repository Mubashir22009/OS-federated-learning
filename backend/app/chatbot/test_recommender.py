"""Test recommender based on symptoms"""
from typing import List, Dict, Set
from app.chatbot.knowledge_base import (
    SYMPTOM_TEST_MAPPING, 
    TEST_DESCRIPTIONS,
    RISK_CRITERIA
)
from app.models.schemas import TestRecommendationSchema


class TestRecommender:
    """Recommends medical tests based on symptoms"""
    
    def __init__(self):
        self.symptom_test_map = SYMPTOM_TEST_MAPPING
        self.test_descriptions = TEST_DESCRIPTIONS
    
    def recommend_tests(
        self, 
        symptoms: List[str], 
        risk_level: str,
        duration: str = "unknown",
        severity: str = "unknown"
    ) -> TestRecommendationSchema:
        """Generate test recommendations based on symptoms"""
        
        if not symptoms:
            return self._default_recommendation()
        
        # Collect all recommended tests
        recommended_tests: Set[str] = set()
        for symptom in symptoms:
            if symptom in self.symptom_test_map:
                recommended_tests.update(self.symptom_test_map[symptom])
        
        # Sort tests by priority
        prioritized_tests = self._prioritize_tests(
            list(recommended_tests), 
            risk_level,
            severity
        )
        
        # Generate reasoning
        reasoning = self._generate_reasoning(symptoms, risk_level, duration, severity)
        
        # Determine priority
        priority = self._get_priority(risk_level)
        
        return TestRecommendationSchema(
            tests=prioritized_tests,
            risk_level=risk_level,
            reasoning=reasoning,
            priority=priority,
            estimated_cost="Varies by facility - consult with hospital"
        )
    
    def _prioritize_tests(
        self, 
        tests: List[str], 
        risk_level: str,
        severity: str
    ) -> List[str]:
        """Prioritize tests based on risk and severity"""
        
        # Priority order
        priority_order = {
            "blood_test": 1,
            "urine_test": 2,
            "ultrasound": 3,
            "ct_scan": 4,
            "chest_xray": 5,
        }
        
        # For critical/high risk, prioritize imaging
        if risk_level in ["critical", "high"]:
            priority_order["ultrasound"] = 1
            priority_order["ct_scan"] = 2
            priority_order["blood_test"] = 3
        
        return sorted(tests, key=lambda x: priority_order.get(x, 99))
    
    def _generate_reasoning(
        self, 
        symptoms: List[str], 
        risk_level: str,
        duration: str,
        severity: str
    ) -> str:
        """Generate human-readable reasoning for recommendations"""
        
        symptom_text = ", ".join(symptoms)
        
        reasoning_parts = [
            f"Based on your symptoms ({symptom_text}), "
        ]
        
        if risk_level == "critical":
            reasoning_parts.append(
                "your condition requires immediate medical attention. "
                "I strongly recommend visiting an emergency room or urgent care facility. "
            )
        elif risk_level == "high":
            reasoning_parts.append(
                "your symptoms indicate a potentially serious condition. "
                "Please schedule an appointment with a healthcare provider as soon as possible. "
            )
        elif risk_level == "medium":
            reasoning_parts.append(
                "your symptoms warrant medical evaluation. "
                "Please consider scheduling an appointment with your doctor within the next few days. "
            )
        else:
            reasoning_parts.append(
                "it would be good to get checked to rule out any underlying conditions. "
            )
        
        if duration != "unknown":
            reasoning_parts.append(f"The duration of symptoms ({duration}) ")
        
        if severity == "severe":
            reasoning_parts.append("and the severity level ")
        
        reasoning_parts.append("suggests the following tests would be helpful for diagnosis.")
        
        return "".join(reasoning_parts)
    
    def _get_priority(self, risk_level: str) -> str:
        """Get priority level based on risk"""
        priority_map = {
            "critical": "URGENT - Seek immediate care",
            "high": "HIGH - Schedule within 24-48 hours",
            "medium": "MODERATE - Schedule within 1 week",
            "low": "ROUTINE - Schedule when convenient"
        }
        return priority_map.get(risk_level, "ROUTINE")
    
    def _default_recommendation(self) -> TestRecommendationSchema:
        """Default recommendation when no symptoms detected"""
        return TestRecommendationSchema(
            tests=["blood_test", "urine_test"],
            risk_level="low",
            reasoning="For general kidney health screening, basic blood and urine tests are recommended.",
            priority="ROUTINE - For preventive care"
        )
    
    def get_test_details(self, test_name: str) -> Dict:
        """Get detailed information about a specific test"""
        return self.test_descriptions.get(test_name, {
            "name": test_name,
            "purpose": "Medical test",
            "estimated_time": "Varies",
            "preparation": "Consult with healthcare provider"
        })
