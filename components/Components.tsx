import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  themeColor?: string;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  size = 'md',
  className = '', 
  isLoading, 
  disabled, 
  themeColor = 'indigo',
  ...props 
}) => {
  const baseStyles = "rounded-xl font-medium transition-all duration-200 flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed";
  
  const getSizeStyles = () => {
    switch (size) {
      case 'sm':
        return "px-3 py-1.5 text-sm";
      case 'lg':
        return "px-6 py-3 text-lg";
      default:
        return "px-4 py-2";
    }
  };

  // We use style for dynamic background colors to ensure consistency without relying solely on JIT safelists for every color
  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return `bg-${themeColor}-600 text-white hover:bg-${themeColor}-700 shadow-lg shadow-${themeColor}-200/50`;
      case 'secondary':
        return "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm";
      case 'ghost':
        return "bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800";
      case 'danger':
        return "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 border border-red-100 dark:border-red-900/30";
      default:
        return "";
    }
  };

  return (
    <button 
      className={`${baseStyles} ${getSizeStyles()} ${getVariantStyles()} ${className}`}
      disabled={isLoading || disabled}
      {...props}
    >
      {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
};

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 p-6 ${className}`}>
    {children}
  </div>
);

export const PageHeader: React.FC<{ title: string; subtitle?: string }> = ({ title, subtitle }) => (
  <div className="mb-8">
    <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{title}</h1>
    {subtitle && <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">{subtitle}</p>}
  </div>
);

export const Badge: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = 'indigo' }) => (
  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-${color}-100 dark:bg-${color}-900/50 text-${color}-800 dark:text-${color}-200`}>
    {children}
  </span>
);