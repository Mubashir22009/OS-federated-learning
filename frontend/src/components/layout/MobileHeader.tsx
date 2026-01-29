import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

interface MobileHeaderProps {
    title?: string;
    showBackButton?: boolean;
    onBack?: () => void;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
    title,
    showBackButton = false,
    onBack
}) => {
    const { user, logout } = useAuth();

    const handleBack = () => {
        if (onBack) {
            onBack();
        } else {
            window.history.back();
        }
    };

    return (
        <header className="md:hidden sticky top-0 z-40 bg-white dark:bg-card-dark border-b border-slate-200 dark:border-slate-700 safe-area-top">
            <div className="flex items-center justify-between h-14 px-4">
                {/* Left side - Back button or Logo */}
                {showBackButton ? (
                    <button
                        onClick={handleBack}
                        className="flex items-center justify-center w-10 h-10 -ml-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                        <span className="material-symbols-outlined text-text-main dark:text-white">arrow_back</span>
                    </button>
                ) : (
                    <Link to="/" className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <span className="material-symbols-outlined text-lg">nephrology</span>
                        </div>
                        <span className="text-sm font-bold text-text-main dark:text-white">Nephronication</span>
                    </Link>
                )}

                {/* Center - Title (if provided) */}
                {title && showBackButton && (
                    <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-bold text-text-main dark:text-white truncate max-w-[50%]">
                        {title}
                    </h1>
                )}

                {/* Right side - User avatar with logout */}
                <button
                    onClick={() => logout()}
                    className="flex items-center gap-2 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                    <img
                        alt="Profile"
                        className="h-8 w-8 rounded-full object-cover"
                        src={user?.profileImage || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'U')}&background=0aa0eb&color=fff`}
                    />
                </button>
            </div>
        </header>
    );
};

export default MobileHeader;
