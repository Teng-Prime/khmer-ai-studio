'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Compass,
  Library,
  Languages,
  Mic,
  Volume2,
  Music,
  Scissors,
  Award,
  FolderOpen,
  Download,
  Settings,
  LogOut,
  Film,
  Clapperboard,
  Menu,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';

const NAV_ITEMS = [
  { label: 'ផ្ទាំងគ្រប់គ្រង (Dashboard)', href: '/studio', icon: LayoutDashboard, exact: true },
  { label: 'ស្វែងរកភាពយន្ត (Discovery)', href: '/studio/discovery', icon: Compass },
  { label: 'បណ្ណាល័យភាពយន្ត (Library)', href: '/studio/library', icon: Library },
  { label: 'ស្ទូឌីយោបញ្ចូលសំឡេងខ្មែរ', href: '/studio/translate', icon: Languages },
  { label: 'ស្ទូឌីយោសំឡេង AI', href: '/studio/voice-studio', icon: Mic },
  { label: 'បែបផែនសំឡេង (SFX)', href: '/studio/sound-effects', icon: Volume2 },
  { label: 'ភ្លេងផ្ទៃក្រោយ (Music)', href: '/studio/background-music', icon: Music },
  { label: 'កាត់តវីដេអូ (Video Editor)', href: '/studio/editor', icon: Scissors },
  { label: 'ស្លាកសញ្ញា & ពាណិជ្ជកម្ម', href: '/studio/branding', icon: Award },
  { label: 'បណ្ណាល័យមេឌៀ (Media)', href: '/studio/media', icon: FolderOpen },
  { label: 'មជ្ឈមណ្ឌលនាំចេញ (Export)', href: '/studio/export-center', icon: Download },
  { label: 'ការកំណត់ (Settings)', href: '/studio/settings', icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (item) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-16 bg-[#0d1225]/95 backdrop-blur-md border-b border-[#1e2d4a] px-4 flex items-center justify-between">
        <Link href="/studio" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] flex items-center justify-center shadow-glow">
            <Clapperboard className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-sm text-[#f1f5f9]">
            ស្ទូឌីយោភាពយន្ត AI
          </span>
        </Link>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg text-[#94a3b8] hover:text-white hover:bg-white/5"
          aria-label="បើកម៉ឺនុយ"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/60 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Fixed Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-40 h-screen w-[280px] bg-[#0d1225]/95 backdrop-blur-xl border-r border-[#1e2d4a] flex flex-col transition-transform duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Logo */}
        <div className="p-5 border-b border-[#1e2d4a]">
          <Link
            href="/studio"
            className="flex items-center gap-3"
            onClick={() => setMobileOpen(false)}
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#3b82f6] via-[#6366f1] to-[#8b5cf6] flex items-center justify-center shadow-glow shrink-0">
              <Film className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-[#f1f5f9] leading-tight">
                AI Khmer Movie Studio
              </h1>
              <p className="text-[11px] text-[#06b6d4] font-medium mt-0.5">
                ស្ទូឌីយោបញ្ចូលសំឡេងខ្មែរ
              </p>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                  active
                    ? 'bg-gradient-to-r from-[#3b82f6]/20 to-[#8b5cf6]/15 text-[#f1f5f9] border border-[#3b82f6]/40 shadow-glow'
                    : 'text-[#94a3b8] hover:text-[#f1f5f9] hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? 'text-[#3b82f6]' : 'text-[#94a3b8]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Profile */}
        <div className="p-4 border-t border-[#1e2d4a] bg-[#0a0e1a]/50">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#3b82f6] to-[#06b6d4] flex items-center justify-center text-white font-bold text-sm shrink-0">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#f1f5f9] truncate">
                  {user?.name || 'អ្នកប្រើប្រាស់'}
                </p>
                <p className="text-xs text-[#94a3b8] truncate">
                  {user?.email || ''}
                </p>
              </div>
            </div>
            <button
              onClick={logout}
              title="ចាកចេញ"
              className="p-2 rounded-lg text-[#94a3b8] hover:text-[#ef4444] hover:bg-red-500/10 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
