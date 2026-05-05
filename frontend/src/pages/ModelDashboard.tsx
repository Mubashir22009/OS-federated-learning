import React, { useState, useEffect } from 'react';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
import { Card } from '../components/ui';

interface ModelStatus {
    loaded: boolean;
    status: 'idle' | 'training' | 'aggregating' | 'completed' | 'failed' | 'cancelled';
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

interface FLConfig {
    device_role: 'server' | 'client';
    client_id: number;
    server_ip: string;
    server_port: number;
    num_rounds: number;
    num_clients_expected: number;
    local_ip: string;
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
    const [flConfig, setFlConfig] = useState<FLConfig | null>(null);
    const [serverIpInput, setServerIpInput] = useState('');
    const [savingIp, setSavingIp] = useState(false);
    const [ipSaveMsg, setIpSaveMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
    const [connectedClients, setConnectedClients] = useState(0);
    const [expectedClients, setExpectedClients] = useState(0);
    const [graceRemaining, setGraceRemaining] = useState(0);
    const [liveLogs, setLiveLogs] = useState('');
    const [showLogs, setShowLogs] = useState(true);
    const logScrollRef = React.useRef<HTMLPreElement | null>(null);

    useEffect(() => {
        fetchModelStatus();
        loadTrainingHistory();
        loadFlConfig();
    }, []);

    const loadFlConfig = async () => {
        try {
            const response = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/fl-training/config`,
                { headers: API_HEADERS }
            );
            if (response.ok) {
                const cfg: FLConfig = await response.json();
                setFlConfig(cfg);
                setExpectedClients(cfg.num_clients_expected);
                // For server: pre-fill with auto-detected LAN IP.
                // For client: pre-fill with last-saved server IP.
                setServerIpInput(cfg.device_role === 'server' ? cfg.local_ip : cfg.server_ip);
            }
        } catch (error) {
            console.error('Error loading FL config:', error);
        }
    };

    // Strips terminal color escape codes so flwr's colored output renders cleanly
    // in the <pre> log panel instead of leaking raw `\x1b[92m` sequences.
    const stripAnsi = (s: string) => s.replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, '');

    // Live log polling: fetches the relevant subprocess log every 1.5s while the
    // panel is open and a session exists. Auto-scrolls to bottom on new content
    // unless the user has scrolled up to read history.
    useEffect(() => {
        if (!showLogs || !sessionId) return;
        let cancelled = false;
        const fetchLogs = async () => {
            try {
                const r = await fetch(
                    `${import.meta.env.VITE_API_BASE_URL}/fl-training/logs/${sessionId}`,
                    { headers: API_HEADERS }
                );
                if (!r.ok || cancelled) return;
                const data = await r.json();
                setLiveLogs(stripAnsi(data.logs || ''));
            } catch {
                /* ignore — keep last value */
            }
        };
        fetchLogs();
        const interval = setInterval(fetchLogs, 1500);
        return () => { cancelled = true; clearInterval(interval); };
    }, [showLogs, sessionId, isTraining]);

    // Auto-scroll the log <pre> to the bottom on each update, unless the user
    // has scrolled up (within 80px of bottom = treat as "following").
    useEffect(() => {
        const el = logScrollRef.current;
        if (!el) return;
        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        if (distanceFromBottom < 80) {
            el.scrollTop = el.scrollHeight;
        }
    }, [liveLogs]);

    const handleSaveServerIp = async () => {
        if (!serverIpInput.trim()) return;
        setSavingIp(true);
        setIpSaveMsg(null);
        try {
            const response = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/fl-training/config`,
                {
                    method: 'PATCH',
                    headers: API_HEADERS,
                    body: JSON.stringify({ server_ip: serverIpInput.trim() }),
                }
            );
            if (response.ok) {
                const cfg: FLConfig = await response.json();
                setFlConfig(cfg);
                setIpSaveMsg({ kind: 'ok', text: `Saved server IP: ${cfg.server_ip}` });
            } else {
                const err = await response.json().catch(() => ({}));
                setIpSaveMsg({ kind: 'err', text: err.detail || 'Failed to save IP' });
            }
        } catch (error) {
            setIpSaveMsg({ kind: 'err', text: 'Network error saving IP' });
        } finally {
            setSavingIp(false);
        }
    };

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
        // Poll every 2s for live progress (server writes metrics file after each round)
        const interval = setInterval(async () => {
            try {
                const response = await fetch(
                    `${import.meta.env.VITE_API_BASE_URL}/fl-training/status/${sessionId}`,
                    { headers: API_HEADERS }
                );
                if (response.ok) {
                    const data = await response.json();

                    // Update live training status (round, connected clients, progress)
                    setConnectedClients(data.connected_clients ?? 0);
                    if (data.expected_clients) setExpectedClients(data.expected_clients);
                    setGraceRemaining(data.grace_period_remaining ?? 0);
                    setModelStatus(prev => ({
                        ...prev,
                        status: data.status as any,
                        progress: data.progress ?? prev.progress,
                        currentRound: data.current_round ?? prev.currentRound,
                        totalRounds: data.total_rounds ?? prev.totalRounds,
                    }));

                    // Stream live metrics into the chart while training is running
                    if (Array.isArray(data.metrics) && data.metrics.length > 0) {
                        const live: TrainingHistory[] = data.metrics.map((m: any) => ({
                            epoch: m.round,
                            accuracy: m.accuracy,
                            loss: m.loss,
                            timestamp: m.timestamp,
                        }));
                        setTrainingHistory(live);
                        const last = live[live.length - 1];
                        setModelStatus(prev => ({ ...prev, accuracy: last.accuracy, loss: last.loss }));
                    }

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
                        
                        clearInterval(interval);
                        setStatusPollingInterval(null);
                        setIsTraining(false);
                    } else if (data.status === "failed" || data.status === "cancelled") {
                        // Stop polling on terminal non-success states too, otherwise the
                        // loop spins forever when (e.g.) a client can't reach the server.
                        clearInterval(interval);
                        setStatusPollingInterval(null);
                        setIsTraining(false);
                    }
                }
            } catch (error) {
                console.error('Error polling training status:', error);
            }
        }, 2000); // Poll every 2s for live progress (matches server's per-round writes)

        setStatusPollingInterval(interval);
    };

    const handleTriggerTraining = async () => {
        try {
            setIsTraining(true);
            setTrainingHistory([]);
            setConnectedClients(0);
            setModelStatus(prev => ({ ...prev, status: 'training', progress: 0 }));

            // Backend reads num_rounds / num_clients from deployment_config.json,
            // so we don't override them here. Role (server vs client) is also
            // pinned in the config — the device starts whichever process matches.
            const response = await fetch(
                `${import.meta.env.VITE_API_BASE_URL}/fl-training/start`,
                { method: 'POST', headers: API_HEADERS, body: JSON.stringify({}) }
            );

            if (response.ok) {
                const data = await response.json();
                setSessionId(data.session_id);
                localStorage.setItem('lastFLSessionId', data.session_id);
                pollTrainingStatus(data.session_id);
            } else {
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

    /** Live phase banner contents (color, icon, primary + sub text). Returns null
     * when there's nothing to surface (idle and never trained). */
    const getLiveStatus = () => {
        const role = flConfig?.device_role;
        const port = flConfig?.server_port ?? 8080;
        const round = modelStatus.currentRound ?? 0;
        const total = modelStatus.totalRounds ?? flConfig?.num_rounds ?? 0;

        if (modelStatus.status === 'completed') {
            return {
                tone: 'green' as const,
                icon: 'check_circle',
                primary: 'Training complete',
                sub: trainingHistory.length > 0
                    ? `Finished ${trainingHistory.length} round${trainingHistory.length === 1 ? '' : 's'} · final loss ${trainingHistory[trainingHistory.length - 1].loss.toFixed(4)}`
                    : '',
            };
        }
        if (modelStatus.status === 'failed') {
            return {
                tone: 'red' as const,
                icon: 'error',
                primary: 'Training failed',
                sub: role === 'client'
                    ? 'Could not reach the server. Verify the server IP and that the server has been started.'
                    : 'Server exited without completing rounds. Check that clients connected.',
            };
        }
        if (modelStatus.status === 'cancelled') {
            return { tone: 'gray' as const, icon: 'cancel', primary: 'Training cancelled', sub: '' };
        }
        if (!isTraining) return null;

        // Active training — derive sub-phase from round / connected counts.
        if (role === 'server') {
            const addr = `${flConfig?.local_ip ?? '0.0.0.0'}:${port}`;
            // Grace period: server.py is sleeping before binding gRPC, giving
            // clients time to start their subprocesses on their devices.
            if (graceRemaining > 0) {
                return {
                    tone: 'yellow' as const,
                    icon: 'timer',
                    primary: `Grace period: starting in ${graceRemaining}s`,
                    sub: `Tell client devices to click "Start as Client" now. Server will bind ${addr} when the timer ends.`,
                };
            }
            if (round === 0) {
                return {
                    tone: 'yellow' as const,
                    icon: 'hourglass_top',
                    primary: `Server listening on ${addr}`,
                    sub: connectedClients < expectedClients
                        ? `Waiting for clients to connect (${connectedClients}/${expectedClients})`
                        : 'All clients connected — starting first round…',
                };
            }
            return {
                tone: 'blue' as const,
                icon: 'sync',
                primary: `Round ${round}/${total} in progress`,
                sub: `${connectedClients}/${expectedClients} client${expectedClients === 1 ? '' : 's'} reporting`,
            };
        }
        // Client device
        const targetIp = flConfig?.server_ip || serverIpInput;
        return {
            tone: 'blue' as const,
            icon: round === 0 ? 'cable' : 'sync',
            primary: round === 0
                ? `Connecting to server at ${targetIp}:${port}…`
                : `Local training round ${round}/${total} in progress`,
            sub: round === 0
                ? 'Waiting for the first round to start'
                : 'Chart shows this client\'s local loss; the server aggregates across all clients',
        };
    };

    const liveStatus = getLiveStatus();
    const toneStyles: Record<string, { bar: string; bg: string; text: string; dot: string; iconColor: string }> = {
        yellow: { bar: 'border-yellow-500', bg: 'bg-yellow-50 dark:bg-yellow-900/20', text: 'text-yellow-800 dark:text-yellow-200', dot: 'bg-yellow-500', iconColor: 'text-yellow-600 dark:text-yellow-400' },
        blue: { bar: 'border-blue-500', bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-800 dark:text-blue-200', dot: 'bg-blue-500', iconColor: 'text-blue-600 dark:text-blue-400' },
        green: { bar: 'border-green-500', bg: 'bg-green-50 dark:bg-green-900/20', text: 'text-green-800 dark:text-green-200', dot: 'bg-green-500', iconColor: 'text-green-600 dark:text-green-400' },
        red: { bar: 'border-red-500', bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-800 dark:text-red-200', dot: 'bg-red-500', iconColor: 'text-red-600 dark:text-red-400' },
        gray: { bar: 'border-gray-500', bg: 'bg-gray-50 dark:bg-gray-900/20', text: 'text-gray-800 dark:text-gray-200', dot: 'bg-gray-500', iconColor: 'text-gray-600 dark:text-gray-400' },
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
                            <div className="flex items-center gap-2 flex-wrap">
                                <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white">
                                    Model Dashboard
                                </h2>
                                <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-xs font-bold">FL</span>
                                {flConfig && (
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                            flConfig.device_role === 'server'
                                                ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                                                : 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                                        }`}
                                        title="This device's role is hardcoded in deployment_config.json"
                                    >
                                        {flConfig.device_role === 'server'
                                            ? 'Role: Server'
                                            : `Role: Client #${flConfig.client_id}`}
                                    </span>
                                )}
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
                                    <p className="text-2xl font-black text-text-main dark:text-white">
                                        {flConfig?.device_role === 'server' && (isTraining || expectedClients > 0)
                                            ? `${connectedClients}/${expectedClients}`
                                            : (expectedClients || flConfig?.num_clients_expected || 0)}
                                    </p>
                                    <p className="text-xs text-text-sub dark:text-slate-400">
                                        {flConfig?.device_role === 'server' ? 'Hospitals (connected)' : 'Hospitals (expected)'}
                                    </p>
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

                            {/* Live phase banner — explicitly tells the user what the system is doing
                                right now (Listening / Waiting / Round N / Connected / Failed). */}
                            {liveStatus && (() => {
                                const t = toneStyles[liveStatus.tone];
                                const animate = isTraining && (liveStatus.tone === 'yellow' || liveStatus.tone === 'blue');
                                return (
                                    <div className={`mb-6 rounded-xl border-l-4 ${t.bar} ${t.bg} px-4 py-3 flex items-start gap-3`}>
                                        <div className="relative flex h-3 w-3 mt-1.5 shrink-0">
                                            {animate && (
                                                <span className={`absolute inline-flex h-full w-full rounded-full ${t.dot} opacity-60 animate-ping`} />
                                            )}
                                            <span className={`relative inline-flex rounded-full h-3 w-3 ${t.dot}`} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className={`material-symbols-outlined text-[18px] ${t.iconColor}`}>
                                                    {liveStatus.icon}
                                                </span>
                                                <p className={`text-sm font-semibold ${t.text} break-words`}>
                                                    {liveStatus.primary}
                                                </p>
                                            </div>
                                            {liveStatus.sub && (
                                                <p className={`text-xs mt-1 opacity-80 ${t.text}`}>
                                                    {liveStatus.sub}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                );
                            })()}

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
                                            {flConfig?.device_role === 'server' && (
                                                <span className="ml-2 text-xs">
                                                    · Clients connected: {connectedClients}/{expectedClients}
                                                </span>
                                            )}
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

                            {/* Distributed setup panel: server IP field + role-aware action button */}
                            <div className="mb-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40">
                                <div className="flex items-center justify-between mb-3">
                                    <h4 className="text-sm font-semibold text-text-main dark:text-white">
                                        Distributed Setup
                                    </h4>
                                    {flConfig && (
                                        <span className="text-xs text-text-sub dark:text-slate-400">
                                            This device: <span className="font-mono">{flConfig.local_ip}</span>
                                        </span>
                                    )}
                                </div>
                                <div className="flex flex-col sm:flex-row gap-2 mb-2">
                                    <input
                                        type="text"
                                        value={serverIpInput}
                                        onChange={(e) => setServerIpInput(e.target.value)}
                                        placeholder="Server IP (e.g. 192.168.10.107)"
                                        className="flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-text-main dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                                        disabled={isTraining}
                                    />
                                    <button
                                        onClick={handleSaveServerIp}
                                        disabled={savingIp || isTraining || !serverIpInput.trim()}
                                        className="px-4 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-sm font-semibold text-text-main dark:text-white hover:bg-slate-300 dark:hover:bg-slate-600 disabled:opacity-50 transition-colors"
                                    >
                                        {savingIp ? 'Saving…' : 'Save IP'}
                                    </button>
                                </div>
                                {ipSaveMsg && (
                                    <p className={`text-xs mb-2 ${ipSaveMsg.kind === 'ok' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                        {ipSaveMsg.text}
                                    </p>
                                )}
                                <p className="text-xs text-text-sub dark:text-slate-400">
                                    {flConfig?.device_role === 'server'
                                        ? 'Clients should enter this IP on their devices to connect.'
                                        : 'Enter the server laptop\'s current LAN IP and Save before starting.'}
                                </p>
                            </div>

                            <button
                                onClick={handleTriggerTraining}
                                disabled={
                                    isTraining ||
                                    !flConfig ||
                                    (flConfig.device_role === 'client' && !serverIpInput.trim())
                                }
                                className={`w-full flex items-center justify-center gap-2 rounded-xl px-5 py-4 text-sm font-semibold text-white shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                                    flConfig?.device_role === 'client'
                                        ? 'bg-green-600 hover:bg-green-700'
                                        : 'bg-primary hover:bg-primary/90'
                                }`}
                            >
                                <span className="material-symbols-outlined text-[20px]">
                                    {isTraining ? 'sync' : flConfig?.device_role === 'client' ? 'cable' : 'dns'}
                                </span>
                                {isTraining
                                    ? (flConfig?.device_role === 'client' ? 'Connected — Training…' : 'Server Running — Training…')
                                    : flConfig?.device_role === 'client'
                                        ? `Start as Client #${flConfig.client_id}`
                                        : flConfig?.device_role === 'server'
                                            ? 'Start as Server'
                                            : 'Loading…'}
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

                    {/* Live training logs (tails the relevant subprocess log) */}
                    <Card className="p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-lg font-bold text-text-main dark:text-white">
                                    Live Training Logs
                                </h3>
                                <p className="text-xs text-text-sub dark:text-slate-400 mt-1">
                                    {flConfig?.device_role === 'server'
                                        ? 'Server stdout — round summaries, per-client losses, Flower events.'
                                        : `Client ${flConfig?.client_id ?? ''} stdout — per-batch training output.`}
                                </p>
                            </div>
                            <button
                                onClick={() => setShowLogs(s => !s)}
                                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-text-main dark:text-white text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                            >
                                <span className="material-symbols-outlined text-[16px]">
                                    {showLogs ? 'visibility_off' : 'visibility'}
                                </span>
                                {showLogs ? 'Hide' : 'Show'}
                            </button>
                        </div>
                        {showLogs ? (
                            sessionId ? (
                                <pre
                                    ref={logScrollRef}
                                    className="bg-slate-950 text-slate-200 rounded-lg p-4 max-h-96 overflow-y-auto text-[11px] leading-relaxed font-mono whitespace-pre-wrap"
                                >
                                    {liveLogs || 'Waiting for output…'}
                                </pre>
                            ) : (
                                <div className="bg-slate-50 dark:bg-slate-800/40 rounded-lg p-6 text-center text-sm text-text-sub dark:text-slate-400">
                                    Start training to see live logs here.
                                </div>
                            )
                        ) : null}
                    </Card>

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
