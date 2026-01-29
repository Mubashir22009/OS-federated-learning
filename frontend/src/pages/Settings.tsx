import React, { useState, useEffect } from 'react';
import { Sidebar, MobileNavigation, MobileHeader } from '../components/layout';
import { Card } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';

interface NotificationSettings {
    emailReports: boolean;
    emailInsights: boolean;
    pushNotifications: boolean;
    smsAlerts: boolean;
}

const Settings: React.FC = () => {
    const { user, logout } = useAuth();
    const [activeTab, setActiveTab] = useState('profile');
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const [profile, setProfile] = useState({
        name: user?.name || '',
        email: user?.email || '',
        phone: '',
        dateOfBirth: '',
        bloodType: 'O+',
        emergencyContact: ''
    });

    const [notifications, setNotifications] = useState<NotificationSettings>({
        emailReports: true,
        emailInsights: true,
        pushNotifications: false,
        smsAlerts: false
    });

    const [isDarkMode, setIsDarkMode] = useState(() => {
        // Check localStorage first, then system preference
        const stored = localStorage.getItem('theme');
        if (stored) {
            return stored === 'dark';
        }
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    });

    // Sync dark mode with DOM on mount and when state changes
    useEffect(() => {
        if (isDarkMode) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    }, [isDarkMode]);

    const handleSaveProfile = async () => {
        setIsSaving(true);
        try {
            // Simulate API call
            await new Promise(resolve => setTimeout(resolve, 1000));
            setIsEditing(false);
        } finally {
            setIsSaving(false);
        }
    };

    const toggleDarkMode = () => {
        setIsDarkMode(prev => !prev);
    };

    const handleLogout = async () => {
        if (confirm('Are you sure you want to log out?')) {
            await logout();
        }
    };

    const tabs = [
        { id: 'profile', label: 'Profile', icon: 'person' },
        { id: 'notifications', label: 'Notifications', icon: 'notifications' },
        { id: 'appearance', label: 'Appearance', icon: 'palette' },
        { id: 'account', label: 'Account', icon: 'manage_accounts' }
    ];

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
                            Settings
                        </h2>
                        <p className="mt-2 text-text-sub dark:text-slate-400">
                            Manage your account preferences and notifications.
                        </p>
                    </div>

                    {/* Tabs */}
                    <div className="flex gap-2 overflow-x-auto pb-2">
                        {tabs.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${activeTab === tab.id
                                    ? 'bg-primary text-white'
                                    : 'bg-white dark:bg-card-dark text-text-sub dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                    }`}
                            >
                                <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Profile Tab */}
                    {activeTab === 'profile' && (
                        <Card className="p-6">
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-lg font-bold text-text-main dark:text-white">Personal Information</h3>
                                {!isEditing ? (
                                    <button
                                        onClick={() => setIsEditing(true)}
                                        className="flex items-center gap-2 rounded-lg bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/20 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">edit</span>
                                        Edit Profile
                                    </button>
                                ) : (
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setIsEditing(false)}
                                            className="px-4 py-2 text-sm font-medium text-text-sub hover:text-text-main transition-colors"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={handleSaveProfile}
                                            disabled={isSaving}
                                            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50 transition-colors"
                                        >
                                            {isSaving ? 'Saving...' : 'Save Changes'}
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-6 mb-8">
                                <div className="relative">
                                    <img
                                        src={user?.profileImage || 'https://lh3.googleusercontent.com/aida-public/AB6AXuDSAuiy4DgFsFgr5OhisaXUAsXZBKKB-4ViwEN_CUM-5p4X9MYWW2c6Q-Lj6lilJ9Pl2tU55N6fVUFFxLzApq8LoZrNGUFSzQPMRnCeqUkGXtmmcVbNHpwYwg3Ca-rQOHsnB2NR7KPuQMBpUoehm6q6wckeCzd-klAveAs8oaAowAGU7Q8gZhd5C8Yr-vO7khcdXgxgdCKpBRKh5zrlUhfsj9MFMTQc2BjKiLybdZsZdZ7pYQOEWFyUHxgz6TCEzd1CKdgRkXvjLag'}
                                        alt="Profile"
                                        className="h-20 w-20 rounded-full object-cover"
                                    />
                                    {isEditing && (
                                        <button className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-lg">
                                            <span className="material-symbols-outlined text-[16px]">photo_camera</span>
                                        </button>
                                    )}
                                </div>
                                <div>
                                    <h4 className="text-xl font-bold text-text-main dark:text-white">{user?.name}</h4>
                                    <p className="text-text-sub dark:text-slate-400">Patient ID: #{user?.patientId || 'Loading...'}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-medium text-text-sub dark:text-slate-400 mb-2">Full Name</label>
                                    <input
                                        type="text"
                                        value={profile.name}
                                        onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                                        disabled={!isEditing}
                                        className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-text-main dark:text-white disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:cursor-not-allowed transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-text-sub dark:text-slate-400 mb-2">Email Address</label>
                                    <input
                                        type="email"
                                        value={profile.email}
                                        onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                                        disabled={!isEditing}
                                        className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-text-main dark:text-white disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:cursor-not-allowed transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-text-sub dark:text-slate-400 mb-2">Phone Number</label>
                                    <input
                                        type="tel"
                                        value={profile.phone}
                                        onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                                        disabled={!isEditing}
                                        placeholder="Enter phone number"
                                        className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-text-main dark:text-white placeholder:text-slate-400 disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:cursor-not-allowed transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-text-sub dark:text-slate-400 mb-2">Blood Type</label>
                                    <select
                                        value={profile.bloodType}
                                        onChange={(e) => setProfile({ ...profile, bloodType: e.target.value })}
                                        disabled={!isEditing}
                                        className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-text-main dark:text-white disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:cursor-not-allowed transition-colors"
                                    >
                                        {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(type => (
                                            <option key={type} value={type}>{type}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </Card>
                    )}

                    {/* Notifications Tab */}
                    {activeTab === 'notifications' && (
                        <Card className="p-6">
                            <h3 className="text-lg font-bold text-text-main dark:text-white mb-6">Notification Preferences</h3>

                            <div className="space-y-4">
                                {[
                                    { key: 'emailReports', label: 'Email me when a new report is analyzed', icon: 'mail' },
                                    { key: 'emailInsights', label: 'Weekly AI health insights digest', icon: 'auto_awesome' },
                                    { key: 'pushNotifications', label: 'Push notifications for urgent updates', icon: 'notifications_active' },
                                    { key: 'smsAlerts', label: 'SMS alerts for critical health changes', icon: 'sms' }
                                ].map((item) => (
                                    <div key={item.key} className="flex items-center justify-between p-4 rounded-lg bg-slate-50 dark:bg-slate-800">
                                        <div className="flex items-center gap-3">
                                            <span className="material-symbols-outlined text-text-sub dark:text-slate-400">{item.icon}</span>
                                            <span className="text-sm font-medium text-text-main dark:text-white">{item.label}</span>
                                        </div>
                                        <button
                                            onClick={() => setNotifications({ ...notifications, [item.key]: !notifications[item.key as keyof NotificationSettings] })}
                                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${notifications[item.key as keyof NotificationSettings] ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600'
                                                }`}
                                        >
                                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${notifications[item.key as keyof NotificationSettings] ? 'translate-x-6' : 'translate-x-1'
                                                }`} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    )}

                    {/* Appearance Tab */}
                    {activeTab === 'appearance' && (
                        <Card className="p-6">
                            <h3 className="text-lg font-bold text-text-main dark:text-white mb-6">Appearance Settings</h3>

                            <div className="space-y-6">
                                <div className="flex items-center justify-between p-4 rounded-lg bg-slate-50 dark:bg-slate-800">
                                    <div className="flex items-center gap-3">
                                        <span className="material-symbols-outlined text-text-sub dark:text-slate-400">dark_mode</span>
                                        <div>
                                            <p className="text-sm font-medium text-text-main dark:text-white">Dark Mode</p>
                                            <p className="text-xs text-text-sub dark:text-slate-400">Switch between light and dark theme</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={toggleDarkMode}
                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isDarkMode ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600'
                                            }`}
                                    >
                                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isDarkMode ? 'translate-x-6' : 'translate-x-1'
                                            }`} />
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <button
                                        onClick={() => setIsDarkMode(false)}
                                        className={`p-6 rounded-xl border-2 transition-all ${!isDarkMode
                                            ? 'border-primary bg-primary/5'
                                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                                            }`}
                                    >
                                        <div className="h-24 rounded-lg bg-white border border-slate-200 mb-3 flex items-center justify-center">
                                            <span className="material-symbols-outlined text-3xl text-slate-400">light_mode</span>
                                        </div>
                                        <p className="text-sm font-medium text-text-main dark:text-white">Light</p>
                                    </button>
                                    <button
                                        onClick={() => setIsDarkMode(true)}
                                        className={`p-6 rounded-xl border-2 transition-all ${isDarkMode
                                            ? 'border-primary bg-primary/5'
                                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                                            }`}
                                    >
                                        <div className="h-24 rounded-lg bg-slate-900 border border-slate-700 mb-3 flex items-center justify-center">
                                            <span className="material-symbols-outlined text-3xl text-slate-400">dark_mode</span>
                                        </div>
                                        <p className="text-sm font-medium text-text-main dark:text-white">Dark</p>
                                    </button>
                                </div>
                            </div>
                        </Card>
                    )}

                    {/* Account Tab */}
                    {activeTab === 'account' && (
                        <div className="space-y-4">
                            <Card className="p-6">
                                <h3 className="text-lg font-bold text-text-main dark:text-white mb-4">Account Security</h3>
                                <div className="space-y-4">
                                    <button className="w-full flex items-center justify-between p-4 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <span className="material-symbols-outlined text-text-sub dark:text-slate-400">lock</span>
                                            <span className="text-sm font-medium text-text-main dark:text-white">Change Password</span>
                                        </div>
                                        <span className="material-symbols-outlined text-text-sub">chevron_right</span>
                                    </button>
                                    <button className="w-full flex items-center justify-between p-4 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <span className="material-symbols-outlined text-text-sub dark:text-slate-400">security</span>
                                            <span className="text-sm font-medium text-text-main dark:text-white">Two-Factor Authentication</span>
                                        </div>
                                        <span className="text-xs font-medium text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/30 px-2 py-1 rounded">Not enabled</span>
                                    </button>
                                </div>
                            </Card>

                            <Card className="p-6">
                                <h3 className="text-lg font-bold text-text-main dark:text-white mb-4">Session</h3>
                                <button
                                    onClick={handleLogout}
                                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-5 py-4 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                                >
                                    <span className="material-symbols-outlined">logout</span>
                                    Log Out
                                </button>
                            </Card>

                            <Card className="p-6 border-red-200 dark:border-red-800">
                                <h3 className="text-lg font-bold text-red-600 dark:text-red-400 mb-2">Danger Zone</h3>
                                <p className="text-sm text-text-sub dark:text-slate-400 mb-4">
                                    Once you delete your account, there is no going back. Please be certain.
                                </p>
                                <button className="flex items-center gap-2 rounded-lg border border-red-300 dark:border-red-700 px-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                                    <span className="material-symbols-outlined text-[18px]">delete_forever</span>
                                    Delete Account
                                </button>
                            </Card>
                        </div>
                    )}
                </div>
                </div>
                <MobileNavigation role="patient" />
            </main>
        </div>
    );
};

export default Settings;
