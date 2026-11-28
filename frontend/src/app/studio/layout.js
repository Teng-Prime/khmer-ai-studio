'use client';

import AuthGuard from '../../components/auth/AuthGuard';
import Sidebar from '../../components/layout/Sidebar';

export default function StudioLayout({ children }) {
  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#0a0e1a] text-[#f1f5f9] overflow-x-hidden">
        <Sidebar />
        <main className="lg:pl-[280px] pt-20 lg:pt-8 pb-12 px-4 sm:px-6 lg:px-8 min-w-0">
          <div className="max-w-7xl mx-auto min-w-0">{children}</div>
        </main>
      </div>
    </AuthGuard>
  );
}
