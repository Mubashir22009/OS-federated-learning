import React, { useState, useEffect } from 'react';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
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

// API headers for all requests
const API_HEADERS = {
    'Content-Type': 'application/json',
    'X-API-Key': import.meta.env.VITE_API_KEY || 'ckd-local-dev-key-2024',
    'ngrok-skip-browser-warning': 'true',
};

// CSS for line animation
const lineAnimationStyle = `
  @keyframes drawLine {
    from {
      stroke-dashoffset: 1000;
      opacity: 0;
    }
    to {
      stroke-dashoffset: 0;
      opacity: 1;
    }
  }
  
  .animated-loss-line {
    animation: drawLine 2.5s ease-in-out forwards;
  }

  @keyframes fadeInCircles {
    from {
      opacity: 0;
      r: 0;
    }
    to {
      opacity: 1;
      r: 5;
    }
  }

  .animated-loss-circle {
    animation: fadeInCircles 0.6s ease-out forwards;
  }

  .animated-loss-circle:nth-child(1) { animation-delay: 0.4s; }
  .animated-loss-circle:nth-child(2) { animation-delay: 0.8s; }
  .animated-loss-circle:nth-child(3) { animation-delay: 1.2s; }
  .animated-loss-circle:nth-child(4) { animation-delay: 1.6s; }
  .animated-loss-circle:nth-child(5) { animation-delay: 2.0s; }
`;

const ModelDashboard: React.FC = () => {
    const [modelStatus, setModelStatus] = useState<ModelStatus>({
        loaded: true,
        status: 'idle',
        progress: 0,
        accuracy: 0,
        loss: 0,
        numClients: 3
    });
    const [isTraining, setIsTraining] = useState(false);
    const [trainingHistory, setTrainingHistory] = useState<TrainingHistory[]>([]);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [statusPollingInterval, setStatusPollingInterval] = useState<NodeJS.Timeout | null>(null);

    useEffect(() => {
        fetchModelStatus();
        loadTrainingHistory();
    }, []);

    const fetchModelStatus = async () => {
        try {
            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/prediction/model-info`, { headers: API_HEADERS });
            if (response.ok) {
                const data = await response.json();
                setModelStatus({
                    loaded: data.loaded,
                    status: data.status || 'idle',
                    progress: 100,
                    accuracy: data.accuracy || 0,
                    loss: data.loss || 0,
                    numClients: data.participating_institutions || 3
                });
            }
        } catch (error) {
            console.error('Error fetching model status:', error);
        }
    };

    const loadTrainingHistory = async () => {
        // First, try to get the latest session from backend
        try {
            const response = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/fl-training/latest`,
                { headers: API_HEADERS }
            );
            if (response.ok) {
                const result = await response.json();
                if (result.data && result.data.metrics) {
                    const metricsData = result.data.metrics || [];
                    const formattedHistory: TrainingHistory[] = metricsData.map((metric: any) => ({
                        epoch: metric.round,
                        accuracy: metric.accuracy,
                        loss: metric.loss,
                        timestamp: metric.timestamp
                    }));
                    setTrainingHistory(formattedHistory);
                    
                    // Update modelStatus with final metrics from the loaded data
                    if (formattedHistory.length > 0) {
                        const lastMetric = formattedHistory[formattedHistory.length - 1];
                        setModelStatus(prev => ({
                            ...prev,
                            accuracy: lastMetric.accuracy,
                            loss: lastMetric.loss,
                            status: result.data.status || 'idle'
                        }));
                    }
                    
                    localStorage.setItem('lastFLSessionId', result.data.session_id);
                    return;
                }
            }
        } catch (error) {
            console.error('Error loading from latest endpoint:', error);
        }

        // Fallback: Try to get from localStorage
        const lastSessionId = localStorage.getItem('lastFLSessionId');
        if (lastSessionId) {
            try {
                const response = await fetch(
                    `${import.meta.env.VITE_API_BASE_URL}/fl-training/history/${lastSessionId}`,
                    { headers: API_HEADERS }
                );
                if (response.ok) {
                    const data = await response.json();
                    const metricsData = data.metrics || [];
                    const formattedHistory: TrainingHistory[] = metricsData.map((metric: any) => ({
                        epoch: metric.round,
                        accuracy: metric.accuracy,
                        loss: metric.loss,
                        timestamp: metric.timestamp
                    }));
                    setTrainingHistory(formattedHistory);
                    
                    // Update modelStatus with final metrics from the loaded data
                    if (formattedHistory.length > 0) {
                        const lastMetric = formattedHistory[formattedHistory.length - 1];
                        setModelStatus(prev => ({
                            ...prev,
                            accuracy: lastMetric.accuracy,
                            loss: lastMetric.loss
                        }));
                    }
                }
            } catch (error) {
                console.error('Error loading training history:', error);
            }
        }
    };

    const pollTrainingStatus = (sessionId: string) => {
        // Check every 5 seconds if training is complete
        const interval = setInterval(async () => {
            try {
                const response = await fetch(
                    `${import.meta.env.VITE_API_BASE_URL}/fl-training/status/${sessionId}`,
                    { headers: API_HEADERS }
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
                            `${import.meta.env.VITE_API_BASE_URL}/fl-training/history/${sessionId}`,
                            { headers: API_HEADERS }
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
            setTrainingHistory([]);  // Clear previous history
            setModelStatus(prev => ({ ...prev, status: 'training', progress: 0 }));

            // Start FL training on backend
            const response = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/fl-training/start`,
                {
                    method: 'POST',
                    headers: API_HEADERS,
                    body: JSON.stringify({ num_rounds: 5, num_clients: 3 })
                }
            );

            if (response.ok) {
                const data = await response.json();
                setSessionId(data.session_id);
                localStorage.setItem('lastFLSessionId', data.session_id);
                console.log('Training started with session ID:', data.session_id);
                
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
                { method: 'POST', headers: API_HEADERS }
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

    const maxAccuracy = Math.max(...trainingHistory.map(h => h.accuracy), modelStatus.accuracy, 1); // Use 1 as minimum to avoid division by zero

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <style>{lineAnimationStyle}</style>
            <Sidebar role="doctor" />

            <main className="flex-1 flex flex-col overflow-hidden">
                <MobileHeader />
                <div className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-4 md:p-10 pb-20 md:pb-10">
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
                                <div className="flex items-center justify-between mb-4">
                                    <h4 className="text-sm font-semibold text-text-main dark:text-white">Training Loss</h4>
                                    {trainingHistory.length > 0 && (
                                        <span className="text-xs font-bold text-red-600 dark:text-red-400">
                                            ↓ {((trainingHistory[0].loss - trainingHistory[trainingHistory.length - 1].loss) / trainingHistory[0].loss * 100).toFixed(1)}%
                                        </span>
                                    )}
                                </div>
                                {trainingHistory.length > 0 ? (
                                    <svg width="100%" height="350" viewBox="0 0 750 350" className="w-full">
                                        {/* Grid lines */}
                                        <g stroke="currentColor" strokeOpacity="0.1" className="text-slate-400">
                                            <line x1="60" y1="20" x2="660" y2="20" />
                                            <line x1="60" y1="70" x2="660" y2="70" />
                                            <line x1="60" y1="120" x2="660" y2="120" />
                                            <line x1="60" y1="170" x2="660" y2="170" />
                                            <line x1="60" y1="220" x2="660" y2="220" />
                                        </g>

                                        {/* Calculate line path */}
                                        {(() => {
                                            const minLoss = Math.min(...trainingHistory.map(h => h.loss));
                                            const maxLoss = Math.max(...trainingHistory.map(h => h.loss));
                                            const range = maxLoss - minLoss || 1;
                                            const xStep = 600 / (trainingHistory.length - 1 || 1);
                                            const yScale = 210 / range;

                                            // Create path points
                                            const points = trainingHistory.map((point, i) => {
                                                const x = 60 + i * xStep;
                                                const y = 220 - (point.loss - minLoss) * yScale;
                                                return { x, y, loss: point.loss, round: i + 1 };
                                            });

                                            // Create path string
                                            const pathData = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

                                            return (
                                                <g>
                                                    <defs>
                                                        <linearGradient id="lossGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                                            <stop offset="0%" stopColor="#ef4444" />
                                                            <stop offset="100%" stopColor="#22c55e" />
                                                        </linearGradient>
                                                    </defs>
                                                    
                                                    {/* Line */}
                                                    <path
                                                        d={pathData}
                                                        stroke="url(#lossGradient)"
                                                        strokeWidth="3"
                                                        fill="none"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        className="animated-loss-line"
                                                        strokeDasharray="1000"
                                                    />

                                                    {/* Points */}
                                                    {points.map((p, i) => (
                                                        <g key={i}>
                                                            <circle
                                                                cx={p.x}
                                                                cy={p.y}
                                                                r="5"
                                                                fill="white"
                                                                stroke="#ef4444"
                                                                strokeWidth="2.5"
                                                                className="dark:fill-slate-700 animated-loss-circle"
                                                            />
                                                            <text
                                                                x={p.x}
                                                                y={i === 0 ? p.y - 20 : p.y - 15}
                                                                fontSize="12"
                                                                fill="currentColor"
                                                                className="text-red-600 dark:text-red-400 font-bold"
                                                                textAnchor="middle"
                                                            >
                                                                {p.loss.toFixed(3)}
                                                            </text>
                                                            <text
                                                                x={p.x}
                                                                y={310}
                                                                fontSize="11"
                                                                fill="currentColor"
                                                                className="text-text-sub dark:text-slate-400 font-semibold"
                                                                textAnchor="middle"
                                                            >
                                                                R{p.round}
                                                            </text>
                                                        </g>
                                                    ))}

                                                    {/* Axes */}
                                                    <line x1="60" y1="20" x2="60" y2="220" stroke="currentColor" strokeOpacity="0.2" className="text-slate-400" strokeWidth="1.5" />
                                                    <line x1="60" y1="220" x2="660" y2="220" stroke="currentColor" strokeOpacity="0.2" className="text-slate-400" strokeWidth="1.5" />
                                                </g>
                                            );
                                        })()}
                                    </svg>
                                ) : (
                                    <div className="w-full flex items-center justify-center h-80 text-text-sub dark:text-slate-400">
                                        <p>No training data available</p>
                                    </div>
                                )}
                            </div>

                            {/* Progress bar for training */}
                            {modelStatus.status === 'training' && (
                                <div className="mb-4">
                                    <div className="flex justify-between text-sm mb-2">
                                        <span className="text-text-sub dark:text-slate-400">
                                            Round {modelStatus.currentRound || trainingHistory.length}/{modelStatus.totalRounds || 5}
                                        </span>
                                        <span className="text-primary font-bold">{modelStatus.progress || 0}%</span>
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
                </div>
                <MobileNavigation role="doctor" />
            </main>
        </div>
    );
};

export default ModelDashboard;
