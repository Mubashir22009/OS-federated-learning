import axios, { AxiosError } from 'axios';
import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse } from '../types';

// Create axios instance
const api: AxiosInstance = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api',
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor - Add auth token
api.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token = localStorage.getItem('authToken');
        if (token && config.headers) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error: AxiosError) => {
        return Promise.reject(error);
    }
);

// Response interceptor - Handle errors
api.interceptors.response.use(
    (response) => response,
    (error: AxiosError<ApiResponse<unknown>>) => {
        if (error.response) {
            const { status, data } = error.response;

            // Handle specific error codes
            switch (status) {
                case 401:
                    // Unauthorized - Clear token and redirect to login
                    localStorage.removeItem('authToken');
                    window.location.href = '/auth';
                    break;
                case 403:
                    console.error('Access denied:', data?.message);
                    break;
                case 404:
                    console.error('Resource not found:', data?.message);
                    break;
                case 500:
                    console.error('Server error:', data?.message);
                    break;
                default:
                    console.error('API Error:', data?.message || error.message);
            }
        } else if (error.request) {
            console.error('Network error - no response received');
        } else {
            console.error('Request configuration error:', error.message);
        }

        return Promise.reject(error);
    }
);

export default api;
