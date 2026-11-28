'use client';

import Spinner from './Spinner';

const VARIANTS = {
  primary:
    'bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] hover:from-[#2563eb] hover:to-[#7c3aed] text-white shadow-glow border border-white/10',
  secondary:
    'bg-[#1a2035] hover:bg-[#232b45] text-[#f1f5f9] border border-[#1e2d4a]',
  danger:
    'bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/30',
  ghost:
    'bg-transparent hover:bg-white/5 text-[#94a3b8] hover:text-[#f1f5f9] border border-transparent',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-6 py-3 text-base rounded-xl gap-2.5',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  );
}
