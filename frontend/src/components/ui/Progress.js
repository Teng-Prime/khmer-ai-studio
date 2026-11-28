'use client';

export default function Progress({ value = 0, label, showPercent = true, className = '' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div className={`w-full ${className}`}>
      {(label || showPercent) && (
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-[#94a3b8]">{label || 'Progress'}</span>
          {showPercent && (
            <span className="text-[#f1f5f9] font-semibold">{clamped}%</span>
          )}
        </div>
      )}
      <div className="w-full h-2.5 bg-[#0d1225] border border-[#1e2d4a] rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[#3b82f6] via-[#6366f1] to-[#8b5cf6] rounded-full transition-all duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
