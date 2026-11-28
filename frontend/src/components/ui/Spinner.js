'use client';

const SIZES = {
  sm: 'w-4 h-4 border-2',
  md: 'w-6 h-6 border-2',
  lg: 'w-10 h-10 border-[3px]',
};

export default function Spinner({ size = 'md', className = '' }) {
  return (
    <span
      className={`inline-block rounded-full border-[#3b82f6]/30 border-t-[#3b82f6] animate-spin ${
        SIZES[size] || SIZES.md
      } ${className}`}
      role="status"
      aria-label="កំពុងផ្ទុក"
    />
  );
}
