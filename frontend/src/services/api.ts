import axios, { AxiosError } from 'axios';
import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse } from '../types';

// Create axios instance
const api: AxiosInstance = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api',
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json',
        'X-API-Key': import.meta.env.VITE_API_KEY || 'ckd-local-dev-key-2024',
        // Skip ngrok's browser warning page (required for ngrok free tier)
        'ngrok-skip-browser-warning': 'true',
    },
});

// Request interceptor - Add auth token and handle FormData
api.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token = localStorage.getItem('authToken');
        if (token && config.headers) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // For FormData, remove Content-Type to let browser set it with boundary
        if (config.data instanceof FormData && config.headers) {
            delete config.headers['Content-Type'];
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
        // Comprehensive error logging
        console.error('[API Interceptor] Error occurred:', {
            hasResponse: !!error.response,
            hasRequest: !!error.request,
            message: error.message,
            code: error.code,
            url: error.config?.url,
            method: error.config?.method,
            baseURL: error.config?.baseURL,
            timestamp: new Date().toISOString()
        });

        if (error.response) {
            const { status, data } = error.response;

            console.error('[API Interceptor] Response error:', {
                status,
                statusText: error.response.statusText,
                data,
                headers: error.response.headers
            });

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
            console.error('[API Interceptor] Network error - no response received:', {
                readyState: error.request.readyState,
                status: error.request.status,
                statusText: error.request.statusText,
                responseURL: error.request.responseURL
            });
        } else {
            console.error('[API Interceptor] Request configuration error:', error.message);
        }

        return Promise.reject(error);
    }
);

export default api;
