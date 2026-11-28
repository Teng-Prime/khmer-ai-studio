'use client';

export default function Card({
  children,
  header,
  footer,
  className = '',
  bodyClassName = '',
}) {
  return (
    <div
      className={`glass-card rounded-2xl overflow-hidden transition-all duration-200 ${className}`}
    >
      {header && (
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          {header}
        </div>
      )}
      <div className={`p-5 ${bodyClassName}`}>{children}</div>
      {footer && (
        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-white/[0.01]">
          {footer}
        </div>
      )}
    </div>
  );
}
