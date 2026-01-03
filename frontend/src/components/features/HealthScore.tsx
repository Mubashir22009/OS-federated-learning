import React from 'react';

interface HealthScoreProps {
    score: number;
    maxScore?: number;
    status: 'stable' | 'improving' | 'declining' | 'critical';
    change?: number;
}

export const HealthScore: React.FC<HealthScoreProps> = ({
    score,
    maxScore = 100,
    status,
    change,
}) => {
    const percentage = (score / maxScore) * 100;

    const statusConfig = {
        stable: { label: 'Stable', bgColor: 'bg-green-100 dark:bg-green-900/30', textColor: 'text-green-700 dark:text-green-400' },
        improving: { label: 'Improving', bgColor: 'bg-blue-100 dark:bg-blue-900/30', textColor: 'text-blue-700 dark:text-blue-400' },
        declining: { label: 'Declining', bgColor: 'bg-yellow-100 dark:bg-yellow-900/30', textColor: 'text-yellow-700 dark:text-yellow-400' },
        critical: { label: 'Critical', bgColor: 'bg-red-100 dark:bg-red-900/30', textColor: 'text-red-700 dark:text-red-400' },
    };

    const config = statusConfig[status];

    return (
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-card-dark p-6 shadow-sm h-full">
            <div className="flex items-start justify-between">
                <div>
                    <h3 className="text-lg font-bold text-text-main dark:text-white">Kidney Health Score</h3>
                    <p className="text-sm text-text-sub dark:text-slate-400">Based on eGFR &amp; Creatinine</p>
                </div>
                <div className={`rounded-full ${config.bgColor} px-3 py-1 text-xs font-bold ${config.textColor}`}>
                    {config.label}
                </div>
            </div>

            <div className="flex flex-1 items-center justify-center py-6">
                <div className="relative flex h-40 w-40 items-center justify-center">
                    {/* Circular Progress SVG */}
                    <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                        {/* Background Circle */}
                        <path
                            className="text-slate-100 dark:text-slate-700"
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                        />
                        {/* Progress Circle */}
                        <path
                            className="text-primary"
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            fill="none"
                            stroke="currentColor"
                            strokeDasharray={`${percentage}, 100`}
                            strokeLinecap="round"
                            strokeWidth="3"
                            style={{ transition: 'stroke-dasharray 0.5s ease-in-out' }}
                        />
                    </svg>
                    <div className="absolute flex flex-col items-center">
                        <span className="text-3xl font-black text-text-main dark:text-white">{score}</span>
                        <span className="text-xs font-medium text-text-sub dark:text-slate-400">/ {maxScore}</span>
                    </div>
                </div>
            </div>

            {change !== undefined && (
                <div className="flex items-center gap-2 text-sm">
                    <span className={`flex items-center font-bold ${change >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                        <span className="material-symbols-outlined text-lg">
                            {change >= 0 ? 'trending_up' : 'trending_down'}
                        </span>
                        {change >= 0 ? '+' : ''}{change}%
                    </span>
                    <span className="text-text-sub dark:text-slate-400">from last month's analysis.</span>
                </div>
            )}
        </div>
    );
};

export default HealthScore;
