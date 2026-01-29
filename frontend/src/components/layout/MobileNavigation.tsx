import React from 'react';
import { Link, useLocation } from 'react-router-dom';

interface MobileNavigationProps {
    role: 'patient' | 'doctor';
}

interface NavItem {
    label: string;
    icon: string;
    path: string;
}

// Limited nav items for bottom bar (max 5 for good UX)
const patientBottomNavItems: NavItem[] = [
    { label: 'Home', icon: 'home', path: '/patient' },
    { label: 'Reports', icon: 'description', path: '/patient/reports' },
    { label: 'AI Chat', icon: 'chat', path: '/patient/chatbot' },
    { label: 'My QR', icon: 'qr_code_2', path: '/patient/qr' },
    { label: 'Settings', icon: 'settings', path: '/patient/settings' },
];

const doctorBottomNavItems: NavItem[] = [
    { label: 'Home', icon: 'dashboard', path: '/doctor' },
    { label: 'Patients', icon: 'group', path: '/doctor/patients' },
    { label: 'Scan', icon: 'qr_code_scanner', path: '/doctor/scan' },
    { label: 'AI Chat', icon: 'chat', path: '/doctor/chatbot' },
    { label: 'Settings', icon: 'settings', path: '/doctor/settings' },
];

export const MobileNavigation: React.FC<MobileNavigationProps> = ({ role }) => {
    const location = useLocation();
    const navItems = role === 'patient' ? patientBottomNavItems : doctorBottomNavItems;

    const isActive = (path: string) => {
        // Exact match for home routes
        if (path === '/patient' || path === '/doctor') {
            return location.pathname === path;
        }
        // Prefix match for sub-routes
        return location.pathname.startsWith(path);
    };

    return (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-card-dark border-t border-slate-200 dark:border-slate-700 safe-area-bottom">
            <div className="flex items-center justify-around h-16 px-2">
                {navItems.map((item) => (
                    <Link
                        key={item.path}
                        to={item.path}
                        className={`flex flex-col items-center justify-center flex-1 h-full py-2 transition-colors ${
                            isActive(item.path)
                                ? 'text-primary'
                                : 'text-text-sub dark:text-slate-400'
                        }`}
                    >
                        <span className={`material-symbols-outlined text-[22px] ${isActive(item.path) ? 'filled' : ''}`}>
                            {item.icon}
                        </span>
                        <span className="text-[10px] font-medium mt-0.5">{item.label}</span>
                    </Link>
                ))}
            </div>
        </nav>
    );
};

export default MobileNavigation;
