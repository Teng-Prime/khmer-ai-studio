'use client';

export default function Input({
  label,
  error,
  icon: Icon,
  className = '',
  id,
  ...props
}) {
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-[#cbd5e1] mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#94a3b8]">
            <Icon className="w-4 h-4" />
          </div>
        )}
        <input
          id={id}
          className={`w-full rounded-xl bg-[#0d1225] border ${
            error
              ? 'border-[#ef4444] focus:border-[#ef4444]'
              : 'border-[#1e2d4a] focus:border-[#3b82f6]'
          } text-[#f1f5f9] placeholder-[#64748b] py-2.5 ${
            Icon ? 'pl-10 pr-4' : 'px-4'
          } text-sm outline-none transition-colors focus:ring-2 focus:ring-[#3b82f6]/20 ${className}`}
          {...props}
        />
      </div>
      {error && <p className="mt-1.5 text-xs text-[#ef4444]">{error}</p>}
    </div>
  );
}
