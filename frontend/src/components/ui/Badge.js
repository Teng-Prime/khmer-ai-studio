'use client';

const STATUS_STYLES = {
  draft: {
    bg: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    dot: 'bg-slate-400',
    label: 'ព្រាង (Draft)',
  },
  processing: {
    bg: 'bg-[#3b82f6]/15 text-[#60a5fa] border-[#3b82f6]/30',
    dot: 'bg-[#3b82f6] animate-pulse',
    label: 'កំពុងដំណើរការ',
  },
  completed: {
    bg: 'bg-[#10b981]/15 text-[#34d399] border-[#10b981]/30',
    dot: 'bg-[#10b981]',
    label: 'បានបញ្ចប់',
  },
  error: {
    bg: 'bg-[#ef4444]/15 text-[#f87171] border-[#ef4444]/30',
    dot: 'bg-[#ef4444]',
    label: 'មានបញ្ហា',
  },
  uploaded: {
    bg: 'bg-[#06b6d4]/15 text-[#22d3ee] border-[#06b6d4]/30',
    dot: 'bg-[#06b6d4]',
    label: 'បានផ្ទុកឡើង',
  },
};

export default function Badge({ status = 'draft', label, className = '' }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.draft;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${style.bg} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      {label || style.label}
    </span>
  );
}
