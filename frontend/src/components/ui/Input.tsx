import React, { forwardRef } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    icon?: React.ReactNode;
    iconPosition?: 'left' | 'right';
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
    ({ label, error, icon, iconPosition = 'right', className = '', id, ...props }, ref) => {
        const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`;

        return (
            <div className="flex flex-col gap-1.5">
                {label && (
                    <label
                        htmlFor={inputId}
                        className="text-sm font-medium text-text-main dark:text-white"
                    >
                        {label}
                    </label>
                )}
                <div className="relative">
                    {icon && iconPosition === 'left' && (
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-sub">
                            {icon}
                        </span>
                    )}
                    <input
                        ref={ref}
                        id={inputId}
                        className={`
              w-full rounded-xl border bg-white dark:bg-card-dark
              px-4 py-3.5 text-base text-text-main dark:text-white
              placeholder:text-text-sub
              focus:outline-none focus:ring-1
              transition-colors
              ${error
                                ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                                : 'border-[#dbe2e6] dark:border-slate-700 focus:border-primary focus:ring-primary'
                            }
              ${icon && iconPosition === 'left' ? 'pl-12' : ''}
              ${icon && iconPosition === 'right' ? 'pr-12' : ''}
              ${className}
            `}
                        {...props}
                    />
                    {icon && iconPosition === 'right' && (
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-text-sub">
                            {icon}
                        </span>
                    )}
                </div>
                {error && (
                    <div className="flex items-center gap-1 text-sm text-red-500 font-medium">
                        <span className="material-symbols-outlined text-[16px]">error</span>
                        <span>{error}</span>
                    </div>
                )}
            </div>
        );
    }
);

Input.displayName = 'Input';
