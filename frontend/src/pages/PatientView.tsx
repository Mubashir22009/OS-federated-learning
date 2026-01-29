import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
import { Card } from '../components/ui';
import { getPatientReports } from '../services/reportService';

interface Report {
    report_id: number;
    report_type: string;
    filename: string;
    upload_date: string;
    has_prediction: boolean;
}

interface GroupedReports {
    [key: string]: Report[];
}

const PatientView: React.FC = () => {
    const { patientId } = useParams<{ patientId: string }>();
    const navigate = useNavigate();
    const [reports, setReports] = useState<Report[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedFilter, setSelectedFilter] = useState<string>('all');

    useEffect(() => {
        if (patientId) {
            fetchPatientReports();
        }
    }, [patientId]);

    const fetchPatientReports = async () => {
        if (!patientId) return;

        setIsLoading(true);
        setError(null);
        try {
            console.log('Fetching reports for patient:', patientId);
            const response = await getPatientReports(patientId);
            console.log('Reports response:', response);
            setReports(response.reports || []);
        } catch (err: any) {
            console.error('Error fetching patient reports:', err);
            console.error('Error details:', {
                status: err.response?.status,
                data: err.response?.data,
                message: err.message
            });

            let errorMsg = 'Failed to load patient reports';
            if (err.response?.status === 401) {
                errorMsg = 'Authentication error. Please refresh the page.';
            } else if (err.response?.status === 404) {
                errorMsg = 'Patient not found';
            } else if (err.response?.data?.detail) {
                errorMsg = err.response.data.detail;
            } else if (err.message) {
                errorMsg = err.message;
            }

            setError(errorMsg);
            setReports([]);
        } finally {
            setIsLoading(false);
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
            'ct_scan': 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300 border-blue-200 dark:border-blue-800',
            'blood_test': 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300 border-red-200 dark:border-red-800',
            'ultrasound': 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300 border-purple-200 dark:border-purple-800',
            'urine_test': 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-300 border-green-200 dark:border-green-800',
            'general': 'bg-gray-50 dark:bg-gray-900/20 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-800'
        };
        return colors[type] || 'bg-gray-50 dark:bg-gray-900/20 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-800';
    };

    const filteredReports = selectedFilter === 'all'
        ? reports
        : reports.filter(r => r.report_type === selectedFilter);

    const reportTypes = Array.from(new Set(reports.map(r => r.report_type)));

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role="doctor" />

            <main className="flex-1 flex flex-col overflow-hidden">
                <MobileHeader />
                <div className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-4 md:p-10 pb-20 md:pb-10">
                <div className="mx-auto max-w-6xl space-y-8">
                    {/* Header */}
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate('/doctor/scan')}
                            className="flex items-center justify-center h-10 w-10 rounded-lg bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        >
                            <span className="material-symbols-outlined">arrow_back</span>
                        </button>
                        <div>
                            <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white">
                                Patient Medical Files
                            </h2>
                            <p className="mt-1 text-text-sub dark:text-slate-400">
                                Patient ID: <span className="font-bold text-primary">#{patientId}</span>
                            </p>
                        </div>
                    </div>

                    {/* Patient Info Card */}
                    <Card className="p-6 bg-gradient-to-br from-primary/5 to-blue-50 dark:from-primary/10 dark:to-blue-900/20 border-primary/20">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-white font-bold text-xl">
                                    <span className="material-symbols-outlined text-3xl">person</span>
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-text-main dark:text-white">Patient #{patientId}</h3>
                                    <p className="text-sm text-text-sub dark:text-slate-400">
                                        {reports.length} medical {reports.length === 1 ? 'report' : 'reports'} on file
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={fetchPatientReports}
                                className="flex items-center gap-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-text-main dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                            >
                                <span className="material-symbols-outlined text-[18px]">refresh</span>
                                Refresh
                            </button>
                        </div>
                    </Card>

                    {/* Loading State */}
                    {isLoading && (
                        <div className="flex items-center justify-center py-20">
                            <div className="flex flex-col items-center gap-4">
                                <svg className="animate-spin h-10 w-10 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                                <p className="text-text-sub dark:text-slate-400">Loading patient files...</p>
                            </div>
                        </div>
                    )}

                    {/* Error State */}
                    {error && !isLoading && (
                        <Card className="p-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-300">
                                    <span className="material-symbols-outlined">error</span>
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-bold text-red-800 dark:text-red-200">Error Loading Files</h4>
                                    <p className="text-sm text-red-600 dark:text-red-300">{error}</p>
                                    <p className="text-xs text-red-500 dark:text-red-400 mt-1">
                                        Trying to load reports for: <span className="font-mono font-bold">{patientId}</span>
                                    </p>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={fetchPatientReports}
                                    className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors"
                                >
                                    <span className="material-symbols-outlined text-[18px]">refresh</span>
                                    Retry
                                </button>
                                <button
                                    onClick={() => {
                                        console.log('Current patient ID:', patientId);
                                        console.log('API Base URL:', import.meta.env.VITE_API_BASE_URL);
                                        console.log('Full URL:', `${import.meta.env.VITE_API_BASE_URL}/reports/patient/${patientId}`);
                                        alert(`Debug Info:\nPatient ID: ${patientId}\nAPI: ${import.meta.env.VITE_API_BASE_URL}\n\nCheck browser console for more details`);
                                    }}
                                    className="flex items-center gap-2 rounded-lg bg-slate-600 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 transition-colors"
                                >
                                    <span className="material-symbols-outlined text-[18px]">bug_report</span>
                                    Debug Info
                                </button>
                            </div>
                        </Card>
                    )}

                    {/* Empty State */}
                    {!isLoading && !error && reports.length === 0 && (
                        <Card className="p-8">
                            <div className="flex flex-col items-center justify-center text-center">
                                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 mb-4">
                                    <span className="material-symbols-outlined text-3xl text-text-sub dark:text-slate-400">folder_open</span>
                                </div>
                                <h3 className="text-lg font-bold text-text-main dark:text-white mb-2">No Reports Found</h3>
                                <p className="text-text-sub dark:text-slate-400 max-w-sm">
                                    This patient hasn't uploaded any medical reports yet.
                                </p>
                            </div>
                        </Card>
                    )}

                    {/* Filter Tabs & Reports */}
                    {!isLoading && !error && reports.length > 0 && (
                        <>
                            <div className="flex gap-2 overflow-x-auto pb-2">
                                <button
                                    onClick={() => setSelectedFilter('all')}
                                    className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                                        selectedFilter === 'all'
                                            ? 'bg-primary text-white'
                                            : 'bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 text-text-main dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700'
                                    }`}
                                >
                                    All Reports ({reports.length})
                                </button>
                                {reportTypes.map((type) => (
                                    <button
                                        key={type}
                                        onClick={() => setSelectedFilter(type)}
                                        className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                                            selectedFilter === type
                                                ? 'bg-primary text-white'
                                                : 'bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 text-text-main dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700'
                                        }`}
                                    >
                                        {getReportTypeLabel(type)} ({reports.filter(r => r.report_type === type).length})
                                    </button>
                                ))}
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                {filteredReports.map((report) => (
                                    <Card key={report.report_id} className="hover:shadow-lg transition-shadow">
                                        <div className="p-5">
                                            <div className="flex items-start gap-4">
                                                <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-2 ${getReportTypeColor(report.report_type)}`}>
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
                                                    <p className="text-xs text-text-sub dark:text-slate-500">
                                                        <span className="material-symbols-outlined text-[14px] align-middle">schedule</span>
                                                        {' '}{formatDate(report.upload_date)}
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
                                            </div>
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        </>
                    )}

                    {/* Quick Actions */}
                    <Card className="p-6">
                        <h3 className="text-lg font-bold text-text-main dark:text-white mb-4">Quick Actions</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <button
                                onClick={() => navigate('/doctor/scan')}
                                className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                            >
                                <span className="material-symbols-outlined text-primary">qr_code_scanner</span>
                                <span className="font-medium text-text-main dark:text-white">Scan Another</span>
                            </button>
                            <button
                                onClick={() => navigate('/doctor/patients')}
                                className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                            >
                                <span className="material-symbols-outlined text-primary">groups</span>
                                <span className="font-medium text-text-main dark:text-white">All Patients</span>
                            </button>
                        </div>
                    </Card>
                </div>
                </div>
                <MobileNavigation role="doctor" />
            </main>
        </div>
    );
};

export default PatientView;
