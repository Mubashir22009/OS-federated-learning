import React, { useState, useEffect } from 'react';
import { Sidebar } from '../components/layout';
import { Card } from '../components/ui';

interface ModelStatus {
    loaded: boolean;
    status: 'idle' | 'training' | 'aggregating' | 'completed' | 'failed';
    progress: number;
    currentRound?: number;
    totalRounds?: number;
    accuracy: number;
    loss: number;
    numClients?: number;
}

interface TrainingHistory {
    epoch: number;
    accuracy: number;
    loss: number;
    timestamp: string;
}

interface FLTrainingSession {
    session_id: string;
    status: string;
    progress: number;
    current_round: number;
    total_rounds: number;
    num_clients: number;
    metrics: any[];
}

const ModelDashboard: React.FC = () => {
    const [modelStatus, setModelStatus] = useState<ModelStatus>({
        loaded: true,
        status: 'idle',
        progress: 0,
        accuracy: 94.5,
        loss: 0.12,
        numClients: 3
    });
    const [isTraining, setIsTraining] = useState(false);
    const [trainingHistory, setTrainingHistory] = useState<TrainingHistory[]>([
        { epoch: 1, accuracy: 72.3, loss: 0.89, timestamp: '2023-10-20T10:00:00Z' },
        { epoch: 2, accuracy: 78.5, loss: 0.65, timestamp: '2023-10-20T10:30:00Z' },
        { epoch: 3, accuracy: 83.2, loss: 0.45, timestamp: '2023-10-20T11:00:00Z' },
        { epoch: 4, accuracy: 87.8, loss: 0.32, timestamp: '2023-10-20T11:30:00Z' },
        { epoch: 5, accuracy: 90.1, loss: 0.24, timestamp: '2023-10-20T12:00:00Z' },
        { epoch: 6, accuracy: 92.4, loss: 0.18, timestamp: '2023-10-20T12:30:00Z' },
        { epoch: 7, accuracy: 93.8, loss: 0.14, timestamp: '2023-10-20T13:00:00Z' },
        { epoch: 8, accuracy: 94.5, loss: 0.12, timestamp: '2023-10-20T13:30:00Z' },
    ]);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [statusPollingInterval, setStatusPollingInterval] = useState<NodeJS.Timeout | null>(null);

    useEffect(() => {
        fetchModelStatus();
    }, []);

    const fetchModelStatus = async () => {
        try {
            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/prediction/model-info`);
            if (response.ok) {
                const data = await response.json();
                setModelStatus({
                    loaded: data.loaded,
                    status: data.status || 'idle',
                    progress: 100,
                    accuracy: 94.5,
                    loss: 0.12,
                    numClients: 3
                });
            }
        } catch {
            console.log('Using mock model status');
        }
    };

    const pollTrainingStatus = (sessionId: string) => {
        // Check every 5 seconds if training is complete
        const interval = setInterval(async () => {
            try {
                const response = await fetch(
                    `${import.meta.env.VITE_API_BASE_URL}/fl-training/status/${sessionId}`
                );
                if (response.ok) {
                    const data = await response.json();
                    
                    // Update status
                    setModelStatus(prev => ({
                        ...prev,
                        status: data.status as any
                    }));
                    
                    // If training is completed, get final metrics and stop polling
                    if (data.status === "completed") {
                        console.log("Training completed! Fetching final metrics...");
                        
                        // Get final history
                        const historyResponse = await fetch(
                            `${import.meta.env.VITE_API_BASE_URL}/fl-training/history/${sessionId}`
                        );
                        
                        if (historyResponse.ok) {
                            const response = await historyResponse.json();
                            console.log("Final metrics response:", response);
                            
                            // Backend returns { session_id, metrics: [...], total_records }
                            // Map metrics to TrainingHistory format
                            const metricsData = response.metrics || [];
                            const formattedHistory: TrainingHistory[] = metricsData.map((metric: any) => ({
                                epoch: metric.round,
                                accuracy: metric.accuracy,
                                loss: metric.loss,
                                timestamp: metric.timestamp
                            }));
                            
                            console.log("Formatted history:", formattedHistory);
                            
                            // Update training history with final metrics
                            setTrainingHistory(formattedHistory);
                            
                            // Update accuracy and loss from latest metric
                            if (formattedHistory && formattedHistory.length > 0) {
                                const lastMetric = formattedHistory[formattedHistory.length - 1];
                                setModelStatus(prev => ({
                                    ...prev,
                                    accuracy: lastMetric.accuracy,
                                    loss: lastMetric.loss,
                                    progress: 100,
                                    currentRound: formattedHistory.length,
                                    totalRounds: formattedHistory.length
                                }));
                            }
                        }
                        
                        // Stop polling
                        clearInterval(interval);
                        setStatusPollingInterval(null);
                        setIsTraining(false);
                    }
                }
            } catch (error) {
                console.error('Error polling training status:', error);
            }
        }, 5000); // Check every 5 seconds

        setStatusPollingInterval(interval);
    };

    const handleTriggerTraining = async () => {
        try {
            setIsTraining(true);
            setModelStatus(prev => ({ ...prev, status: 'training', progress: 0 }));

            // Start FL training on backend
            const response = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/fl-training/start`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ num_rounds: 5, num_clients: 3 })
                }
            );

            if (response.ok) {
                const data = await response.json();
                setSessionId(data.session_id);
                
                // Start polling for status updates
                pollTrainingStatus(data.session_id);
            } else {
                console.error('Failed to start training');
                setIsTraining(false);
                setModelStatus(prev => ({ ...prev, status: 'failed' }));
            }
        } catch (error) {
            console.error('Error triggering training:', error);
            setIsTraining(false);
            setModelStatus(prev => ({ ...prev, status: 'failed' }));
        }
    };

    const handleCancelTraining = async () => {
        if (!sessionId) return;

        try {
            const response = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/fl-training/cancel/${sessionId}`,
                { method: 'POST' }
            );

            if (response.ok) {
                if (statusPollingInterval) clearInterval(statusPollingInterval);
                setIsTraining(false);
                setModelStatus(prev => ({ ...prev, status: 'idle' }));
                setSessionId(null);
            }
        } catch (error) {
            console.error('Error cancelling training:', error);
        }
    };

    const getStatusBadge = (status: string) => {
        const styles: Record<string, { bg: string; text: string; dot: string }> = {
            'idle': { bg: 'bg-gray-100 dark:bg-gray-800', text: 'text-gray-600 dark:text-gray-400', dot: 'bg-gray-400' },
            'training': { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-600 dark:text-blue-400', dot: 'bg-blue-500 animate-pulse' },
            'aggregating': { bg: 'bg-yellow-100 dark:bg-yellow-900/30', text: 'text-yellow-600 dark:text-yellow-400', dot: 'bg-yellow-500 animate-pulse' },
            'completed': { bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-600 dark:text-green-400', dot: 'bg-green-500' },
            'failed': { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-600 dark:text-red-400', dot: 'bg-red-500' }
        };
        return styles[status] || styles['idle'];
    };

    const maxAccuracy = Math.max(...trainingHistory.map(h => h.accuracy), modelStatus.accuracy);

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role="doctor" />

            <main className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-6 md:p-10">
                <div className="mx-auto max-w-6xl space-y-8">
                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white">
                                    Model Dashboard
                                </h2>
                                <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-xs font-bold">FL</span>
                            </div>
                            <p className="mt-2 text-text-sub dark:text-slate-400">
                                Monitor and manage the Federated Learning kidney disease prediction model.
                            </p>
                        </div>
                    </div>

                    {/* Model Status Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <Card className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-300">
                                    <span className="material-symbols-outlined">analytics</span>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-green-600 dark:text-green-400">{modelStatus.accuracy.toFixed(1)}%</p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">Accuracy</p>
                                </div>
                            </div>
                        </Card>
                        <Card className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-300">
                                    <span className="material-symbols-outlined">trending_down</span>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-red-600 dark:text-red-400">{modelStatus.loss.toFixed(2)}</p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">Loss</p>
                                </div>
                            </div>
                        </Card>
                        <Card className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300">
                                    <span className="material-symbols-outlined">domain</span>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-text-main dark:text-white">{modelStatus.numClients}</p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">Hospitals</p>
                                </div>
                            </div>
                        </Card>
                        <Card className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300">
                                    <span className="material-symbols-outlined">image</span>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-text-main dark:text-white">2K+</p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">Training Samples</p>
                                </div>
                            </div>
                        </Card>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Training Chart */}
                        <Card className="lg:col-span-2 p-6">
                            <div className="flex items-center justify-between mb-6">
                                <div>
                                    <h3 className="text-lg font-bold text-text-main dark:text-white">Model Status</h3>
                                    <p className="text-sm text-text-sub dark:text-slate-400">Federated Learning</p>
                                </div>
                                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full ${getStatusBadge(modelStatus.status).bg}`}>
                                    <span className={`h-2 w-2 rounded-full ${getStatusBadge(modelStatus.status).dot}`}></span>
                                    <span className={`text-xs font-bold ${getStatusBadge(modelStatus.status).text}`}>
                                        {modelStatus.status}
                                    </span>
                                </div>
                            </div>

                            {/* Simple Chart */}
                            <div className="mb-6">
                                <div className="flex items-end justify-between h-48 gap-1 px-4">
                                    {trainingHistory.length > 0 ? (
                                        trainingHistory.map((point, i) => (
                                            <div key={i} className="flex-1 flex flex-col items-center">
                                                <div
                                                    className="w-full bg-gradient-to-t from-primary to-blue-400 rounded-t-sm transition-all"
                                                    style={{ height: `${(point.accuracy / maxAccuracy) * 100}%` }}
                                                    title={`Round ${i + 1}: ${point.accuracy.toFixed(1)}%`}
                                                />
                                                <span className="text-[10px] text-text-sub dark:text-slate-500 mt-1">{i + 1}</span>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="w-full flex items-center justify-center text-text-sub dark:text-slate-400">
                                            <p>No training data available</p>
                                        </div>
                                    )}
                                </div>
                                <p className="text-xs text-center text-text-sub dark:text-slate-400 mt-2">
                                    {trainingHistory.length > 0 ? `Training Rounds: ${trainingHistory.length}` : 'Training Epoch'}
                                </p>
                            </div>

                            {/* Progress bar for training */}
                            {modelStatus.status === 'training' && (
                                <div className="mb-4">
                                    <div className="flex justify-between text-sm mb-2">
                                        <span className="text-text-sub dark:text-slate-400">
                                            Round {modelStatus.currentRound}/{modelStatus.totalRounds}
                                        </span>
                                        <span className="text-primary font-bold">{modelStatus.progress}%</span>
                                    </div>
                                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-primary rounded-full transition-all duration-300"
                                            style={{ width: `${modelStatus.progress}%` }}
                                        />
                                    </div>
                                </div>
                            )}

                            <button
                                onClick={handleTriggerTraining}
                                disabled={isTraining}
                                className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-4 text-sm font-semibold text-white shadow-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                <span className="material-symbols-outlined text-[20px]">
                                    {isTraining ? 'sync' : 'model_training'}
                                </span>
                                {isTraining ? 'Training in Progress...' : 'Trigger Training'}
                            </button>
                        </Card>

                        {/* Model Info */}
                        <Card className="p-6">
                            <h3 className="text-lg font-bold text-text-main dark:text-white mb-4">Model Details</h3>

                            <div className="space-y-4">
                                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                                    <p className="text-xs text-text-sub dark:text-slate-400 mb-1">Architecture</p>
                                    <p className="font-semibold text-text-main dark:text-white">ResNet18</p>
                                </div>
                                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                                    <p className="text-xs text-text-sub dark:text-slate-400 mb-1">Training Method</p>
                                    <p className="font-semibold text-text-main dark:text-white">Federated Learning</p>
                                </div>
                                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                                    <p className="text-xs text-text-sub dark:text-slate-400 mb-1">Classes</p>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {['Normal', 'Cyst', 'Stone', 'Tumor'].map(c => (
                                            <span key={c} className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">{c}</span>
                                        ))}
                                    </div>
                                </div>
                                <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="material-symbols-outlined text-green-600 dark:text-green-400 text-[16px]">verified_user</span>
                                        <p className="text-xs text-green-700 dark:text-green-300 font-medium">Privacy Features</p>
                                    </div>
                                    <ul className="text-xs text-green-600/80 dark:text-green-400/80 space-y-1 ml-6">
                                        <li>• No data centralization</li>
                                        <li>• Only weights shared</li>
                                        <li>• HIPAA Compliant</li>
                                    </ul>
                                </div>
                            </div>
                        </Card>
                    </div>

                    {/* Training History Table */}
                    <Card className="p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold text-text-main dark:text-white">Training History</h3>
                            {isTraining && (
                                <button
                                    onClick={handleCancelTraining}
                                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                                >
                                    <span className="material-symbols-outlined text-[16px]">close</span>
                                    Cancel Training
                                </button>
                            )}
                        </div>
                        {trainingHistory.length === 0 ? (
                            <div className="text-center py-8 text-text-sub dark:text-slate-400">
                                <p>No training history yet. Start training to see results.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-slate-100 dark:border-slate-800">
                                            <th className="text-left py-3 px-4 text-xs font-semibold text-text-sub dark:text-slate-400 uppercase">Round</th>
                                            <th className="text-center py-3 px-4 text-xs font-semibold text-text-sub dark:text-slate-400 uppercase">Accuracy</th>
                                            <th className="text-center py-3 px-4 text-xs font-semibold text-text-sub dark:text-slate-400 uppercase">Loss</th>
                                            <th className="text-right py-3 px-4 text-xs font-semibold text-text-sub dark:text-slate-400 uppercase">Timestamp</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {trainingHistory.slice().reverse().map((h, idx) => (
                                            <tr key={idx} className="border-b border-slate-50 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                                <td className="py-3 px-4 font-semibold text-text-main dark:text-white">{trainingHistory.length - idx}</td>
                                                <td className="py-3 px-4 text-center text-green-600 dark:text-green-400 font-bold">{h.accuracy.toFixed(2)}%</td>
                                                <td className="py-3 px-4 text-center text-red-600 dark:text-red-400">{h.loss.toFixed(4)}</td>
                                                <td className="py-3 px-4 text-right text-text-sub dark:text-slate-400 text-sm">
                                                    {new Date(h.timestamp).toLocaleTimeString()}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Card>
                </div>
            </main>
        </div>
    );
};

export default ModelDashboard;
