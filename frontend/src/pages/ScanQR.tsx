import React, { useState, useRef } from 'react';
import { Sidebar } from '../components/layout';
import { Card } from '../components/ui';

interface ScannedPatient {
    id: string;
    name: string;
    patientId: string;
    healthScore: number;
    healthStatus: 'stable' | 'improving' | 'declining' | 'critical';
    lastVisit: string;
    email: string;
}

const ScanQR: React.FC = () => {
    const [isScanning, setIsScanning] = useState(false);
    const [manualId, setManualId] = useState('');
    const [scannedPatient, setScannedPatient] = useState<ScannedPatient | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [recentScans, setRecentScans] = useState<ScannedPatient[]>([]);
    const videoRef = useRef<HTMLVideoElement>(null);

    // Mock patient lookup
    const mockPatients: Record<string, ScannedPatient> = {
        'P8492': { id: '1', name: 'Sarah Jenkins', patientId: 'P8492', healthScore: 78, healthStatus: 'stable', lastVisit: '2023-10-24', email: 'sarah.j@email.com' },
        'P7231': { id: '2', name: 'Michael Chen', patientId: 'P7231', healthScore: 65, healthStatus: 'declining', lastVisit: '2023-10-23', email: 'mchen@email.com' },
        'P9102': { id: '3', name: 'Emily Rodriguez', patientId: 'P9102', healthScore: 85, healthStatus: 'improving', lastVisit: '2023-10-22', email: 'emily.r@email.com' },
        'P6543': { id: '4', name: 'David Thompson', patientId: 'P6543', healthScore: 42, healthStatus: 'critical', lastVisit: '2023-10-24', email: 'dthompson@email.com' },
    };

    const handleStartScan = async () => {
        setIsScanning(true);
        setError(null);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
        } catch (err) {
            setError('Camera access denied. Please enable camera permissions or enter patient ID manually.');
            setIsScanning(false);
        }
    };

    const handleStopScan = () => {
        if (videoRef.current && videoRef.current.srcObject) {
            const stream = videoRef.current.srcObject as MediaStream;
            stream.getTracks().forEach(track => track.stop());
        }
        setIsScanning(false);
    };

    const handleManualLookup = async () => {
        if (!manualId.trim()) {
            setError('Please enter a patient ID');
            return;
        }
        setError(null);

        try {
            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/patients/qr/${manualId}`);
            if (response.ok) {
                const patient = await response.json();
                setScannedPatient(patient);
                setRecentScans(prev => [patient, ...prev.filter(p => p.patientId !== patient.patientId)].slice(0, 5));
            } else {
                // Use mock data
                const patient = mockPatients[manualId.toUpperCase()];
                if (patient) {
                    setScannedPatient(patient);
                    setRecentScans(prev => [patient, ...prev.filter(p => p.patientId !== patient.patientId)].slice(0, 5));
                } else {
                    setError('Patient not found. Please check the ID and try again.');
                }
            }
        } catch {
            // Use mock data
            const patient = mockPatients[manualId.toUpperCase()];
            if (patient) {
                setScannedPatient(patient);
                setRecentScans(prev => [patient, ...prev.filter(p => p.patientId !== patient.patientId)].slice(0, 5));
            } else {
                setError('Patient not found. Please check the ID and try again.');
            }
        }
        setManualId('');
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

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role="doctor" />

            <main className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-6 md:p-10">
                <div className="mx-auto max-w-4xl space-y-8">
                    {/* Header */}
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white">
                            Scan Patient QR
                        </h2>
                        <p className="mt-2 text-text-sub dark:text-slate-400">
                            Scan a patient's QR code to access their health records instantly.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Scanner Section */}
                        <Card className="p-6">
                            <h3 className="text-lg font-bold text-text-main dark:text-white mb-4 flex items-center gap-2">
                                <span className="material-symbols-outlined text-primary">qr_code_scanner</span>
                                QR Scanner
                            </h3>

                            {!isScanning ? (
                                <div className="flex flex-col items-center justify-center py-12 bg-slate-50 dark:bg-slate-800 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700">
                                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 mb-4">
                                        <span className="material-symbols-outlined text-4xl text-primary">qr_code_scanner</span>
                                    </div>
                                    <p className="text-text-sub dark:text-slate-400 mb-4 text-center">
                                        Point your camera at a patient's QR code
                                    </p>
                                    <button
                                        onClick={handleStartScan}
                                        className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-lg hover:bg-primary/90 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">photo_camera</span>
                                        Start Scanning
                                    </button>
                                </div>
                            ) : (
                                <div className="relative">
                                    <video
                                        ref={videoRef}
                                        autoPlay
                                        playsInline
                                        className="w-full rounded-xl bg-black"
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-48 h-48 border-4 border-primary rounded-2xl" />
                                    </div>
                                    <button
                                        onClick={handleStopScan}
                                        className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-xl bg-white/90 dark:bg-slate-900/90 px-4 py-2 text-sm font-semibold text-text-main dark:text-white shadow-lg"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">close</span>
                                        Cancel
                                    </button>
                                </div>
                            )}

                            {/* Manual Entry */}
                            <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-700">
                                <p className="text-sm text-text-sub dark:text-slate-400 mb-3">Or enter patient ID manually:</p>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        placeholder="e.g., P8492"
                                        value={manualId}
                                        onChange={(e) => setManualId(e.target.value)}
                                        onKeyPress={(e) => e.key === 'Enter' && handleManualLookup()}
                                        className="flex-1 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-text-main dark:text-white placeholder:text-slate-400"
                                    />
                                    <button
                                        onClick={handleManualLookup}
                                        className="px-4 py-3 rounded-lg bg-primary text-white font-semibold hover:bg-primary/90 transition-colors"
                                    >
                                        Look Up
                                    </button>
                                </div>
                            </div>

                            {error && (
                                <div className="mt-4 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                                    <p className="text-sm text-red-600 dark:text-red-400 flex items-center gap-2">
                                        <span className="material-symbols-outlined text-[18px]">error</span>
                                        {error}
                                    </p>
                                </div>
                            )}
                        </Card>

                        {/* Patient Result / Recent Scans */}
                        <div className="space-y-6">
                            {scannedPatient && (
                                <Card className="p-6 bg-gradient-to-br from-primary/5 to-blue-50 dark:from-primary/10 dark:to-blue-900/20 border-primary/20">
                                    <h3 className="text-lg font-bold text-text-main dark:text-white mb-4 flex items-center gap-2">
                                        <span className="material-symbols-outlined text-green-600">check_circle</span>
                                        Patient Found
                                    </h3>
                                    <div className="flex items-start gap-4">
                                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-white font-bold text-xl">
                                            {scannedPatient.name.split(' ').map(n => n[0]).join('')}
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="text-xl font-bold text-text-main dark:text-white">{scannedPatient.name}</h4>
                                            <p className="text-sm text-text-sub dark:text-slate-400">ID: {scannedPatient.patientId}</p>
                                            <div className="flex items-center gap-3 mt-2">
                                                <span className="text-2xl font-black text-primary">{scannedPatient.healthScore}</span>
                                                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${getStatusColor(scannedPatient.healthStatus)}`}>
                                                    {scannedPatient.healthStatus}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <button className="w-full mt-4 flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-primary/90 transition-colors">
                                        <span className="material-symbols-outlined text-[20px]">visibility</span>
                                        View Full Record
                                    </button>
                                </Card>
                            )}

                            <Card className="p-6">
                                <h3 className="text-lg font-bold text-text-main dark:text-white mb-4">Recent Scans</h3>
                                {recentScans.length === 0 ? (
                                    <div className="text-center py-8">
                                        <span className="material-symbols-outlined text-4xl text-text-sub dark:text-slate-500 mb-2">history</span>
                                        <p className="text-text-sub dark:text-slate-400">No recent scans</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {recentScans.map((patient) => (
                                            <div
                                                key={patient.patientId}
                                                onClick={() => setScannedPatient(patient)}
                                                className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
                                            >
                                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">
                                                    {patient.name.split(' ').map(n => n[0]).join('')}
                                                </div>
                                                <div className="flex-1">
                                                    <p className="font-semibold text-text-main dark:text-white text-sm">{patient.name}</p>
                                                    <p className="text-xs text-text-sub dark:text-slate-400">{patient.patientId}</p>
                                                </div>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusColor(patient.healthStatus)}`}>
                                                    {patient.healthScore}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </Card>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default ScanQR;
