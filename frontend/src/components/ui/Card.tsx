import React from 'react';

interface CardProps {
    children: React.ReactNode;
    className?: string;
    variant?: 'default' | 'glass' | 'gradient';
    hover?: boolean;
    padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({
    children,
    className = '',
    variant = 'default',
    hover = false,
    padding = 'md',
}) => {
    const baseStyles = 'rounded-xl transition-all duration-300';

    const variants = {
        default: 'bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 shadow-sm',
        glass: 'glass-panel',
        gradient: 'bg-gradient-to-br from-primary to-blue-600 text-white shadow-lg',
    };

    const paddings = {
        none: '',
        sm: 'p-4',
        md: 'p-6',
        lg: 'p-8',
    };

    const hoverStyles = hover
        ? 'hover:scale-[1.02] hover:shadow-lg cursor-pointer'
        : '';

    return (
        <div className={`${baseStyles} ${variants[variant]} ${paddings[padding]} ${hoverStyles} ${className}`}>
            {children}
        </div>
    );
};

interface CardHeaderProps {
    children: React.ReactNode;
    className?: string;
}

export const CardHeader: React.FC<CardHeaderProps> = ({ children, className = '' }) => (
    <div className={`flex items-center justify-between mb-4 ${className}`}>
        {children}
    </div>
);

interface CardTitleProps {
    children: React.ReactNode;
    className?: string;
    subtitle?: string;
}

export const CardTitle: React.FC<CardTitleProps> = ({ children, className = '', subtitle }) => (
    <div>
        <h3 className={`text-lg font-bold text-text-main dark:text-white ${className}`}>
            {children}
        </h3>
        {subtitle && (
            <p className="text-sm text-text-sub dark:text-slate-400">{subtitle}</p>
        )}
    </div>
);

interface CardContentProps {
    children: React.ReactNode;
    className?: string;
}

export const CardContent: React.FC<CardContentProps> = ({ children, className = '' }) => (
    <div className={className}>{children}</div>
);
