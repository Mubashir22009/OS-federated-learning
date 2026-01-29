import api from './api';

export interface UploadReportResponse {
    report_id: number;
    filename: string;
    report_type: string;
    upload_date: string;
    message: string;
}

export interface PatientReport {
    report_id: number;
    report_type: string;
    filename: string;
    upload_date: string;
    has_prediction: boolean;
}

export interface PatientReportsResponse {
    patient_id: string;
    report_count: number;
    reports: PatientReport[];
}

/**
 * Upload a medical report for a patient
 */
export const uploadReport = async (
    file: File,
    patientId: string,
    reportType: string = 'general'
): Promise<UploadReportResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('patient_id', patientId);
    formData.append('report_type', reportType);

    // Don't set Content-Type - let axios set it automatically with boundary
    // This preserves the API key header from the axios instance
    const response = await api.post<UploadReportResponse>('/reports/upload', formData);

    return response.data;
};

/**
 * Get all reports for a patient
 */
export const getPatientReports = async (patientId: string): Promise<PatientReportsResponse> => {
    try {
        // Diagnostic logging
        const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
        const fullURL = `${baseURL}/reports/patient/${patientId}`;

        console.log('[reportService] getPatientReports called with:', {
            patientId,
            baseURL,
            fullURL,
            timestamp: new Date().toISOString()
        });

        const response = await api.get<PatientReportsResponse>(`/reports/patient/${patientId}`);

        console.log('[reportService] getPatientReports success:', {
            status: response.status,
            reportCount: response.data.report_count,
            timestamp: new Date().toISOString()
        });

        return response.data;
    } catch (error: any) {
        // Comprehensive error logging
        console.error('[reportService] getPatientReports error:', {
            message: error.message,
            status: error.response?.status,
            statusText: error.response?.statusText,
            data: error.response?.data,
            headers: error.response?.headers,
            requestURL: error.config?.url,
            requestMethod: error.config?.method,
            requestHeaders: error.config?.headers,
            timestamp: new Date().toISOString()
        });

        // Re-throw the error so it can be handled by the component
        throw error;
    }
};

/**
 * Get a specific report details
 */
export const getReportDetails = async (reportId: number) => {
    const response = await api.get(`/reports/${reportId}`);
    return response.data;
};

/**
 * Delete a report
 */
export const deleteReport = async (reportId: number): Promise<void> => {
    await api.delete(`/reports/${reportId}`);
};

/**
 * Determine report type from file or filename
 */
export const detectReportType = (file: File): string => {
    const filename = file.name.toLowerCase();

    if (filename.includes('ct') || filename.includes('scan')) {
        return 'ct_scan';
    }
    if (filename.includes('ultrasound') || filename.includes('echo')) {
        return 'ultrasound';
    }
    if (filename.includes('blood')) {
        return 'blood_test';
    }
    if (filename.includes('urine')) {
        return 'urine_test';
    }

    // Default to general for PDFs and unknown types
    return 'general';
};
