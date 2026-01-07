import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

interface SidebarProps {
    role: 'patient' | 'doctor';
}

interface NavItem {
    label: string;
    icon: string;
    path: string;
    badge?: string;
}

const patientNavItems: NavItem[] = [
    { label: 'Home', icon: 'home', path: '/patient' },
    { label: 'My Reports', icon: 'description', path: '/patient/reports' },
    { label: 'AI Analysis', icon: 'smart_toy', path: '/patient/analysis', badge: 'NEW' },
    { label: 'AI Chatbot', icon: 'chat', path: '/patient/chatbot', badge: 'NEW' },
    { label: 'My QR', icon: 'qr_code_2', path: '/patient/qr' },
    { label: 'Settings', icon: 'settings', path: '/patient/settings' },
];

const doctorNavItems: NavItem[] = [
    { label: 'Dashboard', icon: 'dashboard', path: '/doctor' },
    { label: 'Patients', icon: 'group', path: '/doctor/patients' },
    { label: 'Scan QR', icon: 'qr_code_scanner', path: '/doctor/scan' },
    { label: 'Model Dashboard', icon: 'model_training', path: '/doctor/model', badge: 'FL' },
    { label: 'AI Chatbot', icon: 'chat', path: '/doctor/chatbot', badge: 'NEW' },
    { label: 'Settings', icon: 'settings', path: '/doctor/settings' },
];

export const Sidebar: React.FC<SidebarProps> = ({ role }) => {
    const location = useLocation();
    const { user, logout } = useAuth();
    const navItems = role === 'patient' ? patientNavItems : doctorNavItems;

    const isActive = (path: string) => location.pathname === path;

    return (
        <aside className="hidden w-64 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-card-dark md:flex">
            {/* Logo */}
            <div className="p-6">
                <Link to="/" className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <span className="material-symbols-outlined text-2xl">nephrology</span>
                    </div>
                    <div className="flex flex-col">
                        <h1 className="text-base font-bold leading-none text-text-main dark:text-white">Nephronication</h1>
                        <p className="text-xs font-medium text-primary mt-1">AI Kidney Care</p>
                    </div>
                </Link>
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto px-4 py-2">
                <ul className="flex flex-col gap-2">
                    {navItems.map((item) => (
                        <li key={item.path}>
                            <Link
                                to={item.path}
                                className={`group flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${isActive(item.path)
                                    ? 'bg-primary/10 text-primary font-semibold'
                                    : 'text-text-sub dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-text-main dark:hover:text-white'
                                    }`}
                            >
                                <span className={`material-symbols-outlined ${isActive(item.path) ? 'filled' : ''}`}>
                                    {item.icon}
                                </span>
                                {item.label}
                                {item.badge && (
                                    <span className="ml-auto rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary">
                                        {item.badge}
                                    </span>
                                )}
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>

            {/* User Profile */}
            <div className="border-t border-slate-200 dark:border-slate-800 p-4">
                <div
                    className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    onClick={() => logout()}
                >
                    <img
                        alt="Profile photo"
                        className="h-10 w-10 rounded-full object-cover"
                        src={user?.profileImage || 'https://lh3.googleusercontent.com/aida-public/AB6AXuDSAuiy4DgFsFgr5OhisaXUAsXZBKKB-4ViwEN_CUM-5p4X9MYWW2c6Q-Lj6lilJ9Pl2tU55N6fVUFFxLzApq8LoZrNGUFSzQPMRnCeqUkGXtmmcVbNHpwYwg3Ca-rQOHsnB2NR7KPuQMBpUoehm6q6wckeCzd-klAveAs8oaAowAGU7Q8gZhd5C8Yr-vO7khcdXgxgdCKpBRKh5zrlUhfsj9MFMTQc2BjKiLybdZsZdZ7pYQOEWFyUHxgz6TCEzd1CKdgRkXvjLag'}
                    />
                    <div className="flex flex-col flex-1">
                        <p className="text-sm font-bold text-text-main dark:text-white">{user?.name || 'User'}</p>
                        <p className="text-xs text-text-sub dark:text-slate-400">
                            {role === 'patient' ? `Patient ID: #${user?.patientId || 'Loading...'}` : user?.specialization || 'Specialist'}
                        </p>
                    </div>
                    <span className="material-symbols-outlined text-text-sub text-sm">logout</span>
                </div>
            </div>
        </aside>
    );
};

export default Sidebar;
