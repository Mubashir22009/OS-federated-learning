import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
import { Card, CardHeader, CardTitle, Button } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import type { ModelStatus, PatientSummary } from '../types';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';

const DoctorDashboard: React.FC = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [modelStatus, setModelStatus] = useState<ModelStatus>({
        id: 'model-1',
        status: 'idle',
        progress: 0,
        accuracy: 94.5,
        loss: 0.12,
    });
    const [isTraining, setIsTraining] = useState(false);

    // Mock patient data
    const patients: PatientSummary[] = [
        { id: '1', name: 'Sarah Jenkins', patientId: 'P8492', healthScore: 78, healthStatus: 'stable', lastVisit: 'Oct 24, 2023', profileImage: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDSAuiy4DgFsFgr5OhisaXUAsXZBKKB-4ViwEN_CUM-5p4X9MYWW2c6Q-Lj6lilJ9Pl2tU55N6fVUFFxLzApq8LoZrNGUFSzQPMRnCeqUkGXtmmcVbNHpwYwg3Ca-rQOHsnB2NR7KPuQMBpUoehm6q6wckeCzd-klAveAs8oaAowAGU7Q8gZhd5C8Yr-vO7khcdXgxgdCKpBRKh5zrlUhfsj9MFMTQc2BjKiLybdZsZdZ7pYQOEWFyUHxgz6TCEzd1CKdgRkXvjLag' },
        { id: '2', name: 'Michael Chen', patientId: 'P7231', healthScore: 65, healthStatus: 'declining', lastVisit: 'Oct 23, 2023' },
        { id: '3', name: 'Emily Rodriguez', patientId: 'P9102', healthScore: 85, healthStatus: 'improving', lastVisit: 'Oct 22, 2023' },
        { id: '4', name: 'David Thompson', patientId: 'P6543', healthScore: 42, healthStatus: 'critical', lastVisit: 'Oct 24, 2023' },
    ];

    // Mock training history
    const trainingHistory = [
        { epoch: 1, accuracy: 78.2, loss: 0.45 },
        { epoch: 2, accuracy: 82.1, loss: 0.38 },
        { epoch: 3, accuracy: 86.5, loss: 0.29 },
        { epoch: 4, accuracy: 89.3, loss: 0.22 },
        { epoch: 5, accuracy: 91.8, loss: 0.17 },
        { epoch: 6, accuracy: 93.2, loss: 0.14 },
        { epoch: 7, accuracy: 94.5, loss: 0.12 },
    ];

    const handleTriggerTraining = async () => {
        setIsTraining(true);
        setModelStatus(prev => ({ ...prev, status: 'training', progress: 0 }));

        // Simulate training progress
        for (let i = 1; i <= 10; i++) {
            await new Promise(resolve => setTimeout(resolve, 500));
            setModelStatus(prev => ({
                ...prev,
                progress: i * 10,
                currentEpoch: i,
                totalEpochs: 10,
            }));
        }

        setModelStatus(prev => ({
            ...prev,
            status: 'completed',
            progress: 100,
            accuracy: 95.2,
            loss: 0.10,
        }));
        setIsTraining(false);
    };

    const getStatusColor = (status: PatientSummary['healthStatus']) => {
        switch (status) {
            case 'stable': return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
            case 'improving': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
            case 'declining': return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400';
            case 'critical': return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
        }
    };

    const getModelStatusColor = (status: ModelStatus['status']) => {
        switch (status) {
            case 'idle': return 'bg-slate-100 text-slate-700';
            case 'training': return 'bg-blue-100 text-blue-700';
            case 'aggregating': return 'bg-purple-100 text-purple-700';
            case 'completed': return 'bg-green-100 text-green-700';
            case 'failed': return 'bg-red-100 text-red-700';
        }
    };

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role="doctor" />

            <main className="flex-1 flex flex-col overflow-hidden">
                <MobileHeader />
                <div className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-4 md:p-10 pb-20 md:pb-10">
                <div className="mx-auto max-w-6xl space-y-8">
                    {/* Welcome Header */}
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div>
                            <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white md:text-4xl">
                                Doctor Dashboard
                            </h2>
                            <p className="mt-2 text-text-sub dark:text-slate-400">
                                Welcome back, {user?.name || 'Doctor'}. Manage patients and monitor federated learning models.
                            </p>
                        </div>
                        <div className="flex gap-3">
                            <Button
                                variant="secondary"
                                leftIcon={<span className="material-symbols-outlined text-[20px]">qr_code_scanner</span>}
                                onClick={() => navigate('/doctor/scan')}
                            >
                                Scan Patient QR
                            </Button>
                        </div>
                    </div>

                    {/* Stats Overview */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {[
                            { label: 'Total Patients', value: '127', icon: 'group', color: 'text-primary' },
                            { label: 'Critical Cases', value: '8', icon: 'warning', color: 'text-red-500' },
                            { label: 'Model Accuracy', value: `${modelStatus.accuracy}%`, icon: 'analytics', color: 'text-green-500' },
                            { label: 'Pending Reviews', value: '12', icon: 'pending_actions', color: 'text-yellow-500' },
                        ].map((stat, i) => (
                            <Card key={i} padding="md">
                                <div className="flex items-center gap-4">
                                    <div className={`p-3 rounded-xl bg-slate-100 dark:bg-slate-800 ${stat.color}`}>
                                        <span className="material-symbols-outlined">{stat.icon}</span>
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-text-main dark:text-white">{stat.value}</p>
                                        <p className="text-xs text-text-sub dark:text-slate-400">{stat.label}</p>
                                    </div>
                                </div>
                            </Card>
                        ))}
                    </div>

                    {/* Main Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Patient List */}
                        <Card className="lg:col-span-2" padding="md">
                            <CardHeader>
                                <CardTitle subtitle="Recent patient activity">Patient Overview</CardTitle>
                                <Button variant="ghost" size="sm">View All</Button>
                            </CardHeader>
                            <div className="space-y-3">
                                {patients.map((patient) => (
                                    <div
                                        key={patient.id}
                                        className="flex items-center gap-4 p-3 rounded-lg border border-slate-100 dark:border-slate-700 hover:border-primary/30 hover:shadow-sm transition-all bg-slate-50/50 dark:bg-slate-800/30"
                                    >
                                        <img
                                            alt={patient.name}
                                            className="h-12 w-12 rounded-full object-cover bg-slate-200"
                                            src={patient.profileImage || `https://ui-avatars.com/api/?name=${encodeURIComponent(patient.name)}&background=0aa0eb&color=fff`}
                                        />
                                        <div className="flex-1">
                                            <h4 className="font-bold text-text-main dark:text-white">{patient.name}</h4>
                                            <p className="text-xs text-text-sub dark:text-slate-400">ID: {patient.patientId} • Last visit: {patient.lastVisit}</p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="text-center">
                                                <p className="text-lg font-bold text-text-main dark:text-white">{patient.healthScore}</p>
                                                <p className="text-[10px] text-text-sub">Score</p>
                                            </div>
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${getStatusColor(patient.healthStatus)}`}>
                                                {patient.healthStatus}
                                            </span>
                                            <Button variant="ghost" size="sm">
                                                <span className="material-symbols-outlined">chevron_right</span>
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card>

                        {/* Model Training Card */}
                        <Card padding="md">
                            <CardHeader>
                                <CardTitle subtitle="Federated learning">Model Status</CardTitle>
                                <span className={`px-2 py-1 rounded-full text-xs font-bold ${getModelStatusColor(modelStatus.status)}`}>
                                    {modelStatus.status}
                                </span>
                            </CardHeader>

                            <div className="space-y-4">
                                {/* Progress */}
                                {modelStatus.status === 'training' && (
                                    <div>
                                        <div className="flex justify-between text-sm mb-1">
                                            <span className="text-text-sub">Progress</span>
                                            <span className="font-bold text-primary">{modelStatus.progress}%</span>
                                        </div>
                                        <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-primary transition-all duration-300"
                                                style={{ width: `${modelStatus.progress}%` }}
                                            />
                                        </div>
                                        {modelStatus.currentEpoch && (
                                            <p className="text-xs text-text-sub mt-1">
                                                Epoch {modelStatus.currentEpoch}/{modelStatus.totalEpochs}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* Metrics */}
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20">
                                        <p className="text-xs text-green-600 dark:text-green-400 font-medium">Accuracy</p>
                                        <p className="text-xl font-bold text-green-700 dark:text-green-300">{modelStatus.accuracy}%</p>
                                    </div>
                                    <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20">
                                        <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">Loss</p>
                                        <p className="text-xl font-bold text-blue-700 dark:text-blue-300">{modelStatus.loss}</p>
                                    </div>
                                </div>

                                {/* Training History Chart */}
                                <div className="h-36">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={trainingHistory}>
                                            <defs>
                                                <linearGradient id="colorAccuracy" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#0aa0eb" stopOpacity={0.3} />
                                                    <stop offset="95%" stopColor="#0aa0eb" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <XAxis dataKey="epoch" tick={{ fontSize: 10 }} />
                                            <YAxis domain={[70, 100]} tick={{ fontSize: 10 }} />
                                            <Tooltip />
                                            <Area
                                                type="monotone"
                                                dataKey="accuracy"
                                                stroke="#0aa0eb"
                                                fillOpacity={1}
                                                fill="url(#colorAccuracy)"
                                            />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* Actions */}
                                <Button
                                    className="w-full"
                                    onClick={handleTriggerTraining}
                                    isLoading={isTraining}
                                    disabled={isTraining}
                                    leftIcon={<span className="material-symbols-outlined">model_training</span>}
                                >
                                    {isTraining ? 'Training...' : 'Trigger Training'}
                                </Button>
                            </div>
                        </Card>
                    </div>
                </div>
                </div>
                <MobileNavigation role="doctor" />
            </main>
        </div>
    );
};

export default DoctorDashboard;
