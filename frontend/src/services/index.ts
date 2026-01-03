import api from './api';
import type {
    LoginCredentials,
    AuthResponse,
    User,
    Patient,
    PatientSummary,
    Report,
    AIInsights,
    Doctor,
    ModelStatus,
    TrainingConfig,
    PredictionRequest,
    PredictionResult,
    ApiResponse,
    PaginatedResponse
} from '../types';

// ============ Authentication ============
export const authService = {
    login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
        const response = await api.post<AuthResponse>('/auth/login', credentials);
        return response.data;
    },

    register: async (data: {
        email: string;
        password: string;
        name: string;
        role: 'patient' | 'doctor';
    }): Promise<AuthResponse> => {
        const response = await api.post<AuthResponse>('/auth/register', data);
        return response.data;
    },

    logout: async (): Promise<void> => {
        await api.post('/auth/logout');
        localStorage.removeItem('authToken');
    },

    getCurrentUser: async (): Promise<User> => {
        const response = await api.get<User>('/auth/me');
        return response.data;
    },

    refreshToken: async (): Promise<{ token: string }> => {
        const response = await api.post<{ token: string }>('/auth/refresh');
        return response.data;
    },
};

// ============ Patient Service ============
export const patientService = {
    getPatients: async (page = 1, pageSize = 10): Promise<PaginatedResponse<PatientSummary>> => {
        const response = await api.get<PaginatedResponse<PatientSummary>>('/patients', {
            params: { page, pageSize },
        });
        return response.data;
    },

    getPatient: async (id: string): Promise<Patient> => {
        const response = await api.get<Patient>(`/patients/${id}`);
        return response.data;
    },

    getPatientByQR: async (qrData: string): Promise<Patient> => {
        const response = await api.get<Patient>(`/patients/qr/${encodeURIComponent(qrData)}`);
        return response.data;
    },

    createPatient: async (data: Partial<Patient>): Promise<Patient> => {
        const response = await api.post<Patient>('/patients', data);
        return response.data;
    },

    updatePatient: async (id: string, data: Partial<Patient>): Promise<Patient> => {
        const response = await api.put<Patient>(`/patients/${id}`, data);
        return response.data;
    },

    deletePatient: async (id: string): Promise<void> => {
        await api.delete(`/patients/${id}`);
    },

    getPatientQR: async (id: string): Promise<{ qrData: string }> => {
        const response = await api.get<{ qrData: string }>(`/patients/${id}/qr`);
        return response.data;
    },
};

// ============ Report Service ============
export const reportService = {
    uploadReport: async (patientId: string, file: File): Promise<Report> => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('patientId', patientId);

        const response = await api.post<Report>('/reports/upload', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
        return response.data;
    },

    getReports: async (patientId: string): Promise<Report[]> => {
        const response = await api.get<Report[]>('/reports', {
            params: { patientId },
        });
        return response.data;
    },

    getReport: async (id: string): Promise<Report> => {
        const response = await api.get<Report>(`/reports/${id}`);
        return response.data;
    },

    getReportAnalysis: async (id: string): Promise<AIInsights> => {
        const response = await api.get<AIInsights>(`/reports/${id}/analysis`);
        return response.data;
    },

    deleteReport: async (id: string): Promise<void> => {
        await api.delete(`/reports/${id}`);
    },
};

// ============ Doctor Service ============
export const doctorService = {
    getDoctors: async (): Promise<Doctor[]> => {
        const response = await api.get<Doctor[]>('/doctors');
        return response.data;
    },

    getDoctor: async (id: string): Promise<Doctor> => {
        const response = await api.get<Doctor>(`/doctors/${id}`);
        return response.data;
    },

    getRecommendedDoctors: async (patientId: string): Promise<Doctor[]> => {
        const response = await api.get<Doctor[]>('/doctors/recommended', {
            params: { patientId },
        });
        return response.data;
    },
};

// ============ Model Service (Federated Learning) ============
export const modelService = {
    getStatus: async (): Promise<ModelStatus> => {
        const response = await api.get<ModelStatus>('/models/status');
        return response.data;
    },

    triggerTraining: async (config?: TrainingConfig): Promise<ApiResponse<{ jobId: string }>> => {
        const response = await api.post<ApiResponse<{ jobId: string }>>('/models/train', config);
        return response.data;
    },

    stopTraining: async (): Promise<void> => {
        await api.post('/models/stop');
    },

    evaluate: async (): Promise<ApiResponse<{ accuracy: number; loss: number }>> => {
        const response = await api.post<ApiResponse<{ accuracy: number; loss: number }>>('/models/evaluate');
        return response.data;
    },

    predict: async (request: PredictionRequest): Promise<PredictionResult> => {
        const response = await api.post<PredictionResult>('/models/predict', request);
        return response.data;
    },

    getTrainingHistory: async (): Promise<Array<{
        epoch: number;
        accuracy: number;
        loss: number;
        timestamp: string;
    }>> => {
        const response = await api.get('/models/history');
        return response.data;
    },
};

export default {
    auth: authService,
    patient: patientService,
    report: reportService,
    doctor: doctorService,
    model: modelService,
};
