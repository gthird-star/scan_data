'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, FileUp, Table2, History, ArrowLeft, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/upload', label: 'Ekstraktor Laporan', icon: FileUp },
  { href: '/admin/records', label: 'Data TKA & Ekspor', icon: Table2 },
  { href: '/admin/audit-log', label: 'Log Aktivitas', icon: History },
];

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();

  const content = (
    <div className="w-64 shrink-0 border-r border-[#E5E2DC] bg-white flex flex-col justify-between p-4 h-full">
      <div>
        {/* Brand */}
        <div className="mb-6 flex items-center justify-between px-2 pt-2">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#7A0C0C] text-white font-bold">
              <span className="text-sm">⚡</span>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900 tracking-tight">TKA EXTRACTOR</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <span className="rounded bg-[#7A0C0C] px-1.5 py-0.5 text-[10px] font-bold text-white uppercase tracking-wide">
                  ADMIN
                </span>
                <span className="text-xs font-semibold text-slate-600">Portal Manajemen</span>
              </div>
            </div>
          </div>
          {mobileOpen && (
            <button onClick={onCloseMobile} className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="space-y-1">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={onCloseMobile}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-colors',
                  active
                    ? 'bg-[#7A0C0C] text-white font-semibold shadow-sm'
                    : 'text-slate-600 hover:bg-[#F6F4EF] hover:text-slate-900'
                )}
              >
                <Icon className={cn('h-4 w-4', active ? 'text-white' : 'text-slate-500')} />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom actions */}
      <div className="space-y-1 pt-4 border-t border-[#E5E2DC]">
        <Link
          href="/"
          onClick={onCloseMobile}
          className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-slate-600 hover:bg-[#F6F4EF] hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-4 w-4 text-slate-500" />
          Kembali ke Portal
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden lg:block h-screen sticky top-0 shrink-0 overflow-y-auto">{content}</div>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative flex flex-col w-64 bg-white z-10 shadow-2xl animate-in slide-in-from-left duration-200">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
