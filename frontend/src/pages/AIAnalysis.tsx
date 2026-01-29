import React, { useState, useRef, useEffect } from 'react';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { getRecommendedDoctors } from '../services/doctorService';

// Define type locally to avoid import caching issues
interface RecommendedDoctor {
    id: string;
    name: string;
    specialization: string;
    experience_years?: number;
    hospital?: string;
    profile_image?: string;
    rating: number;
    review_count: number;
    why_recommended: string;
}

interface DoctorRecommendation {
    prediction: string;
    severity: string;
    reason: string;
    recommended_specializations: string[];
    recommended_doctors: RecommendedDoctor[];
    total_found: number;
}

interface PredictionResult {
    success: boolean;
    diagnosis: string;
    confidence: string;
    all_probabilities: Record<string, string>;
    recommendation: string;
    model_info: {
        type: string;
        training: string;
        hospitals: number;
        privacy_preserved: boolean;
    };
}

interface ModelInfo {
    loaded: boolean;
    status: string;
    model_architecture: string;
    training_method: string;
    participating_institutions: number;
    classes: string[];
    privacy_features: {
        data_centralization: boolean;
        patient_data_shared: boolean;
        only_weights_shared: boolean;
        hipaa_compliant: boolean;
    };
}

const AIAnalysis: React.FC = () => {
    const { user } = useAuth();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [result, setResult] = useState<PredictionResult | null>(null);
    const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [dragActive, setDragActive] = useState(false);
    const [doctorRecommendations, setDoctorRecommendations] = useState<DoctorRecommendation | null>(null);
    const [loadingDoctors, setLoadingDoctors] = useState(false);

    useEffect(() => {
        fetchModelInfo();
    }, []);

    const fetchModelInfo = async () => {
        try {
            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/prediction/model-info`, {
                headers: {
                    'X-API-Key': import.meta.env.VITE_API_KEY || 'ckd-local-dev-key-2024',
                    'ngrok-skip-browser-warning': 'true',
                },
            });
            if (response.ok) {
                const data = await response.json();
                setModelInfo(data);
            }
        } catch (error) {
            console.log('Model info not available');
        }
    };

    const handleFileSelect = (file: File) => {
        if (!file.type.startsWith('image/')) {
            setError('Please select an image file (JPG, PNG, etc.)');
            return;
        }
        setSelectedFile(file);
        setPreview(URL.createObjectURL(file));
        setResult(null);
        setError(null);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setDragActive(true);
    };

    const handleDragLeave = () => {
        setDragActive(false);
    };

    const handleAnalyze = async () => {
        if (!selectedFile) return;

        setIsAnalyzing(true);
        setError(null);
        setResult(null);

        try {
            const formData = new FormData();
            formData.append('file', selectedFile);

            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/prediction/analyze-scan`, {
                method: 'POST',
                headers: {
                    'X-API-Key': import.meta.env.VITE_API_KEY || 'ckd-local-dev-key-2024',
                    'ngrok-skip-browser-warning': 'true',
                },
                body: formData
            });

            if (response.ok) {
                const data = await response.json();
                setResult(data);

                // Fetch recommended doctors based on diagnosis
                setLoadingDoctors(true);
                try {
                    const recommendations = await getRecommendedDoctors(data.diagnosis, 5);
                    setDoctorRecommendations(recommendations);
                } catch (docError) {
                    console.error('Failed to fetch doctor recommendations:', docError);
                }
                setLoadingDoctors(false);
            } else {
                const errorData = await response.json();
                setError(errorData.detail || 'Analysis failed. Please try again.');
            }
        } catch (error) {
            setError('Unable to connect to analysis server. Please ensure the backend is running.');
        } finally {
            setIsAnalyzing(false);
        }
    };

    const getDiagnosisColor = (diagnosis: string) => {
        const colors: Record<string, string> = {
            'Normal': 'text-green-600 dark:text-green-400',
            'Cyst': 'text-yellow-600 dark:text-yellow-400',
            'Stone': 'text-orange-600 dark:text-orange-400',
            'Tumor': 'text-red-600 dark:text-red-400'
        };
        return colors[diagnosis] || 'text-gray-600';
    };

    const getDiagnosisBg = (diagnosis: string) => {
        const colors: Record<string, string> = {
            'Normal': 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800',
            'Cyst': 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800',
            'Stone': 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800',
            'Tumor': 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
        };
        return colors[diagnosis] || 'bg-gray-50';
    };

    const resetAnalysis = () => {
        setSelectedFile(null);
        setPreview(null);
        setResult(null);
        setError(null);
        setDoctorRecommendations(null);
    };

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role="patient" />

            <main className="flex-1 flex flex-col overflow-hidden">
                <MobileHeader />
                <div className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-4 md:p-10 pb-20 md:pb-10">
                <div className="mx-auto max-w-6xl space-y-8">
                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white">
                                    AI Analysis
                                </h2>
                                <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-xs font-bold">NEW</span>
                            </div>
                            <p className="mt-2 text-text-sub dark:text-slate-400">
                                Upload CT scans for instant AI-powered kidney analysis using Federated Learning.
                            </p>
                        </div>
                    </div>

                    {/* Model Status */}
                    {modelInfo && (
                        <Card className="bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 border-indigo-100 dark:border-indigo-800">
                            <div className="flex items-center gap-4 p-4">
                                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white dark:bg-slate-800 shadow-sm">
                                    <span className="material-symbols-outlined text-indigo-600 dark:text-indigo-300">smart_toy</span>
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                        <span className={`h-2 w-2 rounded-full ${modelInfo.loaded ? 'bg-green-500' : 'bg-yellow-500'}`}></span>
                                        <span className="text-sm font-bold text-text-main dark:text-white">
                                            FL Model {modelInfo.loaded ? 'Ready' : 'Loading'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-text-sub dark:text-slate-400 mt-1">
                                        {modelInfo.model_architecture} • Trained across {modelInfo.participating_institutions} hospitals •
                                        {modelInfo.privacy_features?.hipaa_compliant ? ' HIPAA Compliant' : ''}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm font-bold text-indigo-600 dark:text-indigo-300">Federated Learning</p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">Privacy Preserved</p>
                                </div>
                            </div>
                        </Card>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Upload Section */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Upload CT Scan</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {!selectedFile ? (
                                    <div
                                        onClick={() => fileInputRef.current?.click()}
                                        onDrop={handleDrop}
                                        onDragOver={handleDragOver}
                                        onDragLeave={handleDragLeave}
                                        className={`flex flex-col items-center justify-center p-10 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${dragActive
                                                ? 'border-primary bg-primary/5'
                                                : 'border-slate-200 dark:border-slate-700 hover:border-primary/50 hover:bg-slate-50 dark:hover:bg-slate-800'
                                            }`}
                                    >
                                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 mb-4">
                                            <span className="material-symbols-outlined text-3xl text-primary">upload_file</span>
                                        </div>
                                        <p className="text-lg font-bold text-text-main dark:text-white mb-1">
                                            Drop your CT scan here
                                        </p>
                                        <p className="text-sm text-text-sub dark:text-slate-400 mb-4">
                                            or click to browse files
                                        </p>
                                        <p className="text-xs text-text-sub dark:text-slate-400">
                                            Supports: JPG, PNG, DICOM
                                        </p>
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => e.target.files && handleFileSelect(e.target.files[0])}
                                        />
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="relative rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                                            <img
                                                src={preview!}
                                                alt="CT Scan Preview"
                                                className="w-full h-64 object-contain"
                                            />
                                            <button
                                                onClick={resetAnalysis}
                                                className="absolute top-3 right-3 flex items-center justify-center h-8 w-8 rounded-lg bg-white/90 dark:bg-slate-900/90 text-text-sub hover:text-red-600 transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-[18px]">close</span>
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                                            <span className="material-symbols-outlined text-primary">image</span>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-text-main dark:text-white truncate">
                                                    {selectedFile.name}
                                                </p>
                                                <p className="text-xs text-text-sub dark:text-slate-400">
                                                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={handleAnalyze}
                                            disabled={isAnalyzing}
                                            className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-4 text-sm font-semibold text-white shadow-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                        >
                                            {isAnalyzing ? (
                                                <>
                                                    <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                                    </svg>
                                                    Analyzing...
                                                </>
                                            ) : (
                                                <>
                                                    <span className="material-symbols-outlined">auto_awesome</span>
                                                    Analyze with AI
                                                </>
                                            )}
                                        </button>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Results Section */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Analysis Results</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {error && (
                                    <div className="flex items-start gap-3 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                                        <span className="material-symbols-outlined text-red-600 dark:text-red-400">error</span>
                                        <div>
                                            <p className="text-sm font-medium text-red-700 dark:text-red-300">Analysis Failed</p>
                                            <p className="text-sm text-red-600/80 dark:text-red-400/80 mt-1">{error}</p>
                                        </div>
                                    </div>
                                )}

                                {!result && !error && (
                                    <div className="flex flex-col items-center justify-center py-16 text-center">
                                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 mb-4">
                                            <span className="material-symbols-outlined text-3xl text-text-sub dark:text-slate-400">radiology</span>
                                        </div>
                                        <h3 className="text-lg font-bold text-text-main dark:text-white mb-2">No Analysis Yet</h3>
                                        <p className="text-text-sub dark:text-slate-400 max-w-sm">
                                            Upload a CT scan image and click "Analyze with AI" to get instant results.
                                        </p>
                                    </div>
                                )}

                                {result && (
                                    <div className="space-y-6">
                                        {/* Diagnosis */}
                                        <div className={`p-6 rounded-xl border ${getDiagnosisBg(result.diagnosis)}`}>
                                            <div className="flex items-center justify-between mb-4">
                                                <p className="text-sm font-medium text-text-sub dark:text-slate-400">Diagnosis</p>
                                                <span className={`text-3xl font-black ${getDiagnosisColor(result.diagnosis)}`}>
                                                    {result.diagnosis}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <p className="text-sm font-medium text-text-sub dark:text-slate-400">Confidence</p>
                                                <span className="text-xl font-bold text-text-main dark:text-white">
                                                    {result.confidence}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Probabilities */}
                                        <div>
                                            <h4 className="text-sm font-bold text-text-main dark:text-white mb-3">Detailed Probabilities</h4>
                                            <div className="space-y-2">
                                                {Object.entries(result.all_probabilities).map(([className, prob]) => (
                                                    <div key={className} className="flex items-center gap-3">
                                                        <span className="w-16 text-sm text-text-sub dark:text-slate-400">{className}</span>
                                                        <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full transition-all ${className === result.diagnosis ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600'
                                                                    }`}
                                                                style={{ width: prob }}
                                                            />
                                                        </div>
                                                        <span className="w-16 text-right text-sm font-medium text-text-main dark:text-white">{prob}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Recommendation */}
                                        <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                                            <h4 className="text-sm font-bold text-text-main dark:text-white mb-2 flex items-center gap-2">
                                                <span className="material-symbols-outlined text-primary text-base">lightbulb</span>
                                                Recommendation
                                            </h4>
                                            <div className="text-sm text-text-sub dark:text-slate-400 whitespace-pre-line">
                                                {result.recommendation}
                                            </div>
                                        </div>

                                        {/* Model Info */}
                                        <div className="flex items-center gap-2 pt-4 border-t border-slate-100 dark:border-slate-700">
                                            <span className="material-symbols-outlined text-sm text-text-sub">verified</span>
                                            <p className="text-xs text-text-sub dark:text-slate-400">
                                                Analyzed by {result.model_info.type} model • {result.model_info.training} across {result.model_info.hospitals} hospitals
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Recommended Doctors Section */}
                    {result && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <span className="material-symbols-outlined text-primary">medical_services</span>
                                    Recommended Specialists
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {loadingDoctors ? (
                                    <div className="flex items-center justify-center py-8">
                                        <svg className="animate-spin h-8 w-8 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                        </svg>
                                    </div>
                                ) : doctorRecommendations ? (
                                    <div className="space-y-6">
                                        {/* Recommendation Reason */}
                                        <div className={`p-4 rounded-lg border ${
                                            doctorRecommendations.severity === 'high'
                                                ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                                                : doctorRecommendations.severity === 'medium'
                                                    ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800'
                                                    : 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                                        }`}>
                                            <div className="flex items-start gap-3">
                                                <span className={`material-symbols-outlined ${
                                                    doctorRecommendations.severity === 'high'
                                                        ? 'text-red-600 dark:text-red-400'
                                                        : doctorRecommendations.severity === 'medium'
                                                            ? 'text-yellow-600 dark:text-yellow-400'
                                                            : 'text-green-600 dark:text-green-400'
                                                }`}>info</span>
                                                <div>
                                                    <p className="text-sm font-medium text-text-main dark:text-white mb-1">
                                                        Based on your {result.diagnosis} diagnosis
                                                    </p>
                                                    <p className="text-sm text-text-sub dark:text-slate-400">
                                                        {doctorRecommendations.reason}
                                                    </p>
                                                    <div className="flex flex-wrap gap-2 mt-3">
                                                        {doctorRecommendations.recommended_specializations.map((spec) => (
                                                            <span key={spec} className="px-2 py-1 rounded-full bg-white dark:bg-slate-800 text-xs font-medium text-text-main dark:text-white border border-slate-200 dark:border-slate-700">
                                                                {spec}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Doctors List */}
                                        {doctorRecommendations.recommended_doctors.length > 0 ? (
                                            <div className="space-y-4">
                                                <h4 className="text-sm font-bold text-text-main dark:text-white">
                                                    Available Specialists ({doctorRecommendations.total_found})
                                                </h4>
                                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                                    {doctorRecommendations.recommended_doctors.map((doctor) => (
                                                        <div
                                                            key={doctor.id}
                                                            className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-primary/50 transition-colors"
                                                        >
                                                            <div className="flex items-start gap-3">
                                                                <img
                                                                    src={doctor.profile_image || `https://ui-avatars.com/api/?name=${encodeURIComponent(doctor.name)}&background=0aa0eb&color=fff`}
                                                                    alt={doctor.name}
                                                                    className="w-12 h-12 rounded-full object-cover"
                                                                />
                                                                <div className="flex-1 min-w-0">
                                                                    <h5 className="font-bold text-text-main dark:text-white truncate">
                                                                        Dr. {doctor.name}
                                                                    </h5>
                                                                    <p className="text-xs text-primary font-medium">
                                                                        {doctor.specialization}
                                                                    </p>
                                                                    {doctor.hospital && (
                                                                        <p className="text-xs text-text-sub dark:text-slate-400 truncate mt-1">
                                                                            {doctor.hospital}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                                                <div className="flex items-center gap-1">
                                                                    <span className="material-symbols-outlined text-yellow-500 text-sm filled">star</span>
                                                                    <span className="text-sm font-medium text-text-main dark:text-white">
                                                                        {doctor.rating.toFixed(1)}
                                                                    </span>
                                                                    <span className="text-xs text-text-sub dark:text-slate-400">
                                                                        ({doctor.review_count})
                                                                    </span>
                                                                </div>
                                                                {doctor.experience_years && (
                                                                    <span className="text-xs text-text-sub dark:text-slate-400">
                                                                        {doctor.experience_years}+ yrs exp
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-xs text-text-sub dark:text-slate-400 mt-2 italic">
                                                                {doctor.why_recommended}
                                                            </p>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="text-center py-8">
                                                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 mx-auto mb-4">
                                                    <span className="material-symbols-outlined text-3xl text-text-sub dark:text-slate-400">person_search</span>
                                                </div>
                                                <h4 className="font-bold text-text-main dark:text-white mb-2">No Specialists Available Yet</h4>
                                                <p className="text-sm text-text-sub dark:text-slate-400 max-w-sm mx-auto">
                                                    We're building our network of specialists. Please consult with your primary care physician for now.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="text-center py-8">
                                        <p className="text-text-sub dark:text-slate-400">
                                            Doctor recommendations will appear here after analysis.
                                        </p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {/* Info Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Card className="p-4">
                            <div className="flex items-start gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-300">
                                    <span className="material-symbols-outlined">lock</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-text-main dark:text-white">Privacy First</h4>
                                    <p className="text-xs text-text-sub dark:text-slate-400 mt-1">
                                        Your data never leaves your device. Only analysis results are processed.
                                    </p>
                                </div>
                            </div>
                        </Card>
                        <Card className="p-4">
                            <div className="flex items-start gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300">
                                    <span className="material-symbols-outlined">speed</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-text-main dark:text-white">Instant Results</h4>
                                    <p className="text-xs text-text-sub dark:text-slate-400 mt-1">
                                        Get analysis results in seconds, not days.
                                    </p>
                                </div>
                            </div>
                        </Card>
                        <Card className="p-4">
                            <div className="flex items-start gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300">
                                    <span className="material-symbols-outlined">groups</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-text-main dark:text-white">Collaborative AI</h4>
                                    <p className="text-xs text-text-sub dark:text-slate-400 mt-1">
                                        Trained on data from multiple hospitals for better accuracy.
                                    </p>
                                </div>
                            </div>
                        </Card>
                    </div>
                </div>
                </div>
                <MobileNavigation role="patient" />
            </main>
        </div>
    );
};

export default AIAnalysis;
