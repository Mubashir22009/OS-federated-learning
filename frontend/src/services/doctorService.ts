import api from './api';

// Doctor service for managing doctor profiles and recommendations

export interface Doctor {
    id: string;
    name: string;
    email: string;
    specialization: string;
    experience_years?: number;
    hospital?: string;
    phone?: string;
    profile_image?: string;
    bio?: string;
    is_available: string;
    rating: number;
    review_count: number;
}

export interface DoctorCreateData {
    id: string;
    name: string;
    email: string;
    specialization: string;
    experience_years?: number;
    hospital?: string;
    phone?: string;
    profile_image?: string;
    bio?: string;
}

export interface DoctorUpdateData {
    name?: string;
    specialization?: string;
    experience_years?: number;
    hospital?: string;
    phone?: string;
    profile_image?: string;
    bio?: string;
    is_available?: string;
}

export interface RecommendedDoctor extends Doctor {
    why_recommended: string;
}

export interface DoctorRecommendation {
    prediction: string;
    severity: string;
    reason: string;
    recommended_specializations: string[];
    recommended_doctors: RecommendedDoctor[];
    total_found: number;
}

// Available specializations
export const DOCTOR_SPECIALIZATIONS = [
    "General Physician",
    "Nephrologist",
    "Urologist",
    "Surgeon",
    "Oncologist",
    "Radiologist",
    "Internal Medicine",
    "Emergency Medicine",
];

/**
 * Get list of available specializations
 */
export const getSpecializations = async (): Promise<string[]> => {
    try {
        const response = await api.get('/doctors/specializations');
        return response.data.specializations;
    } catch (error) {
        console.error('Error fetching specializations:', error);
        return DOCTOR_SPECIALIZATIONS; // Return default if API fails
    }
};

/**
 * Register a new doctor
 */
export const registerDoctor = async (doctorData: DoctorCreateData): Promise<Doctor> => {
    const response = await api.post('/doctors/register', doctorData);
    return response.data.doctor;
};

/**
 * Get doctor profile
 */
export const getDoctorProfile = async (doctorId: string): Promise<Doctor> => {
    const response = await api.get(`/doctors/profile/${doctorId}`);
    return response.data;
};

/**
 * Update doctor profile
 */
export const updateDoctorProfile = async (
    doctorId: string,
    updates: DoctorUpdateData
): Promise<Doctor> => {
    const response = await api.put(`/doctors/profile/${doctorId}`, updates);
    return response.data.doctor;
};

/**
 * Get all doctors
 */
export const getAllDoctors = async (
    specialization?: string,
    isAvailable?: string
): Promise<{ count: number; doctors: Doctor[] }> => {
    const params = new URLSearchParams();
    if (specialization) params.append('specialization', specialization);
    if (isAvailable) params.append('is_available', isAvailable);

    const response = await api.get(`/doctors/all?${params.toString()}`);
    return response.data;
};

/**
 * Get recommended doctors based on AI prediction
 */
export const getRecommendedDoctors = async (
    prediction: string,
    limit: number = 3
): Promise<DoctorRecommendation> => {
    const response = await api.get(`/doctors/recommend/${prediction}?limit=${limit}`);
    return response.data;
};

/**
 * Get doctors by specialization
 */
export const getDoctorsBySpecialization = async (
    specialization: string
): Promise<{ count: number; doctors: Doctor[] }> => {
    const response = await api.get(`/doctors/by-specialization/${specialization}`);
    return response.data;
};
