'use client';

import { useState } from 'react';
import { LogOut, Bell, Menu, Search } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from '@/components/layout/Sidebar';

const BREADCRUMB_MAP: Record<string, string> = {
  '/admin/dashboard': 'Dashboard',
  '/admin/upload': 'Ekstraktor Laporan',
  '/admin/records': 'Data TKA & Ekspor',
  '/admin/audit-log': 'Log Aktivitas',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');

  const currentPage = BREADCRUMB_MAP[pathname] || 'Dashboard';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/admin/records?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F6F4EF]">
      {/* Sidebar / Drawer */}
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-40 border-b border-[#E5E2DC] bg-white shadow-sm">
          <div className="flex items-center justify-between px-4 sm:px-8 py-3.5 gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                aria-label="Toggle menu"
                className="rounded-lg p-2 text-slate-600 hover:bg-[#F6F4EF] transition lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1.5 sm:gap-2">
                <span className="hidden sm:inline">ADMIN</span>
                <span className="hidden sm:inline text-slate-300">&gt;</span>
                <span className="text-slate-900 font-bold capitalize">
                  {currentPage}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
              {/* Search pill */}
              <form onSubmit={handleSearch} className="relative hidden sm:block w-48 md:w-85">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                  <Search className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  placeholder="Cari cepat..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-full border border-[#E5E2DC] bg-[#F6F4EF]/50 py-2 pl-10 pr-4 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#7A0C0C] focus:outline-none focus:ring-1 focus:ring-[#7A0C0C]"
                />
              </form>

              {/* Notification icon - Hidden as requested */}
              <button aria-label="Notifikasi" className="relative rounded-full p-2 text-slate-600 hover:bg-[#F6F4EF] transition hidden">
                <Bell className="h-5 w-5" />
                <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#7A0C0C] text-[10px] font-bold text-white">
                  1
                </span>
              </button>

              <form action="/api/auth/logout" method="POST">
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-[#7A0C0C] transition"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Keluar</span>
                </button>
              </form>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>

        {/* Footer */}
        <footer className="border-t border-[#E5E2DC] bg-white px-4 sm:px-8 py-4 text-center text-xs text-slate-500">
          © 2026 PT Freeport Indonesia. Data Tenaga Kerja Asing - KEK Gresik • Portal Manajemen KEK Gresik
        </footer>
      </div>
    </div>
  );
}
