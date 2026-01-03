// User types
export interface User {
    id: string;
    email: string;
    name: string;
    role: 'patient' | 'doctor';
    profileImage?: string;
    patientId?: string; // For patients
    specialization?: string; // For doctors
    createdAt: string;
}

// Auth types
export interface LoginCredentials {
    email: string;
    password: string;
    role: 'patient' | 'doctor';
}

export interface AuthResponse {
    user: User;
    token: string;
}

// Patient types
export interface Patient {
    id: string;
    userId: string;
    name: string;
    email: string;
    patientId: string;
    profileImage?: string;
    healthScore: number;
    healthStatus: 'stable' | 'improving' | 'declining' | 'critical';
    lastAnalysisDate?: string;
    qrCode?: string;
    reports: Report[];
    createdAt: string;
}

export interface PatientSummary {
    id: string;
    name: string;
    patientId: string;
    profileImage?: string;
    healthScore: number;
    healthStatus: 'stable' | 'improving' | 'declining' | 'critical';
    lastVisit?: string;
}

// Report types
export interface Report {
    id: string;
    patientId: string;
    fileName: string;
    fileType: string;
    uploadDate: string;
    analysisStatus: 'pending' | 'processing' | 'completed' | 'failed';
    aiInsights?: AIInsights;
}

export interface AIInsights {
    summary: string;
    highlights: HighlightItem[];
    recommendations: string[];
    riskLevel: 'low' | 'moderate' | 'high';
    creatinineLevel?: number;
    eGFRLevel?: number;
    generatedAt: string;
}

export interface HighlightItem {
    text: string;
    type: 'positive' | 'negative' | 'neutral';
}

// Doctor types
export interface Doctor {
    id: string;
    userId: string;
    name: string;
    email: string;
    specialization: string;
    profileImage?: string;
    rating: number;
    reviewCount: number;
}

// Model types for federated learning
export interface ModelStatus {
    id: string;
    status: 'idle' | 'training' | 'aggregating' | 'completed' | 'failed';
    progress: number;
    currentEpoch?: number;
    totalEpochs?: number;
    accuracy?: number;
    loss?: number;
    startTime?: string;
    endTime?: string;
    message?: string;
}

export interface TrainingConfig {
    epochs: number;
    learningRate: number;
    batchSize: number;
}

export interface PredictionRequest {
    patientId: string;
    features: Record<string, number>;
}

export interface PredictionResult {
    patientId: string;
    riskScore: number;
    riskLevel: 'low' | 'moderate' | 'high' | 'very_high';
    confidence: number;
    factors: RiskFactor[];
    predictedAt: string;
}

export interface RiskFactor {
    name: string;
    value: number;
    impact: 'positive' | 'negative' | 'neutral';
    description: string;
}

// API Response types
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    message?: string;
    error?: string;
}

export interface PaginatedResponse<T> {
    items: T[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}
