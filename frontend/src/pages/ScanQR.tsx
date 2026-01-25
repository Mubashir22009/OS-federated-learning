import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode, Html5QrcodeScannerState } from 'html5-qrcode';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
import { Card } from '../components/ui';

const ScanQR: React.FC = () => {
    const navigate = useNavigate();
    const [isScanning, setIsScanning] = useState(false);
    const [isScannerReady, setIsScannerReady] = useState(false);
    const [manualId, setManualId] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [recentScans, setRecentScans] = useState<string[]>([]);
    const [hasError, setHasError] = useState(false);
    const [debugLog, setDebugLog] = useState<string[]>([]);
    const scannerRef = useRef<Html5Qrcode | null>(null);
    const isInitializingRef = useRef(false);
    const scannerContainerId = 'qr-reader';

    const addDebugLog = useCallback((message: string) => {
        const timestamp = new Date().toLocaleTimeString();
        setDebugLog(prev => [`[${timestamp}] ${message}`, ...prev].slice(0, 10));
        console.log(`[Scanner Debug] ${message}`);
    }, []);

    // Log component mount
    useEffect(() => {
        addDebugLog('ScanQR component loaded');
        addDebugLog(`Browser: ${navigator.userAgent}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleQRCodeSuccess = useCallback((decodedText: string) => {
        console.log('QR Code scanned:', decodedText);
        addDebugLog(`QR Code scanned: ${decodedText}`);
        setSuccessMessage('QR Code detected!');

        // Stop scanning
        if (scannerRef.current) {
            scannerRef.current.stop().then(() => {
                setIsScanning(false);
                setIsScannerReady(false);

                // Check if it's a URL with patient-view path
                if (decodedText.includes('/doctor/patient-view/')) {
                    // Extract patient ID and navigate
                    const patientId = decodedText.split('/doctor/patient-view/')[1]?.split('?')[0];
                    if (patientId) {
                        setRecentScans(prev => [patientId, ...prev.filter(id => id !== patientId)].slice(0, 5));
                        navigate(`/doctor/patient-view/${patientId}`);
                    }
                } else if (decodedText.startsWith('http')) {
                    window.location.href = decodedText;
                } else {
                    setRecentScans(prev => [decodedText, ...prev.filter(id => id !== decodedText)].slice(0, 5));
                    navigate(`/doctor/patient-view/${decodedText}`);
                }
            }).catch(console.error);
        }
    }, [navigate, addDebugLog]);

    // Initialize scanner when container is ready
    useEffect(() => {
        if (!isScannerReady || isInitializingRef.current) {
            if (!isScannerReady) {
                addDebugLog('Scanner not ready yet, waiting...');
            }
            return;
        }

        let mounted = true;
        let initAttempts = 0;
        const maxAttempts = 3;

        const initScanner = async () => {
            isInitializingRef.current = true;
            setError(null);
            initAttempts++;
            addDebugLog(`Starting scanner initialization (attempt ${initAttempts})...`);

            try {
                // Wait for DOM to be ready - longer delay for mobile
                await new Promise(resolve => setTimeout(resolve, 500));

                if (!mounted) {
                    addDebugLog('Component unmounted during init, aborting');
                    return;
                }

                addDebugLog('DOM ready, checking for container...');

                // Check if container exists with retries
                let container = document.getElementById(scannerContainerId);
                let retries = 0;
                while (!container && retries < 5) {
                    addDebugLog(`Container not found, retry ${retries + 1}/5...`);
                    await new Promise(resolve => setTimeout(resolve, 200));
                    container = document.getElementById(scannerContainerId);
                    retries++;
                }

                if (!container) {
                    throw new Error('Scanner container not found after retries');
                }
                addDebugLog(`Container found: ${container.offsetWidth}x${container.offsetHeight}px`);

                // Ensure container is visible
                if (container.offsetWidth === 0 || container.offsetHeight === 0) {
                    addDebugLog('⚠ Container has zero dimensions!');
                    // Force dimensions
                    container.style.width = '100%';
                    container.style.height = '350px';
                    container.style.display = 'block';
                    await new Promise(resolve => setTimeout(resolve, 100));
                    addDebugLog(`Container resized: ${container.offsetWidth}x${container.offsetHeight}px`);
                }

                // Clean up any existing scanner
                if (scannerRef.current) {
                    try {
                        const state = scannerRef.current.getState();
                        if (state === Html5QrcodeScannerState.SCANNING || state === Html5QrcodeScannerState.PAUSED) {
                            await scannerRef.current.stop();
                            addDebugLog('Stopped existing scanner');
                        }
                        // Clear the ref
                        scannerRef.current = null;
                        await new Promise(resolve => setTimeout(resolve, 200));
                    } catch (e) {
                        addDebugLog('No existing scanner to stop');
                    }
                }

                // Create scanner instance
                addDebugLog('Creating new scanner instance...');
                const html5QrCode = new Html5Qrcode(scannerContainerId);
                scannerRef.current = html5QrCode;

                if (!mounted) {
                    addDebugLog('Component unmounted after scanner creation, aborting');
                    return;
                }

                addDebugLog('Scanner instance created, requesting cameras...');

                // Get available cameras
                const cameras = await Html5Qrcode.getCameras();
                console.log('Available cameras:', cameras);
                addDebugLog(`Found ${cameras.length} camera(s)`);

                if (cameras.length === 0) {
                    throw new Error('No cameras found on this device');
                }

                if (!mounted) {
                    addDebugLog('Component unmounted after camera check, aborting');
                    return;
                }

                // Log camera details
                cameras.forEach((camera, idx) => {
                    addDebugLog(`Camera ${idx}: ${camera.label || camera.id}`);
                });

                // Try different camera configurations
                const cameraConfigs = [
                    { facingMode: 'environment' },
                    { facingMode: { exact: 'environment' } },
                    cameras[cameras.length - 1]?.id || { facingMode: 'environment' }
                ];

                let startSuccess = false;
                for (let i = 0; i < cameraConfigs.length && !startSuccess; i++) {
                    try {
                        addDebugLog(`Trying camera config ${i + 1}/${cameraConfigs.length}...`);
                        await html5QrCode.start(
                            cameraConfigs[i],
                            {
                                fps: 10,
                                qrbox: { width: 250, height: 250 },
                                aspectRatio: 1.0,
                            },
                            handleQRCodeSuccess,
                            () => {} // Ignore scan errors
                        );
                        startSuccess = true;
                        addDebugLog(`✓ Camera started with config ${i + 1}!`);
                    } catch (e: any) {
                        addDebugLog(`✗ Config ${i + 1} failed: ${e.message}`);
                        if (i === cameraConfigs.length - 1) {
                            throw e; // Throw on last attempt
                        }
                    }
                }

                if (!mounted) {
                    addDebugLog('Component unmounted after start, stopping scanner');
                    await html5QrCode.stop();
                    return;
                }

                console.log('Scanner started successfully');
                addDebugLog('✓ Scanner started successfully!');
                setIsScanning(true);
            } catch (err: any) {
                if (!mounted) {
                    addDebugLog('Error after unmount, ignoring');
                    return;
                }

                console.error('Error starting scanner:', err);
                addDebugLog(`✗ Error: ${err.name} - ${err.message}`);
                let errorMessage = 'Failed to start camera.';

                if (err.name === 'NotAllowedError' || err.message?.includes('Permission') || err.message?.includes('permission')) {
                    errorMessage = 'Camera permission denied. Please allow camera access in your browser settings and refresh the page.';
                    addDebugLog('Camera permission was denied by user');
                } else if (err.name === 'NotFoundError' || err.message?.includes('No cameras')) {
                    errorMessage = 'No camera found on this device.';
                    addDebugLog('No cameras detected on device');
                } else if (err.name === 'NotReadableError') {
                    errorMessage = 'Camera is in use by another application.';
                    addDebugLog('Camera is already in use');
                } else if (err.name === 'NotSupportedError') {
                    errorMessage = 'Camera access is not supported in this browser. Please use Chrome, Safari, or Firefox.';
                    addDebugLog('Camera not supported in this browser');
                } else if (err.message) {
                    errorMessage = err.message;
                    addDebugLog(`Other error: ${err.message}`);
                }

                setError(errorMessage);
                setIsScannerReady(false);

                // Retry logic for mobile
                if (initAttempts < maxAttempts && !err.name?.includes('NotAllowed')) {
                    addDebugLog(`Will retry in 1 second...`);
                    await new Promise(resolve => setTimeout(resolve, 1000));
                    if (mounted) {
                        addDebugLog('Retrying scanner initialization...');
                        isInitializingRef.current = false;
                        await initScanner();
                    }
                    return;
                }

                // If it's a critical error, set hasError to show fallback UI
                if (err.name === 'NotSupportedError' || err.message?.includes('container not found')) {
                    setHasError(true);
                }
            } finally {
                if (initAttempts >= maxAttempts || !mounted) {
                    isInitializingRef.current = false;
                }
            }
        };

        initScanner().catch((err) => {
            if (!mounted) return;
            console.error('Unhandled error in initScanner:', err);
            addDebugLog(`✗ Critical unhandled error: ${err.message}`);
            setError('Critical error initializing scanner. Please refresh the page.');
            setHasError(true);
        });

        return () => {
            mounted = false;
            addDebugLog('Component unmounting, cleaning up scanner');
        };
    }, [isScannerReady, handleQRCodeSuccess, addDebugLog]);

    // Cleanup scanner on unmount
    useEffect(() => {
        return () => {
            if (scannerRef.current) {
                const state = scannerRef.current.getState();
                if (state === Html5QrcodeScannerState.SCANNING || state === Html5QrcodeScannerState.PAUSED) {
                    scannerRef.current.stop().catch(() => {});
                }
            }
        };
    }, []);

    const handleStartScan = () => {
        try {
            addDebugLog('User clicked Start Scanning button');
            setError(null);
            setSuccessMessage(null);
            setHasError(false);
            setIsScannerReady(true);
            addDebugLog('Scanner ready state set to true');
        } catch (err: any) {
            console.error('Error in handleStartScan:', err);
            addDebugLog(`✗ Error in handleStartScan: ${err.message}`);
            setError('Failed to start scanner. Please refresh the page and try again.');
            setHasError(true);
        }
    };

    const handleStopScan = async () => {
        if (scannerRef.current) {
            try {
                const state = scannerRef.current.getState();
                if (state === Html5QrcodeScannerState.SCANNING || state === Html5QrcodeScannerState.PAUSED) {
                    await scannerRef.current.stop();
                }
            } catch (err) {
                console.error('Error stopping scanner:', err);
            }
        }
        setIsScanning(false);
        setIsScannerReady(false);
    };

    const handleManualLookup = () => {
        if (!manualId.trim()) {
            setError('Please enter a patient ID');
            return;
        }
        setError(null);

        // Add to recent scans
        const patientId = manualId.trim();
        setRecentScans(prev => [patientId, ...prev.filter(id => id !== patientId)].slice(0, 5));

        // Navigate to patient view
        navigate(`/doctor/patient-view/${patientId}`);
    };

    const handleRecentScanClick = (patientId: string) => {
        navigate(`/doctor/patient-view/${patientId}`);
    };

    if (hasError) {
        return (
            <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
                <Sidebar role="doctor" />
                <main className="flex-1 flex flex-col overflow-hidden">
                    <MobileHeader />
                    <div className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-4 md:p-10 pb-20 md:pb-10">
                    <div className="mx-auto max-w-4xl">
                        <div className="p-8 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-center">
                            <span className="material-symbols-outlined text-6xl text-red-600 dark:text-red-400 mb-4">error</span>
                            <h2 className="text-2xl font-bold text-red-800 dark:text-red-200 mb-2">Scanner Error</h2>
                            <p className="text-red-600 dark:text-red-400 mb-4">{error || 'An unexpected error occurred'}</p>
                            <button
                                onClick={() => window.location.reload()}
                                className="px-6 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary/90"
                            >
                                Refresh Page
                            </button>
                        </div>
                    </div>
                    </div>
                    <MobileNavigation role="doctor" />
                </main>
            </div>
        );
    }

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role="doctor" />

            <main className="flex-1 flex flex-col overflow-hidden">
                <MobileHeader />
                <div className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-4 md:p-10 pb-20 md:pb-10">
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

                    {/* Error Alert - Show at top if exists */}
                    {error && (
                        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                            <div className="flex items-start gap-3">
                                <span className="material-symbols-outlined text-red-600 dark:text-red-400 text-xl">error</span>
                                <div className="flex-1">
                                    <h4 className="font-semibold text-red-800 dark:text-red-200 mb-1">Camera Error</h4>
                                    <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                                </div>
                                <button
                                    onClick={() => {
                                        setError(null);
                                        setIsScannerReady(false);
                                        setIsScanning(false);
                                    }}
                                    className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200"
                                >
                                    <span className="material-symbols-outlined">close</span>
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Scanner Section */}
                        <Card className="p-6">
                            <h3 className="text-lg font-bold text-text-main dark:text-white mb-4 flex items-center gap-2">
                                <span className="material-symbols-outlined text-primary">qr_code_scanner</span>
                                QR Scanner
                            </h3>

                            {!isScannerReady && !isScanning ? (
                                <div className="flex flex-col items-center justify-center py-12 bg-slate-50 dark:bg-slate-800 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700">
                                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 mb-4">
                                        <span className="material-symbols-outlined text-4xl text-primary">qr_code_scanner</span>
                                    </div>
                                    <p className="text-text-sub dark:text-slate-400 mb-4 text-center px-4">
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
                                <div className="relative" style={{ minHeight: '350px' }}>
                                    {!isScanning && (
                                        <div className="absolute inset-0 flex items-center justify-center bg-slate-900 rounded-xl z-20">
                                            <div className="flex flex-col items-center gap-3">
                                                <svg className="animate-spin h-8 w-8 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                                </svg>
                                                <p className="text-white text-sm font-semibold">Initializing Camera...</p>
                                                <p className="text-white text-xs opacity-50">Please grant permission when prompted</p>
                                            </div>
                                        </div>
                                    )}
                                    <div
                                        id={scannerContainerId}
                                        className="w-full rounded-xl overflow-hidden bg-black"
                                        style={{
                                            minHeight: '350px',
                                            height: '350px',
                                            width: '100%',
                                            display: 'block',
                                            position: 'relative'
                                        }}
                                    ></div>
                                    <button
                                        onClick={handleStopScan}
                                        className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-xl bg-white/90 dark:bg-slate-900/90 px-4 py-2 text-sm font-semibold text-text-main dark:text-white shadow-lg z-10"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">close</span>
                                        Stop Scanning
                                    </button>
                                </div>
                            )}

                            {/* Success Message */}
                            {successMessage && (
                                <div className="mt-4 p-4 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                                    <p className="text-sm text-green-600 dark:text-green-400 flex items-center gap-2">
                                        <span className="material-symbols-outlined text-[18px]">check_circle</span>
                                        {successMessage}
                                    </p>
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
                                        onKeyDown={(e) => e.key === 'Enter' && handleManualLookup()}
                                        className="flex-1 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-text-main dark:text-white placeholder:text-slate-400"
                                    />
                                    <button
                                        onClick={handleManualLookup}
                                        className="px-4 py-3 rounded-lg bg-primary text-white font-semibold hover:bg-primary/90 transition-colors"
                                    >
                                        View Files
                                    </button>
                                </div>
                            </div>
                        </Card>

                        {/* Recent Scans */}
                        <div className="space-y-6">
                            <Card className="p-6">
                                <h3 className="text-lg font-bold text-text-main dark:text-white mb-4 flex items-center gap-2">
                                    <span className="material-symbols-outlined text-primary">history</span>
                                    Recent Scans
                                </h3>
                                {recentScans.length === 0 ? (
                                    <div className="text-center py-8">
                                        <span className="material-symbols-outlined text-4xl text-text-sub dark:text-slate-500 mb-2">history</span>
                                        <p className="text-text-sub dark:text-slate-400">No recent scans</p>
                                        <p className="text-xs text-text-sub dark:text-slate-500 mt-1">Scanned patients will appear here</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {recentScans.map((patientId, index) => (
                                            <div
                                                key={`${patientId}-${index}`}
                                                onClick={() => handleRecentScanClick(patientId)}
                                                className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
                                            >
                                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">
                                                    <span className="material-symbols-outlined">person</span>
                                                </div>
                                                <div className="flex-1">
                                                    <p className="font-semibold text-text-main dark:text-white text-sm">Patient #{patientId}</p>
                                                    <p className="text-xs text-text-sub dark:text-slate-400">Tap to view files</p>
                                                </div>
                                                <span className="material-symbols-outlined text-text-sub">chevron_right</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </Card>

                            {/* Instructions Card */}
                            <Card className="p-6 bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 border-blue-100 dark:border-blue-800">
                                <h3 className="text-lg font-bold text-blue-800 dark:text-blue-200 mb-3 flex items-center gap-2">
                                    <span className="material-symbols-outlined">info</span>
                                    How to Use
                                </h3>
                                <ol className="space-y-2 text-sm text-blue-700 dark:text-blue-300">
                                    <li className="flex gap-2">
                                        <span className="font-bold">1.</span>
                                        <span>Ask the patient to show their QR code from the app</span>
                                    </li>
                                    <li className="flex gap-2">
                                        <span className="font-bold">2.</span>
                                        <span>Click "Start Scanning" and point camera at QR</span>
                                    </li>
                                    <li className="flex gap-2">
                                        <span className="font-bold">3.</span>
                                        <span>View patient's medical files instantly</span>
                                    </li>
                                </ol>
                            </Card>

                            {/* Debug Log */}
                            {debugLog.length > 0 && (
                                <Card className="p-4 bg-slate-900 dark:bg-slate-950 border-slate-700">
                                    <div className="flex items-center justify-between mb-3">
                                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                            <span className="material-symbols-outlined text-green-400 text-base">terminal</span>
                                            Debug Log
                                        </h3>
                                        <button
                                            onClick={() => setDebugLog([])}
                                            className="text-xs text-slate-400 hover:text-white"
                                        >
                                            Clear
                                        </button>
                                    </div>
                                    <div className="space-y-1 max-h-48 overflow-y-auto">
                                        {debugLog.map((log, index) => (
                                            <div
                                                key={index}
                                                className="text-xs font-mono text-green-300 bg-slate-800 px-2 py-1 rounded"
                                            >
                                                {log}
                                            </div>
                                        ))}
                                    </div>
                                </Card>
                            )}
                        </div>
                    </div>
                </div>
                </div>
                <MobileNavigation role="doctor" />
            </main>
        </div>
    );
};

export default ScanQR;
