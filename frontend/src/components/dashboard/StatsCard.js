'use client';

const ACCENT_MAP = {
  blue: 'from-[#3b82f6]/20 to-[#3b82f6]/5 border-[#3b82f6]/30 text-[#3b82f6]',
  purple: 'from-[#8b5cf6]/20 to-[#8b5cf6]/5 border-[#8b5cf6]/30 text-[#8b5cf6]',
  cyan: 'from-[#06b6d4]/20 to-[#06b6d4]/5 border-[#06b6d4]/30 text-[#06b6d4]',
  green: 'from-[#10b981]/20 to-[#10b981]/5 border-[#10b981]/30 text-[#10b981]',
};

export default function StatsCard({ title, value, subtitle, icon: Icon, accent = 'blue' }) {
  const accentStyle = ACCENT_MAP[accent] || ACCENT_MAP.blue;

  return (
    <div className="glass-card rounded-2xl p-5 flex items-center justify-between gap-4">
      <div>
        <p className="text-xs font-medium text-[#94a3b8]">{title}</p>
        <p className="text-2xl font-bold text-[#f1f5f9] mt-1.5">{value}</p>
        {subtitle && (
          <p className="text-[11px] text-[#64748b] mt-1">{subtitle}</p>
        )}
      </div>
      {Icon && (
        <div
          className={`w-12 h-12 rounded-2xl bg-gradient-to-br border flex items-center justify-center shrink-0 ${accentStyle}`}
        >
          <Icon className="w-6 h-6" />
        </div>
      )}
    </div>
  );
}
