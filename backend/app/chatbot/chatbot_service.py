"""Chatbot service - rule-based for now, can integrate LLM later"""
from typing import Dict, Optional, List
from app.chatbot.conversation_manager import ConversationManager
from app.chatbot.symptom_analyzer import SymptomAnalyzer
from app.chatbot.test_recommender import TestRecommender
from app.chatbot.knowledge_base import (
    INITIAL_PROMPTS, 
    FOLLOW_UP_QUESTIONS,
    TEST_DESCRIPTIONS
)
from app.models.schemas import TestRecommendationSchema


class ChatbotService:
    """Main chatbot service for handling conversations"""
    
    def __init__(self):
        self.conversation_manager = ConversationManager()
        self.symptom_analyzer = SymptomAnalyzer()
        self.test_recommender = TestRecommender()
    
    def start_conversation(self) -> Dict:
        """Start a new conversation"""
        session_id = self.conversation_manager.create_session()
        
        greeting = (
            "Hello! I'm your CKD Health Assistant. 🏥\n\n"
            "I'll help you understand your kidney health concerns and recommend appropriate tests.\n\n"
            "To get started, please tell me:\n"
            "• What symptoms are you experiencing?\n"
            "• How long have you had these symptoms?\n"
            "• How severe are they on a scale of 1-10?"
        )
        
        self.conversation_manager.add_message(session_id, "assistant", greeting)
        
        return {
            "session_id": session_id,
            "message": greeting,
            "timestamp": self.conversation_manager.get_conversation(session_id)["started_at"]
        }
    
    def process_message(self, session_id: str, user_message: str) -> Dict:
        """Process user message and generate response"""
        
        # Add user message to history
        self.conversation_manager.add_message(session_id, "user", user_message)
        
        # Get current stage
        stage = self.conversation_manager.get_stage(session_id)
        
        # Extract symptoms
        symptoms = self.symptom_analyzer.extract_symptoms(user_message)
        
        if symptoms:
            # Update symptoms in conversation
            conv = self.conversation_manager.get_conversation(session_id)
            existing_symptoms = conv.get("symptoms", [])
            all_symptoms = list(set(existing_symptoms + symptoms))
            self.conversation_manager.update_symptoms(session_id, all_symptoms)
            
            # Extract additional info
            duration = self.symptom_analyzer.extract_duration(user_message)
            severity = self.symptom_analyzer.extract_severity(user_message)
            
            # Assess risk
            risk_level = self.symptom_analyzer.assess_risk_level(all_symptoms)
            
            # Check if we should ask follow-up questions
            category = self.symptom_analyzer.get_symptom_category(all_symptoms)
            
            if stage != "recommendation" and self.conversation_manager.should_ask_follow_up(session_id, category):
                # Ask follow-up question
                response = self._generate_follow_up(session_id, category, symptoms)
                self.conversation_manager.mark_question_asked(session_id, category)
                self.conversation_manager.update_stage(session_id, "follow_up")
            else:
                # Generate recommendations
                response = self._generate_recommendations(
                    session_id, 
                    all_symptoms, 
                    risk_level, 
                    duration, 
                    severity
                )
                self.conversation_manager.update_stage(session_id, "recommendation")
        else:
            # No symptoms detected - ask clarifying question
            response = self._generate_clarification(session_id, stage)
        
        # Add assistant response to history
        self.conversation_manager.add_message(session_id, "assistant", response["message"])
        
        return response
    
    def _generate_follow_up(self, session_id: str, category: str, symptoms: List[str]) -> Dict:
        """Generate follow-up questions"""
        
        questions = FOLLOW_UP_QUESTIONS.get(category, FOLLOW_UP_QUESTIONS["general"])
        
        # Select first unanswered question
        question = questions[0]
        
        message = (
            f"I understand you're experiencing {', '.join(symptoms)}. "
            f"To better assist you, {question}"
        )
        
        return {
            "message": message,
            "type": "follow_up",
            "category": category
        }
    
    def _generate_recommendations(
        self, 
        session_id: str, 
        symptoms: List[str], 
        risk_level: str,
        duration: str,
        severity: str
    ) -> Dict:
        """Generate test recommendations"""
        
        # Get recommendations
        recommendations = self.test_recommender.recommend_tests(
            symptoms, risk_level, duration, severity
        )
        
        # Format response message
        message_parts = [
            f"Based on your symptoms ({', '.join(symptoms)}), here are my recommendations:\n",
            f"\n**Risk Level:** {risk_level.upper()}",
            f"\n**Priority:** {recommendations.priority}\n",
            f"\n**Recommended Tests:**"
        ]
        
        # Add test details
        for i, test in enumerate(recommendations.tests, 1):
            test_info = self.test_recommender.get_test_details(test)
            message_parts.append(
                f"\n{i}. **{test_info['name']}**"
                f"\n   - Purpose: {test_info['purpose']}"
                f"\n   - Results: {test_info['estimated_time']}"
            )
        
        message_parts.append(f"\n\n**Why these tests?**\n{recommendations.reasoning}")
        
        message_parts.append(
            "\n\n📤 **Next Steps:**\n"
            "1. Upload your test results after completion\n"
            "2. Our AI will analyze the images and provide insights\n"
            "3. Get personalized recommendations based on results"
        )
        
        if risk_level in ["critical", "high"]:
            message_parts.append(
                "\n\n⚠️ **IMPORTANT:** Please seek medical attention as soon as possible. "
                "This assessment is for informational purposes only and does not replace professional medical advice."
            )
        
        message = "\n".join(message_parts)
        
        return {
            "message": message,
            "type": "recommendation",
            "recommendations": recommendations.dict(),
            "symptoms": symptoms,
            "risk_level": risk_level
        }
    
    def _generate_clarification(self, session_id: str, stage: str) -> Dict:
        """Generate clarification request when symptoms not clear"""
        
        message = (
            "I'd like to help you better. Could you please describe your symptoms more specifically?\n\n"
            "For example:\n"
            "• Do you have any pain? Where?\n"
            "• Have you noticed changes in urination?\n"
            "• Any swelling in legs, feet, or face?\n"
            "• Fatigue or nausea?\n"
            "• Blood in urine?"
        )
        
        return {
            "message": message,
            "type": "clarification"
        }
    
    def get_conversation_history(self, session_id: str) -> Dict:
        """Get conversation history"""
        return self.conversation_manager.get_conversation_summary(session_id)
