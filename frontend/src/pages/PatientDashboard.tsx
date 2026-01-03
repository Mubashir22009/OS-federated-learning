import React, { useState } from 'react';
import { Sidebar } from '../components/layout';
import { FileUpload, HealthScore, QRCodeCard } from '../components/features';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui';

const PatientDashboard: React.FC = () => {
    const { user } = useAuth();
    const [isUploading, setIsUploading] = useState(false);

    // Mock data - Replace with API calls
    const healthData = {
        score: 78,
        status: 'stable' as const,
        change: 2,
    };

    const aiInsights = {
        summary: 'Your recent blood work indicates a steady eGFR level, maintaining the improvements seen last quarter.',
        highlights: [
            { text: 'Creatinine levels have dropped by 0.1 mg/dL', type: 'positive' as const },
        ],
        recommendations: [
            'Limit high-potassium foods like bananas and avocados this week.',
            'Maintain current hydration levels (approx. 2.5L daily).',
            'Schedule a follow-up for electrolyte panel in 3 weeks.',
        ],
        potassiumNote: 'However, your potassium levels are slightly elevated.',
        generatedAt: 'Oct 22, 2023',
    };

    const doctors = [
        {
            id: '1',
            name: 'Dr. Emily Chen',
            specialization: 'Senior Nephrologist',
            rating: 4.9,
            reviewCount: 120,
            image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCSsakYpq9jUNPiLN_hDUcntN1g-KDSE2baqhv5nV8AY6YDKeyrjN6WfxKgNPhehKITZaCzBduS-f0CtMu6DzQ0QQ9RBHJMaZfTyTKUq2oOBQLquw3Vkgihqq_obLG5pmgAPMPBJONWkn3Hq3O21hcDKen5ly47_e7pO7IPaH4hQYkkaZtrLA4fNGWr0MY-VCnyDzcjmjrVrJiIEve9KrMICgv1_w-CKM3rmbq42r7YYOMbeUbWIgFerCnnsqU1ACfYTI3TpT5I5YM',
        },
        {
            id: '2',
            name: 'Dr. Mark Robinson',
            specialization: 'Kidney Specialist',
            rating: 4.8,
            reviewCount: 95,
            image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBjqLT30_zX2-s7ZmrFiNZOq8qPm0Tsm2T96jpjQ2e1qyPfqSGuTXbENzID_6PvUEAJp_QmX0cVM8BPgR1hZC7Ce-gzC7r1qZyedQkyKIXj3Em9CpxJux2ZcGG7amcaRh1SqdwyP3PtxASZ-sVrCj9pJXp49-rXnXTLy47-I6tGRIU-6REoBdtWYWh54Zz48f3bhI-ew3a-U413FPJJHuVdrlUgKILPG-dQQkfeInOo862Tgfz7-B6bGgc-VmNPNZZTTWuCc9yUaOo',
        },
    ];

    const handleFileUpload = async (file: File) => {
        setIsUploading(true);
        try {
            // TODO: Call API to upload report
            console.log('Uploading file:', file.name);
            await new Promise((resolve) => setTimeout(resolve, 2000)); // Simulate upload
        } finally {
            setIsUploading(false);
        }
    };

    const currentDate = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
    });

    const greeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good Morning';
        if (hour < 17) return 'Good Afternoon';
        return 'Good Evening';
    };

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light dark:bg-background-dark font-display text-text-main dark:text-gray-100 transition-colors duration-200">
            <Sidebar role="patient" />

            {/* Main Content Area */}
            <main className="flex-1 overflow-y-auto bg-background-light dark:bg-background-dark p-6 md:p-10">
                <div className="mx-auto max-w-6xl space-y-8">
                    {/* Welcome Header */}
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div>
                            <h2 className="text-3xl font-black tracking-tight text-text-main dark:text-white md:text-4xl">
                                {greeting()}, {user?.name?.split(' ')[0] || 'Patient'}
                            </h2>
                            <p className="mt-2 text-text-sub dark:text-slate-400">
                                Here is your daily kidney health overview and latest updates.
                            </p>
                        </div>
                        <div className="flex gap-3">
                            <button className="flex items-center gap-2 rounded-xl bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-text-main dark:text-white shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700">
                                <span className="material-symbols-outlined text-[20px]">calendar_month</span>
                                <span>{currentDate}</span>
                            </button>
                        </div>
                    </div>

                    {/* Top Grid: Stats & Upload */}
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                        {/* Health Status Card */}
                        <div className="lg:col-span-1">
                            <HealthScore
                                score={healthData.score}
                                status={healthData.status}
                                change={healthData.change}
                            />
                        </div>

                        {/* Upload Action Card */}
                        <div className="lg:col-span-2">
                            <FileUpload onUpload={handleFileUpload} isUploading={isUploading} />
                        </div>
                    </div>

                    {/* Middle: AI Insights Feature */}
                    <Card>
                        <div className="flex items-center gap-3 mb-6">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-300">
                                <span className="material-symbols-outlined">auto_awesome</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-text-main dark:text-white">Latest AI Insights</h3>
                                <p className="text-xs text-text-sub dark:text-slate-400">
                                    Generated from report uploaded on {aiInsights.generatedAt}
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-4">
                            <div className="hidden md:block w-1 shrink-0 rounded-full bg-gradient-to-b from-indigo-400 to-primary"></div>
                            <div className="space-y-4 flex-1">
                                <p className="text-base text-text-main dark:text-slate-200 leading-relaxed">
                                    {aiInsights.summary}{' '}
                                    {aiInsights.highlights.map((h, i) => (
                                        <span
                                            key={i}
                                            className={`font-bold px-1 rounded ${h.type === 'positive'
                                                    ? 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                                                    : h.type === 'negative'
                                                        ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                                                        : 'bg-gray-50 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300'
                                                }`}
                                        >
                                            {h.text}
                                        </span>
                                    ))}
                                    {aiInsights.potassiumNote && `, ${aiInsights.potassiumNote.toLowerCase()}`}
                                </p>

                                <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-4 border border-slate-100 dark:border-slate-700">
                                    <h4 className="text-sm font-bold text-text-main dark:text-white mb-2 flex items-center gap-2">
                                        <span className="material-symbols-outlined text-primary text-base">lightbulb</span>
                                        Recommended Actions:
                                    </h4>
                                    <ul className="list-disc list-inside space-y-1 text-sm text-text-sub dark:text-slate-400 ml-1">
                                        {aiInsights.recommendations.map((rec, i) => (
                                            <li key={i}>{rec}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </Card>

                    {/* Bottom Grid: Doctors & QR */}
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                        {/* Doctor Match */}
                        <Card className="lg:col-span-2">
                            <CardHeader>
                                <CardTitle>Recommended Nephrologists</CardTitle>
                                <a className="text-sm font-semibold text-primary hover:underline" href="#">
                                    View All
                                </a>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {doctors.map((doctor) => (
                                        <div
                                            key={doctor.id}
                                            className="flex gap-4 p-3 rounded-lg border border-slate-100 dark:border-slate-700 hover:border-primary/30 hover:shadow-sm transition-all bg-slate-50/50 dark:bg-slate-800/30"
                                        >
                                            <img
                                                alt={`${doctor.name} portrait`}
                                                className="h-16 w-16 rounded-lg object-cover"
                                                src={doctor.image}
                                            />
                                            <div className="flex flex-col flex-1 justify-center">
                                                <h4 className="font-bold text-text-main dark:text-white text-sm">{doctor.name}</h4>
                                                <p className="text-xs text-text-sub dark:text-slate-400">{doctor.specialization}</p>
                                                <div className="flex items-center gap-1 mt-1 text-xs text-yellow-500 font-bold">
                                                    <span className="material-symbols-outlined text-[14px] filled">star</span>
                                                    {doctor.rating} ({doctor.reviewCount}+ reviews)
                                                </div>
                                            </div>
                                            <div className="flex items-center">
                                                <button className="bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 text-primary dark:text-white border border-slate-200 dark:border-slate-600 rounded-lg px-3 py-2 text-xs font-bold transition-colors">
                                                    Book
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* My QR Code */}
                        <div className="lg:col-span-1">
                            <QRCodeCard patientId={user?.patientId || 'P8492'} patientName={user?.name} />
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default PatientDashboard;
