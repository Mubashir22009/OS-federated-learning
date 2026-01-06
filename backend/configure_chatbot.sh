#!/bin/bash

# AI Chatbot Backend Configuration Script
# This script helps configure environment variables for the chatbot feature

echo "========================================="
echo "AI Chatbot Configuration"
echo "========================================="
echo ""

ENV_FILE="/home/haseeb-raza/Desktop/Chronic Kidney Disease App/backend/.env"

# Check if .env exists
if [ ! -f "$ENV_FILE" ]; then
    echo "Creating .env file..."
    touch "$ENV_FILE"
fi

# Function to add or update env variable
update_env() {
    local key=$1
    local value=$2
    
    if grep -q "^${key}=" "$ENV_FILE"; then
        # Update existing
        sed -i "s|^${key}=.*|${key}=${value}|" "$ENV_FILE"
        echo "✓ Updated $key"
    else
        # Add new
        echo "${key}=${value}" >> "$ENV_FILE"
        echo "✓ Added $key"
    fi
}

echo "Configuring OpenRouter API Key..."
OPENROUTER_KEY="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"
update_env "OPENROUTER_API_KEY" "$OPENROUTER_KEY"

echo ""
echo "========================================="
echo "Configuration Complete!"
echo "========================================="
echo ""
echo "Next steps:"
echo "1. Install dependencies: cd backend && pip install -r requirements.txt"
echo "2. Install Tesseract OCR: sudo apt-get install tesseract-ocr"
echo "3. Restart backend server"
echo ""
