/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'bg-primary': '#0a0e1a',
        'bg-secondary': '#0d1225',
        'bg-panel': '#111827',
        'bg-card': '#1a2035',
        'border-dark': '#1e2d4a',
        'accent-blue': '#3b82f6',
        'accent-purple': '#8b5cf6',
        'accent-cyan': '#06b6d4',
        'text-primary': '#f1f5f9',
        'text-secondary': '#94a3b8',
        success: '#10b981',
        warning: '#f59e0b',
        error: '#ef4444',
      },
      fontFamily: {
        sans: ['"Noto Sans Khmer"', 'Inter', 'system-ui', 'sans-serif'],
        khmer: ['"Noto Sans Khmer"', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 24px rgba(59, 130, 246, 0.25)',
        'glow-purple': '0 0 24px rgba(139, 92, 246, 0.25)',
      },
    },
  },
  plugins: [],
};
