'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileUp, LayoutDashboard, Table2, History, Download } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/upload', label: 'Upload PDF', icon: FileUp },
  { href: '/admin/records', label: 'Data TKA', icon: Table2 },
  { href: '/admin/audit-log', label: 'Audit Log', icon: History },
  { href: '/admin/export', label: 'Export', icon: Download },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="w-60 shrink-0 border-r border-slate-200 bg-white p-4">
      <div className="mb-6 px-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          KEK Gresik
        </p>
        <h1 className="text-lg font-bold text-slate-900">TKA Extractor</h1>
      </div>
      <nav className="space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
