import React, { useState, useEffect } from 'react';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
import { Card } from '../components/ui';
import { FileUpload } from '../components/features';
import { useAuth } from '../contexts/AuthContext';
import { getPatientReports, deleteReport, uploadReport, detectReportType } from '../services/reportService';

interface Report {
    report_id: number;
    report_type: string;
    filename: string;
    upload_date: string;
    has_prediction: boolean;
}

const MyReports: React.FC = () => {
    const { user } = useAuth();
    const [reports, setReports] = useState<Report[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filter, setFilter] = useState<'all' | 'pdf' | 'images'>('all');
    const [error, setError] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);

    useEffect(() => {
        if (user?.patientId) {
            fetchReports();
        }
    }, [user?.patientId]);

    const fetchReports = async () => {
        if (!user?.patientId) {
            console.log('[MyReports] fetchReports - No patient ID available');
            return;
        }

        console.log('[MyReports] fetchReports - Fetching for Patient ID:', user.patientId);

        setIsLoading(true);
        setError(null);
        try {
            const data = await getPatientReports(user.patientId);
            console.log('[MyReports] fetchReports - Response:', data);
            console.log('[MyReports] fetchReports - Reports count:', data.reports?.length || 0);
            setReports(data.reports || []);
        } catch (err: any) {
            console.error('Failed to fetch reports:', err);
            setError('Failed to load reports. Please try again.');
            setReports([]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDelete = async (reportId: number) => {
        if (!confirm('Are you sure you want to delete this report?')) return;

        try {
            await deleteReport(reportId);
            setReports(reports.filter(r => r.report_id !== reportId));
        } catch (error) {
            console.error('Failed to delete report:', error);
            alert('Failed to delete report. Please try again.');
        }
    };

    const handleFileUpload = async (file: File) => {
        if (!user?.patientId) {
            setUploadError('Patient ID not found. Please log in again.');
            return;
        }

        setIsUploading(true);
        setUploadSuccess(null);
        setUploadError(null);

        // Debug logging
        console.log('[MyReports] handleFileUpload - Patient ID:', user.patientId);
        console.log('[MyReports] handleFileUpload - User:', { id: user.id, email: user.email, patientId: user.patientId });

        try {
            // Detect report type from filename
            const reportType = detectReportType(file);

            console.log('[MyReports] Uploading file:', file.name, 'Type:', reportType, 'Patient ID:', user.patientId);

            // Upload to backend
            const uploadResult = await uploadReport(file, user.patientId, reportType);
            console.log('[MyReports] Upload result:', uploadResult);

            setUploadSuccess(`${file.name} uploaded successfully! (Patient ID: ${user.patientId})`);

            // Refresh reports list
            await fetchReports();

            // Clear success message after 5 seconds
            setTimeout(() => setUploadSuccess(null), 5000);
        } catch (error: any) {
            console.error('Upload failed:', error);

            // Extract error message safely
            let errorMessage = 'Failed to upload file. Please try again.';
            if (error.response?.data?.detail) {
                const detail = error.response.data.detail;
                if (typeof detail === 'string') {
                    errorMessage = detail;
                } else if (Array.isArray(detail)) {
                    errorMessage = detail.map((e: any) => e.msg || e.message || JSON.stringify(e)).join(', ');
                } else {
                    errorMessage = JSON.stringify(detail);
                }
            } else if (error.message) {
                errorMessage = error.message;
            }

            setUploadError(errorMessage);

            // Clear error message after 8 seconds
            setTimeout(() => setUploadError(null), 8000);
        } finally {
            setIsUploading(false);
        }
    };


    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getReportTypeLabel = (type: string) => {
        const labels: Record<string, string> = {
            'ct_scan': 'CT Scan',
            'blood_test': 'Blood Test',
            'ultrasound': 'Ultrasound',
            'urine_test': 'Urine Test',
            'general': 'General Report'
        };
        return labels[type] || type;
    };

    const getReportTypeIcon = (type: string) => {
        const icons: Record<string, string> = {
            'ct_scan': 'radiology',
            'blood_test': 'bloodtype',
            'ultrasound': 'ecg',
            'urine_test': 'science',
            'general': 'description'
        };
        return icons[type] || 'description';
    };

    const getReportTypeColor = (type: string) => {
        const colors: Record<string, string> = {
            'ct_scan': 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300',
            'blood_test': 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300',
            'ultrasound': 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300',
            'urine_test': 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-300',
            'general': 'bg-gray-50 dark:bg-gray-900/20 text-gray-600 dark:text-gray-300'
        };
        return colors[type] || colors['general'];
    };

    const filteredReports =
        filter === 'all' ? reports :
        filter === 'pdf' ? reports.filter(r => r.filename.toLowerCase().endsWith('.pdf')) :
        reports.filter(r => !r.filename.toLowerCase().endsWith('.pdf'));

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
                            <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white">
                                My Reports
                            </h2>
                            <p className="mt-2 text-text-sub dark:text-slate-400">
                                View and manage your uploaded medical reports.
                            </p>
                            {/* Debug: Show patient ID */}
                            <p className="mt-1 text-xs text-primary font-mono">
                                Patient ID: {user?.patientId || 'Not set'}
                            </p>
                        </div>
                        <button
                            onClick={fetchReports}
                            className="flex items-center gap-2 rounded-xl bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 px-5 py-3 text-sm font-semibold text-text-main dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        >
                            <span className="material-symbols-outlined text-[20px]">refresh</span>
                            Refresh
                        </button>
                    </div>

                    {/* Upload Section */}
                    <FileUpload onUpload={handleFileUpload} isUploading={isUploading} />

                    {/* Upload Success/Error Messages */}
                    {uploadSuccess && (
                        <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                            <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-green-600 dark:text-green-400">check_circle</span>
                                <p className="text-sm font-semibold text-green-800 dark:text-green-200">{uploadSuccess}</p>
                            </div>
                        </div>
                    )}
                    {uploadError && (
                        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                            <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-red-600 dark:text-red-400">error</span>
                                <p className="text-sm font-semibold text-red-800 dark:text-red-200">{uploadError}</p>
                            </div>
                        </div>
                    )}

                    {/* Filter Tabs */}
                    {reports.length > 0 && (
                        <div className="flex gap-2 overflow-x-auto pb-2">
                            <button
                                onClick={() => setFilter('all')}
                                className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                                    filter === 'all'
                                        ? 'bg-primary text-white'
                                        : 'bg-white dark:bg-card-dark text-text-sub dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                }`}
                            >
                                All Reports ({reports.length})
                            </button>
                            <button
                                onClick={() => setFilter('pdf')}
                                className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                                    filter === 'pdf'
                                        ? 'bg-primary text-white'
                                        : 'bg-white dark:bg-card-dark text-text-sub dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                }`}
                            >
                                PDF Reports ({reports.filter(r => r.filename.toLowerCase().endsWith('.pdf')).length})
                            </button>
                            <button
                                onClick={() => setFilter('images')}
                                className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                                    filter === 'images'
                                        ? 'bg-primary text-white'
                                        : 'bg-white dark:bg-card-dark text-text-sub dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                }`}
                            >
                                Images/Scans ({reports.filter(r => !r.filename.toLowerCase().endsWith('.pdf')).length})
                            </button>
                        </div>
                    )}

                    {/* Error State */}
                    {error && (
                        <Card className="p-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
                            <div className="flex items-center gap-4">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-300">
                                    <span className="material-symbols-outlined">error</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-red-800 dark:text-red-200">Error Loading Reports</h4>
                                    <p className="text-sm text-red-600 dark:text-red-300">{error}</p>
                                </div>
                            </div>
                            <button
                                onClick={fetchReports}
                                className="mt-4 flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors"
                            >
                                <span className="material-symbols-outlined text-[18px]">refresh</span>
                                Retry
                            </button>
                        </Card>
                    )}

                    {/* Loading State */}
                    {isLoading && (
                        <div className="flex items-center justify-center py-20">
                            <div className="flex flex-col items-center gap-4">
                                <svg className="animate-spin h-10 w-10 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                                <p className="text-text-sub dark:text-slate-400">Loading your reports...</p>
                            </div>
                        </div>
                    )}

                    {/* Empty State */}
                    {!isLoading && !error && reports.length === 0 && (
                        <Card className="p-8">
                            <div className="flex flex-col items-center justify-center text-center">
                                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 mb-4">
                                    <span className="material-symbols-outlined text-3xl text-text-sub dark:text-slate-400">folder_open</span>
                                </div>
                                <h3 className="text-lg font-bold text-text-main dark:text-white mb-2">No Reports Yet</h3>
                                <p className="text-text-sub dark:text-slate-400 max-w-sm mb-6">
                                    You haven't uploaded any medical reports yet. Upload your first report from the dashboard.
                                </p>
                                <button
                                    onClick={() => window.location.href = '/patient'}
                                    className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-primary/90 transition-colors"
                                >
                                    <span className="material-symbols-outlined text-[20px]">upload_file</span>
                                    Go to Dashboard
                                </button>
                            </div>
                        </Card>
                    )}

                    {/* Reports List */}
                    {!isLoading && !error && filteredReports.length > 0 && (
                        <div className="grid gap-4 md:grid-cols-2">
                            {filteredReports.map((report) => (
                                <Card key={report.report_id} className="hover:shadow-lg transition-shadow">
                                    <div className="p-5">
                                        <div className="flex items-start gap-4">
                                            <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${getReportTypeColor(report.report_type)}`}>
                                                <span className="material-symbols-outlined text-2xl">{getReportTypeIcon(report.report_type)}</span>
                                            </div>

                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-start justify-between gap-2 mb-2">
                                                    <h4 className="font-bold text-text-main dark:text-white truncate">
                                                        {report.filename}
                                                    </h4>
                                                    {report.has_prediction && (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 whitespace-nowrap">
                                                            AI Analyzed
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-sm text-text-sub dark:text-slate-400 mb-1">
                                                    {getReportTypeLabel(report.report_type)}
                                                </p>
                                                <p className="text-xs text-text-sub dark:text-slate-500 flex items-center gap-1">
                                                    <span className="material-symbols-outlined text-[14px]">schedule</span>
                                                    {formatDate(report.upload_date)}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="mt-4 flex gap-2">
                                            <a
                                                href={`${import.meta.env.VITE_API_BASE_URL}/reports/view/${report.report_id}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/20 transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-[18px]">visibility</span>
                                                View
                                            </a>
                                            <a
                                                href={`${import.meta.env.VITE_API_BASE_URL}/reports/view/${report.report_id}?download=true`}
                                                className="flex items-center justify-center gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-text-main dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-[18px]">download</span>
                                            </a>
                                            <button
                                                onClick={() => handleDelete(report.report_id)}
                                                className="flex items-center justify-center h-10 w-10 rounded-lg text-text-sub hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-[20px]">delete</span>
                                            </button>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}

                    {/* Summary Stats */}
                    {!isLoading && reports.length > 0 && (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <Card className="p-4">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300">
                                        <span className="material-symbols-outlined">description</span>
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-text-main dark:text-white">{reports.length}</p>
                                        <p className="text-xs text-text-sub dark:text-slate-400">Total Reports</p>
                                    </div>
                                </div>
                            </Card>
                            <Card className="p-4">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-300">
                                        <span className="material-symbols-outlined">check_circle</span>
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-text-main dark:text-white">
                                            {reports.filter(r => r.has_prediction).length}
                                        </p>
                                        <p className="text-xs text-text-sub dark:text-slate-400">AI Analyzed</p>
                                    </div>
                                </div>
                            </Card>
                            <Card className="p-4">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300">
                                        <span className="material-symbols-outlined">picture_as_pdf</span>
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-text-main dark:text-white">
                                            {reports.filter(r => r.filename.toLowerCase().endsWith('.pdf')).length}
                                        </p>
                                        <p className="text-xs text-text-sub dark:text-slate-400">PDF Files</p>
                                    </div>
                                </div>
                            </Card>
                            <Card className="p-4">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-300">
                                        <span className="material-symbols-outlined">image</span>
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-text-main dark:text-white">
                                            {reports.filter(r => !r.filename.toLowerCase().endsWith('.pdf')).length}
                                        </p>
                                        <p className="text-xs text-text-sub dark:text-slate-400">Images</p>
                                    </div>
                                </div>
                            </Card>
                        </div>
                    )}
                </div>
                </div>
                <MobileNavigation role="patient" />
            </main>
        </div>
    );
};

export default MyReports;
