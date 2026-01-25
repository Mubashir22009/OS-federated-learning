import React, { useState } from 'react';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
import { Card } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { QRCodeCard } from '../components/features';

const MyQR: React.FC = () => {
    const { user } = useAuth();
    const [copied, setCopied] = useState(false);

    const patientId = user?.patientId || 'P0000';

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(patientId);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    const handleDownload = () => {
        const canvas = document.querySelector('canvas');
        if (canvas) {
            const link = document.createElement('a');
            link.download = `patient-qr-${patientId}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        }
    };

    const handleShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'My Patient QR Code',
                    text: `Patient ID: ${patientId}`,
                    url: window.location.href
                });
            } catch (err) {
                console.log('Share cancelled');
            }
        } else {
            handleCopy();
        }
    };

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role="patient" />

            <main className="flex-1 flex flex-col overflow-hidden">
                <MobileHeader />
                <div className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-4 md:p-10 pb-20 md:pb-10">
                <div className="mx-auto max-w-4xl space-y-8">
                    {/* Header */}
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white">
                            My QR Code
                        </h2>
                        <p className="mt-2 text-text-sub dark:text-slate-400">
                            Your unique patient identification code for quick check-ins and medical record access.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* QR Code Display */}
                        <Card className="p-8">
                            <div className="flex flex-col items-center">
                                <div className="bg-white p-6 rounded-2xl shadow-lg mb-6">
                                    <QRCodeCard
                                        patientId={patientId}
                                        patientName={user?.name}
                                    />
                                </div>

                                <div className="text-center mb-6">
                                    <p className="text-sm text-text-sub dark:text-slate-400 mb-1">Patient ID</p>
                                    <div className="flex items-center justify-center gap-2">
                                        <p className="text-2xl font-black text-text-main dark:text-white">#{patientId}</p>
                                        <button
                                            onClick={handleCopy}
                                            className="flex items-center justify-center h-8 w-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                        >
                                            <span className="material-symbols-outlined text-[18px] text-text-sub">
                                                {copied ? 'check' : 'content_copy'}
                                            </span>
                                        </button>
                                    </div>
                                </div>

                                <div className="flex gap-3 w-full">
                                    <button
                                        onClick={handleDownload}
                                        className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-primary/90 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">download</span>
                                        Download
                                    </button>
                                    <button
                                        onClick={handleShare}
                                        className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 px-5 py-3 text-sm font-semibold text-text-main dark:text-white shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">share</span>
                                        Share
                                    </button>
                                </div>
                            </div>
                        </Card>

                        {/* How to Use */}
                        <div className="space-y-4">
                            <Card className="p-6">
                                <h3 className="text-lg font-bold text-text-main dark:text-white mb-4 flex items-center gap-2">
                                    <span className="material-symbols-outlined text-primary">help</span>
                                    How to Use Your QR Code
                                </h3>
                                <div className="space-y-4">
                                    <div className="flex gap-4">
                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">1</div>
                                        <div>
                                            <h4 className="font-semibold text-text-main dark:text-white">At Hospital Check-in</h4>
                                            <p className="text-sm text-text-sub dark:text-slate-400">Show this QR code at registration for instant access to your medical records.</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-4">
                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">2</div>
                                        <div>
                                            <h4 className="font-semibold text-text-main dark:text-white">Doctor Consultation</h4>
                                            <p className="text-sm text-text-sub dark:text-slate-400">Your doctor can scan this to view your complete kidney health history.</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-4">
                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">3</div>
                                        <div>
                                            <h4 className="font-semibold text-text-main dark:text-white">Emergency Access</h4>
                                            <p className="text-sm text-text-sub dark:text-slate-400">In emergencies, medical staff can quickly access your critical health information.</p>
                                        </div>
                                    </div>
                                </div>
                            </Card>

                            <Card className="p-6 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-100 dark:border-green-800">
                                <div className="flex items-start gap-4">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-300">
                                        <span className="material-symbols-outlined">verified_user</span>
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-green-800 dark:text-green-200">Secure & Private</h4>
                                        <p className="text-sm text-green-700/80 dark:text-green-300/80 mt-1">
                                            Your QR code only contains your patient ID. All medical data is securely stored and accessed only by authorized healthcare providers.
                                        </p>
                                    </div>
                                </div>
                            </Card>

                            <Card className="p-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h4 className="font-bold text-text-main dark:text-white">Need a new QR code?</h4>
                                        <p className="text-sm text-text-sub dark:text-slate-400 mt-1">
                                            You can regenerate your QR code if needed.
                                        </p>
                                    </div>
                                    <button className="flex items-center gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 px-4 py-2 text-sm font-medium text-text-main dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                        <span className="material-symbols-outlined text-[18px]">refresh</span>
                                        Regenerate
                                    </button>
                                </div>
                            </Card>
                        </div>
                    </div>
                </div>
                </div>
                <MobileNavigation role="patient" />
            </main>
        </div>
    );
};

export default MyQR;
