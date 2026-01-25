import React, { useState, useEffect, useRef } from 'react';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
import { useAuth } from '../contexts/AuthContext';
import { chatService } from '../services/chatService';
import type { ChatMessage } from '../services/chatService';
import { useDropzone } from 'react-dropzone';

const AIChatbot: React.FC = () => {
    const { user } = useAuth();
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputMessage, setInputMessage] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [documentCount, setDocumentCount] = useState(0);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Voice feature states
    const [isListening, setIsListening] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [speakingMessageIndex, setSpeakingMessageIndex] = useState<number | null>(null);
    const recognitionRef = useRef<any>(null);
    const speechSynthRef = useRef<SpeechSynthesisUtterance | null>(null);

    // Auto-scroll to bottom
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Start chat session on mount
    useEffect(() => {
        if (user) {
            initializeChat();
        }

        // Cleanup speech synthesis on unmount
        return () => {
            if (speechSynthRef.current) {
                window.speechSynthesis.cancel();
            }
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
        };
    }, [user]);

    // ==================== VOICE FEATURES ====================

    // Speech-to-Text (STT) - Microphone input
    const startListening = () => {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            alert('Speech recognition is not supported in your browser. Please use Chrome.');
            return;
        }

        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        const recognition = new SpeechRecognition();

        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            setIsListening(true);
        };

        recognition.onresult = (event: any) => {
            const transcript = Array.from(event.results)
                .map((result: any) => result[0].transcript)
                .join('');
            setInputMessage(transcript);
        };

        recognition.onerror = (event: any) => {
            console.error('Speech recognition error:', event.error);
            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
    };

    const stopListening = () => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
            setIsListening(false);
        }
    };

    // Text-to-Speech (TTS) - Speaker output
    const speakMessage = (text: string, messageIndex: number) => {
        // Stop any ongoing speech
        window.speechSynthesis.cancel();

        if (isSpeaking && speakingMessageIndex === messageIndex) {
            // If already speaking this message, stop it
            setIsSpeaking(false);
            setSpeakingMessageIndex(null);
            return;
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;
        utterance.lang = 'en-US';

        // Get available voices and select English voice explicitly
        const voices = window.speechSynthesis.getVoices();

        // Priority order for English voices
        const englishVoice = voices.find(v =>
            v.lang.startsWith('en') && (
                v.name.includes('Google US English') ||
                v.name.includes('Google UK English') ||
                v.name.includes('Microsoft') ||
                v.name.includes('Samantha') ||
                v.name.includes('Alex') ||
                v.name.includes('Daniel')
            )
        ) || voices.find(v => v.lang === 'en-US')
            || voices.find(v => v.lang === 'en-GB')
            || voices.find(v => v.lang.startsWith('en'));

        if (englishVoice) {
            utterance.voice = englishVoice;
            console.log('Using voice:', englishVoice.name, englishVoice.lang);
        }

        utterance.onstart = () => {
            setIsSpeaking(true);
            setSpeakingMessageIndex(messageIndex);
        };

        utterance.onend = () => {
            setIsSpeaking(false);
            setSpeakingMessageIndex(null);
        };

        utterance.onerror = () => {
            setIsSpeaking(false);
            setSpeakingMessageIndex(null);
        };

        speechSynthRef.current = utterance;
        window.speechSynthesis.speak(utterance);
    };

    const stopSpeaking = () => {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
        setSpeakingMessageIndex(null);
    };

    // ==================== END VOICE FEATURES ====================

    const initializeChat = async () => {
        try {
            const session = await chatService.startSession(user!.id as string);
            setSessionId(session.session_id);
            setDocumentCount(session.document_count);

            // Add greeting message
            setMessages([{
                role: 'assistant',
                content: session.message,
                timestamp: session.timestamp
            }]);
        } catch (error: any) {
            console.error('Failed to start chat:', error);

            // Set a fallback session ID so input isn't disabled
            const fallbackSessionId = `session_${user!.id}_${Date.now()}`;
            setSessionId(fallbackSessionId);

            // Show error message to user
            setMessages([{
                role: 'assistant',
                content: '⚠️ Failed to connect to chat service. You can still type messages, but they may not be saved. Please refresh the page if the issue persists.',
                timestamp: new Date().toISOString()
            }]);
        }
    };

    const handleSendMessage = async () => {
        if (!inputMessage.trim() || !sessionId) return;

        const userMessage = inputMessage.trim();
        setInputMessage('');

        // Add user message to UI
        const newUserMessage: ChatMessage = {
            role: 'user',
            content: userMessage,
            timestamp: new Date().toISOString()
        };
        setMessages(prev => [...prev, newUserMessage]);

        setIsTyping(true);

        try {
            const response = await chatService.sendMessage(sessionId, userMessage);

            // Add assistant response
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: response.assistant_response,
                timestamp: response.timestamp
            }]);

            setDocumentCount(response.document_count);
        } catch (error) {
            console.error('Failed to send message:', error);
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: 'Sorry, I encountered an error. Please try again.',
                timestamp: new Date().toISOString()
            }]);
        } finally {
            setIsTyping(false);
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    };

    // File upload with validation
    const onDrop = async (acceptedFiles: File[], rejectedFiles: any[]) => {
        if (!user) return;

        // Handle rejected files
        if (rejectedFiles.length > 0) {
            const rejection = rejectedFiles[0];
            let errorMsg = '❌ File upload failed: ';

            if (rejection.errors[0]?.code === 'file-invalid-type') {
                errorMsg += 'Only PDF, JPG, and PNG files are allowed.';
            } else if (rejection.errors[0]?.code === 'file-too-large') {
                errorMsg += 'File size must be less than 10MB.';
            } else {
                errorMsg += rejection.errors[0]?.message || 'Invalid file.';
            }

            setMessages(prev => [...prev, {
                role: 'assistant',
                content: errorMsg,
                timestamp: new Date().toISOString()
            }]);
            return;
        }

        if (acceptedFiles.length === 0) return;

        const file = acceptedFiles[0];

        // Client-side validation
        const maxSize = 10 * 1024 * 1024; // 10MB
        const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];

        if (file.size > maxSize) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: `❌ File "${file.name}" is too large. Maximum size is 10MB. Your file is ${(file.size / 1024 / 1024).toFixed(2)}MB.`,
                timestamp: new Date().toISOString()
            }]);
            return;
        }

        if (!allowedTypes.includes(file.type)) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: `❌ File type "${file.type}" not supported. Please upload PDF, JPG, or PNG only.`,
                timestamp: new Date().toISOString()
            }]);
            return;
        }

        setUploadProgress(0);

        try {
            // Simulated progress
            const progressInterval = setInterval(() => {
                setUploadProgress(prev => Math.min(prev + 10, 90));
            }, 200);

            const result = await chatService.uploadDocument(
                user.id as string,
                file,
                'medical_report'
            );

            clearInterval(progressInterval);
            setUploadProgress(100);

            setTimeout(() => setUploadProgress(0), 2000);

            if (result.success) {
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    content: `✅ ${result.message}\n\nFile: ${file.name} (${(file.size / 1024).toFixed(1)}KB)\nType: ${result.file_type}\nExtraction: ${result.extraction_method}\n\nYou can now ask questions about this document!`,
                    timestamp: new Date().toISOString()
                }]);
                setDocumentCount(prev => prev + 1);
            }
        } catch (error: any) {
            console.error('Upload failed:', error);
            setUploadProgress(0);

            const errorMessage = error?.response?.data?.detail || error?.message || 'Unknown error occurred';
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: `❌ Upload failed: ${errorMessage}`,
                timestamp: new Date().toISOString()
            }]);
        }
    };

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'application/pdf': ['.pdf'],
            'image/jpeg': ['.jpg', '.jpeg'],
            'image/png': ['.png']
        },
        maxFiles: 1,
        maxSize: 10 * 1024 * 1024, // 10MB
        multiple: false
    });

    const handleClearChat = async () => {
        if (!user || !confirm('Clear chat history?')) return;

        try {
            await chatService.clearMemory(user.id as string, false);
            initializeChat();
        } catch (error) {
            console.error('Failed to clear chat:', error);
        }
    };

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role={user?.role || 'patient'} />

            <main className="flex-1 flex flex-col overflow-hidden bg-background-light dark:bg-background-dark">
                <MobileHeader />
                {/* Header */}
                <div className="hidden md:flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                    <div>
                        <div className="flex items-center gap-3">
                            <span className="material-symbols-outlined text-primary text-3xl">smart_toy</span>
                            <div>
                                <h2 className="text-2xl font-black tracking-tight text-text-main dark:text-white">
                                    AI Health Assistant
                                </h2>
                                <p className="text-sm text-text-sub dark:text-slate-400">
                                    Powered by Google Gemini • {documentCount} documents uploaded
                                </p>
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={handleClearChat}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-text-sub hover:text-text-main dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                        <span className="material-symbols-outlined text-[18px]">delete_sweep</span>
                        Clear Chat
                    </button>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                    {messages.map((message, index) => (
                        <div
                            key={index}
                            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                            <div
                                className={`max-w-3xl rounded-2xl px-5 py-4 ${message.role === 'user'
                                    ? 'bg-primary text-white'
                                    : 'bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700'
                                    }`}
                            >
                                <div className="flex items-start gap-3">
                                    {message.role === 'assistant' && (
                                        <span className="material-symbols-outlined text-primary text-[24px] mt-0.5">smart_toy</span>
                                    )}
                                    <div className="flex-1">
                                        <p className="text-sm leading-relaxed whitespace-pre-wrap">
                                            {message.content}
                                        </p>
                                        <div className="flex items-center gap-2 mt-2">
                                            <p className={`text-xs ${message.role === 'user' ? 'text-white/70' : 'text-text-sub dark:text-slate-500'}`}>
                                                {new Date(message.timestamp).toLocaleTimeString()}
                                            </p>
                                            {/* TTS Speaker Button - Only for assistant messages */}
                                            {message.role === 'assistant' && (
                                                <button
                                                    onClick={() => speakMessage(message.content, index)}
                                                    className={`p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors ${speakingMessageIndex === index ? 'text-primary' : 'text-text-sub'}`}
                                                    title={speakingMessageIndex === index ? 'Stop speaking' : 'Read aloud'}
                                                >
                                                    <span className="material-symbols-outlined text-[16px]">
                                                        {speakingMessageIndex === index ? 'stop_circle' : 'volume_up'}
                                                    </span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}

                    {isTyping && (
                        <div className="flex justify-start">
                            <div className="max-w-3xl rounded-2xl px-5 py-4 bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700">
                                <div className="flex items-center gap-2">
                                    <span className="material-symbols-outlined text-primary text-[24px] animate-pulse">smart_toy</span>
                                    <div className="flex gap-1">
                                        <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                                        <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                                        <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                {/* Upload Progress */}
                {uploadProgress > 0 && uploadProgress < 100 && (
                    <div className="px-6 py-2">
                        <div className="max-w-3xl mx-auto">
                            <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/10 border border-primary/20">
                                <span className="material-symbols-outlined text-primary animate-spin">sync</span>
                                <div className="flex-1">
                                    <p className="text-sm font-medium text-text-main dark:text-white">Uploading document...</p>
                                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mt-2 overflow-hidden">
                                        <div
                                            className="h-full bg-primary transition-all duration-300"
                                            style={{ width: `${uploadProgress}%` }}
                                        />
                                    </div>
                                </div>
                                <span className="text-sm font-bold text-primary">{uploadProgress}%</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Input Area */}
                <div className="px-4 md:px-6 py-4 pb-20 md:pb-4 border-t border-slate-200 dark:border-slate-800">
                    <div className="max-w-3xl mx-auto">
                        {/* Upload Zone */}
                        <div
                            {...getRootProps()}
                            className={`mb-4 p-4 border-2 border-dashed rounded-xl transition-colors cursor-pointer ${isDragActive
                                ? 'border-primary bg-primary/5'
                                : 'border-slate-300 dark:border-slate-700 hover:border-primary hover:bg-primary/5'
                                }`}
                        >
                            <input {...getInputProps()} />
                            <div className="flex items-center justify-center gap-2 text-sm">
                                <span className="material-symbols-outlined text-[20px text-text-sub">upload_file</span>
                                <p className="text-text-sub dark:text-slate-400">
                                    {isDragActive ? 'Drop file here...' : 'Drop PDF or image here, or click to upload'}
                                </p>
                            </div>
                        </div>

                        {/* Message Input with Mic */}
                        <div className="flex gap-2">
                            {/* Microphone Button for STT */}
                            <button
                                onClick={isListening ? stopListening : startListening}
                                disabled={!sessionId || isTyping}
                                className={`flex items-center justify-center w-12 h-12 rounded-xl border transition-colors ${isListening
                                    ? 'bg-red-500 border-red-500 text-white animate-pulse'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-primary/10 hover:border-primary text-text-sub hover:text-primary'} disabled:opacity-50 disabled:cursor-not-allowed`}
                                title={isListening ? 'Stop recording' : 'Voice input'}
                            >
                                <span className="material-symbols-outlined">
                                    {isListening ? 'mic_off' : 'mic'}
                                </span>
                            </button>

                            <textarea
                                value={inputMessage}
                                onChange={(e) => setInputMessage(e.target.value)}
                                onKeyPress={handleKeyPress}
                                placeholder={isListening ? 'Listening...' : 'Ask about your health, symptoms, or uploaded reports...'}
                                className={`flex-1 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-text-main dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary resize-none ${isListening ? 'ring-2 ring-red-500 border-red-500' : ''}`}
                                rows={1}
                                disabled={!sessionId || isTyping}
                            />
                            <button
                                onClick={handleSendMessage}
                                disabled={!inputMessage.trim() || !sessionId || isTyping}
                                className="flex items-center justify-center px-6 rounded-xl bg-primary text-white font-semibold hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                <span className="material-symbols-outlined">send</span>
                            </button>
                        </div>
                    </div>
                </div>
                <MobileNavigation role={user?.role || 'patient'} />
            </main>
        </div>
    );
};

export default AIChatbot;
