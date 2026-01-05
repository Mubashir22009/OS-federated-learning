import React, { useState, useEffect } from 'react';
import { Sidebar } from '../components/layout';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';

interface Report {
    id: string;
    report_type: string;
    filename: string;
    upload_date: string;
    has_prediction: boolean;
    status?: 'pending' | 'processing' | 'completed' | 'failed';
}

const MyReports: React.FC = () => {
    const { user } = useAuth();
    const [reports, setReports] = useState<Report[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filter, setFilter] = useState<string>('all');
    const [selectedReport, setSelectedReport] = useState<Report | null>(null);

    // Mock data for when API is unavailable
    const mockReports: Report[] = [
        {
            id: '1',
            report_type: 'ct_scan',
            filename: 'kidney_scan_oct2023.jpg',
            upload_date: '2023-10-22T10:30:00Z',
            has_prediction: true,
            status: 'completed'
        },
        {
            id: '2',
            report_type: 'blood_test',
            filename: 'blood_work_sept2023.pdf',
            upload_date: '2023-09-15T14:20:00Z',
            has_prediction: false,
            status: 'completed'
        },
        {
            id: '3',
            report_type: 'ultrasound',
            filename: 'ultrasound_aug2023.jpg',
            upload_date: '2023-08-10T09:00:00Z',
            has_prediction: true,
            status: 'completed'
        },
        {
            id: '4',
            report_type: 'ct_scan',
            filename: 'latest_scan.jpg',
            upload_date: '2023-11-01T11:00:00Z',
            has_prediction: false,
            status: 'processing'
        }
    ];

    useEffect(() => {
        fetchReports();
    }, []);

    const fetchReports = async () => {
        setIsLoading(true);
        try {
            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/reports/patient/1`);
            if (response.ok) {
                const data = await response.json();
                setReports(data.reports || []);
            } else {
                // Use mock data if API fails
                setReports(mockReports);
            }
        } catch (error) {
            console.log('Using mock data - API not available');
            setReports(mockReports);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDelete = async (reportId: string) => {
        if (!confirm('Are you sure you want to delete this report?')) return;

        try {
            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/reports/${reportId}`, {
                method: 'DELETE'
            });
            if (response.ok) {
                setReports(reports.filter(r => r.id !== reportId));
            }
        } catch (error) {
            console.error('Failed to delete report:', error);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const getReportTypeLabel = (type: string) => {
        const labels: Record<string, string> = {
            'ct_scan': 'CT Scan',
            'blood_test': 'Blood Test',
            'ultrasound': 'Ultrasound',
            'urine_test': 'Urine Test'
        };
        return labels[type] || type;
    };

    const getReportTypeIcon = (type: string) => {
        const icons: Record<string, string> = {
            'ct_scan': 'radiology',
            'blood_test': 'bloodtype',
            'ultrasound': 'ecg',
            'urine_test': 'science'
        };
        return icons[type] || 'description';
    };

    const getStatusBadge = (status?: string) => {
        const styles: Record<string, string> = {
            'completed': 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
            'processing': 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
            'pending': 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-300',
            'failed': 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
        };
        return styles[status || 'pending'] || styles['pending'];
    };

    const filteredReports = filter === 'all'
        ? reports
        : reports.filter(r => r.report_type === filter);

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role="patient" />

            <main className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-6 md:p-10">
                <div className="mx-auto max-w-6xl space-y-8">
                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white">
                                My Reports
                            </h2>
                            <p className="mt-2 text-text-sub dark:text-slate-400">
                                View and manage your medical reports and analysis results.
                            </p>
                        </div>
                        <button
                            onClick={() => window.location.href = '/patient/analysis'}
                            className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-primary/90 transition-colors"
                        >
                            <span className="material-symbols-outlined text-[20px]">add</span>
                            Upload New Report
                        </button>
                    </div>

                    {/* Filter Tabs */}
                    <div className="flex gap-2 overflow-x-auto pb-2">
                        {['all', 'ct_scan', 'blood_test', 'ultrasound', 'urine_test'].map((type) => (
                            <button
                                key={type}
                                onClick={() => setFilter(type)}
                                className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${filter === type
                                        ? 'bg-primary text-white'
                                        : 'bg-white dark:bg-card-dark text-text-sub dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                    }`}
                            >
                                {type === 'all' ? 'All Reports' : getReportTypeLabel(type)}
                            </button>
                        ))}
                    </div>

                    {/* Reports List */}
                    {isLoading ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="flex flex-col items-center gap-4">
                                <svg className="animate-spin h-10 w-10 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                                <p className="text-text-sub dark:text-slate-400">Loading reports...</p>
                            </div>
                        </div>
                    ) : filteredReports.length === 0 ? (
                        <Card>
                            <div className="flex flex-col items-center justify-center py-16 text-center">
                                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 mb-4">
                                    <span className="material-symbols-outlined text-3xl text-text-sub dark:text-slate-400">folder_open</span>
                                </div>
                                <h3 className="text-lg font-bold text-text-main dark:text-white mb-2">No Reports Found</h3>
                                <p className="text-text-sub dark:text-slate-400 max-w-sm">
                                    {filter === 'all'
                                        ? "You haven't uploaded any medical reports yet. Start by uploading your first report."
                                        : `No ${getReportTypeLabel(filter)} reports found.`
                                    }
                                </p>
                            </div>
                        </Card>
                    ) : (
                        <div className="grid gap-4">
                            {filteredReports.map((report) => (
                                <Card key={report.id} className="hover:shadow-md transition-shadow">
                                    <div className="flex items-center gap-4 p-4">
                                        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${report.report_type === 'ct_scan' ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300' :
                                                report.report_type === 'blood_test' ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300' :
                                                    report.report_type === 'ultrasound' ? 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300' :
                                                        'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-300'
                                            }`}>
                                            <span className="material-symbols-outlined">{getReportTypeIcon(report.report_type)}</span>
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <h4 className="font-bold text-text-main dark:text-white truncate">
                                                    {report.filename}
                                                </h4>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getStatusBadge(report.status)}`}>
                                                    {report.status || 'pending'}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-3 text-sm text-text-sub dark:text-slate-400">
                                                <span>{getReportTypeLabel(report.report_type)}</span>
                                                <span>•</span>
                                                <span>{formatDate(report.upload_date)}</span>
                                                {report.has_prediction && (
                                                    <>
                                                        <span>•</span>
                                                        <span className="flex items-center gap-1 text-primary">
                                                            <span className="material-symbols-outlined text-sm">auto_awesome</span>
                                                            AI Analyzed
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {report.has_prediction && (
                                                <button className="flex items-center gap-2 rounded-lg bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/20 transition-colors">
                                                    <span className="material-symbols-outlined text-[18px]">visibility</span>
                                                    View Results
                                                </button>
                                            )}
                                            <button
                                                onClick={() => handleDelete(report.id)}
                                                className="flex items-center justify-center h-10 w-10 rounded-lg text-text-sub hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 transition-colors"
                                            >
                                                <span className="material-symbols-outlined">delete</span>
                                            </button>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}

                    {/* Summary Stats */}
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
                                    <p className="text-xs text-text-sub dark:text-slate-400">Analyzed</p>
                                </div>
                            </div>
                        </Card>
                        <Card className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-300">
                                    <span className="material-symbols-outlined">pending</span>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-text-main dark:text-white">
                                        {reports.filter(r => r.status === 'processing').length}
                                    </p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">Processing</p>
                                </div>
                            </div>
                        </Card>
                        <Card className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300">
                                    <span className="material-symbols-outlined">radiology</span>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-text-main dark:text-white">
                                        {reports.filter(r => r.report_type === 'ct_scan').length}
                                    </p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">CT Scans</p>
                                </div>
                            </div>
                        </Card>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default MyReports;
