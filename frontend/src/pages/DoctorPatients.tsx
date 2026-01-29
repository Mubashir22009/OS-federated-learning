import React, { useState, useEffect } from 'react';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';

interface Patient {
    id: string;
    name: string;
    patientId: string;
    healthScore: number;
    healthStatus: 'stable' | 'improving' | 'declining' | 'critical';
    lastVisit: string;
    email: string;
    initials: string;
}

const DoctorPatients: React.FC = () => {
    const { user } = useAuth();
    const [patients, setPatients] = useState<Patient[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

    // Mock data
    const mockPatients: Patient[] = [
        { id: '1', name: 'Sarah Jenkins', patientId: 'P8492', healthScore: 78, healthStatus: 'stable', lastVisit: '2023-10-24', email: 'sarah.j@email.com', initials: 'SJ' },
        { id: '2', name: 'Michael Chen', patientId: 'P7231', healthScore: 65, healthStatus: 'declining', lastVisit: '2023-10-23', email: 'mchen@email.com', initials: 'MC' },
        { id: '3', name: 'Emily Rodriguez', patientId: 'P9102', healthScore: 85, healthStatus: 'improving', lastVisit: '2023-10-22', email: 'emily.r@email.com', initials: 'ER' },
        { id: '4', name: 'David Thompson', patientId: 'P6543', healthScore: 42, healthStatus: 'critical', lastVisit: '2023-10-24', email: 'dthompson@email.com', initials: 'DT' },
        { id: '5', name: 'Lisa Wang', patientId: 'P3821', healthScore: 91, healthStatus: 'stable', lastVisit: '2023-10-21', email: 'lwang@email.com', initials: 'LW' },
        { id: '6', name: 'James Wilson', patientId: 'P4567', healthScore: 55, healthStatus: 'declining', lastVisit: '2023-10-20', email: 'jwilson@email.com', initials: 'JW' },
    ];

    useEffect(() => {
        fetchPatients();
    }, []);

    const fetchPatients = async () => {
        setIsLoading(true);
        try {
            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/patients`);
            if (response.ok) {
                const data = await response.json();
                setPatients(data.items || []);
            } else {
                setPatients(mockPatients);
            }
        } catch {
            setPatients(mockPatients);
        } finally {
            setIsLoading(false);
        }
    };

    const getStatusColor = (status: string) => {
        const colors: Record<string, string> = {
            'stable': 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
            'improving': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
            'declining': 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
            'critical': 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
        };
        return colors[status] || colors['stable'];
    };

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-green-600 dark:text-green-400';
        if (score >= 60) return 'text-yellow-600 dark:text-yellow-400';
        if (score >= 40) return 'text-orange-600 dark:text-orange-400';
        return 'text-red-600 dark:text-red-400';
    };

    const filteredPatients = patients.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.patientId.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = statusFilter === 'all' || p.healthStatus === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const stats = {
        total: patients.length,
        critical: patients.filter(p => p.healthStatus === 'critical').length,
        improving: patients.filter(p => p.healthStatus === 'improving').length,
        avgScore: Math.round(patients.reduce((sum, p) => sum + p.healthScore, 0) / patients.length) || 0
    };

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role="doctor" />

            <main className="flex-1 flex flex-col overflow-hidden">
                <MobileHeader />
                <div className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-4 md:p-10 pb-20 md:pb-10">
                <div className="mx-auto max-w-6xl space-y-8">
                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white">
                                Patients
                            </h2>
                            <p className="mt-2 text-text-sub dark:text-slate-400">
                                Manage and monitor your patients' kidney health.
                            </p>
                        </div>
                        <button className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-primary/90 transition-colors">
                            <span className="material-symbols-outlined text-[20px]">person_add</span>
                            Add Patient
                        </button>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <Card className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300">
                                    <span className="material-symbols-outlined">group</span>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-text-main dark:text-white">{stats.total}</p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">Total Patients</p>
                                </div>
                            </div>
                        </Card>
                        <Card className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300">
                                    <span className="material-symbols-outlined">warning</span>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-text-main dark:text-white">{stats.critical}</p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">Critical Cases</p>
                                </div>
                            </div>
                        </Card>
                        <Card className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-300">
                                    <span className="material-symbols-outlined">trending_up</span>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-text-main dark:text-white">{stats.improving}</p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">Improving</p>
                                </div>
                            </div>
                        </Card>
                        <Card className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300">
                                    <span className="material-symbols-outlined">analytics</span>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-text-main dark:text-white">{stats.avgScore}</p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">Avg Score</p>
                                </div>
                            </div>
                        </Card>
                    </div>

                    {/* Search and Filter */}
                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1 relative">
                            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-text-sub">search</span>
                            <input
                                type="text"
                                placeholder="Search patients by name or ID..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-card-dark text-text-main dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/50"
                            />
                        </div>
                        <div className="flex gap-2">
                            {['all', 'critical', 'declining', 'stable', 'improving'].map((status) => (
                                <button
                                    key={status}
                                    onClick={() => setStatusFilter(status)}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${statusFilter === status
                                            ? 'bg-primary text-white'
                                            : 'bg-white dark:bg-card-dark text-text-sub hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                        }`}
                                >
                                    {status.charAt(0).toUpperCase() + status.slice(1)}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Patient List */}
                    {isLoading ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="flex flex-col items-center gap-4">
                                <svg className="animate-spin h-10 w-10 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                                <p className="text-text-sub dark:text-slate-400">Loading patients...</p>
                            </div>
                        </div>
                    ) : (
                        <Card>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-slate-100 dark:border-slate-800">
                                            <th className="text-left py-4 px-4 text-xs font-semibold text-text-sub dark:text-slate-400 uppercase">Patient</th>
                                            <th className="text-left py-4 px-4 text-xs font-semibold text-text-sub dark:text-slate-400 uppercase">ID</th>
                                            <th className="text-center py-4 px-4 text-xs font-semibold text-text-sub dark:text-slate-400 uppercase">Health Score</th>
                                            <th className="text-center py-4 px-4 text-xs font-semibold text-text-sub dark:text-slate-400 uppercase">Status</th>
                                            <th className="text-left py-4 px-4 text-xs font-semibold text-text-sub dark:text-slate-400 uppercase">Last Visit</th>
                                            <th className="text-right py-4 px-4 text-xs font-semibold text-text-sub dark:text-slate-400 uppercase">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredPatients.map((patient) => (
                                            <tr key={patient.id} className="border-b border-slate-50 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                                <td className="py-4 px-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">
                                                            {patient.initials}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-text-main dark:text-white">{patient.name}</p>
                                                            <p className="text-xs text-text-sub dark:text-slate-400">{patient.email}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-4 px-4">
                                                    <span className="text-sm font-medium text-text-sub dark:text-slate-400">{patient.patientId}</span>
                                                </td>
                                                <td className="py-4 px-4 text-center">
                                                    <span className={`text-xl font-black ${getScoreColor(patient.healthScore)}`}>
                                                        {patient.healthScore}
                                                    </span>
                                                </td>
                                                <td className="py-4 px-4 text-center">
                                                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(patient.healthStatus)}`}>
                                                        {patient.healthStatus}
                                                    </span>
                                                </td>
                                                <td className="py-4 px-4">
                                                    <span className="text-sm text-text-sub dark:text-slate-400">
                                                        {new Date(patient.lastVisit).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                    </span>
                                                </td>
                                                <td className="py-4 px-4 text-right">
                                                    <button className="flex items-center gap-1 ml-auto rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors">
                                                        View Details
                                                        <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                    )}
                </div>
                </div>
                <MobileNavigation role="doctor" />
            </main>
        </div>
    );
};

export default DoctorPatients;
